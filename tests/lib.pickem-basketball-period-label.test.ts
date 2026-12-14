import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A live NBA game showed "Inn. 4" on the venue TV ticker (2026-11-30). BallDontLie puts the quarter in `status`
// ("4th Qtr") and only the clock in `time` ("3:44"), so the label must come from `period` and `time`.
// "Inn." belongs to baseball alone. Field shapes: the NBA docs' Games attribute table and real rows of 2026-11-29.

vi.mock("server-only", () => ({}));

const store = vi.hoisted(() => ({ rowsByPath: {} as Record<string, Array<Record<string, unknown>>> }));

vi.mock("@/lib/balldontlie", () => ({
  fetchBallDontLieList: vi.fn((path: string) => Promise.resolve(store.rowsByPath[path] ?? [])),
}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: {} }));
vi.mock("@/lib/challengeCampaigns", () => ({ applyChallengeCampaignPoints: vi.fn() }));
vi.mock("@/lib/venueGameSettings", () => ({
  DEFAULT_CFB_PICKEM_SCORING_MODE: "spread",
  getVenueNFLPickEmScoringMode: vi.fn(() => Promise.resolve("standard")),
  getVenueCollegeFootballPickEmScoringMode: vi.fn(() => Promise.resolve("spread")),
}));

import { listPickEmGames, listPickEmTvFeedGames } from "@/lib/pickem";

const START = "2026-11-30T02:00:00.000Z";
const FROM = "2026-11-29T08:00:00.000Z";
const TO = "2026-11-30T08:00:00.000Z";

const row = (overrides: Record<string, unknown>) => ({
  id: 21718218,
  date: "2026-11-29",
  datetime: START,
  status_state: "in_progress",
  postseason: false,
  home_team: { id: 14, full_name: "Los Angeles Lakers", abbreviation: "LAL" },
  visitor_team: { id: 15, full_name: "Memphis Grizzlies", abbreviation: "MEM" },
  home_team_score: 98,
  visitor_team_score: 94,
  ...overrides,
});

const tvLabel = async (sportKey: string, path: string, overrides: Record<string, unknown>) => {
  store.rowsByPath = { [path]: [row(overrides)] };
  const { games } = await listPickEmTvFeedGames(sportKey, FROM, TO);
  expect(games).toHaveLength(1);
  return games[0]?.periodLabel ?? null;
};
const nba = (overrides: Record<string, unknown>) => tvLabel("basketball_nba", "/nba/v1/games", overrides);
const wnba = (overrides: Record<string, unknown>) => tvLabel("basketball_wnba", "/wnba/v1/games", overrides);

beforeEach(() => {
  store.rowsByPath = {};
});

afterEach(() => {
  vi.useRealTimers();
});

describe("basketball period labels", () => {
  it("NBA: quarter and clock, never an inning", async () => {
    expect(await nba({ status: "1st Qtr", period: 1, time: "11:20" })).toBe("Q1 · 11:20");
    expect(await nba({ status: "4th Qtr", period: 4, time: "3:44" })).toBe("Q4 · 3:44");
    expect(await nba({ status: "4th Qtr", period: 4, time: "42.7" })).toBe("Q4 · 42.7");
  });

  it("the clock may carry the quarter; a stopped or missing clock is left out", async () => {
    expect(await nba({ status: "4th Qtr", period: 4, time: "Q4 3:44" })).toBe("Q4 · 3:44");
    expect(await nba({ status: "1st Qtr", period: 1, time: "0.0" })).toBe("Q1");
    expect(await nba({ status: "1st Qtr", period: 1, time: "0:00" })).toBe("Q1");
    expect(await nba({ status: "3rd Qtr", period: 3, time: " " })).toBe("Q3");
    expect(await nba({ status: "3rd Qtr", period: 3, time: null })).toBe("Q3");
  });

  it("halftime and overtime", async () => {
    expect(await nba({ status: "Halftime", period: 2, time: "0.0" })).toBe("Halftime");
    expect(await nba({ status: "in progress", period: 5, time: "2:10" })).toBe("OT · 2:10");
    expect(await nba({ status: "in progress", period: 6, time: "4:59" })).toBe("2OT · 4:59");
  });

  it("no label before tip-off or after the final", async () => {
    expect(await nba({ status: START, status_state: "scheduled", period: 0, time: null })).toBeNull();
    expect(await nba({ status: "Final", status_state: "final", period: 4, time: "Final" })).toBeNull();
    expect(await wnba({ status: "post", status_state: "final", period: 4, time: "10:00" })).toBeNull();
  });

  it("WNBA reads the same fields", async () => {
    expect(await wnba({ status: "in", period: 3, time: "7:05" })).toBe("Q3 · 7:05");
  });

  it("the Pick 'Em list shows the same label", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T04:00:00.000Z"));
    store.rowsByPath = { "/nba/v1/games": [row({ status: "4th Qtr", period: 4, time: "3:44" })] };
    const { games } = await listPickEmGames({ sportSlug: "nba", date: "2026-11-29", tzOffsetMinutes: 300, skipLines: true });
    expect(games.map((game) => game.periodLabel)).toEqual(["Q4 · 3:44"]);
  });
});

describe("baseball keeps its innings", () => {
  it("MLB: the period is the inning", async () => {
    const label = await tvLabel("baseball_mlb", "/mlb/v1/games", {
      date: START,
      datetime: undefined,
      status: "STATUS_IN_PROGRESS",
      period: 4,
      clock: 0,
      display_clock: "0:00",
    });
    expect(label).toBe("Inn. 4");
  });

  it("no other league can fall through to an inning", async () => {
    expect(await tvLabel("americanfootball_nfl", "/nfl/v1/games", { date: START, status: "in", period: 3 })).toBeNull();
  });
});
