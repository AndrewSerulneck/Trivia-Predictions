// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POP_UP } from "@/lib/liveTriviaBreak";

// The round break on the real page, with a made-up server (docs/live-trivia-phone-hierarchy-plan.md, Phase 5).

const { triggerAnimation, haptic } = vi.hoisted(() => ({ triggerAnimation: vi.fn(), haptic: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/trivia/live", useSearchParams: () => new URLSearchParams("venueId=v1"),
}));
vi.mock("@/lib/hooks/useScheduleUpdatedBroadcast", () => ({ useScheduleUpdatedFlash: () => false }));
vi.mock("@/components/animations/AnimationTriggerProvider", () => ({ useAnimationTrigger: () => ({ triggerAnimation }) }));
vi.mock("@/lib/haptics", () => ({ haptic }));

const { default: LiveTriviaPage } = await import("@/app/trivia/live/page");

type Json = Record<string, unknown>;
/** The game, `seconds` before this phase of it ends. It runs down by itself. */
const phase = (seconds: number, state: Json) => {
  const end = Date.now() + seconds * 1000;
  return () => ({ ...state, secondsRemaining: Math.max(0, Math.ceil((end - Date.now()) / 1000)) });
};
const GAME: Json = { isGameActive: true, scheduleId: "s1", occurrenceDate: "2027-01-12", totalRounds: 3, currentRound: 1, viewerResult: null, revealedAnswer: null, activeQuestion: null, isFinalResultsWindow: false, intermissionAdDelaySeconds: 300 };
const PLAYERS = Array.from({ length: 10 }, (_, i) => ({ rank: i + 1, userId: `u${i + 1}`, username: `Player${i + 1}`, pointsThisRound: 100 - i * 10, totalPoints: 100 - i * 10, roundPoints: { 1: 100 - i * 10 } }));
const roundBreak = (seconds: number, over: Json = {}) =>
  phase(seconds, { ...GAME, activePhase: "mid_game_break", currentQuestionIndex: null, upcomingRoundNumber: 2, upcomingRoundCategory: "Sports", leaderboard: PLAYERS, viewerRank: 1, ...over });
const question = (seconds = 50, over: Json = {}) =>
  phase(seconds, { ...GAME, activePhase: "answering", currentQuestionIndex: 4, activeQuestion: { questionId: "q4", question: "Question number 4?", options: [] }, ...over });
const lastAnswer = () => question(10, { activePhase: "rest_warning", currentQuestionIndex: 15, revealedAnswer: "Paris" });

let server: () => Json;
let isOnline: boolean;
let adRequests: number[];
let adArrives: Promise<void>;

MotionGlobalConfig.skipAnimations = true;
const realTimeout = globalThis.setTimeout;
/** Lets one screen leave before the next comes in: that is drawn on the real clock. */
const settle = () => act(async () => { await new Promise((done) => realTimeout(done, 40)); });
const wait = async (ms: number) => {
  // In steps: React draws only when each `act` ends.
  for (let gone = 0; gone < ms; gone += 250) await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(250, ms - gone)); });
  await settle();
};
const start = async () => {
  render(createElement(LiveTriviaPage));
  await wait(50);
  const join = screen.queryAllByRole("button", { name: "Join Live Trivia!" })[0];
  if (join) fireEvent.click(join);
  await settle();
};
const countdown = () => screen.getByRole("timer").textContent;
const popUp = () => screen.queryByText(POP_UP);
const ad = () => screen.queryByAltText("Local Brewing");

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
  haptic.mockClear();
  isOnline = true;
  adRequests = [];
  adArrives = Promise.resolve();
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (String(url).includes("/live/state")) {
      if (!isOnline) throw new Error("offline");
      return { json: async () => ({ ok: true, state: server() }) };
    }
    if (!String(url).includes("popup-on-entry")) return { json: async () => ({ ok: true, ad: null }) };
    adRequests.push(Date.now());
    await adArrives;
    return { json: async () => ({ ok: true, ad: { id: "a1", imageUrl: "/a.jpg", clickUrl: "#", altText: "Local Brewing", advertiserName: "Local Brewing" } }) };
  }));
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "wakeLock");
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the countdown", () => {
  it("goes on without an answer from the server", async () => {
    server = roundBreak(312);
    await start();
    expect(countdown()).toBe("5:12");
    expect(screen.getByText("Back by", { exact: false }).textContent).toMatch(/^Back by \d+:05 [AP]M$/);
    isOnline = false;
    await wait(5_000);
    expect(countdown()).toBe("5:07");
  });

  it("says nothing of a next round in the final results", async () => {
    server = roundBreak(300, { currentRound: 3, isFinalResultsWindow: true, upcomingRoundNumber: null, upcomingRoundCategory: null });
    await start();
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.getByText("Player1")).toBeTruthy();
  });

  it("the last 10 seconds end in Go!, and the question takes over", async () => {
    server = roundBreak(12);
    await start();
    await wait(4_000);
    expect(screen.getByText("8", { selector: "p" })).toBeTruthy();
    await wait(8_000);
    expect(screen.getByText("Go!")).toBeTruthy();
    server = question();
    await wait(1_500);
    expect(screen.queryByText("Go!")).toBeNull();
    expect(screen.getByPlaceholderText("Type your answer")).toBeTruthy();
  });
});

