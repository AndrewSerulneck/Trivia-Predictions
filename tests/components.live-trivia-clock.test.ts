// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Weak Wi-Fi: late refreshes, and a clock that runs without them (docs/live-trivia-phone-hierarchy-plan.md, CR1.4, C12 and C13).
// The real page with a made-up server that is as slow as each test says.

const triggerAnimation = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/trivia/live", useSearchParams: () => new URLSearchParams("venueId=v1"),
}));
vi.mock("@/lib/hooks/useScheduleUpdatedBroadcast", () => ({ useScheduleUpdatedFlash: () => false }));
vi.mock("@/components/animations/AnimationTriggerProvider", () => ({ useAnimationTrigger: () => ({ triggerAnimation }) }));

const { default: LiveTriviaPage } = await import("@/app/trivia/live/page");

type Json = Record<string, unknown>;
/** `seconds` before this phase ends. It runs down by itself, as the real one does. */
const phase = (seconds: number, state: Json) => {
  const end = Date.now() + seconds * 1000;
  return (): Json => ({
    isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-12", totalRounds: 3, currentRound: 1, currentRoundCategory: "History", viewerResult: null, revealedAnswer: null,
    ...state, secondsRemaining: Math.max(1, Math.ceil((end - Date.now()) / 1000)),
  });
};
const question = (seconds: number, index = 4) =>
  phase(seconds, { activePhase: "answering", currentQuestionIndex: index, activeQuestion: { questionId: `q${index}`, question: `Question number ${index}?`, options: [] } });
const reveal = (seconds: number, index = 4) =>
  phase(seconds, { activePhase: "rest_warning", currentQuestionIndex: index, activeQuestion: { questionId: `q${index}`, question: `Question number ${index}?`, options: [] }, revealedAnswer: "Paris" });

type Reply = { json: () => Promise<Json> };
const reply = (body: Json): Reply => ({ json: async () => body });
let server: () => Json;
/** How the next refresh is answered. By default at once. */
let refresh: () => Promise<Reply>;
let submitted: (text: string) => Promise<Reply>;
let sent: string[];
const atOnce = async () => reply({ ok: true, state: server() });
const offline = () => new Promise<Reply>(() => {});

