import { describe, expect, it } from "vitest";
import {
  arrivesLate, liveTriviaDay, lateWords, selectLiveTriviaPhoneScreen, type LiveTriviaPhoneScreen, type LiveTriviaPhoneScreenInput,
} from "@/lib/liveTriviaPhoneScreen";

// One row for each line of the table in docs/live-trivia-phone-hierarchy-plan.md, "How it works today", Phase 6's table, and their edges.
const playing: LiveTriviaPhoneScreenInput = {
  hasPlayed: true, isGameActive: true, activePhase: "answering", isFinalResultsWindow: false, arrival: "in", nextGame: "none", hasJoined: false,
};
const between: LiveTriviaPhoneScreenInput = { ...playing, hasPlayed: false, isGameActive: false, activePhase: "mid_game_break", arrival: "unknown" };
const finalResults = { activePhase: "mid_game_break", isFinalResultsWindow: true } as const;

const ROWS: [string, LiveTriviaPhoneScreenInput, LiveTriviaPhoneScreen][] = [
  ["nothing scheduled", between, "none"],
  ["a game another day", { ...between, nextGame: "later" }, "later"],
  ["a game another day, though they tapped Join for it", { ...between, nextGame: "later", hasJoined: true }, "later"],
  ["a game today", { ...between, nextGame: "today" }, "join"],
  ["a game today, joined", { ...between, nextGame: "today", hasJoined: true }, "joined"],
  ["a game is on, and it isn't known yet how they arrive", { ...playing, hasPlayed: false, arrival: "unknown" }, "loading"],
  ["a question", playing, "question"],
  ["a question, just arrived", { ...playing, hasPlayed: false }, "question"],
  ["a question, arrived too late for it", { ...playing, hasPlayed: false, arrival: "late" }, "late"],
  ["the answer", { ...playing, activePhase: "rest_warning" }, "answer"],
  ["the answer, just arrived", { ...playing, hasPlayed: false, activePhase: "rest_warning" }, "answer"],
  ["a break", { ...playing, activePhase: "mid_game_break" }, "break"],
  ["a break, just arrived", { ...playing, hasPlayed: false, activePhase: "mid_game_break" }, "break"],
  ["final results", { ...playing, ...finalResults }, "final"],
  ["the game is over", { ...between, hasPlayed: true }, "final"],
  ["the game is over, and there is another one tonight", { ...between, hasPlayed: true, nextGame: "today" }, "final"],
  // Fault 1 of the plan: Phase 7 changes this row to "final".
  ["final results, opened after the last question", { ...playing, ...finalResults, hasPlayed: false }, "break"],
];

describe("which screen the phone shows", () => {
  it.each(ROWS)("%s", (_name, input, screen) => {
    expect(selectLiveTriviaPhoneScreen(input)).toBe(screen);
  });
});

describe("arriving in the middle (H17, H19)", () => {
  const arrive = (secondsRemaining: number, over: Partial<Parameters<typeof arrivesLate>[0]> = {}) =>
    arrivesLate({ isInGame: false, activePhase: "answering", secondsRemaining, ...over });
  it("45 seconds or more left: straight in. Less: they wait", () => {
    expect([60, 46, 45, 44, 5].map((seconds) => arrive(seconds))).toEqual([false, false, false, true, true]);
  });
  it("a player already in the game never waits", () => {
    expect(arrive(5, { isInGame: true })).toBe(false);
  });
  it("nor does anyone in an answer or a break", () => {
    expect([arrive(5, { activePhase: "rest_warning" }), arrive(5, { activePhase: "mid_game_break" })]).toEqual([false, false]);
  });
  it.each([
    [4, 1, "Question 4 has already started. You'll play from question 5."],
    [14, 3, "Question 14 has already started. You'll play from question 15."],
    [15, 1, "Question 15 has already started. You'll play from round 2."],
    [15, 3, "This is the last question. Results are next."],
  ])("question %i of round %i of 3", (questionIndex, roundNumber, words) => {
    expect(lateWords({ questionIndex, roundNumber, totalRounds: 3 })).toBe(words);
  });
});

describe("the next game's day", () => {
  /** In this computer's own zone, as the phone reads it. */
  const at = (day: number, hour: number, minute = 0) => new Date(2027, 0, day, hour, minute);
  const day = (now: Date, start: Date, recurringDays: string[] = []) =>
    liveTriviaDay({ startTime: start.toISOString(), recurringDays }, (start.getTime() - now.getTime()) / 1000);
  it("today, until the server says it's on", () => {
    expect(day(at(12, 9), at(12, 20))).toEqual({ isToday: true, line: "Tonight · 8:00 PM" });
    expect(day(at(12, 20), at(12, 20)).isToday).toBe(true);
    expect(day(at(12, 20, 1), at(12, 20)).isToday).toBe(true);
  });
  it("another day, until midnight", () => {
    expect(day(at(12, 9), at(15, 20))).toEqual({ isToday: false, line: "Friday · 8:00 PM" });
    expect(day(at(12, 9), at(14, 20), ["thu"])).toEqual({ isToday: false, line: "Every Thursday · 8:00 PM" });
    expect(day(at(13, 23, 59), at(14, 20), ["thu"]).isToday).toBe(false);
    expect(day(at(14, 0), at(14, 20), ["thu"]).isToday).toBe(true);
  });
});