describe("the leaderboard", () => {
  it("marks the player's own row", async () => {
    server = roundBreak(312);
    await start();
    expect(document.querySelector("[data-viewer-row]")?.textContent).toContain("Player1");
    expect(document.querySelectorAll("tbody tr")).toHaveLength(10);
  });

  it("adds a last row for a player who isn't on it", async () => {
    server = roundBreak(312, { viewerRank: 14, leaderboard: PLAYERS.map((player) => ({ ...player, userId: `x${player.userId}` })) });
    await start();
    const rows = [...document.querySelectorAll("tbody tr")];
    expect(rows).toHaveLength(11);
    expect(rows[10].textContent).toBe("14Andrew");
    expect(document.querySelectorAll("[data-viewer-row]")).toHaveLength(1);
  });
});

describe("the buzz", () => {
  it("comes at 1:00 and 0:10, once each", async () => {
    server = roundBreak(63);
    await start();
    await wait(2_000);
    expect(haptic).toHaveBeenCalledTimes(0);
    await wait(2_000);
    expect(haptic).toHaveBeenCalledTimes(1);
    await wait(46_000);
    expect(haptic).toHaveBeenCalledTimes(1);
    await wait(4_000);
    expect(haptic).toHaveBeenCalledTimes(2);
    await wait(9_000);
    expect(haptic.mock.calls).toEqual([["warning"], ["warning"]]);
  });

  it("after a reload at 0:40, only at 0:10", async () => {
    server = roundBreak(40);
    await start();
    await wait(28_000);
    expect(haptic).toHaveBeenCalledTimes(0);
    await wait(3_000);
    expect(haptic).toHaveBeenCalledTimes(1);
  });

  it("never comes in the final results", async () => {
    server = roundBreak(62, { currentRound: 3, isFinalResultsWindow: true, upcomingRoundNumber: null });
    await start();
    await wait(62_000);
    expect(haptic).not.toHaveBeenCalled();
  });
});

describe("the pop-up", () => {
  it("follows Round over and Up next, and leaves after 6 seconds", async () => {
    server = lastAnswer();
    await start();
    server = roundBreak(525);
    await wait(1_000);
    expect(triggerAnimation).toHaveBeenCalledWith("LIVE_TRIVIA_ROUND_BREAK", { roundNumber: 1, nextRoundNumber: 2, categoryName: "Sports" });
    await wait(4_500);
    expect(popUp()).toBeNull();
    await wait(2_500);
    expect(popUp()).toBeTruthy();
    await wait(6_500);
    expect(popUp()).toBeNull();
    await wait(60_000);
    expect(popUp()).toBeNull();
  });

  it("goes with a tap, and isn't there after a reload", async () => {
    server = roundBreak(400);
    await start();
    await wait(1_500);
    fireEvent.click(popUp()!);
    await settle();
    expect(popUp()).toBeNull();
    cleanup();
    await start();
    await wait(3_000);
    expect(popUp()).toBeNull();
  });

  it("comes again in the next break", async () => {
    server = roundBreak(400);
    await start();
    await wait(1_500);
    expect(popUp()).toBeTruthy();
    server = question();
    await wait(1_500);
    expect(popUp()).toBeNull();
    server = roundBreak(500, { currentRound: 2, upcomingRoundNumber: 3 });
    await wait(7_500);
    expect(popUp()).toBeTruthy();
  });

  it.each([
    ["under 3 minutes", () => roundBreak(180)],
    ["in the final results", () => roundBreak(300, { currentRound: 3, isFinalResultsWindow: true, upcomingRoundNumber: null })],
  ])("never comes %s", async (_, state) => {
    server = state();
    await start();
    for (let i = 0; i < 4; i += 1) {
      await wait(1_000);
      expect(popUp()).toBeNull();
    }
  });
});

