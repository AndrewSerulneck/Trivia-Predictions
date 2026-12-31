import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type MockResponse = { data: unknown; error: Error | null; count?: number | null };

const mocks = vi.hoisted(() => ({
  responses: new Map<string, MockResponse>(),
  fromCalls: [] as string[],
  setResponse(table: string, data: unknown, error: Error | null = null) {
    this.responses.set(table, { data, error });
  },
  reset() {
    this.responses.clear();
    this.fromCalls.length = 0;
  },
}));

// The API returns at most this many rows per read, whatever the query's limit asks for.
const API_ROW_CAP = 1000;

class MockQuery {
  private response: MockResponse;
  private from = 0;
  private to = Infinity;

  constructor(private table: string) {
    this.response = mocks.responses.get(table) ?? { data: [], error: null };
  }

  select() {
    return this;
  }

  abortSignal() {
    return this;
  }

  eq() {
    return this;
  }

  gt() {
    return this;
  }

  gte() {
    return this;
  }

  in() {
    return this;
  }

  limit() {
    return this;
  }

  lte() {
    return this;
  }

  is() {
    return this;
  }

  range(from: number, to: number) {
    this.from = from;
    this.to = to;
    return this;
  }

  not() {
    return this;
  }

  maybeSingle() {
    return Promise.resolve(this.response);
  }

  order() {
    return this;
  }

  then<TResult1 = MockResponse, TResult2 = never>(
    onfulfilled?: ((value: MockResponse) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2> {
    const { data } = this.response;
    const page = Array.isArray(data) ? data.slice(this.from, Math.min(this.to + 1, this.from + API_ROW_CAP)) : data;
    return Promise.resolve({ ...this.response, data: page }).then(onfulfilled, onrejected);
  }
}

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from(table: string) {
      mocks.fromCalls.push(table);
      return new MockQuery(table);
    },
  },
}));

import {
  getLeaderboardSnapshotForVenue,
  parseLeaderboardGameFilter,
} from "@/lib/leaderboard";

const USERS = [
  { id: "u-alpha", username: "Alpha", venue_id: "venue-1", points: 50 },
  { id: "u-beta", username: "Beta", venue_id: "venue-1", points: 30 },
  { id: "u-charlie", username: "Charlie", venue_id: "venue-1", points: 10 },
];

