// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Which celebrations the real page asks for, and when (docs/live-trivia-phone-hierarchy-plan.md, CR1.5).

const { triggerAnimation, updateAnimationPayload } = vi.hoisted(() => ({ triggerAnimation: vi.fn(), updateAnimationPayload: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/trivia/live", useSearchParams: () => new URLSearchParams("venueId=v1"),
}));
vi.mock("@/lib/hooks/useScheduleUpdatedBroadcast", () => ({ useScheduleUpdatedFlash: () => false }));
vi.mock("@/components/animations/AnimationTriggerProvider", () => ({ useAnimationTrigger: () => ({ triggerAnimation, updateAnimationPayload }) }));

const { default: LiveTriviaPage } = await import("@/app/trivia/live/page");

type Json = Record<string, unknown>;
const GAME: Json = { isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-12", totalRounds: 3, currentRound: 3, currentRoundCategory: "History", viewerResult: null, revealedAnswer: null, activeQuestion: null, isFinalResultsWindow: false, secondsRemaining: 50, intermissionAdDelaySeconds: 300 };
const question = (over: Json = {}): Json => ({ ...GAME, activePhase: "answering", currentQuestionIndex: 15, activeQuestion: { questionId: "q15", question: "Question number 15?", options: [] }, ...over });
const reveal = (points: number): Json => ({
  ...question({ activePhase: "rest_warning", revealedAnswer: "Paris", secondsRemaining: 15 }),
  viewerResult: { scheduleId: "s1", roundNumber: 3, questionIndex: 15, submittedAnswer: "Paris", isCorrect: true, pointsAwarded: points, pendingClosestGuess: false },
});
const PLAYERS = [{ rank: 1, userId: "u1", username: "Andrew", pointsThisRound: 100, totalPoints: 100, roundPoints: { 1: 100 } }];
const final = (over: Json = {}): Json => ({ ...GAME, activePhase: "mid_game_break", currentQuestionIndex: null, isFinalResultsWindow: true, leaderboard: PLAYERS, viewerRank: 1, ...over });
const OFF: Json = { isGameActive: false, activePhase: "mid_game_break", secondsRemaining: 0, totalRounds: 0, currentRound: null, nextSchedule: null };

let state: Json;

MotionGlobalConfig.skipAnimations = true;
const realTimeout = globalThis.setTimeout;
const wait = async (ms: number) => {
  for (let gone = 0; gone < ms; gone += 250) await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(250, ms - gone)); });
  await act(async () => { await new Promise((done) => realTimeout(done, 40)); });
};
const open = async (first: Json) => {
  state = first;
  render(createElement(LiveTriviaPage));
  await wait(50);
};
/** The server says something new. */
const hear = async (next: Json, ms = 1_100) => {
  state = next;
  await wait(ms);
};
const played = () => triggerAnimation.mock.calls.map(([type]) => type as string);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2027, 0, 12, 20) });
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  localStorage.clear();
  localStorage.setItem("tp:user-id", "u1");
  localStorage.setItem("tp:username", "Andrew");
  localStorage.setItem("tp:god-mode", "1");
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  triggerAnimation.mockReset().mockReturnValue(7);
  updateAnimationPayload.mockClear();
  vi.stubGlobal("fetch", vi.fn(async (url: string) => ({
    json: async () => (String(url).includes("/live/state") ? { ok: true, state } : { ok: true, ad: null }),
  })));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the end of the game", () => {
  it("says the round is over first, so it can't cover 'You won!' (C16)", async () => {
    await open(question());
    await hear(final());
    expect(played()).toEqual(["LIVE_TRIVIA_ROUND_BREAK", "LIVE_TRIVIA_CHAMPION"]);
  });

  it("a game that is called off has no 'Round over' (C22)", async () => {
    await open(question());
    await hear(OFF);
    expect(played()).toEqual([]);
  });

  it("celebrates a second win on a page left open (C19)", async () => {
    await open(question());
    await hear(final());
    await hear(question({ scheduleId: "s2", currentRound: 1 }), 16_000);
    await hear(final({ scheduleId: "s2" }));
    expect(played().filter((type) => type === "LIVE_TRIVIA_CHAMPION")).toHaveLength(2);
  });
});

describe("the points in the animation", () => {
  it("are corrected while it plays (C21)", async () => {
    await open(question());
    await hear(reveal(0));
    expect(triggerAnimation).toHaveBeenCalledWith("LIVE_TRIVIA_CORRECT", { pointsAwarded: 0 });
    await hear(reveal(10));
    expect(updateAnimationPayload).toHaveBeenLastCalledWith(7, { pointsAwarded: 10 });
    expect(played()).toEqual(["LIVE_TRIVIA_CORRECT"]);
  });
});
