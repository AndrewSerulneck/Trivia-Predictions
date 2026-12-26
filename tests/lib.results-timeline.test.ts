import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/results/rewardPlacement";
import { buildResultsTimelinePage, mergeGamePages, type ResultsGameSource } from "@/lib/results/timeline";
import type { ResultsGameRow, ResultsTimelinePage } from "@/lib/results/types";

// docs/partner-results-page-plan.md §5a: the page merge. A paging bug here would silently hide
// results, so besides the single rules, the scenarios are walked page by page to "Show more" no
// longer offered, and must show every game exactly once, newest first, with no page splitting a date.

const TODAY = "2026-10-16";

const game = (competitionId: string, date: string, n = 0): ResultsGameRow => ({
  competitionId,
  gameKey: `${competitionId}-${date}-${n}`,
  date,
  startsAt: null,
  title: competitionId,
  playerCount: 3,
  inProgress: false,
  winners: ["a"],
  topScore: 10,
});

/** A source over a fixed list, paged like the live_trivia_occurrence_summaries RPC (whole dates). */
const fixtureSource = (id: string, all: ResultsGameRow[], firstGameDate?: string): ResultsGameSource & { calls: number } => {
  const sorted = [...all].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const source = {
    id,
    calls: 0,
    listGames: async ({ before, limit, withFirstGameDate }: { before: string | null; limit: number; withFirstGameDate: boolean }) => {
      source.calls += 1;
      const older = sorted.filter((row) => before === null || row.date < before);
      const cut = older[limit - 1]?.date;
      const games = cut === undefined ? older : older.filter((row) => row.date >= cut);
      const page = { games, exhausted: games.length < limit };
      return withFirstGameDate ? { ...page, firstGameDate: firstGameDate ?? null } : page;
    },
  };
  return source;
};

/** Walk every page; assert the invariants; return what was shown. */
const walk = async (sources: ResultsGameSource[], limit = 5) => {
  const pages: ResultsTimelinePage[] = [];
  let before: string | null = null;
  for (let i = 0; i < 200; i += 1) {
    const page: ResultsTimelinePage = await buildResultsTimelinePage({ sources, before, limit });
    pages.push(page);
    for (const row of page.games) {
      // Every game is inside the page's range [nextBefore, before).
      if (before !== null) expect(row.date < before).toBe(true);
      if (page.nextBefore !== null) expect(row.date >= page.nextBefore).toBe(true);
    }
    if (page.nextBefore === null) break;
    if (before !== null) expect(page.nextBefore < before).toBe(true);
    before = page.nextBefore;
  }
  // Every game exactly once, and no date split across two pages.
  const pageOfDate = new Map<string, number>();
  pages.forEach((page, index) => {
    for (const row of page.games) {
      expect(pageOfDate.get(row.date) ?? index).toBe(index);
      pageOfDate.set(row.date, index);
    }
  });
  return { pages, games: pages.flatMap((page) => page.games) };
};

const keys = (rows: ResultsGameRow[]) => rows.map((row) => row.gameKey).sort();
const datesDesc = (rows: ResultsGameRow[]) => rows.every((row, i) => i === 0 || rows[i - 1].date >= row.date);

