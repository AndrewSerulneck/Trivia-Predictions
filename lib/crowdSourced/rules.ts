// Every number in Crowd Sourced lives here and nowhere else (docs/crowd-sourced-plan.md §5). The engine, the tutorial
// and the rules sheet all read it.
const seconds = (n: number): number => n * 1000;

export const CROWD_SOURCED_RULES = {
  teamMin: 1,
  teamMax: 5,

  boardsPerGame: 5,
  boardMultipliers: [1, 1, 2, 2, 3],
  halftimeAfterBoard: 3,
  closingQuestions: 3,
  closingMultiplier: 2,

  answersMin: 4,
  answersMax: 7,
  crowdSize: 100,

  missesPerBoard: 3,
  tipOffPairs: 2,
  duplicateRetries: 2,
  /** A "no" decided while the AI judge was unavailable gives one retry, with at least this much clock. */
  freeRetryMinMs: seconds(10),
  suggestionsPerTurn: 3,
  answerMaxChars: 60,

  skipAfterTimeouts: 2,
  awayAfterMs: seconds(45),
  forfeitAfterMs: seconds(45),
  staleLobbyAfterMs: seconds(600),
  submitGraceMs: 750,

  ms: {
    boardIntro: seconds(4),
    tipOff: seconds(20),
    tipOffReveal: seconds(4),
    turn: seconds(30),
    turnResult: seconds(3),
    swing: seconds(30),
    swingResult: seconds(4),
    boardReveal: seconds(6),
    halftime: seconds(20),
    closingIntro: seconds(4),
    closing: seconds(20),
    closingReveal: seconds(6),
    judging: seconds(6),
  },

  recentBoardDays: 60,
} as const;

export const CROWD_SOURCED_TEAMS = {
  regulars: { name: "Regulars" },
  walk_ins: { name: "Walk-Ins" },
} as const;