describe("the sponsor ad", () => {
  it("waits for the pop-up, then shows once", async () => {
    server = roundBreak(400, { intermissionAdDelaySeconds: 2 });
    await start();
    for (let i = 0; i < 6; i += 1) {
      await wait(1_000);
      expect(Boolean(popUp()) && Boolean(ad())).toBe(false);
    }
    expect(adRequests).toHaveLength(0);
    await wait(2_000);
    expect(popUp()).toBeNull();
    expect(ad()).toBeTruthy();
    // The countdown is still there.
    expect(countdown()).toBe("6:32");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await wait(30_000);
    expect(ad()).toBeNull();
    expect(adRequests).toHaveLength(1);
  });

  it("comes at the bar's own time when the pop-up is over", async () => {
    server = roundBreak(400, { intermissionAdDelaySeconds: 20 });
    await start();
    const began = Date.now();
    await wait(25_000);
    expect(adRequests).toHaveLength(1);
    expect(Math.round((adRequests[0] - began) / 1000)).toBe(20);
  });

  it("is gone when the question starts", async () => {
    server = roundBreak(100, { intermissionAdDelaySeconds: 0 });
    await start();
    await wait(2_000);
    expect(ad()).toBeTruthy();
    server = question();
    await wait(1_500);
    expect(ad()).toBeNull();
    server = roundBreak(100, { currentRound: 2, upcomingRoundNumber: 3, intermissionAdDelaySeconds: 300 });
    await wait(1_500);
    expect(ad()).toBeNull();
  });

  it("is dropped when it arrives after the break", async () => {
    let arrive = () => {};
    adArrives = new Promise((done) => (arrive = done));
    server = roundBreak(100, { intermissionAdDelaySeconds: 0 });
    await start();
    await wait(2_000);
    expect(adRequests).toHaveLength(1);
    server = question();
    await wait(1_500);
    await act(async () => arrive());
    await wait(500);
    expect(ad()).toBeNull();
  });

  it("from before the game, arriving during a question, doesn't come back in the break", async () => {
    let arrive = () => {};
    adArrives = new Promise((done) => (arrive = done));
    const startTime = new Date(Date.now() + 600_000).toISOString();
    server = () => ({ isGameActive: false, activePhase: "mid_game_break", secondsRemaining: 600, totalRounds: 0, currentRound: null, nextSchedule: { id: "s1", title: "T", timezone: "America/New_York", startTime, numRounds: 3 } });
    await start();
    await wait(1_000);
    expect(adRequests).toHaveLength(1);
    server = question();
    await wait(16_000);
    expect(screen.getByPlaceholderText("Type your answer")).toBeTruthy();
    await act(async () => arrive());
    await wait(500);
    server = roundBreak(100);
    await wait(2_000);
    expect(countdown()).toBeTruthy();
    expect(ad()).toBeNull();
  });

  it("isn't asked for in the final results", async () => {
    server = roundBreak(300, { currentRound: 3, isFinalResultsWindow: true, upcomingRoundNumber: null, intermissionAdDelaySeconds: 0 });
    await start();
    await wait(5_000);
    expect(adRequests).toHaveLength(0);
  });
});

describe("the phone stays awake", () => {
  const install = () => {
    const release = vi.fn(async () => undefined);
    const request = vi.fn(async () => ({ release }));
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
    return { request, release };
  };

  it("for the whole game, and not on the final results", async () => {
    const { request, release } = install();
    server = question();
    await start();
    await wait(1_000);
    // Join's own, given back at once, and the one that is kept.
    expect(request).toHaveBeenCalledTimes(2);
    expect(release).toHaveBeenCalledTimes(1);
    server = roundBreak(300);
    await wait(1_500);
    fireEvent.click(document.body);
    expect(request).toHaveBeenCalledTimes(2);
    expect(release).toHaveBeenCalledTimes(1);
    server = roundBreak(300, { currentRound: 3, isFinalResultsWindow: true, upcomingRoundNumber: null });
    await wait(1_500);
    expect(release).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("asks again at the next tap when the phone said no", async () => {
    const { request } = install();
    request.mockRejectedValue(new Error("denied"));
    server = roundBreak(300);
    await start();
    await wait(1_000);
    const denied = request.mock.calls.length;
    await wait(3_000);
    expect(request).toHaveBeenCalledTimes(denied);
    fireEvent.click(document.body);
    expect(request).toHaveBeenCalledTimes(denied + 1);
  });

  it("not before the game", async () => {
    const { request, release } = install();
    const startTime = new Date(Date.now() + 600_000).toISOString();
    server = () => ({ isGameActive: false, activePhase: "mid_game_break", secondsRemaining: 600, totalRounds: 0, currentRound: null, nextSchedule: { id: "s1", title: "T", timezone: "America/New_York", startTime, numRounds: 3, lobbyAdEnabled: false } });
    await start();
    await wait(2_000);
    // Join asks while it is being tapped, and gives it back.
    expect(request).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledTimes(1);
  });
});
