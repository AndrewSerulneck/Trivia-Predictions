// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Before the game, and arriving in the middle of one, on the real page with a made-up server
// (docs/live-trivia-phone-hierarchy-plan.md, Phase 6).

const triggerAnimation = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/trivia/live", useSearchParams: () => new URLSearchParams("venueId=v1"),
}));
vi.mock("@/lib/hooks/useScheduleUpdatedBroadcast", () => ({ useScheduleUpdatedFlash: () => false }));
vi.mock("@/components/animations/AnimationTriggerProvider", () => ({ useAnimationTrigger: () => ({ triggerAnimation }) }));

const { default: LiveTriviaPage } = await import("@/app/trivia/live/page");

type Json = Record<string, unknown>;
const GAME: Json = { isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-12", totalRounds: 3, currentRound: 1, currentRoundCategory: "History", viewerResult: null, revealedAnswer: null, activeQuestion: null, isFinalResultsWindow: false };
/** The game, `seconds` before this phase of it ends. It runs down by itself. */
const phase = (seconds: number, state: Json) => {
  const end = Date.now() + seconds * 1000;
  return () => ({ ...GAME, ...state, secondsRemaining: Math.max(1, Math.ceil((end - Date.now()) / 1000)) });
};
const question = (seconds: number, index = 4, over: Json = {}) =>
  phase(seconds, { activePhase: "answering", currentQuestionIndex: index, activeQuestion: { questionId: `q${index}`, question: `Question number ${index}?`, options: [] }, ...over });
const reveal = (index = 4, over: Json = {}) => question(15, index, { activePhase: "rest_warning", revealedAnswer: "Paris", ...over });
const PLAYERS = [{ rank: 1, userId: "u2", username: "Jess", pointsThisRound: 100, totalPoints: 100, roundPoints: { 1: 100 } }];
const roundBreak = (over: Json = {}) => phase(300, { activePhase: "mid_game_break", currentQuestionIndex: null, upcomingRoundNumber: 2, upcomingRoundCategory: "Sports", leaderboard: PLAYERS, intermissionAdDelaySeconds: 300, ...over });
const FINAL: Json = { currentRound: 3, isFinalResultsWindow: true, upcomingRoundNumber: null, upcomingRoundCategory: null };
/** Waiting for a game that starts at `start`. */
const before = (start: Date, over: Json = {}) => () => ({
  isGameActive: false, activePhase: "mid_game_break", secondsRemaining: Math.max(0, Math.ceil((start.getTime() - Date.now()) / 1000)), totalRounds: 0, currentRound: null,
  nextSchedule: { id: "s1", occurrenceDate: "2027-01-12", title: "T", timezone: "America/New_York", startTime: start.toISOString(), numRounds: 3, lobbyAdEnabled: false, firstRoundCategory: "History", ...over },
});
const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000);

let server: () => Json;
let sent: string[];
let asked: number[];
let ads: string[];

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
const show = async (state: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
};
const reload = async () => {
  await show("hidden");
  cleanup();
  vi.spyOn(performance, "timeOrigin", "get").mockReturnValue(Date.now());
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  await open();
};
const box = () => screen.queryByPlaceholderText<HTMLInputElement>("Type your answer");
const join = () => screen.queryByRole("button", { name: "Join" });
const waiting = () => screen.queryByText(/^You join in/)?.textContent;
/** Away for 6 seconds, one more than is free. */
const leave = async () => {
  await show("hidden");
  await wait(6_000);
  await show("visible");
  await wait(500);
};