describe("leaderboard filtering", () => {
  beforeEach(() => {
    mocks.reset();
    mocks.setResponse("users", USERS);
    mocks.setResponse("venues", { timezone: "UTC" });
    mocks.setResponse("trivia_answers", []);
    mocks.setResponse("live_showdown_answers", []);
    mocks.setResponse("category_blitz_submissions", []);
    mocks.setResponse("sports_bingo_cards", []);
    mocks.setResponse("pickem_daily_snapshots", []);
    mocks.setResponse("fantasy_entries", []);
    mocks.setResponse("user_predictions", []);
    mocks.setResponse("nfl_pickem_weeks", { id: "week-1", week_start_date: "2024-09-05" });
    mocks.setResponse("nfl_pickem_user_weeks", []);
  });

  it("parses valid game filters and defaults invalid values to all", () => {
    expect(parseLeaderboardGameFilter("pickem")).toBe("pickem");
    expect(parseLeaderboardGameFilter("nfl-pickem")).toBe("nfl-pickem");
    expect(parseLeaderboardGameFilter("unknown-game")).toBe("all");
    expect(parseLeaderboardGameFilter(null)).toBe("all");
  });

  it("counts Crowd Sourced points in the time-limited boards, and reads nothing while the game is off", async () => {
    mocks.setResponse("trivia_answers", [{ user_id: "u-alpha" }]);
    mocks.setResponse("crowd_sourced_points_ledger", [
      { user_id: "u-beta", points: 20 },
      { user_id: "u-beta", points: 5 },
    ]);
    const week = async (game: "all" | "speed-trivia") =>
      (await getLeaderboardSnapshotForVenue({ venueId: "venue-1", timeframe: "week", game })).entries.map((e) => [e.username, e.points]);
    expect(await week("all")).toEqual([["Alpha", 2]]);
    expect(mocks.fromCalls).not.toContain("crowd_sourced_points_ledger");
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
    expect(await week("all")).toEqual([["Beta", 25], ["Alpha", 2]]);
    mocks.fromCalls.length = 0;
    expect(await week("speed-trivia")).toEqual([["Alpha", 2]]);
    expect(mocks.fromCalls).not.toContain("crowd_sourced_points_ledger");
    vi.unstubAllEnvs();
  });

  it("counts Snatchphrase wins in the time-limited boards, and reads nothing while the game is off", async () => {
    mocks.setResponse("snatchphrase_puzzles", [{ winner_user_id: "u-beta", points_awarded: 12 }]);
    const today = async (game: "all" | "speed-trivia") =>
      (await getLeaderboardSnapshotForVenue({ venueId: "venue-1", timeframe: "today", game })).entries.map((e) => [e.username, e.points]);
    expect(await today("all")).toEqual([]);
    expect(mocks.fromCalls).not.toContain("snatchphrase_puzzles");
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
    expect(await today("all")).toEqual([["Beta", 12]]);
    mocks.fromCalls.length = 0;
    expect(await today("speed-trivia")).toEqual([]);
    expect(mocks.fromCalls).not.toContain("snatchphrase_puzzles");
    vi.unstubAllEnvs();
  });

  it("aggregates all-time scores from only the selected non-NFL game", async () => {
    mocks.setResponse("trivia_answers", [
      { user_id: "u-alpha" },
      { user_id: "u-alpha" },
      { user_id: "u-beta" },
    ]);
    mocks.setResponse("pickem_daily_snapshots", [
      { user_id: "u-charlie", collected_points: 300 },
    ]);

    const snapshot = await getLeaderboardSnapshotForVenue({
      venueId: "venue-1",
      userId: "u-beta",
      game: "speed-trivia",
      timeframe: "all-time",
    });

    expect(snapshot.entries).toEqual([
      { userId: "u-alpha", username: "Alpha", venueId: "venue-1", points: 4, rank: 1 },
      { userId: "u-beta", username: "Beta", venueId: "venue-1", points: 2, rank: 2 },
    ]);
    expect(snapshot.currentUserRank).toBe(2);
    expect(mocks.fromCalls).toContain("trivia_answers");
    expect(mocks.fromCalls).not.toContain("pickem_daily_snapshots");
  });

  it("aggregates all selected sources for all-games timeframe leaderboards", async () => {
    mocks.setResponse("trivia_answers", [{ user_id: "u-alpha" }]);
    mocks.setResponse("live_showdown_answers", [{ user_id: "u-beta", points_awarded: 6 }]);
    mocks.setResponse("category_blitz_submissions", [{ user_id: "u-alpha", points_awarded: 5 }]);
    mocks.setResponse("sports_bingo_cards", [{ user_id: "u-charlie", reward_points: 20 }]);
    mocks.setResponse("pickem_daily_snapshots", [{ user_id: "u-beta", collected_points: 10 }]);
    mocks.setResponse("fantasy_entries", [{ user_id: "u-alpha", reward_points: 8 }]);
    mocks.setResponse("user_predictions", [{ user_id: "u-charlie", points: 3 }]);

    const snapshot = await getLeaderboardSnapshotForVenue({
      venueId: "venue-1",
      userId: "u-alpha",
      game: "all",
      timeframe: "today",
    });

    expect(snapshot.entries).toEqual([
      { userId: "u-charlie", username: "Charlie", venueId: "venue-1", points: 23, rank: 1 },
      { userId: "u-beta", username: "Beta", venueId: "venue-1", points: 16, rank: 2 },
      { userId: "u-alpha", username: "Alpha", venueId: "venue-1", points: 15, rank: 3 },
    ]);
    expect(snapshot.currentUserRank).toBe(3);
    expect(mocks.fromCalls).toEqual(
      expect.arrayContaining([
        "trivia_answers",
        "live_showdown_answers",
        "category_blitz_submissions",
        "sports_bingo_cards",
        "pickem_daily_snapshots",
        "fantasy_entries",
        "user_predictions",
      ])
    );
  });

  it.each([
    ["speed-trivia", "trivia_answers", 2],
    ["live-trivia", "live_showdown_answers", 1],
    ["category-blitz", "category_blitz_submissions", 1],
  ] as const)("%s: counts every row when a bar has more than one read returns", async (game, table, pointsPerRow) => {
    mocks.setResponse(table, [
      ...Array.from({ length: 1300 }, () => ({ user_id: "u-alpha", points_awarded: 1 })),
      ...Array.from({ length: 1200 }, () => ({ user_id: "u-beta", points_awarded: 1 })),
    ]);
    const { entries } = await getLeaderboardSnapshotForVenue({ venueId: "venue-1", timeframe: "year", game });
    expect(entries.map((entry) => [entry.username, entry.points])).toEqual([
      ["Alpha", 1300 * pointsPerRow],
      ["Beta", 1200 * pointsPerRow],
    ]);
    expect(mocks.fromCalls.filter((name) => name === table)).toHaveLength(3);
  });

  it("logs a game whose points can't be read, and still ranks the others", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.setResponse("trivia_answers", [{ user_id: "u-alpha" }]);
    mocks.setResponse("category_blitz_submissions", null, new Error("table not found"));
    mocks.setResponse("sports_bingo_cards", null, new Error("no such column"));
    const { entries } = await getLeaderboardSnapshotForVenue({ venueId: "venue-1", timeframe: "week", game: "all" });
    expect(entries.map((entry) => [entry.username, entry.points])).toEqual([["Alpha", 2]]);
    expect(log.mock.calls).toEqual([
      ["[leaderboard] category-blitz points not counted:", "table not found"],
      ["[leaderboard] bingo points not counted:", "no such column"],
    ]);
    log.mockRestore();
  });

  it("uses NFL weekly summaries for NFL Pick 'Em leaderboards", async () => {
    mocks.setResponse("nfl_pickem_weeks", { id: "week-1", week_start_date: "2024-09-05" });
    mocks.setResponse("nfl_pickem_user_weeks", [
      { user_id: "u-beta", venue_id: "venue-1", total_points: 70 },
      { user_id: "u-alpha", venue_id: "venue-1", total_points: 90 },
    ]);

    const snapshot = await getLeaderboardSnapshotForVenue({
      venueId: "venue-1",
      userId: "u-beta",
      game: "nfl-pickem",
      nflWeekId: "week-1",
    });

    expect(snapshot.entries).toEqual([
      { userId: "u-alpha", username: "Alpha", venueId: "venue-1", points: 90, rank: 1 },
      { userId: "u-beta", username: "Beta", venueId: "venue-1", points: 70, rank: 2 },
    ]);
    expect(snapshot.currentUserRank).toBe(2);
  });

  it("returns no NFL leaderboard rows for future weeks", async () => {
    mocks.setResponse("nfl_pickem_weeks", { id: "future-week", week_start_date: "2999-09-05" });
    mocks.setResponse("nfl_pickem_user_weeks", [
      { user_id: "u-alpha", venue_id: "venue-1", total_points: 90 },
    ]);

    const snapshot = await getLeaderboardSnapshotForVenue({
      venueId: "venue-1",
      userId: "u-alpha",
      game: "nfl-pickem",
      nflWeekId: "future-week",
    });

    expect(snapshot.entries).toEqual([]);
    expect(snapshot.currentUserRank).toBeNull();
  });
});
