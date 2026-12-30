// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { biggestThatFits } from "@/components/live-trivia/useQuestionFit";

// The top bar, the question and the answer (docs/live-trivia-phone-hierarchy-plan.md, Phase 4). What fits and what is biggest is
// checked in a browser: npm run live-trivia:screens. That a real iPhone opens its keyboard: npm run live-trivia:iphone.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/trivia/live", useSearchParams: () => new URLSearchParams("venueId=v1"),
}));
vi.mock("@/lib/hooks/useScheduleUpdatedBroadcast", () => ({ useScheduleUpdatedFlash: () => false }));
vi.mock("@/components/animations/AnimationTriggerProvider", () => {
  const triggerAnimation = vi.fn();
  return { useAnimationTrigger: () => ({ triggerAnimation }) };
});
const { default: LiveTriviaPage } = await import("@/app/trivia/live/page");

type Json = Record<string, unknown>;
const WARNING = "If you close the game before answering, you forfeit the question.";
const MAY_LEAVE = "You can leave until the next question.";
const question = (index = 4, asked: Json = {}, over: Json = {}): Json => ({
  isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-12", totalRounds: 3, currentRound: 1, currentQuestionIndex: index, activePhase: "answering",
  currentRoundCategory: "History", secondsRemaining: 50, activeQuestion: { questionId: `q${index}`, question: `Question number ${index}?`, options: [], ...asked },
  revealedAnswer: null, viewerResult: null, ...over,
});
const reveal = (index: number, over: Json = {}): Json => question(index, {}, { activePhase: "rest_warning", secondsRemaining: 11, revealedAnswer: "Paris", ...over });

let server: Json;
MotionGlobalConfig.skipAnimations = true;
const realTimeout = globalThis.setTimeout;
const wait = async (ms: number) => {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  await act(async () => { await new Promise((done) => realTimeout(done, 60)); });
};
const box = () => screen.getByPlaceholderText<HTMLInputElement>("Type your answer");
const open = async () => {
  render(createElement(LiveTriviaPage));
  await wait(50);
  const join = screen.queryAllByRole("button", { name: "Join Live Trivia!" })[0];
  if (join) fireEvent.click(join);
  await wait(1_000);
};
const submit = async (text: string) => {
  fireEvent.change(box(), { target: { value: text } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit" })); });
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2027-01-12T23:00:00Z") });
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  localStorage.clear();
  localStorage.setItem("tp:user-id", "u1");
  localStorage.setItem("tp:god-mode", "1");
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  server = question();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => ({
    json: async () => String(url).includes("submit-answer")
      ? { ok: true, result: { isCorrect: false, submittedAnswer: JSON.parse(init?.body ?? "{}").submittedAnswer, pointsAwarded: 0, pendingClosestGuess: false } }
      : { ok: true, state: server, ad: null },
  })));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the box has the focus as soon as it's there (H24, H25)", () => {
  it("on the first question, and on the next one after its answer", async () => {
    await open();
    expect(document.activeElement).toBe(box());
    server = reveal(4);
    await wait(1_500);
    server = question(5);
    await wait(1_500);
    expect(screen.getByText("5 of 15")).toBeTruthy();
    expect(document.activeElement).toBe(box());
  });

  it("not on a picture question", async () => {
    server = question(4, { imageUrl: "/maps/geography-map-texas.png" });
    await open();
    expect(document.activeElement).not.toBe(box());
  });

  it("once for each question: a player who closes the keyboard isn't given it again", async () => {
    await open();
    box().blur();
    await wait(3_000);
    expect(document.activeElement).not.toBe(box());
  });

  it("the phone can't change what is typed", async () => {
    await open();
    expect([box().getAttribute("autocomplete"), box().getAttribute("autocorrect"), box().getAttribute("spellcheck")]).toEqual(["off", "off", "false"]);
  });
});

describe("the line under the box", () => {
  it("warns until the first answer, then says once that they may leave", async () => {
    await open();
    expect(screen.getByText(WARNING)).toBeTruthy();
    await submit("Paris");
    expect(screen.queryByText(WARNING)).toBeNull();
    expect(screen.getByText(MAY_LEAVE)).toBeTruthy();
    server = question(5);
    await wait(1_500);
    expect(screen.queryByText(WARNING)).toBeNull();
    await submit("Rome");
    expect(screen.queryByText(MAY_LEAVE)).toBeNull();
  });

  it("a reload doesn't start it again, and another game does", async () => {
    await open();
    await submit("Paris");
    cleanup();
    server = question(5);
    await open();
    expect(screen.queryByText(WARNING)).toBeNull();
    cleanup();
    server = question(4, {}, { occurrenceDate: "2027-01-19" });
    await open();
    expect(screen.getByText(WARNING)).toBeTruthy();
  });
});

describe("the top bar", () => {
  const bar = () => screen.getByRole("banner").textContent;
  it("has the category and the question, on the question and on its answer", async () => {
    await open();
    expect(bar()).toBe("History4 of 15");
    server = reveal(4);
    await wait(1_500);
    expect(bar()).toBe("History4 of 15");
  });

  it("says Live Trivia without a category, and what the other screens are", async () => {
    server = question(4, {}, { currentRoundCategory: null });
    await open();
    expect(bar()).toBe("Live Trivia4 of 15");
    server = question(4, {}, { activePhase: "mid_game_break", currentQuestionIndex: null, activeQuestion: null, secondsRemaining: 300 });
    await wait(1_500);
    expect(bar()).toBe("Round 1 of 3 done");
  });
});

it("the answer doesn't promise a question after the round's last", async () => {
  server = question(15);
  await open();
  server = reveal(15);
  await wait(1_500);
  expect(screen.getByText("Standings next 0:11")).toBeTruthy();
});

it("the sponsor banner gives way to the answer box, and comes back with the answer", async () => {
  const hidden = () => document.documentElement.hasAttribute("data-live-question");
  await open();
  expect(hidden()).toBe(true);
  server = reveal(4);
  await wait(1_500);
  expect(hidden()).toBe(false);
  server = question(5);
  await wait(1_500);
  cleanup();
  expect(hidden()).toBe(false);
});

it("the biggest size that fits, and the smallest when none does", () => {
  expect(biggestThatFits(30, 14, (size) => size <= 23)).toBe(23);
  expect(biggestThatFits(30, 14, () => true)).toBe(30);
  expect(biggestThatFits(30, 14, () => false)).toBe(14);
});
