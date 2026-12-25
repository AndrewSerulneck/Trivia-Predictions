// Every number in Crowd Sourced lives here and nowhere else (docs/crowd-sourced-plan.md §5). The engine, the tutorial
// and the rules sheet all read it.
import type { Phase } from "@/lib/crowdSourced/types";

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
  teamNameMaxChars: 16,

  skipAfterTimeouts: 2,
  awayAfterMs: seconds(45),
  forfeitAfterMs: seconds(75),
  staleLobbyAfterMs: seconds(600),
  /**
   * A phase that could have ended this long ago had nobody there to move it on: the phones were all cut off, or all put
   * down. Short, because a cut-off of half a minute can use up most of a turn before the phase is overdue at all.
   */
  unattendedAfterMs: seconds(5),
  /** Once someone is back after that, how long the others have before they count as away. */
  returnGraceMs: seconds(20),
  /** A phase this overdue was walked away from, and the game is called off whoever comes back. */
  abandonAfterMs: seconds(120),
  /** How late an answer may reach the server. */
  submitGraceMs: 750,
  /** Where many may answer at once, how long the server takes to write down the ones that reached it in time. */
  collectGraceMs: 2500,

  ms: {
    boardIntro: seconds(4),
    tipOff: seconds(60),
    tipOffReveal: seconds(6),
    turn: seconds(60),
    turnResult: seconds(3),
    /** The turn result that hands the other team a Steal: both teams have a banner to read. */
    thirdMiss: seconds(5),
    swing: seconds(60),
    swingResult: seconds(6),
    boardReveal: seconds(20),
    halftime: seconds(20),
    /** The first one also explains Closing Time. */
    closingFirstIntro: seconds(6),
    closingIntro: seconds(4),
    closing: seconds(60),
    closingReveal: seconds(15),
    judging: seconds(6),
  },

  recentBoardDays: 60,
} as const;

/** How long after its clock runs out a phase may be ended. Phones ask by it and the engine answers by it. */
export const endGraceMs = (phase: Phase): number => {
  switch (phase) {
    case "tip_off":
    case "closing":
      return CROWD_SOURCED_RULES.collectGraceMs;
    case "turn":
    case "swing":
      return CROWD_SOURCED_RULES.submitGraceMs;
    default:
      return 0;
  }
};

export const CROWD_SOURCED_TEAMS = {
  regulars: { name: "Regulars" },
  walk_ins: { name: "Walk-Ins" },
} as const;

/** A scheduled game night (§9). */
export const CROWD_SOURCED_NIGHT = {
  gamesPerTeam: 3,
  teamsMax: 12,
  /**
   * The block the partner's calendar keeps for a night (D139): no other game can be scheduled at the bar in it. Not a
   * cut-off: a night plays until it's done (D138), and the Prize sweep looks at one still open 30 min after it.
   */
  windowMinutes: 180,
  /** A night still waiting for its second team this long after the scheduled start is called off (D138). */
  firstRoundWithinMinutes: 60,
  /** Between rounds, a night nobody in it has been heard from for this long is over: everyone has gone (D138). */
  quietEndMs: seconds(15 * 60),
  opensBeforeMs: seconds(600),
  /** Between rounds: the standings are up. */
  breakMs: seconds(45),
  /** Once there are two teams, how long everyone else has to sit down. */
  settleMs: seconds(20),
  /** A player not heard from for this long isn't given a seat. Longer than "away": a trip to the bar isn't leaving. */
  seatWithinMs: seconds(180),
  /** Between rounds, a team owed a game that is missing this long, counted from when somebody first saw it missing, ends the night. */
  noShowMs: seconds(120),
  /** A round due while a team owed a game has just gone quiet (seen within `seatWithinMs`) waits this long for it, once. */
  holdMs: seconds(30),
  /** A game nobody in it has been heard from for this long is closed from outside. */
  deadGameMs: seconds(120),
  overdueMinutes: 30,
} as const;

/** The bar's TV (Phase 15). It only looks: nothing here moves a game on. */
export const CROWD_SOURCED_TV = {
  /** A finished game keeps the screen this long for its result. So does a finished game night, for its standings. */
  finalMs: seconds(60),
  /** Of that, the winner has the screen to itself this long; then "Run it back?", or the rematch's lobby (TV plan D14). */
  celebrateMs: seconds(20),
  /** A game counts as being played while somebody in it was heard from this recently. The same as "away". */
  seenWithinMs: CROWD_SOURCED_RULES.awayAfterMs,
  /** The same for a game somebody picked for this TV: a short Wi-Fi drop doesn't lose it (docs/tv-channels-plan.md C15). */
  pickedSeenWithinMs: seconds(120),
  /** How often a TV asks while a game is on it. Phases last 3 s or more; the clock runs on the TV itself. */
  pollMs: seconds(2),
  /** On a result, between rounds of a night, or while a night waits. */
  slowPollMs: seconds(4),
  /** A safety poll while the TV's channel brings every change of a game (TV display plan D3). */
  channelPollMs: seconds(10),
} as const;
