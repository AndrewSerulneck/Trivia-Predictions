import { describe, expect, it } from "vitest";
import {
  groupResultsMonths,
  matchesPlayerSearch,
  resultsDayLabel,
  resultsTimeLabel,
  rewardWinnersLine,
  scoreLabel,
} from "@/lib/results/resultsDisplay";
import type { ResultsGameRow } from "@/lib/results/types";

// docs/partner-dashboard-cleanup-plan.md Phase 6: Game Results is games only, under month headings,
// newest first; a date with two games says when each started.

const game = (date: string, key = date, startsAt: string | null = null): ResultsGameRow => ({
  competitionId: "test_cup",
  gameKey: `cup:${key}`,
  date,
  startsAt,
  title: "Cup night",
  playerCount: 4,
  inProgress: false,
  winners: ["ace"],
  topScore: 30,
});

describe("groupResultsMonths", () => {
  it("lists newest first under month names, with the year only for an earlier year", () => {
    const months = groupResultsMonths([game("2025-12-30"), game("2026-10-16"), game("2026-12-04"), game("2026-10-02")], 2026);
    expect(months.map((month) => month.label)).toEqual(["December", "October", "December 2025"]);
    expect(months[1].rows.map((row) => [row.game.date, row.sharesDate])).toEqual([
      ["2026-10-16", false],
      ["2026-10-02", false],
    ]);
  });

  it("marks two games on one date and puts the later start first", () => {
    const early = game("2026-12-04", "early", "2026-12-05T00:00:00.000Z");
    const late = game("2026-12-04", "late", "2026-12-05T02:30:00.000Z");
    const [month] = groupResultsMonths([early, late, game("2026-12-11")], 2026);
    expect(month.rows.map((row) => [row.game.gameKey, row.sharesDate])).toEqual([
      ["cup:2026-12-11", false],
      ["cup:late", true],
      ["cup:early", true],
    ]);
  });
});

describe("row labels", () => {
  it("says the weekday and day without shifting the date", () => {
    expect(resultsDayLabel("2026-12-18")).toBe("Fri 18");
    expect(resultsDayLabel("2027-01-01")).toBe("Fri 1");
  });

  it("says the start time in the venue's zone, or nothing when it can't", () => {
    expect(resultsTimeLabel("2026-12-05T00:00:00.000Z", "America/New_York")).toMatch(/^7:00\sPM$/);
    expect(resultsTimeLabel("2026-12-05T00:00:00.000Z", "America/Los_Angeles")).toMatch(/^4:00\sPM$/);
    expect(resultsTimeLabel(null, "America/New_York")).toBeNull();
    expect(resultsTimeLabel("2026-12-05T00:00:00.000Z", "")).toBeNull();
    expect(resultsTimeLabel("2026-12-05T00:00:00.000Z", "Not/AZone")).toBeNull();
  });
});

describe("labels", () => {
  it("formats scores, reward winners and the player search", () => {
    expect(scoreLabel(1240, "pts")).toBe("1,240 pts");
    expect(
      rewardWinnersLine({
        winners: [
          { place: 1, username: "bobby_t", points: 100 },
          { place: 2, username: null, points: 80 },
        ],
        note: null,
      }),
    ).toBe("1st bobby_t · 2nd Deleted player");
    expect(rewardWinnersLine({ winners: [], note: "Nobody scored this week." })).toBe("Nobody scored this week.");
    expect(rewardWinnersLine({ winners: [], note: null })).toBe("No winner");
    expect(matchesPlayerSearch("Bobby_T", "  bob ")).toBe(true);
    expect(matchesPlayerSearch("kate99", "bob")).toBe(false);
    expect(matchesPlayerSearch(null, "deleted")).toBe(true);
    expect(matchesPlayerSearch("anyone", "")).toBe(true);
  });
});

describe("rewardTitleAt — the same prize more than once on one game", () => {
  it("adds the cycle label only when the prize repeats (Squares: one line per moment)", async () => {
    const { rewardTitleAt } = await import("@/lib/results/resultsDisplay");
    const half = { rewardId: "sq", name: "Super Bowl Squares Challenge", cycleLabel: "Halftime" };
    const final = { rewardId: "sq", name: "Super Bowl Squares Challenge", cycleLabel: "Final" };
    const trivia = { rewardId: "lt", name: "Live Trivia Challenge", cycleLabel: "Fri, Oct 9" };
    expect(rewardTitleAt(half, [half, final, trivia])).toBe("Halftime · Super Bowl Squares Challenge");
    expect(rewardTitleAt(half, [half, final, trivia], { compact: true })).toBe("Halftime");
    expect(rewardTitleAt(trivia, [half, final, trivia], { compact: true })).toBe("Live Trivia Challenge");
    expect(rewardTitleAt(half, [half])).toBe("Super Bowl Squares Challenge");
  });
});
