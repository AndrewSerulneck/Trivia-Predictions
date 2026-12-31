// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Leaving, coming back and the reactions, on the real page with a made-up server (docs/live-trivia-phone-hierarchy-plan.md, Phase 3).

const triggerAnimation = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/trivia/live", useSearchParams: () => new URLSearchParams("venueId=v1"),
}));
vi.mock("@/lib/hooks/useScheduleUpdatedBroadcast", () => ({ useScheduleUpdatedFlash: () => false }));
vi.mock("@/components/animations/AnimationTriggerProvider", () => ({ useAnimationTrigger: () => ({ triggerAnimation }) }));

const { default: LiveTriviaPage } = await import("@/app/trivia/live/page");

type Json = Record<string, unknown>;
const question = (index = 4, over: Json = {}): Json => ({
  isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-12", totalRounds: 3, currentRound: 1, currentQuestionIndex: index, activePhase: "answering",
  secondsRemaining: 50, activeQuestion: { questionId: `q${index}`, question: `Question number ${index}?`, options: [] }, revealedAnswer: null, viewerResult: null, ...over,
});
const reveal = (viewer: Json | null, over: Json = {}): Json =>
  question(4, {
    activePhase: "rest_warning", secondsRemaining: 10, revealedAnswer: "1,500",
    viewerResult: viewer && { userId: "u1", scheduleId: "s1", roundNumber: 1, questionIndex: 4, submittedAnswer: "1450", isCorrect: false, pointsAwarded: 0, pendingClosestGuess: false, ...viewer },
    ...over,
  });

let server: Json;
let sent: string[];
/** What sending an answer comes back with. */
let answerWith: (text: string) => Promise<Json>;
const saved = (text: string, over: Json = {}): Json => ({ ok: true, result: { isCorrect: false, submittedAnswer: text, pointsAwarded: 0, pendingClosestGuess: false, ...over } });

