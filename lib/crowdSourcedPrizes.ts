// Crowd Sourced Prizes (docs/crowd-sourced-plan.md §9, Phase 14). Pure and client-safe: who a finished game night pays.
// The night itself decides which teams won (lib/crowdSourced/nights/): nothing here adds up a score. The sweep maps a
// night's rows to these shapes and pays `winners` one by one through award_cycle_winner, with `maxWinners` as the quota.

import { CROWD_SOURCED_NIGHT, CROWD_SOURCED_RULES } from "@/lib/crowdSourced/rules";

export const CROWD_SOURCED_PRIZE_DEFINITION_ID = "crowd_sourced_challenge";

/** The most Prizes a partner can offer at one night: two full teams, level on everything. */
export const NIGHT_PRIZE_MAX_WINNERS = CROWD_SOURCED_RULES.teamMax * 2;
export const NIGHT_PRIZE_DEFAULT_WINNERS = CROWD_SOURCED_RULES.teamMax;
/**
 * A Crowd Sourced Prize always has a minimum (CR2.2, Andrew's choice (b), 2026-12-02): without one, one person with two
 * phones wins every week. Two a side at the least; 6 to start with. Only people who answered count.
 */
export const NIGHT_PRIZE_LEAST_MIN_PLAYERS = 4;
export const NIGHT_PRIZE_DEFAULT_MIN_PLAYERS = 6;

export const NIGHT_PRIZE_UNAVAILABLE_MESSAGE = "A Crowd Sourced prize needs a scheduled game night.";
export const NIGHT_PRIZE_ONE_NIGHT_MESSAGE = "Choose one game night for this prize.";
export const NIGHT_PRIZE_WINNERS_MESSAGE = `Choose from 1 to ${NIGHT_PRIZE_MAX_WINNERS} winners.`;
export const NIGHT_PRIZE_WIN_CONDITION_MESSAGE = "A Crowd Sourced prize goes to the winning team.";
export const NIGHT_PRIZE_MIN_PLAYERS_MESSAGE = `Minimum players must be a whole number from ${NIGHT_PRIZE_LEAST_MIN_PLAYERS} to 100.`;
export const NIGHT_PRIZE_UNDER_WAY_MESSAGE = "This game night has a prize and is being played. Try again when it's over.";
/** Said to the partner before they save. */
export const NIGHT_PRIZE_CONTENT_NOTE = "Some questions are risqué.";

export const isNightPrizeWinnerCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= NIGHT_PRIZE_MAX_WINNERS;

/** The terms the partner agreed to: "Everyone on the winning team gets this prize, up to 5 each Thursday night." */
export const describeNightPrizeTerms = ({ night, recurring, maxWinners, minPlayers }: {
  /** "Thursday", or a dated night's "Thu, Dec 10". */
  night: string | null;
  recurring: boolean;
  maxWinners: number;
  minPlayers: number | null;
}): string => {
  const when = night ? (recurring ? ` each ${night}` : ` on ${night}`) : "";
  const minimum = minPlayers ? ` At least ${minPlayers} players need to answer.` : "";
  return `Everyone on the winning team gets this prize, up to ${maxWinners}${when}.${minimum}`;
};

/** A team collects a Prize only if it played all its night's games (a late team didn't)... */
export const PRIZE_TEAM_GAMES = CROWD_SOURCED_NIGHT.gamesPerTeam;
/**
 * ...finished this many of them, and walked out of none (CR2.5, D88). A game its opponents left, or both teams left (the
 * Wi-Fi), isn't finished but costs it nothing: one walkout or one dropped game no longer leaves the bar without a winner.
 */
export const PRIZE_TEAM_FINISHED = 2;
/** Somebody on the team collects only if they answered in at least this many of its games. */
export const PRIZE_MEMBER_GAMES = 2;

/** What the sweep needs of a night's `result`. */
export type PrizeNight = {
  reason: string;
  /** The night's own table, as `NightResult.standings` stores it. */
  standings: readonly { team: string; place: number; games: number; finished: number; walkedOut?: number }[];
  /** How many different people answered in any of the night's games, extra ones and deleted accounts included. */
  players: number;
};

/** One of the night's players, as its members table has them. */
export type PrizeMember = {
  userId: string;
  team: string;
  /** The night's games they answered in at least once, of those that count for their team (an extra one doesn't). */
  answered: number;
  /** Hasn't left the night. */
  live: boolean;
  joinedAtMs: number;
};

export type PrizeDecision =
  | { kind: "paid"; winners: string[]; /** Eligible, but the partner's maximum was reached. */ unpaid: string[] }
  | { kind: "no_contest" }
  | { kind: "below_minimum"; players: number };

/** Answered in enough of the night, and didn't walk out on it: leaving is fine once their games are done. */
const isEligible = (member: PrizeMember): boolean =>
  member.answered >= PRIZE_MEMBER_GAMES && (member.live || member.answered >= PRIZE_TEAM_GAMES);

/** Played the whole night: all its games, enough of them to the end, and it left none. */
const qualifies = (row: PrizeNight["standings"][number]): boolean =>
  row.games >= PRIZE_TEAM_GAMES && row.finished >= PRIZE_TEAM_FINISHED && (row.walkedOut ?? 0) === 0;

const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Who a finished night pays: the best-placed teams that played the whole night, level teams together (CR2.5). A team that
 * can't collect (it came late, or walked out of a game) doesn't block the one below it; the night's own winners, on the
 * screens and Results, stay as they are. Below the partner's minimum (people who answered in any game) nobody wins. Most games
 * answered first, then the earliest seats (F21: sitting down early on another team reserves nothing); two winning teams
 * take turns, so when the prizes run out neither has had more than one extra. The order never depends on the rows'
 * order, so paying again pays the same people.
 */
export const decideNightPrize = (
  night: PrizeNight,
  members: readonly PrizeMember[],
  { maxWinners, minPlayers }: { maxWinners: number; minPlayers: number | null },
): PrizeDecision => {
  const able = night.standings.filter(qualifies);
  const best = Math.min(...able.map((row) => row.place));
  const teams = [...new Set(able.filter((row) => row.place === best).map((row) => row.team))].sort(order);
  if (night.reason !== "played" || teams.length === 0) return { kind: "no_contest" };

  const { players } = night;
  if (minPlayers !== null && !(players >= minPlayers)) return { kind: "below_minimum", players };

  const queues = teams.map((team) =>
    members
      .filter((member) => member.team === team && isEligible(member))
      .sort((a, b) => b.answered - a.answered || a.joinedAtMs - b.joinedAtMs || order(a.userId, b.userId))
      .map((member) => member.userId),
  );
  const longest = Math.max(...queues.map((queue) => queue.length));
  const inTurn = [...new Set(Array.from({ length: longest }, (_, i) => queues.flatMap((queue) => queue.slice(i, i + 1))).flat())];
  const quota = Number.isFinite(maxWinners) ? Math.max(0, Math.floor(maxWinners)) : 0;
  return { kind: "paid", winners: inTurn.slice(0, quota), unpaid: inTurn.slice(quota) };
};