beforeEach(() => {
  // Noon in this computer's own zone, whichever it is, so that "today" is today.
  vi.useFakeTimers({ now: new Date(2027, 0, 12, 12) });
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  localStorage.clear();
  localStorage.setItem("tp:user-id", "u1");
  localStorage.setItem("tp:username", "Andrew");
  localStorage.setItem("tp:god-mode", "1");
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  triggerAnimation.mockClear();
  [sent, asked, ads] = [[], [], []];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => {
    if (String(url).includes("/live/state")) {
      asked.push(Date.now());
      return { json: async () => ({ ok: true, state: server() }) };
    }
    if (!String(url).includes("submit-answer")) {
      if (String(url).includes("on-load")) ads.push(String(url));
      return { json: async () => ({ ok: true, ad: null }) };
    }
    const text = String(JSON.parse(init?.body ?? "{}").submittedAnswer);
    sent.push(text);
    return { json: async () => ({ ok: true, result: { isCorrect: false, submittedAnswer: text, pointsAwarded: 0, pendingClosestGuess: false } }) };
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("before a game", () => {
  it("later today: the countdown, what it starts with, and Join; then they're in, also after a reload", async () => {
    server = before(inSeconds(7_510));
    await open();
    expect(screen.getByRole("timer").textContent).toBe("2:05:10");
    expect(screen.getByText("History")).toBeTruthy();
    fireEvent.click(join()!);
    await settle();
    expect(join()).toBeNull();
    expect(screen.getByText("You're in, Andrew")).toBeTruthy();
    expect(screen.getByText("Stay on this screen.")).toBeTruthy();
    await reload();
    expect(screen.getByText("You're in, Andrew")).toBeTruthy();
  });

  it("another day: when, and no Join; it grows one when the day comes, on a page left open", async () => {
    server = before(new Date(2027, 0, 14, 20), { recurringDays: ["thu"], occurrenceDate: "2027-01-14" });
    await open();
    expect(document.body.textContent).toContain("Every Thursday 8:00 PM");
    expect(screen.getByText("See you then!")).toBeTruthy();
    expect(join()).toBeNull();
    vi.setSystemTime(new Date(2027, 0, 13, 23, 59, 58));
    await wait(1_000);
    expect(join()).toBeNull();
    await wait(2_000);
    expect(join()).toBeTruthy();
    expect(screen.queryByText("See you then!")).toBeNull();
    expect(screen.getByRole("timer").textContent).toMatch(/^(20:00:00|19:59:5\d)$/);
  });

  it("nothing scheduled: says so, with nothing to tap but Back", async () => {
    server = () => ({ ...before(inSeconds(0))(), nextSchedule: null });
    await open();
    expect(screen.getByText("No game scheduled")).toBeTruthy();
    expect(screen.getByText("Check back regularly.")).toBeTruthy();
    expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Back to venue"]);
    // Nothing is about to start, though the server says "0 seconds".
    asked = [];
    await wait(14_000);
    expect(asked.length).toBeLessThan(2);
  });

  it("How to play has Andrew's three lines, and closes when the game starts", async () => {
    server = before(inSeconds(60));
    await open();
    fireEvent.click(screen.getByRole("button", { name: "How to play" }));
    for (const line of [
      "60 seconds to answer. 10 points each.",
      "If the answer is a number, the player with the closest guess wins.",
      "If you close the game before answering, you forfeit the question.",
    ]) expect(screen.getByText(line)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "How to play" }));
    server = question(60, 1);
    await wait(61_000);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(box()).toBeTruthy();
  });

  it("the sponsor ad is for those who joined", async () => {
    server = before(inSeconds(600), { lobbyAdEnabled: true });
    await open();
    await wait(1_000);
    expect(ads).toHaveLength(0);
    fireEvent.click(join()!);
    // The page asks again every 15 seconds. The ad they closed doesn't come back (C15).
    await wait(47_000);
    expect(ads).toHaveLength(1);
    cleanup();
    localStorage.removeItem("tp:live-trivia-game");
    ads = [];
    server = question(50);
    await open();
    await wait(3_000);
    expect(ads).toHaveLength(0);
  });

  it("nobody who can see the page misses the start, joined or not", async () => {
    const start = inSeconds(40);
    server = () => (Date.now() < start.getTime() ? before(start)() : question(60 - (Date.now() - start.getTime()) / 1000, 1)());
    await open();
    await wait(35_000);
    // "Round 1", what it is, and the last seconds.
    expect(screen.getByText("5", { selector: "p" })).toBeTruthy();
    await wait(6_500);
    expect(screen.getByText("1 of 15")).toBeTruthy();
    expect(box()).toBeTruthy();
  });

  it("a phone whose clock is slow hears of the start too", async () => {
    const start = inSeconds(40);
    const slow = 90_000;
    server = () => (Date.now() < start.getTime()
      ? { ...before(start)(), nextSchedule: { ...(before(start)().nextSchedule as Json), startTime: new Date(start.getTime() + slow).toISOString() } }
      : question(60 - (Date.now() - start.getTime()) / 1000, 1)());
    await open();
    await wait(42_000);
    expect(screen.getByText("1 of 15")).toBeTruthy();
  });

  it("no screen says lobby", () => {
    for (const file of ["app/trivia/live/page.tsx", "components/live-trivia/BeforeGameScreen.tsx", "components/live-trivia/LateScreen.tsx", "components/venue/VenueGamesPanel.tsx"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/\blobby\b/i);
    }
  });
});

describe("arriving while a game is on", () => {
  it.each([["60", 60], ["46", 46], ["45", 45]])("%s seconds left: straight into the question", async (_, seconds) => {
    server = question(seconds);
    await open();
    expect(waiting()).toBeUndefined();
    expect(box()?.disabled).toBe(false);
  });

  it("44 seconds left: they wait, and are told why; no question, no box", async () => {
    server = question(44);
    await open();
    expect(waiting()).toBe("You join in 0:44");
    expect(screen.getByText("Question 4 has already started. You'll play from question 5.")).toBeTruthy();
    expect(screen.getByRole("banner").textContent).toBe("History");
    expect(screen.queryByText(/Question number 4/)).toBeNull();
    expect(box()).toBeNull();
    await wait(4_000);
    expect(waiting()).toBe("You join in 0:40");
  });

  it("let in at 46, they aren't sent out at 44", async () => {
    server = question(46);
    await open();
    await wait(5_000);
    expect(waiting()).toBeUndefined();
    expect(box()).toBeTruthy();
  });

  it("the wait ends with the answer, and no verdict on them; then they play", async () => {
    server = question(3);
    await open();
    server = reveal();
    await wait(1_500);
    expect(screen.getByText("Paris")).toBeTruthy();
    expect(screen.getByText(/^Next question 0:1\d$/)).toBeTruthy();
    expect(screen.queryByText(/wrong|no answer/i)).toBeNull();
    expect(triggerAnimation).not.toHaveBeenCalled();
    server = question(60, 5);
    await wait(1_500);
    expect(screen.getByText("5 of 15")).toBeTruthy();
    expect(box()).toBeTruthy();
  });

  it("waiting sends nothing, can't forfeit, and isn't being in the game: a reload waits again", async () => {
    server = question(40);
    await open();
    await leave();
    expect(screen.queryByText(/forfeited/i)).toBeNull();
    expect(sent).toEqual([]);
    await reload();
    expect(waiting()).toBeTruthy();
  });

  it("once the wait is over they are in it: closed during the answer, opened late in the next question", async () => {
    server = question(3);
    await open();
    server = reveal();
    await wait(1_500);
    server = question(10, 5);
    await reload();
    expect(waiting()).toBeUndefined();
    expect(box()).toBeTruthy();
  });

  it("the last question of a round, and of the game", async () => {
    server = question(20, 15);
    await open();
    expect(screen.getByText("Question 15 has already started. You'll play from round 2.")).toBeTruthy();
    server = roundBreak();
    await wait(1_500);
    expect(screen.getByRole("timer").textContent).toMatch(/^(5:00|4:5\d)$/);
    cleanup();
    localStorage.removeItem("tp:live-trivia-game");
    server = question(20, 15, { currentRound: 3 });
    await open();
    expect(screen.getByText("This is the last question. Results are next.")).toBeTruthy();
    server = roundBreak(FINAL);
    await wait(1_500);
    // Who won, and the standings.
    expect(screen.getByText("Winner")).toBeTruthy();
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("someone already in the game never waits: back with 5 seconds left", async () => {
    server = question(50);
    await open();
    server = question(5, 9);
    await reload();
    expect(waiting()).toBeUndefined();
    expect(box()?.disabled).toBe(false);
  });

  it("nor does someone who joined before it, and opens it late", async () => {
    server = before(inSeconds(600));
    await open();
    fireEvent.click(join()!);
    server = question(5, 2);
    await reload();
    expect(waiting()).toBeUndefined();
    expect(box()).toBeTruthy();
  });

  it.each([
    ["the answer", () => reveal(), "Paris"],
    ["a break", () => roundBreak(), "Sports"],
    ["the final results", () => roundBreak(FINAL), "Winner"],
  ])("opened during %s: straight in, and leaving costs nothing", async (_, state, words) => {
    server = state();
    await open();
    expect(screen.getByText(words)).toBeTruthy();
    expect(screen.queryByText(/no answer|you're in/i)).toBeNull();
    await leave();
    expect(sent).toEqual([]);
    expect(screen.queryByText(/forfeited/i)).toBeNull();
  });

  it("a page nobody is looking at doesn't arrive: they do when they come back to it", async () => {
    server = before(inSeconds(20));
    await open();
    await show("hidden");
    server = question(60, 1);
    await wait(25_000);
    server = question(12, 3);
    await show("visible");
    await wait(300);
    expect(screen.getByText("Question 3 has already started. You'll play from question 4.")).toBeTruthy();
  });

  it("last night's game leaves nothing behind on a page left open", async () => {
    server = question(50);
    await open();
    fireEvent.change(box()!, { target: { value: "Rome" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit" })); });
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
    server = () => ({ ...before(inSeconds(600))(), nextSchedule: null });
    await wait(1_500);
    // It's heard of up to 15 seconds later.
    server = question(65, 4, { occurrenceDate: "2027-01-13" });
    await wait(16_000);
    expect(box()?.disabled).toBe(false);
    expect(screen.getByRole("button", { name: "Submit" })).toBeTruthy();
    server = reveal(4, { occurrenceDate: "2027-01-13" });
    await wait(1_500);
    expect(screen.getByText("No answer")).toBeTruthy();
  });
});

describe("the page reloads while the phone is locked (C14)", () => {
  const answer = async (text: string) => {
    fireEvent.change(box()!, { target: { value: text } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit" })); });
  };
  /** Nobody is looking when the page opens. */
  const reloadLocked = async () => {
    await show("hidden");
    cleanup();
    vi.spyOn(performance, "timeOrigin", "get").mockReturnValue(Date.now());
    await open();
    await wait(2_000);
  };

  it("an answered question is still locked in, and leaving it again costs nothing", async () => {
    server = question(58);
    await open();
    await answer("Rome");
    await reloadLocked();
    await show("visible");
    await wait(1_500);
    expect(screen.getByRole("button", { name: "Locked in" })).toBeTruthy();
    expect(box()?.value).toBe("Rome");
    await leave();
    expect(screen.queryByText(/forfeited/i)).toBeNull();
    expect(sent).toEqual(["Rome"]);
  });

  it("a forfeited question is still forfeited", async () => {
    server = question(58);
    await open();
    fireEvent.click(box()!);
    await leave();
    await reloadLocked();
    await show("visible");
    await wait(1_500);
    expect(screen.getByText("Question forfeited")).toBeTruthy();
    expect(box()?.disabled).toBe(true);
    expect(sent).toEqual(["__FORFEIT__"]);
  });

  it("but another game's answer, restored while nobody looked, isn't kept for tonight's", async () => {
    server = question(58);
    await open();
    await answer("Rome");
    await reloadLocked();
    server = question(58, 4, { occurrenceDate: "2027-01-13" });
    await wait(2_000);
    await show("visible");
    await wait(1_500);
    expect(box()?.disabled).toBe(false);
    expect(box()?.value).toBe("");
    expect(screen.getByRole("button", { name: "Submit" })).toBeTruthy();
  });
});

describe("looking isn't playing (H12)", () => {
  it("leaving locks the question on the phone, and nothing is sent; the next one is open", async () => {
    server = question(50);
    await open();
    // The keyboard opened by itself.
    expect(document.activeElement).toBe(box());
    await leave();
    expect(screen.getByText("Question forfeited")).toBeTruthy();
    expect(box()?.disabled).toBe(true);
    await reload();
    expect(box()?.disabled).toBe(true);
    server = reveal();
    await wait(1_500);
    expect(screen.queryByText("Wrong")).toBeNull();
    server = question(60, 5);
    await wait(1_500);
    expect(box()?.disabled).toBe(false);
    expect(sent).toEqual([]);
  });

  it("the answer says the question was forfeited", async () => {
    server = question(50);
    await open();
    await leave();
    server = reveal();
    await wait(1_500);
    expect(screen.getByText("Question forfeited")).toBeTruthy();
    expect(sent).toEqual([]);
  });

  it("the same for someone who tapped Join and never touched a question", async () => {
    server = before(inSeconds(5));
    await open();
    fireEvent.click(join()!);
    server = question(55, 1);
    await wait(2_000);
    await leave();
    expect(screen.getByText("Question forfeited")).toBeTruthy();
    expect(sent).toEqual([]);
  });

  it.each([
    ["a tap in the box", () => fireEvent.click(box()!)],
    ["a letter", () => fireEvent.change(box()!, { target: { value: "R" } })],
  ])("%s is playing: leaving forfeits, also after a reload", async (_, touch) => {
    server = question(58);
    await open();
    touch();
    await reload();
    await leave();
    expect(screen.getByText("Question forfeited")).toBeTruthy();
    expect(sent).toEqual(["__FORFEIT__"]);
  });

  it("and so is an answer, for every later question", async () => {
    server = question(50);
    await open();
    fireEvent.change(box()!, { target: { value: "Rome" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Submit" })); });
    server = question(50, 5);
    await wait(1_500);
    await reload();
    await leave();
    expect(sent).toEqual(["Rome", "__FORFEIT__"]);
  });
});

describe("the final screen", () => {
  const RANKED = [
    { rank: 1, userId: "u2", username: "Jess", pointsThisRound: 100, totalPoints: 300, roundPoints: {} },
    { rank: 2, userId: "u3", username: "Sam", pointsThisRound: 90, totalPoints: 280, roundPoints: {} },
    { rank: 3, userId: "u4", username: "Rosa", pointsThisRound: 80, totalPoints: 270, roundPoints: {} },
    { rank: 4, userId: "u5", username: "Lou", pointsThisRound: 70, totalPoints: 260, roundPoints: {} },
  ];
  const ended = (over: Json = {}) => roundBreak({ ...FINAL, leaderboard: RANKED, viewerRank: 4, viewerRoundByRound: [{ roundNumber: 1, category: "History", correctCount: 9, totalAnswered: 15, points: 90 }], ...over });

  it("says the server's place and points, and still does once the game is off", async () => {
    server = question(50);
    await open();
    server = ended();
    await wait(1_500);
    expect(screen.getByText("4th place")).toBeTruthy();
    expect(screen.getByText("90 points")).toBeTruthy();
    expect(screen.getByText("Rosa")).toBeTruthy();
    expect(screen.queryByText("Lou")).toBeNull();
    server = () => ({ isGameActive: false, activePhase: "mid_game_break", secondsRemaining: 0, totalRounds: 0, currentRound: null, nextSchedule: null });
    await wait(16_000);
    expect(screen.getByText("4th place")).toBeTruthy();
  });

  const OFF = () => ({ isGameActive: false, activePhase: "mid_game_break", secondsRemaining: 0, totalRounds: 0, currentRound: null, nextSchedule: null });

  it("reloaded in the final results: it stays once the game is off (C20)", async () => {
    server = ended();
    await open();
    expect(screen.getByText("4th place")).toBeTruthy();
    server = OFF;
    await wait(16_000);
    expect(screen.getByText("4th place")).toBeTruthy();
    expect(screen.getByText("90 points")).toBeTruthy();
  });

  it("someone who only watched goes back to the screen before a game", async () => {
    server = ended({ viewerRank: null, viewerRoundByRound: [] });
    await open();
    expect(screen.getByText("Winner")).toBeTruthy();
    server = OFF;
    await wait(16_000);
    expect(screen.getByText("No game scheduled")).toBeTruthy();
  });

  it("a phone that never heard how it ended says only that it did", async () => {
    server = question(50);
    await open();
    server = () => ({ isGameActive: false, activePhase: "mid_game_break", secondsRemaining: 0, totalRounds: 0, currentRound: null, nextSchedule: null });
    await wait(16_000);
    expect(screen.getByText("Game over")).toBeTruthy();
    expect(screen.queryByText(/points|place/)).toBeNull();
  });
});
