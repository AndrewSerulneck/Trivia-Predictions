// Crowd Sourced Prizes (docs/crowd-sourced-plan.md §9, Phase 14). Pure and client-safe: who a finished game night pays.
// The night itself decides which teams won (lib/crowdSourced/nights/): nothing here adds up a score. The sweep maps a
// night's rows to these shapes and pays `winners` one by one through award_cycle_winner, with `maxWinners` as the quota.

export const CROWD_SOURCED_PRIZE_DEFINITION_ID = "crowd_sourced_challenge";

/** A team wins a Prize only with this many games played to the end. A forfeit isn't one, so nobody can be handed a win. */
export const PRIZE_FINISHED_GAMES = 3;
/** Somebody who came late to the winning team collects only if they had a seat in at least this many of its games. */
export const PRIZE_MEMBER_GAMES = 2;

/** What the sweep needs of a night's `result`. */
export type PrizeNight = {
  reason: string;
  /** Team ids. More than one only when level on points and on Closing Time. */
  winners: readonly string[];
  standings: readonly { team: string; finished: number }[];
};

/** One of the night's players, as its members table has them. */
export type PrizeMember = {
  userId: string;
  team: string;
  /** The night's games they had a seat in, of those that count for their team (an extra one doesn't). */
  games: number;
  /** Hasn't left the night. */
  live: boolean;
  joinedAtMs: number;
};

export type PrizeDecision =
  | { kind: "paid"; winners: string[]; /** Eligible, but the partner's maximum was reached. */ unpaid: string[] }
  | { kind: "no_contest" }
  | { kind: "below_minimum"; players: number };

/** Played enough of the night, and didn't walk out on it: leaving is fine once their games are done. */
const isEligible = (member: PrizeMember): boolean =>
  member.games >= PRIZE_MEMBER_GAMES && (member.live || member.games >= PRIZE_FINISHED_GAMES);

const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Who a finished night pays. Below the partner's minimum (people who had a seat in any game) nobody wins. Earliest seats
 * first; two winning teams take turns, so when the prizes run out neither has had more than one extra. The order never
 * depends on the rows' order, so paying again pays the same people.
 */
export const decideNightPrize = (
  night: PrizeNight,
  members: readonly PrizeMember[],
  { maxWinners, minPlayers }: { maxWinners: number; minPlayers: number | null },
): PrizeDecision => {
  const finished = (team: string): number => night.standings.find((standing) => standing.team === team)?.finished ?? 0;
  const teams = [...new Set(night.winners)].filter((team) => finished(team) >= PRIZE_FINISHED_GAMES).sort(order);
  if (night.reason !== "played" || teams.length === 0) return { kind: "no_contest" };

  const players = new Set(members.filter((member) => member.games > 0).map((member) => member.userId)).size;
  if (minPlayers !== null && players < minPlayers) return { kind: "below_minimum", players };

  const queues = teams.map((team) =>
    members
      .filter((member) => member.team === team && isEligible(member))
      .sort((a, b) => a.joinedAtMs - b.joinedAtMs || order(a.userId, b.userId))
      .map((member) => member.userId),
  );
  const longest = Math.max(...queues.map((queue) => queue.length));
  const inTurn = [...new Set(Array.from({ length: longest }, (_, i) => queues.flatMap((queue) => queue.slice(i, i + 1))).flat())];
  const quota = Number.isFinite(maxWinners) ? Math.max(0, Math.floor(maxWinners)) : 0;
  return { kind: "paid", winners: inTurn.slice(0, quota), unpaid: inTurn.slice(quota) };
};
