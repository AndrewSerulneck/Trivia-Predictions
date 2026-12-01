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

/** A scheduled game night (§9). */
export const CROWD_SOURCED_NIGHT = {
  gamesPerTeam: 3,
  teamsMax: 12,
  /** No round starts later than this after the scheduled start. Three teams need five rounds. */
  windowMinutes: 90,
  opensBeforeMs: seconds(600),
  /** Between rounds: the standings are up. */
  breakMs: seconds(45),
  /** Once there are two teams, how long everyone else has to sit down. */
  settleMs: seconds(20),
  /** A player not heard from for this long isn't given a seat. Longer than "away": a trip to the bar isn't leaving. */
  seatWithinMs: seconds(180),
  /** A team owed a game that doesn't come back within this is played without. */
  noShowMs: seconds(120),
  /** A game nobody in it has been heard from for this long is closed from outside. */
  deadGameMs: seconds(120),
  overdueMinutes: 30,
} as const;
