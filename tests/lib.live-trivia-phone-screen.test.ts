import { describe, expect, it } from "vitest";
import { selectLiveTriviaPhoneScreen, type LiveTriviaPhoneScreenInput } from "@/lib/liveTriviaPhoneScreen";

// One row for each line of the table in docs/live-trivia-phone-hierarchy-plan.md, "How it works today", and its edges.
const playing: LiveTriviaPhoneScreenInput = {
  hasJoined: true,
  hasPlayed: true,
  isGameActive: true,
  activePhase: "answering",
  isFinalResultsWindow: false,
};
const between: LiveTriviaPhoneScreenInput = { ...playing, isGameActive: false, activePhase: "mid_game_break" };

const ROWS: [string, LiveTriviaPhoneScreenInput, ReturnType<typeof selectLiveTriviaPhoneScreen>][] = [
  ["not joined, no game", { ...between, hasJoined: false, hasPlayed: false }, "join"],
  ["not joined, a question is on", { ...playing, hasJoined: false, hasPlayed: false }, "join"],
  ["not joined, final results", { ...playing, hasJoined: false, activePhase: "mid_game_break", isFinalResultsWindow: true }, "join"],
  ["joined, before the game", { ...between, hasPlayed: false }, "lobby"],
  ["joined, nothing known yet", { ...between, hasPlayed: false, activePhase: null }, "lobby"],
  ["the game is on but hasn't reached its first question", { ...playing, hasPlayed: false, activePhase: "pre_game" }, "lobby"],
  ["a question", playing, "question"],
  ["a question, just arrived", { ...playing, hasPlayed: false }, "question"],
  ["the answer", { ...playing, activePhase: "rest_warning" }, "answer"],
  ["a break", { ...playing, activePhase: "mid_game_break" }, "break"],
  ["final results", { ...playing, activePhase: "mid_game_break", isFinalResultsWindow: true }, "final"],
  ["the game is over", between, "final"],
  // Fault 1 of the plan: Phase 7 changes this row to "final".
  ["final results, opened after the last question", { ...playing, hasPlayed: false, activePhase: "mid_game_break", isFinalResultsWindow: true }, "break"],
];

describe("which screen the phone shows", () => {
  it.each(ROWS)("%s", (_name, input, screen) => {
    expect(selectLiveTriviaPhoneScreen(input)).toBe(screen);
  });
});
