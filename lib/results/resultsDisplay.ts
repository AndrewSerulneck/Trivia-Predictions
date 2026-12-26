// Game Results' pure display rules (docs/partner-results-page-plan.md §4): the games grouped under
// month headings, plus the wording of dates, winners and scores.
//
// Pure and client-safe. components/owner/results/ renders what this returns and never names a
// competition: labels and units come from lib/results/competitions.ts.

import { placeOrdinal } from "@/lib/rankedPlaceRewards";
import { MONTH_NAMES } from "@/lib/ownerHistoryDisplay";
import type { ResultsGameRow, ResultsRewardItem, ResultsRewardWinner } from "@/lib/results/types";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type ResultsListRow = {
  game: ResultsGameRow;
  /** Another game shares the date, so the row also says when it started. */
  sharesDate: boolean;
};

export type ResultsMonth = { key: string; label: string; rows: ResultsListRow[] };

const startMs = (game: ResultsGameRow): number => Date.parse(game.startsAt ?? "") || 0;

/**
 * The loaded games under month headings, newest first (by date, then start time). A month of
 * `currentYear` is just its name; an older one says its year. A page never splits a date, so
 * `sharesDate` is right as soon as a game is shown.
 */
export const groupResultsMonths = (games: ReadonlyArray<ResultsGameRow>, currentYear: number): ResultsMonth[] => {
  const sorted = games
    .filter((game) => DATE_PATTERN.test(game.date))
    .sort((a, b) => b.date.localeCompare(a.date) || startMs(b) - startMs(a));
  const perDate = new Map<string, number>();
  for (const game of sorted) perDate.set(game.date, (perDate.get(game.date) ?? 0) + 1);

  const months: ResultsMonth[] = [];
  for (const game of sorted) {
    const key = game.date.slice(0, 7);
    let month = months[months.length - 1];
    if (month?.key !== key) {
      const [year, number] = key.split("-").map(Number);
      const name = MONTH_NAMES[number - 1];
      month = { key, label: year === currentYear ? name : `${name} ${year}`, rows: [] };
      months.push(month);
    }
    month.rows.push({ game, sharesDate: (perDate.get(game.date) ?? 0) > 1 });
  }
  return months;
};

/** "Fri 18": the row's date, under its month heading. Never shifted by a timezone. */
export const resultsDayLabel = (date: string): string => {
  if (!DATE_PATTERN.test(date)) return date;
  const [year, month, day] = date.split("-").map(Number);
  return `${WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]} ${day}`;
};

/** "7:00 PM" in the venue's zone; null when the start or the zone is unknown. */
export const resultsTimeLabel = (startsAt: string | null, timeZone: string | null): string | null => {
  const ms = Date.parse(startsAt ?? "");
  if (!Number.isFinite(ms) || !timeZone) return null;
  try {
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(new Date(ms));
  } catch {
    return null;
  }
};

/**
 * A prize's title on a game: its name — or, when the same prize appears more than once among `items`
 * (a prize paid at several moments of one game), its cycle label first so it stays visible on a phone:
 * "Halftime · Super Bowl Squares Challenge". `compact` (a line on the game's own card, where the game is
 * already the heading and the winner shares the line) drops the name: "Halftime". Generic: it never
 * asks which competition it is.
 */
export const rewardTitleAt = (
  reward: Pick<ResultsRewardItem, "rewardId" | "name" | "cycleLabel">,
  items: ReadonlyArray<Pick<ResultsRewardItem, "rewardId">>,
  options: { compact?: boolean } = {},
): string => {
  if (items.filter((item) => item.rewardId === reward.rewardId).length <= 1) return reward.name;
  return options.compact ? reward.cycleLabel : `${reward.cycleLabel} · ${reward.name}`;
};

/** "1,240 pts": a score with the competition's unit. */
export const scoreLabel = (score: number, unit: string): string => `${score.toLocaleString("en-US")} ${unit}`.trim();

/** "bobby_t", "Deleted player"; a place first for a places reward: "1st bobby_t". */
export const rewardWinnerInline = (winner: Pick<ResultsRewardWinner, "place" | "username">): string => {
  const name = winner.username ?? "Deleted player";
  return winner.place ? `${placeOrdinal(winner.place)} ${name}` : name;
};

/** "1st bobby_t · 2nd kate99", or the reason nobody won, or "No winner". */
export const rewardWinnersLine = (reward: Pick<ResultsRewardItem, "winners" | "note">, max = 3): string => {
  if (reward.winners.length === 0) return reward.note ?? "No winner";
  const shown = reward.winners.slice(0, max).map(rewardWinnerInline);
  const more = reward.winners.length - shown.length;
  return `${shown.join(" · ")}${more > 0 ? ` & ${more} more` : ""}`;
};

/** The standings search: case-insensitive "contains" on the name the partner reads. */
export const matchesPlayerSearch = (username: string | null, query: string): boolean => {
  const needle = query.trim().toLowerCase();
  if (needle === "") return true;
  return (username ?? "Deleted player").toLowerCase().includes(needle);
};
