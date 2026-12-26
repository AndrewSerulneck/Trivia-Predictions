// One page of the Game Results list (docs/partner-results-page-plan.md §5a): every competition's
// games, merged newest first. Prizes are not on the list (a game's screen reads its own), so no page
// is ever bounded by one.
//
// Pure: the sources are passed in (lib/results/ownerResults.ts wires the real adapters; tests pass
// fixtures), so the paging rules are tested on their own. A paging bug here would silently hide
// results, so the rules are deliberately few:
//
// 1. A page never splits a date. `before` (a venue-local date) is exclusive; the page holds EVERY
//    game dated in [nextBefore, before).
// 2. Every source that has older games bounds the page from below by the oldest date it returned
//    (older dates may be incomplete). An exhausted source bounds nothing. More than `limit` games in
//    all is trimmed back to `limit`, keeping the last date whole.
// 3. That bound is `nextBefore`; null when every source is exhausted and nothing was trimmed.

import type { ResultsAdapter, ResultsGameRow, ResultsTimelinePage } from "@/lib/results/types";

/** Games per page. */
export const RESULTS_PAGE_SIZE = 20;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A games source: an adapter already bound to the venue and the request time. */
export type ResultsGameSource = {
  id: string;
  listGames: (params: { before: string | null; limit: number; withFirstGameDate: boolean }) => ReturnType<ResultsAdapter["listGames"]>;
};

const isDate = (value: string | null | undefined): value is string =>
  typeof value === "string" && DATE_PATTERN.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`));

const byDateDesc = (a: ResultsGameRow, b: ResultsGameRow): number => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const maxDate = (a: string | null, b: string | null): string | null => (a === null ? b : b === null ? a : a > b ? a : b);

/**
 * The games of one request, merged: newest first, strictly before `before`, every date on or after
 * `completeFrom` complete across all sources. `completeFrom` null = every source is exhausted, so
 * nothing older exists.
 */
export const mergeGamePages = (
  pages: ReadonlyArray<{ games: readonly ResultsGameRow[]; exhausted: boolean }>,
  options: { before: string | null; limit: number },
): { games: ResultsGameRow[]; completeFrom: string | null } => {
  let completeFrom: string | null = null;
  const all: ResultsGameRow[] = [];
  for (const page of pages) {
    const games = page.games.filter((game) => isDate(game.date) && (options.before === null || game.date < options.before));
    all.push(...games);
    // A source with more games bounds the page at its oldest date. One with more but nothing to show
    // can't bound anything; treat it as exhausted rather than page forever.
    if (!page.exhausted && games.length > 0) {
      const oldest = games.reduce((min, game) => (game.date < min ? game.date : min), games[0].date);
      completeFrom = maxDate(completeFrom, oldest);
    }
  }
  // Stable sort: same-date games keep their source order.
  let games = [...all].sort(byDateDesc);
  if (completeFrom !== null) games = games.filter((game) => game.date >= (completeFrom as string));
  if (games.length > options.limit) {
    const cut = games[options.limit - 1].date;
    games = games.filter((game) => game.date >= cut);
    completeFrom = maxDate(completeFrom, cut);
  }
  return { games, completeFrom };
};

/** One page of games, newest first. */
export const buildResultsTimelinePage = async (params: {
  sources: readonly ResultsGameSource[];
  before: string | null;
  limit?: number;
}): Promise<ResultsTimelinePage> => {
  const limit = params.limit ?? RESULTS_PAGE_SIZE;
  const before = isDate(params.before) ? params.before : null;
  const firstPage = before === null;
  const pages = await Promise.all(params.sources.map((source) => source.listGames({ before, limit, withFirstGameDate: firstPage })));
  const { games, completeFrom } = mergeGamePages(pages, { before, limit });
  const page: ResultsTimelinePage = { games, nextBefore: completeFrom };
  if (!firstPage) return page;

  const firstGameDates = pages.map((source) => source.firstGameDate).filter((date): date is string => isDate(date));
  return {
    ...page,
    firstGameDate: firstGameDates.length > 0 ? firstGameDates.reduce((min, date) => (date < min ? date : min)) : null,
  };
};