// One screen leaves before the next comes in, and that is drawn on the real clock.
MotionGlobalConfig.skipAnimations = true;
const realTimeout = globalThis.setTimeout;
const wait = async (ms: number) => {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  await act(async () => { await new Promise((done) => realTimeout(done, 60)); });
};
const show = async (state: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
};
const box = () => screen.getByPlaceholderText<HTMLInputElement>("Type your answer");
const submit = async (text: string) => {
  fireEvent.change(box(), { target: { value: text } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit" })); });
};
/** Until then nothing is sent for them: tests/components.live-trivia-arriving.test.ts. */
const takePart = () => fireEvent.click(box());
const forfeits = () => sent.filter((text) => text === "__FORFEIT__");
const start = async () => {
  render(createElement(LiveTriviaPage));
  await wait(50);
  await wait(1_000);
};
/** Closes the app without a word to the page, and opens it `seconds` later. */
const reopen = async (seconds: number) => {
  await show("hidden");
  cleanup();
  vi.setSystemTime(Date.now() + seconds * 1000);
  vi.spyOn(performance, "timeOrigin", "get").mockReturnValue(Date.now());
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  render(createElement(LiveTriviaPage));
  await wait(1_000);
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2027-01-12T23:00:00Z") });
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  localStorage.clear();
  localStorage.setItem("tp:user-id", "u1");
  localStorage.setItem("tp:username", "Andrew");
  localStorage.setItem("tp:god-mode", "1");
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  Element.prototype.scrollIntoView = vi.fn();
  triggerAnimation.mockClear();
  server = question();
  sent = [];
  answerWith = async (text) => saved(text);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => {
    if (!String(url).includes("submit-answer")) return { json: async () => ({ ok: true, state: server, ad: null }) };
    const text = String(JSON.parse(init?.body ?? "{}").submittedAnswer);
    sent.push(text);
    const answer = await answerWith(text);
    return { json: async () => answer };
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("leaving a question", () => {
  it("after answering: nothing, then or on return", async () => {
    await start();
    await submit("Franklin");
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
    await show("hidden");
    await wait(20_000);
    await show("visible");
    await wait(1_000);
    expect(screen.queryByText(/forfeited/i)).toBeNull();
    expect(box().value).toBe("Franklin");
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
    expect(sent).toEqual(["Franklin"]);
  });

  it("while the answer is still sending: the same", async () => {
    let arrive = () => {};
    answerWith = (text) => new Promise((done) => (arrive = () => done(saved(text))));
    await start();
    await submit("Franklin");
    await show("hidden");
    await wait(20_000);
    await show("visible");
    expect(screen.queryByText(/forfeited/i)).toBeNull();
    await act(async () => arrive());
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
    expect(sent).toEqual(["Franklin"]);
  });

  it("without answering: five seconds are free, more is forfeited, said once and sent once", async () => {
    await start();
    takePart();
    await show("hidden");
    await wait(4_000);
    await show("visible");
    await wait(10_000);
    expect(screen.queryByText(/forfeited/i)).toBeNull();
    await show("hidden");
    await wait(6_000);
    await show("visible");
    await wait(2_000);
    expect(screen.getAllByText(/forfeited/i)).toHaveLength(1);
    expect(screen.getAllByText("Stay on this page until you've answered.")).toHaveLength(1);
    expect(forfeits()).toHaveLength(1);
  });

  it("forfeited, back, and then a reload: it isn't sent again", async () => {
    await start();
    takePart();
    await show("hidden");
    await wait(6_000);
    await show("visible");
    await wait(1_000);
    await reopen(8);
    expect(screen.getAllByText(/forfeited/i)).toHaveLength(1);
    expect(forfeits()).toHaveLength(1);
  });

  it("an iPhone froze the page: back at a later question, nothing is sent, and it can be answered", async () => {
    await start();
    takePart();
    await show("hidden");
    // The phone's clock went on without its timers, which all go now, with the old question still on the page.
    server = question(5);
    vi.setSystemTime(Date.now() + 90_000);
    await wait(5_100);
    await show("visible");
    await wait(1_000);
    expect(sent).toEqual([]);
    expect(screen.queryByText(/forfeited/i)).toBeNull();
    expect(screen.getByText("5 of 15")).toBeTruthy();
    expect(box().disabled).toBe(false);
  });

  it("left during the answer: nothing", async () => {
    server = reveal(null);
    await start();
    await show("hidden");
    await wait(8_000);
    server = question(5);
    await wait(30_000);
    await show("visible");
    await wait(1_000);
    expect(sent).toEqual([]);
    expect(box().disabled).toBe(false);
  });

  it("the server already had their answer: it stands, and the forfeit goes away", async () => {
    await start();
    takePart();
    answerWith = async () => saved("Franklin", { isCorrect: true, pointsAwarded: 10 });
    await show("hidden");
    await wait(6_000);
    await show("visible");
    expect(screen.queryByText(/forfeited/i)).toBeNull();
    expect(box().value).toBe("Franklin");
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
  });

  it("an answer that didn't send stays in the box, and the reason isn't the server's words", async () => {
    await start();
    answerWith = async () => ({ ok: false, error: "Failed to save Live Showdown answer." });
    await submit("Franklin");
    expect(screen.getByText("Didn't send. Try again.")).toBeTruthy();
    expect(box().value).toBe("Franklin");
    expect(box().disabled).toBe(false);
    answerWith = async () => ({ ok: false, code: "question_ended", error: "Submissions are only accepted during the answering phase." });
    await submit("Franklin D");
    expect(screen.getByText("Time's up.")).toBeTruthy();
  });

  it("a slow answer doesn't lock the next question", async () => {
    let arrive = () => {};
    answerWith = (text) => new Promise((done) => (arrive = () => done(saved(text))));
    await start();
    await submit("Franklin");
    server = question(5);
    await wait(1_500);
    expect(box().disabled).toBe(false);
    fireEvent.change(box(), { target: { value: "Paris" } });
    await act(async () => arrive());
    expect(box().value).toBe("Paris");
    expect(screen.getByRole("button", { name: "Submit" })).toBeTruthy();
  });

  it("nor does a slow answer take the place of the next one in the phone's memory", async () => {
    let arrive = () => {};
    answerWith = (text) => new Promise((done) => (arrive = () => done(saved(text))));
    await start();
    await submit("Franklin");
    const late = arrive;
    server = question(5);
    await wait(1_500);
    answerWith = async (text) => saved(text);
    await submit("Paris");
    await act(async () => late());
    await reopen(20);
    expect(box().value).toBe("Paris");
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
  });

  it("Back to the venue isn't leaving", async () => {
    await start();
    takePart();
    fireEvent.click(screen.getByRole("button", { name: "Back to venue" }));
    await act(async () => { window.dispatchEvent(new Event("pagehide")); });
    await reopen(20);
    expect(sent).toEqual([]);
    expect(box().disabled).toBe(false);
  });
});

describe("closing the app and opening it again", () => {
  it("answered: straight back in, locked in", async () => {
    await start();
    await submit("Franklin");
    await reopen(20);
    expect(box().value).toBe("Franklin");
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
    expect(sent).toEqual(["Franklin"]);
  });

  it("closed before the answer had arrived: it's sent again", async () => {
    await start();
    answerWith = () => new Promise(() => {});
    await submit("Franklin");
    answerWith = async (text) => saved(text);
    await reopen(20);
    expect(sent).toEqual(["Franklin", "Franklin"]);
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
  });

  it("not answered: forfeited after five seconds, and still forfeited after another reload", async () => {
    await start();
    takePart();
    await reopen(3);
    expect(screen.queryByText(/forfeited/i)).toBeNull();
    await reopen(8);
    expect(screen.getAllByText(/forfeited/i)).toHaveLength(1);
    expect(forfeits()).toHaveLength(1);
    await reopen(2);
    expect(screen.getAllByText(/forfeited/i)).toHaveLength(1);
    expect(forfeits()).toHaveLength(1);
  });

  it("not answered, and a later question is on: they can answer it", async () => {
    await start();
    takePart();
    server = question(6);
    await show("hidden");
    await reopen(120);
    expect(sent).toEqual([]);
    expect(box().disabled).toBe(false);
  });
});

describe("the reaction to a question", () => {
  const closestGuess = { outcome: "closest", exact: false, tied: false, winners: ["Andrew"], winningGuess: "1,450" };
  const reactions = () => triggerAnimation.mock.calls.map(([name, payload]) => [name, payload?.pointsAwarded]);

  it("closest: 'Your guess was the closest!' once, with the points paid, after it's settled", async () => {
    await start();
    server = reveal({ pendingClosestGuess: true });
    await wait(1_500);
    expect(screen.getByText("Checking guesses…")).toBeTruthy();
    expect(reactions()).toEqual([]);
    server = reveal({ isCorrect: true, pointsAwarded: 20, closestGuess });
    await wait(3_000);
    expect(reactions()).toEqual([["LIVE_TRIVIA_CLOSEST", 20]]);
    for (const words of ["Your guess was the closest!", "+20 points", "You said 1,450"]) expect(screen.getByText(words)).toBeTruthy();
  });

  it("not the closest: who was, and no red stamp", async () => {
    await start();
    server = reveal({ submittedAnswer: "900", closestGuess: { ...closestGuess, outcome: "not_closest", winners: ["Jess"] } });
    await wait(1_500);
    expect(screen.getByText("Not the closest")).toBeTruthy();
    expect(screen.getByText("Jess was closest: 1,450")).toBeTruthy();
    expect(reactions()).toEqual([]);
  });

  it("no answer: who was closest, without a verdict on them", async () => {
    await start();
    server = reveal({ submittedAnswer: "", closestGuess: { ...closestGuess, outcome: "not_closest", winners: ["Jess"] } });
    await wait(1_500);
    expect(screen.getByText("No answer")).toBeTruthy();
    expect(screen.getByText("Jess was closest: 1,450")).toBeTruthy();
    expect(reactions()).toEqual([]);
  });

  it("the last question of the game has one, and no joke line", async () => {
    server = question(15, { currentRound: 3 });
    await start();
    server = reveal({ roundNumber: 3, questionIndex: 15, submittedAnswer: "Paris", isCorrect: true, pointsAwarded: 10 }, { currentRound: 3, currentQuestionIndex: 15 });
    await wait(1_500);
    expect(reactions()).toEqual([["LIVE_TRIVIA_CORRECT", 10]]);
  });

  it("a forfeited question isn't 'Wrong'", async () => {
    await start();
    server = reveal({ submittedAnswer: "__FORFEIT__" });
    await wait(1_500);
    expect(screen.getByText("Question forfeited")).toBeTruthy();
    expect(screen.queryByText("Wrong")).toBeNull();
    expect(reactions()).toEqual([]);
  });
});
