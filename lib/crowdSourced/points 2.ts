// What a finished game pays (docs/crowd-sourced-plan.md D18). Pure, so on-screen copy can quote the same numbers. The
// money moves only inside pay_crowd_sourced_points (20261130210400_crowd_sourced_points.sql), which repeats these numbers;
// tests/crowd-sourced-server-contract.test.ts pins them equal. Nothing else may add a Crowd Sourced point.

export const CROWD_SOURCED_POINTS = {
  /** Both teams get it on a tie. */
  win: 20,
  /** For playing to the end and losing. */
  finish: 5,
  /** Paid games per player per day, on the clock of the bar they played at. */
  paidGamesPerDay: 3,
} as const;

/**
 * Why a player got what they got. `left`: gone before the end. `no_round`: the other team left before a round was played
 * out. `daily_limit`: already paid for that day's games. `same_opponents`: already paid that day for playing these people.
 */
export type AwardReason = "win" | "finish" | "left" | "no_round" | "daily_limit" | "same_opponents";

/** One player's result. Sent to that player only. */
export interface Award {
  points: number;
  reason: AwardReason;
}

const NOT_PAID: Partial<Record<AwardReason, string>> = {
  daily_limit: "Daily limit reached",
  same_opponents: "Played them today",
};

/** The finish screen's "Your points". Null: nothing to say. */
export const awardWords = ({ points, reason }: Award): string | null => (points > 0 ? `+${points} points` : (NOT_PAID[reason] ?? null));