describe("mergeGamePages", () => {
  it("keeps only dates every unfinished source has fully returned", () => {
    const merged = mergeGamePages(
      [
        { games: [game("a", "2026-10-10"), game("a", "2026-10-01")], exhausted: false },
        { games: [game("b", "2026-10-12"), game("b", "2026-10-05")], exhausted: false },
      ],
      { before: null, limit: 20 },
    );
    // Source b may have games between Oct 1 and Oct 5 it hasn't returned yet.
    expect(merged.completeFrom).toBe("2026-10-05");
    expect(merged.games.map((row) => row.date)).toEqual(["2026-10-12", "2026-10-10", "2026-10-05"]);
  });

  it("lets an exhausted source bound nothing", () => {
    const merged = mergeGamePages(
      [
        { games: [game("a", "2026-10-10")], exhausted: true },
        { games: [game("b", "2026-09-01")], exhausted: true },
      ],
      { before: null, limit: 20 },
    );
    expect(merged.completeFrom).toBeNull();
    expect(merged.games).toHaveLength(2);
  });

  it("trims to the limit across sources without splitting the last date", () => {
    const merged = mergeGamePages(
      [
        { games: [game("a", "2026-10-10"), game("a", "2026-10-09"), game("a", "2026-10-08")], exhausted: true },
        { games: [game("b", "2026-10-09"), game("b", "2026-10-08", 1)], exhausted: true },
      ],
      { before: null, limit: 3 },
    );
    expect(merged.games.map((row) => row.date)).toEqual(["2026-10-10", "2026-10-09", "2026-10-09"]);
    expect(merged.completeFrom).toBe("2026-10-09");
  });

  it("treats a source claiming more games but returning none as exhausted (never pages forever)", () => {
    const merged = mergeGamePages([{ games: [], exhausted: false }], { before: null, limit: 20 });
    expect(merged.completeFrom).toBeNull();
  });
});

describe("buildResultsTimelinePage", () => {
  it("returns one empty last page for a venue with no games", async () => {
    const page = await buildResultsTimelinePage({ sources: [fixtureSource("a", [])], before: null });
    expect(page).toEqual({ games: [], nextBefore: null, firstGameDate: null });
  });

  it("sends the first game date with the first page only (earliest across sources)", async () => {
    const sources = [fixtureSource("a", [game("a", "2026-10-10")], "2025-03-01"), fixtureSource("b", [game("b", "2026-10-11")], "2024-06-01")];
    const first = await buildResultsTimelinePage({ sources, before: null });
    expect(first.firstGameDate).toBe("2024-06-01");
    const later = await buildResultsTimelinePage({ sources, before: "2026-10-10" });
    expect(later).not.toHaveProperty("firstGameDate");
  });

  it("puts games far apart on one page: nothing but the page size ends it", async () => {
    const games = [game("a", "2026-10-14"), game("a", "2026-06-01"), game("a", "2025-02-01"), game("a", "2024-11-20")];
    const page = await buildResultsTimelinePage({ sources: [fixtureSource("a", games)], before: null });
    expect(page.games.map((row) => row.date)).toEqual(["2026-10-14", "2026-06-01", "2025-02-01", "2024-11-20"]);
    expect(page.nextBefore).toBeNull();
  });

  it("shows every sparse game, more than 56 days apart, by paging to the end", async () => {
    const games = Array.from({ length: 9 }, (_, i) => game("a", addDays(TODAY, -i * 90)));
    const shown = await walk([fixtureSource("a", games)], 2);
    expect(keys(shown.games)).toEqual(keys(games));
    expect(datesDesc(shown.games)).toBe(true);
    // No empty stretch between pages.
    expect(shown.pages.slice(0, -1).every((page) => page.games.length === 2)).toBe(true);
  });

  it("shows everything exactly once, newest first, across two competitions", async () => {
    const trivia: ResultsGameRow[] = [];
    const cup: ResultsGameRow[] = [];
    // Trivia Wed/Fri for ~5 months, two games on some Fridays; Test Cup sparse, sharing some dates.
    for (let i = 0; i < 150; i += 1) {
      const date = addDays(TODAY, -i);
      const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
      if (weekday === 3) trivia.push(game("live_trivia", date));
      if (weekday === 5) {
        trivia.push(game("live_trivia", date));
        if (i % 3 === 0) trivia.push(game("live_trivia", date, 1));
      }
      if (i % 11 === 0) cup.push(game("test_cup", date));
    }
    const shown = await walk([fixtureSource("live_trivia", trivia), fixtureSource("test_cup", cup)], 7);
    expect(keys(shown.games)).toEqual(keys([...trivia, ...cup]));
    expect(datesDesc(shown.games)).toBe(true);
  });

  it("ignores a malformed cursor (first page)", async () => {
    const page = await buildResultsTimelinePage({ sources: [fixtureSource("a", [game("a", "2026-10-10")])], before: "garbage" });
    expect(page.games).toHaveLength(1);
    expect(page).toHaveProperty("firstGameDate");
  });
});