MotionGlobalConfig.skipAnimations = true;
const realTimeout = globalThis.setTimeout;
const settle = () => act(async () => { await new Promise((done) => realTimeout(done, 50)); });
const wait = async (ms: number) => {
  for (let gone = 0; gone < ms; gone += 250) await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(250, ms - gone)); });
  await settle();
};
const open = async () => {
  render(createElement(LiveTriviaPage));
  await wait(50);
};
/** The next refresh is held back until the test lets it go. */
const holdNext = () => {
  let release: (value: Reply | Error) => void = () => {};
  refresh = () => {
    refresh = atOnce;
    return new Promise<Reply>((done, fail) => { release = (value) => (value instanceof Error ? fail(value) : done(value)); });
  };
  return async (value: Reply | Error) => {
    await act(async () => release(value));
    await settle();
  };
};
const box = () => screen.getByPlaceholderText<HTMLInputElement>("Type your answer");
const clock = () => Number(screen.getByText(/^\d{1,2}$/).textContent);

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2027-01-12T23:00:00Z") });
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  localStorage.clear();
  localStorage.setItem("tp:user-id", "u1");
  localStorage.setItem("tp:username", "Andrew");
  localStorage.setItem("tp:god-mode", "1");
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  triggerAnimation.mockClear();
  sent = [];
  refresh = atOnce;
  submitted = async (text) => reply({ ok: true, result: { isCorrect: false, submittedAnswer: text, pointsAwarded: 0, pendingClosestGuess: false } });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => {
    if (String(url).includes("/live/state")) return refresh();
    if (!String(url).includes("submit-answer")) return reply({ ok: true, ad: null });
    const text = String(JSON.parse(init?.body ?? "{}").submittedAnswer);
    sent.push(text);
    return submitted(text);
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("a refresh that arrives late (C12)", () => {
  it("doesn't bring the last question back, nor empty the box", async () => {
    server = question(50, 4);
    await open();
    const late = holdNext();
    const old = reply({ ok: true, state: server() });
    await wait(1_000);
    server = question(60, 5);
    await wait(1_000);
    expect(screen.getByText("5 of 15")).toBeTruthy();
    fireEvent.change(box(), { target: { value: "Fran" } });
    await late(old);
    expect(screen.getByText("5 of 15")).toBeTruthy();
    expect(box().value).toBe("Fran");
    await wait(1_000);
    expect(box().value).toBe("Fran");
  });

  it("nor its result, nor its time", async () => {
    server = reveal(3);
    await open();
    const late = holdNext();
    await wait(1_000);
    server = question(60, 5);
    await wait(1_000);
    const before = clock();
    await late(reply({ ok: true, state: { ...reveal(1)(), viewerResult: { scheduleId: "s1", roundNumber: 1, questionIndex: 5, submittedAnswer: "Rome", isCorrect: true, pointsAwarded: 10 } } }));
    expect(clock()).toBe(before);
    server = reveal(15, 5);
    await wait(1_000);
    expect(screen.getByText("No answer")).toBeTruthy();
  });

  it.each([
    ["fails", new Error("offline")],
    ["is refused", reply({ ok: false, error: "down" })],
    ["is empty", reply({ ok: true })],
  ])("and one that %s says nothing when a newer one got through", async (_, bad) => {
    server = question(50);
    await open();
    const late = holdNext();
    await wait(2_000);
    await late(bad);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("but the newest one that failed does", async () => {
    server = question(50);
    await open();
    refresh = async () => { throw new Error("offline"); };
    await wait(1_000);
    expect(screen.getByRole("alert").textContent).toBe("Can't connect. Trying again.");
    refresh = atOnce;
    await wait(1_000);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("the clock without Wi-Fi (C13)", () => {
  it("runs on, and at 0 the box locks until the phone hears more", async () => {
    server = question(55);
    await open();
    refresh = offline;
    fireEvent.change(box(), { target: { value: "Fran" } });
    await wait(20_000);
    expect([34, 35]).toContain(clock());
    expect(box().disabled).toBe(false);
    await wait(36_000);
    expect(clock()).toBe(0);
    expect(box().disabled).toBe(true);
    expect(screen.getByText("Time's up.")).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Submit" }).disabled).toBe(true);
    // Below 0 it stays 0.
    await wait(10_000);
    expect(clock()).toBe(0);
    refresh = atOnce;
    server = question(40, 5);
    await wait(1_500);
    expect(box().disabled).toBe(false);
    expect(screen.queryByText("Time's up.")).toBeNull();
  });

  it("an answer sent in the last second goes, however long it takes", async () => {
    server = question(55);
    await open();
    refresh = offline;
    await wait(54_250);
    expect(clock()).toBe(1);
    fireEvent.change(box(), { target: { value: "Franklin" } });
    let arrive = () => {};
    submitted = (text) => new Promise((done) => {
      arrive = () => done(reply({ ok: true, result: { isCorrect: true, submittedAnswer: text, pointsAwarded: 10, pendingClosestGuess: false } }));
    });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit" })); });
    await wait(3_000);
    expect(screen.queryByText("Time's up.")).toBeNull();
    expect(screen.getByRole("button", { name: "Sending…" })).toBeTruthy();
    await act(async () => arrive());
    expect(sent).toEqual(["Franklin"]);
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
    expect(screen.queryByText("Time's up.")).toBeNull();
  });

  it("an answer that doesn't send isn't asked for again once time is up", async () => {
    server = question(55);
    await open();
    refresh = offline;
    await wait(53_000);
    submitted = async () => { throw new Error("offline"); };
    fireEvent.change(box(), { target: { value: "Franklin" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit" })); });
    expect(screen.getByText("Didn't send. Try again.")).toBeTruthy();
    await wait(3_000);
    expect(screen.queryByText("Didn't send. Try again.")).toBeNull();
    expect(screen.getByText("Time's up.")).toBeTruthy();
  });

  it("an answer that is in isn't told that time is up", async () => {
    server = question(5);
    localStorage.setItem("tp:live-trivia-game", JSON.stringify({ game: "u1|s1|2027-01-12", leaving: null, last: null }));
    await open();
    fireEvent.change(box(), { target: { value: "Franklin" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit" })); });
    refresh = offline;
    await wait(7_000);
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
    expect(screen.queryByText("Time's up.")).toBeNull();
  });

  it("never goes up, though some refreshes are slow", async () => {
    server = question(55);
    await open();
    let turn = 0;
    refresh = async () => {
      turn += 1;
      const [there, back] = [[20, 900, 300][turn % 3], [30, 200, 800][turn % 3]];
      await new Promise((done) => setTimeout(done, there));
      const state = server();
      await new Promise((done) => setTimeout(done, back));
      return reply({ ok: true, state });
    };
    let last = clock();
    for (let step = 0; step < 100; step += 1) {
      await act(async () => { await vi.advanceTimersByTimeAsync(250); });
      expect(clock()).toBeLessThanOrEqual(last);
      last = clock();
    }
    expect(Math.abs(last - 30)).toBeLessThanOrEqual(1);
  });

  it("is put right when it is wrong", async () => {
    server = question(55);
    await open();
    server = question(30);
    await wait(1_500);
    expect([28, 29]).toContain(clock());
  });

  it("the time to the next question runs on too", async () => {
    server = question(50);
    await open();
    server = reveal(15);
    await wait(1_000);
    refresh = offline;
    await wait(6_000);
    expect(screen.getByText(/^Next question 0:0[789]$/)).toBeTruthy();
    await wait(20_000);
    expect(screen.getByText("Next question 0:00")).toBeTruthy();
  });
});
