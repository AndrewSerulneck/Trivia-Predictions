// @vitest-environment node
// The data behind the venue TV's Pick 'Em screen (docs/tv-pickem-channel-plan.md Phase 3), from the database rows to the
// answer the public state endpoint sends. Privacy first: that endpoint needs no sign-in.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
const failing = new Set<string>();
const reads: string[] = [];

vi.mock("@/lib/supabaseAdmin", () => {
  const from = (table: string) => {
    const tests: Array<(row: Row) => boolean> = [];
    let range: [number, number] = [0, 999];
    const where = (test: (row: Row) => boolean) => {
      tests.push(test);
      return chain;
    };
    const text = (value: unknown) => String(value);
    // Dates in the rows and the filters are ISO strings or plain dates: they compare as text. Null never matches.
    const run = () => {
      reads.push(table);
      if (failing.has(table)) return { data: null, error: { message: `${table} is down` } };
      const rows = (db[table] ?? []).filter((row) => tests.every((test) => test(row)));
      return { data: rows.slice(range[0], Math.min(range[1] + 1, range[0] + 1000)), error: null };
    };
    const chain = {
      select: () => chain,
      order: () => chain,
      limit: (n: number) => ((range = [0, n - 1]), chain),
      range: (a: number, b: number) => ((range = [a, b]), chain),
      eq: (c: string, v: unknown) => where((row) => row[c] === v),
      neq: (c: string, v: unknown) => where((row) => row[c] !== v),
      is: (c: string, v: unknown) => where((row) => (row[c] ?? null) === v),
      in: (c: string, v: unknown[]) => where((row) => v.includes(row[c])),
      gt: (c: string, v: unknown) => where((row) => Number(row[c]) > Number(v)),
      gte: (c: string, v: unknown) => where((row) => row[c] != null && text(row[c]) >= text(v)),
      lt: (c: string, v: unknown) => where((row) => row[c] != null && text(row[c]) < text(v)),
      lte: (c: string, v: unknown) => where((row) => row[c] != null && text(row[c]) <= text(v)),
      contains: (c: string, v: unknown[]) => where((row) => v.every((item) => (row[c] as unknown[]).includes(item))),
      or: (filter: string) => {
        const nfl = /^starts_at\.lt\.([^,]+),and\(sport_key\.eq\.([^,]+),starts_at\.lt\.([^)]+)\)$/.exec(filter);
        return nfl
          ? where((row) => text(row.starts_at) < nfl[1] || (row.sport_key === nfl[2] && text(row.starts_at) < nfl[3]))
          : chain;
      },
      returns: () => chain,
      maybeSingle: () => {
        const { data, error } = run();
        return Promise.resolve({ data: data?.[0] ?? null, error });
      },
      then: (done: (result: unknown) => unknown) => Promise.resolve(run()).then(done),
    };
    return chain;
  };
  const refuse = () => {
    throw new Error("A TV read must never write.");
  };
  return { supabaseAdmin: { from, rpc: refuse } };
});
vi.mock("@/lib/timezone", async (original) => ({
  ...(await original<typeof import("@/lib/timezone")>()),
  getVenueTimezone: () => Promise.resolve("America/New_York"),
}));
vi.mock("@/lib/tvSportsSnapshot", async (original) => ({
  ...(await original<typeof import("@/lib/tvSportsSnapshot")>()),
  scheduleTvSportsRefresh: () => undefined,
}));

import { nflWinnerCycleStart } from "@/lib/nflPickEmWinnerRewards";
import { pickemPrizeCycleStart, pickemPrizePeriodForDate } from "@/lib/pickemPrizes";
import { serializePickEmPrizeTiers } from "@/lib/pickemPrizeTiers";
import { clearTvPickEmReads, TV_PICKEM_VENUE_CACHE_MS } from "@/lib/tvPickEmReads";
import { TV_SPORT_KEYS } from "@/lib/tvSportsSnapshot";
import { getVenueScreenCarousel } from "@/lib/venueScreenCarousel";

const BAR = "bar-1";
const at = (iso: string) => Date.parse(iso);
// Sunday of NFL Week 16, 11:00 AM New York.
const SUNDAY = at("2026-12-27T16:00:00.000Z");
const KICKOFF = "2026-12-27T18:00:00.000Z";

const week = (number: number, start: string, end: string, thursday: string): Row => ({
  id: `week-${number}`,
  season: 2026,
  week_number: number,
  week_type: "regular",
  display_label: null,
  week_start_date: start,
  week_end_date: end,
  thursday_kickoff: thursday,
  status: "upcoming",
  games_count: 16,
  synced_at: null,
});

const game = (id: number, startsAt: string, over: Row = {}): Row => ({
  feed_game_key: `/nfl/v1/games#${id}`,
  sport_key: "americanfootball_nfl",
  league: "NFL",
  home_team: `Home ${id}`,
  away_team: `Away ${id}`,
  home_abbr: `H${id}`,
  away_abbr: `A${id}`,
  starts_at: startsAt,
  is_final: false,
  feed_state: "scheduled",
  final_seen_at: null,
  home_score: null,
  away_score: null,
  period_label: null,
  is_postseason: false,
  ...over,
});
const nba = (id: number, startsAt: string, over: Row = {}): Row =>
  game(id, startsAt, { feed_game_key: `/nba/v1/games#${id}`, sport_key: "basketball_nba", league: "NBA", ...over });
const college = (id: number, startsAt: string): Row =>
  game(id, startsAt, {
    feed_game_key: `/ncaaf/v1/games#${id}`,
    sport_key: "americanfootball_ncaaf",
    league: "College Football",
  });
const live = { feed_state: "live", home_score: 7, away_score: 3, period_label: "Q1" };

const pick = (name: string | null, id: number, side: "home" | "away", over: Row = {}): Row => ({
  user_id: `user-${name}`,
  venue_id: BAR,
  sport_key: "nfl",
  game_id: `${id}__${KICKOFF}__Away ${id}__Home ${id}`,
  selected_side: side,
  status: "pending",
  starts_at: KICKOFF,
  users: { username: name },
  ...over,
});

/** A pick as the award code reads it: made, graded, on a game of its own. */
const madePick = (name: string, id: number, status: string, startsAt: string, over: Row = {}): Row =>
  pick(name, id, "home", {
    id: `${name}-${id}`,
    sport_slug: "nfl",
    game_id: `${id}__${startsAt}__Away ${id}__Home ${id}`,
    status,
    starts_at: startsAt,
    created_at: "2026-12-22T12:00:00.000Z",
    resolved_at: status === "pending" ? null : startsAt,
    ...over,
  });
const nbaPick = (name: string, id: number, status: string, startsAt: string, over: Row = {}): Row =>
  madePick(name, id, status, startsAt, { sport_slug: "nba", sport_key: "basketball_nba", ...over });

const prize = (over: Row = {}): Row => ({
  id: "prize-1",
  created_at: "2026-11-01T00:00:00.000Z",
  name: "Sunday special",
  rules: "",
  venue_ids: [BAR],
  schedule_type: "single_day",
  active_days: ["thu", "fri", "sat", "sun", "mon", "tue", "wed"],
  game_types: ["pickem"],
  challenge_mode: "progress",
  point_multiplier: 1,
  points_required_to_win: 1,
  recurring_type: "weekly",
  winner_user_id: null,
  is_active: true,
  win_condition: "game_winner",
  winner_quota: 1,
  nfl_week_scope: { kind: "weekly", season: 2026 },
  reward_definition_id: "nfl_pickem_challenge",
  prize_kind: "menu_item",
  prize_menu_item: "appetizer",
  prize_discount_kind: "percent",
  prize_discount_value: 100,
  ...over,
});
const pickemPrize = (over: Row = {}): Row =>
  prize({
    id: "prize-2",
    reward_definition_id: "pickem_challenge",
    nfl_week_scope: null,
    pickem_scope: { sports: ["nba"], leagues: [] },
    pickem_window: { kind: "week" },
    pickem_pick_limit: null,
    pickem_tiers: null,
    pickem_min_picks: null,
    ...over,
  });

/** One tier of an "X out of N" prize: a gift card. */
const tier = (place: number, correct: number, amount: number) => ({
  place,
  correct,
  quantity: 1,
  prizeKind: "gift_card" as const,
  prizeMenuItem: null,
  prizeMenuItemName: null,
  prizeDiscountKind: null,
  prizeDiscountValue: null,
  prizeGiftCertificateAmount: amount,
  prizePosValueCents: null,
  prizePosDelivery: null,
});

const settings = (over: Row = {}): Row => ({
  venue_id: BAR,
  nfl_pickem_scoring_mode: "standard",
  cfb_pickem_scoring_mode: "spread",
  pickem_pick_windows: {},
  created_at: null,
  updated_at: null,
  ...over,
});

const WEEK_16 = week(16, "2026-12-24", "2026-12-28", "2026-12-25T01:15:00.000Z");
const WEEK_17 = week(17, "2026-12-31", "2027-01-04", "2027-01-01T01:15:00.000Z");

const pickEmAt = async (nowMs: number, venueId = BAR) => {
  clearTvPickEmReads();
  return (await getVenueScreenCarousel(venueId, nowMs)).pickEm;
};
const gameOf = (data: Awaited<ReturnType<typeof pickEmAt>>, id: number) =>
  data?.games.find((entry) => entry.key.endsWith(`#${id}`));

beforeEach(() => {
  for (const table of Object.keys(db)) delete db[table];
  failing.clear();
  reads.length = 0;
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  db.nfl_pickem_weeks = [WEEK_16, WEEK_17];
  db.venue_game_settings = [settings()];
  db.tv_sports_games = [game(1, KICKOFF)];
});

describe("privacy: no name before kickoff (P3)", () => {
  beforeEach(() => {
    db.pickem_picks = [pick("Maya", 1, "home"), pick("Dre", 1, "home"), pick("Jess", 1, "away")];
  });
  const NAMES = /Maya|Dre|Jess|user-/;

  it("a scheduled game says how many, and no name is anywhere in the answer", async () => {
    for (const nowMs of [SUNDAY, at(KICKOFF) - 1]) {
      clearTvPickEmReads();
      const answer = await getVenueScreenCarousel(BAR, nowMs);
      expect(gameOf(answer.pickEm, 1)).toMatchObject({ picks: 3, homePicks: 2, awayPicks: 1 });
      expect(JSON.stringify(answer)).not.toMatch(NAMES);
      expect(JSON.stringify(answer)).not.toMatch(/homeNames|awayNames/);
    }
  });

  it("one second after kickoff the names are there, two a side at most", async () => {
    db.tv_sports_games = [game(1, KICKOFF, live)];
    db.pickem_picks.push(pick("Luis", 1, "home"));
    expect(gameOf(await pickEmAt(at(KICKOFF) + 1000), 1)).toMatchObject({
      status: "live",
      homePicks: 3,
      homeNames: ["Maya", "Dre"],
      awayNames: ["Jess"],
    });
  });

  it("a feed that says live before the listed start doesn't open them: the app still takes picks", async () => {
    db.tv_sports_games = [game(1, KICKOFF, live)];
    expect(JSON.stringify(await pickEmAt(at(KICKOFF) - 1000))).not.toMatch(NAMES);
  });

  it("a delayed game (feed: not begun) keeps them shut past its start time", async () => {
    expect(JSON.stringify(await pickEmAt(at(KICKOFF) + 5 * 60_000))).not.toMatch(NAMES);
  });

  it("an unreadable start time counts as not started", async () => {
    db.tv_sports_games = [game(1, "soon", live)];
    expect(JSON.stringify(await pickEmAt(at(KICKOFF) + 1000))).not.toMatch(NAMES);
  });

  it("a coming game stays shut while another one is live", async () => {
    const later = "2026-12-28T01:20:00.000Z";
    db.tv_sports_games = [game(1, KICKOFF, live), game(2, later)];
    db.pickem_picks = [pick("Maya", 1, "home"), pick("Dre", 2, "home", { starts_at: later })];
    const data = await pickEmAt(at(KICKOFF) + 1000);
    expect(gameOf(data, 1)?.homeNames).toEqual(["Maya"]);
    expect(JSON.stringify(data)).not.toMatch(/Dre/);
  });

  it("a live game past the board (the ticker's) has no names", async () => {
    const ids = [1, 2, 3, 4, 5, 6];
    db.tv_sports_games = ids.map((id) => game(id, KICKOFF, live));
    db.pickem_picks = ids.map((id) => pick(`P${id}`, id, "home"));
    const data = await pickEmAt(at(KICKOFF) + 1000);
    expect(data?.games).toHaveLength(6);
    expect(data?.games.map((entry) => Boolean(entry.homeNames))).toEqual([true, true, true, true, false, false]);
  });

  it("a player with no name is counted, not named", async () => {
    db.tv_sports_games = [game(1, KICKOFF, live)];
    db.pickem_picks = [pick(null, 1, "home"), pick("  ", 1, "home"), pick("Maya", 1, "home")];
    expect(gameOf(await pickEmAt(at(KICKOFF) + 1000), 1)).toMatchObject({ homePicks: 3, homeNames: ["Maya"] });
  });
});

describe("counts (P2)", () => {
  it("another bar's picks and canceled ones are never counted", async () => {
    db.pickem_picks = [
      pick("Maya", 1, "home"),
      pick("Other", 1, "home", { venue_id: "bar-2" }),
      pick("Gone", 1, "away", { status: "canceled" }),
    ];
    expect(gameOf(await pickEmAt(SUNDAY), 1)).toMatchObject({ picks: 1, homePicks: 1, awayPicks: 0 });
  });

  it("more than one page of picks is counted in full", async () => {
    db.pickem_picks = Array.from({ length: 1500 }, (_, index) => pick(`P${index}`, 1, index % 3 === 0 ? "away" : "home"));
    expect(gameOf(await pickEmAt(SUNDAY), 1)).toMatchObject({ picks: 1500, homePicks: 1000, awayPicks: 500 });
  });

  it("a failed read, or more picks than we read, is null and never 0", async () => {
    const unknown = { picks: null, homePicks: null, awayPicks: null, homePickPct: null };
    failing.add("pickem_picks");
    expect(gameOf(await pickEmAt(SUNDAY), 1)).toMatchObject(unknown);
    failing.clear();
    db.pickem_picks = Array.from({ length: 5000 }, (_, index) => pick(`P${index}`, 1, "home"));
    expect(gameOf(await pickEmAt(SUNDAY), 1)).toMatchObject(unknown);
  });
});

describe("the open NFL week shows all week (P9), and only what the app takes is offered (P11)", () => {
  // Wednesday of Week 17, noon New York.
  const WEDNESDAY = at("2026-12-30T17:00:00.000Z");
  const THURSDAY_GAME = "2027-01-01T01:15:00.000Z";

  it("Wednesday: the week's coming games can be picked, marked `upcoming`; the week after isn't shown", async () => {
    db.tv_sports_games = [
      game(1, THURSDAY_GAME),
      game(2, "2027-01-03T18:00:00.000Z"),
      game(3, "2027-01-08T01:15:00.000Z"),
      nba(4, "2027-01-01T00:00:00.000Z"),
    ];
    db.pickem_picks = [pick("Maya", 2, "away", { starts_at: "2027-01-03T18:00:00.000Z" })];
    const data = await pickEmAt(WEDNESDAY);
    expect(data?.games.map((entry) => entry.key)).toEqual(["/nfl/v1/games#2", "/nfl/v1/games#1"]);
    expect(gameOf(data, 1)).toMatchObject({ pickable: true, locksAt: THURSDAY_GAME, upcoming: true, status: "scheduled" });
    expect(gameOf(data, 2)).toMatchObject({ awayPicks: 1, homePicks: 0 });
    expect(data).toMatchObject({ pickGame: "nfl-pickem", opensAt: null });
  });

  it("a coming game ranks below the same league's game today", async () => {
    db.tv_sports_games = [game(1, "2026-12-29T01:15:00.000Z"), game(2, "2026-12-27T21:25:00.000Z")];
    expect((await pickEmAt(SUNDAY))?.games.map((entry) => [entry.key.at(-1), entry.upcoming])).toEqual([
      ["2", false],
      ["1", true],
    ]);
  });

  it("a week that isn't open can't be picked, and the answer says when it opens", async () => {
    // Monday night, 11:30 PM New York: Week 16's last game is on. Week 17 opens Tuesday 05:00 UTC.
    const mondayNight = at("2026-12-29T04:30:00.000Z");
    db.tv_sports_games = [game(1, "2026-12-29T01:15:00.000Z", live)];
    const data = await pickEmAt(mondayNight);
    expect(gameOf(data, 1)).toMatchObject({ pickable: false, locksAt: null });
    expect(data).toMatchObject({ pickGame: null, opensAt: "2026-12-29T05:00:00.000Z" });
  });

  it("a playoff game is never pickable, inside a stored week or after the last one", async () => {
    db.tv_sports_games = [game(1, KICKOFF, { is_postseason: true })];
    expect(await pickEmAt(SUNDAY)).toMatchObject({ pickGame: null, games: [{ pickable: false }] });
    db.nfl_pickem_weeks = [];
    db.tv_sports_games = [game(1, KICKOFF, { is_postseason: null })];
    expect(await pickEmAt(SUNDAY)).toMatchObject({ pickGame: null, opensAt: null, games: [{ pickable: false }] });
  });

  it("weeks or settings we couldn't read: today's games still show, none is offered", async () => {
    failing.add("nfl_pickem_weeks");
    expect(await pickEmAt(SUNDAY)).toMatchObject({ pickGame: null, games: [{ pickable: false }] });
    failing.clear();
    failing.add("venue_game_settings");
    expect(await pickEmAt(SUNDAY)).toMatchObject({ pickGame: null, games: [{ pickable: false, homeSpread: null }] });
  });

  it("the bar's pick window: shut, open, and closing before kickoff", async () => {
    const windowed = (closes: string) =>
      settings({
        pickem_pick_windows: {
          nfl: { open_day: "sun", open_time: "12:00", close_day: "sun", close_time: closes },
        },
      });
    db.venue_game_settings = [windowed("12:30")];
    const shut = await pickEmAt(SUNDAY); // 11:00 AM: it opens at noon.
    expect(gameOf(shut, 1)).toMatchObject({ pickable: false, locksAt: null });
    expect(shut?.opensAt).toBe("2026-12-27T17:00:00.000Z");
    const open = await pickEmAt(at("2026-12-27T17:10:00.000Z"));
    expect(gameOf(open, 1)).toMatchObject({ pickable: true, locksAt: "2026-12-27T17:30:00.000Z" });
    expect(gameOf(await pickEmAt(at("2026-12-27T17:30:00.000Z")), 1)?.pickable).toBe(false);
  });

  it("another sport's game after midnight opens at midnight, not now", async () => {
    // 11:30 PM Sunday New York; a 12:45 AM tip-off is tomorrow's.
    const lateNight = at("2026-12-28T04:30:00.000Z");
    db.nfl_pickem_weeks = [];
    db.tv_sports_games = [nba(1, "2026-12-28T05:45:00.000Z")];
    // It isn't in today's read; the plan keeps other sports today-only.
    expect(await pickEmAt(lateNight)).toBeNull();
    expect(gameOf(await pickEmAt(at("2026-12-28T05:01:00.000Z")), 1)?.pickable).toBe(true);
  });
});

describe("the board has something to pick (P10)", () => {
  it("two that can be picked replace the lowest that can't; the ticker keeps today's others", async () => {
    db.tv_sports_games = [
      ...[1, 2, 3, 4].map((id) => game(id, KICKOFF, live)),
      nba(5, "2026-12-28T00:00:00.000Z"),
      nba(6, "2026-12-28T01:00:00.000Z"),
      nba(7, "2026-12-28T02:00:00.000Z"),
    ];
    const data = await pickEmAt(at(KICKOFF) + 60_000);
    const board = data?.games.slice(0, 4) ?? [];
    expect(board.filter((entry) => entry.pickable)).toHaveLength(2);
    expect(board.map((entry) => entry.key)).toEqual([
      "/nfl/v1/games#1",
      "/nfl/v1/games#2",
      "/nba/v1/games#5",
      "/nba/v1/games#6",
    ]);
    expect(data?.games).toHaveLength(7);
    expect(data?.pickGame).toBe("pickem");
  });
});

describe("the prize (P7)", () => {
  it("its games lead other sports' games about to start, so it is on screen (Saturday morning soccer)", async () => {
    const saturday = at("2026-12-26T14:50:00.000Z");
    const soccer = (id: number): Row =>
      game(id, "2026-12-26T15:00:00.000Z", { feed_game_key: `/epl/v2/matches#${id}`, sport_key: "soccer_epl", league: "EPL" });
    db.tv_sports_games = [soccer(1), soccer(2), soccer(3), soccer(4), soccer(5), game(6, "2026-12-26T21:30:00.000Z")];
    db.challenge_campaigns = [prize()];
    const data = await pickEmAt(saturday);
    expect(data?.games[0].league).toBe("NFL");
    expect(data).toMatchObject({ prize: { how: "Most picks right this week" }, pickGame: "nfl-pickem" });
    // A ticker game carries none of the board's fields.
    expect(data?.games.at(-1)).not.toHaveProperty("pickable");
  });

  it("NFL, most picks right this week", async () => {
    db.challenge_campaigns = [prize()];
    expect(await pickEmAt(SUNDAY)).toMatchObject({
      prize: { headline: "Free Appetizer", how: "Most picks right this week" },
      pickGame: "nfl-pickem",
    });
  });

  it("hidden when this week's is won; last week's win doesn't hide it", async () => {
    db.challenge_campaigns = [prize()];
    const asCampaign = { recurringType: "weekly", scheduleType: "single_day", activeDays: ["thu"] } as never;
    const wonIn = (weekStartDate: string) => [
      {
        challenge_id: "prize-1",
        cycle_start: nflWinnerCycleStart(asCampaign, { weekStartDate } as never, "America/New_York").toISOString(),
      },
    ];
    db.challenge_cycle_winners = wonIn("2026-12-24");
    expect((await pickEmAt(SUNDAY))?.prize).toBeNull();
    db.challenge_cycle_winners = wonIn("2026-12-17");
    expect((await pickEmAt(SUNDAY))?.prize).not.toBeNull();
  });

  it("hidden when it was made after the week began: the award step won't pay it this week", async () => {
    db.challenge_campaigns = [prize({ created_at: "2026-12-26T00:00:00.000Z" })];
    expect((await pickEmAt(SUNDAY))?.prize).toBeNull();
  });

  it("a one-week prize still shows on Monday night, and Tuesday the new week's prize takes over", async () => {
    // 12:10 AM Tuesday New York: Week 16's last game is still on, Week 17 has just opened.
    const tuesday = at("2026-12-29T05:10:00.000Z");
    db.tv_sports_games = [game(1, "2026-12-29T01:15:00.000Z", live), game(2, "2027-01-01T01:15:00.000Z")];
    const only = (weekNumber: number, id: string) =>
      prize({
        id,
        recurring_type: "none",
        nfl_week_scope: { kind: "single_week", season: 2026, week: weekNumber },
        start_date: "2026-12-24",
        end_date: "2026-12-28",
      });
    db.challenge_campaigns = [only(16, "sixteen")];
    db.pickem_picks = [madePick("Maya", 1, "pending", "2026-12-29T01:15:00.000Z")];
    expect((await pickEmAt(at("2026-12-29T03:00:00.000Z")))?.prize?.how).toBe("Most picks right in Week 16");
    db.challenge_campaigns = [prize()];
    db.challenge_cycle_winners = [
      {
        challenge_id: "prize-1",
        cycle_start: nflWinnerCycleStart(
          { recurringType: "weekly", scheduleType: "single_day", activeDays: ["thu"] } as never,
          { weekStartDate: "2026-12-24" } as never,
          "America/New_York",
        ).toISOString(),
      },
    ];
    expect((await pickEmAt(tuesday))?.prize).toEqual({ headline: "Free Appetizer", how: "Most picks right this week" });
  });

  it("another bar's prize, and a prize for games not on screen, are not shown", async () => {
    db.challenge_campaigns = [prize({ venue_ids: ["bar-2"] }), pickemPrize()];
    expect((await pickEmAt(SUNDAY))?.prize).toBeNull();
  });

  it("a failed prize or winners read shows no prize, and the games still show", async () => {
    db.challenge_campaigns = [prize()];
    for (const table of ["challenge_campaigns", "challenge_cycle_winners"]) {
      failing.clear();
      failing.add(table);
      expect(await pickEmAt(SUNDAY)).toMatchObject({ prize: null, games: [{ pickable: true }] });
    }
  });

  it("a Pick 'Em Prize follows its sport, and the code opens Pick 'Em", async () => {
    db.tv_sports_games = [game(1, KICKOFF), nba(5, "2026-12-28T00:00:00.000Z")];
    db.challenge_campaigns = [pickemPrize({ win_condition: "points_threshold", points_required_to_win: 5 })];
    db.pickem_picks = [11, 12, 13, 14].map((id) => nbaPick("Maya", id, "won", "2026-12-23T00:00:00.000Z"));
    expect(await pickEmAt(SUNDAY)).toMatchObject({
      prize: { headline: "Free Appetizer", how: "Get 5 picks right this week" },
      pickGame: "pickem",
    });
  });

  it("tiers: the best one with a prize left, with what it takes", async () => {
    // Saturday: Sunday's games are still to come, and the TV doesn't know them yet.
    const saturday = at("2026-12-26T16:00:00.000Z");
    db.tv_sports_games = [nba(5, "2026-12-27T00:00:00.000Z")];
    const tiers = serializePickEmPrizeTiers([tier(1, 12, 10), tier(2, 15, 25), tier(3, 18, 50)]);
    db.challenge_campaigns = [
      pickemPrize({ win_condition: "points_threshold", pickem_pick_limit: 20, pickem_tiers: tiers }),
    ];
    expect((await pickEmAt(saturday))?.prize).toEqual({ headline: "$50 Gift Card", how: "Get 18 of 20 right this week" });

    const period = pickemPrizePeriodForDate({ kind: "week" }, "2026-12-27", "America/New_York");
    const won = (place: number) => ({
      challenge_id: "prize-2",
      cycle_start: pickemPrizeCycleStart(period!, place)!.toISOString(),
    });
    db.challenge_cycle_winners = [won(3)];
    expect((await pickEmAt(saturday))?.prize).toEqual({ headline: "$25 Gift Card", how: "Get 15 of 20 right this week" });
    db.challenge_cycle_winners = [won(1), won(2), won(3)];
    expect((await pickEmAt(saturday))?.prize).toBeNull();
  });
});

describe("a prize that can't be won isn't shown (P7, review R4 and R5)", () => {
  const SATURDAY_GAME = "2026-12-26T21:30:00.000Z";
  const MONDAY_GAME = "2026-12-29T01:15:00.000Z";
  // Monday of Week 16, 4 PM New York: one game left.
  const MONDAY = at("2026-12-28T21:00:00.000Z");
  const FREE = "Free Appetizer";
  const pickReads = () => reads.filter((name) => name === "pickem_picks").length;
  /** The picks read the board's own counts always make. */
  const BOARD_READS = 1;

  const nflTarget = (target: number, over: Row = {}): Row =>
    prize({ win_condition: "points_threshold", points_required_to_win: target, game_types: ["nfl-pickem"], ...over });
  const right = (name: string, count: number, startsAt = SATURDAY_GAME): Row[] =>
    Array.from({ length: count }, (_, index) => madePick(name, 100 + index, "won", startsAt));
  const shownAt = async (nowMs: number) => {
    reads.length = 0;
    return (await pickEmAt(nowMs))?.prize ?? null;
  };

  it("R4: a week that may have a game before its stored kickoff: a prize made that Wednesday isn't shown", async () => {
    db.nfl_pickem_weeks = [week(16, "2026-12-24", "2026-12-28", "2026-12-24T01:15:00.000Z"), WEEK_17];
    db.challenge_campaigns = [prize({ created_at: "2026-12-23T23:00:00.000Z" })];
    expect(await shownAt(SUNDAY)).toBeNull();
    // Made before the week's own Tuesday, it is.
    db.challenge_campaigns = [prize({ created_at: "2026-12-22T04:00:00.000Z" })];
    expect((await shownAt(SUNDAY))?.headline).toBe(FREE);
  });

  describe("NFL, get N right", () => {
    beforeEach(() => {
      db.tv_sports_games = [game(1, MONDAY_GAME)];
      db.challenge_campaigns = [nflTarget(10)];
    });

    it("one game left: hidden with nobody close, shown for a player with 9 right", async () => {
      expect(await shownAt(MONDAY)).toBeNull();
      db.pickem_picks = right("Maya", 8);
      expect(await shownAt(MONDAY)).toBeNull();
      db.pickem_picks = right("Maya", 9);
      expect(await shownAt(MONDAY)).toEqual({ headline: FREE, how: "Get 10 picks right this week" });
    });

    it("9 right and the last pick made: shown while it's open and while it's played, hidden once it's lost", async () => {
      const last = (status: string) => madePick("Maya", 1, status, MONDAY_GAME);
      db.pickem_picks = [...right("Maya", 9), last("pending")];
      expect(await shownAt(MONDAY)).not.toBeNull();
      db.tv_sports_games = [game(1, MONDAY_GAME, live)];
      expect(await shownAt(at(MONDAY_GAME) + 60_000)).not.toBeNull();
      db.pickem_picks = [...right("Maya", 9), last("lost")];
      expect(await shownAt(at(MONDAY_GAME) + 60_000)).toBeNull();
    });

    it("a pick on the open game isn't counted twice", async () => {
      db.pickem_picks = [...right("Maya", 8), madePick("Maya", 1, "pending", MONDAY_GAME)];
      expect(await shownAt(MONDAY)).toBeNull();
    });

    it("two players' picks are never added together, nor another bar's", async () => {
      db.pickem_picks = [
        ...right("Maya", 5),
        ...right("Dre", 5),
        ...right("Jess", 9).map((row) => ({ ...row, venue_id: "bar-2" })),
      ];
      expect(await shownAt(MONDAY)).toBeNull();
    });

    it("a player who already has 10 has the prize: they don't keep it up for the rest", async () => {
      db.challenge_campaigns = [nflTarget(10, { winner_quota: 3 })];
      db.pickem_picks = right("Maya", 10);
      expect(await shownAt(MONDAY)).toBeNull();
    });

    it("counts as the award does: only games that began after the prize was made", async () => {
      db.challenge_campaigns = [nflTarget(10, { created_at: "2026-12-26T22:00:00.000Z" })];
      db.pickem_picks = right("Maya", 9);
      expect(await shownAt(MONDAY)).toBeNull();
    });

    it("enough open games: shown, with no extra read", async () => {
      db.tv_sports_games = Array.from({ length: 10 }, (_, index) => game(index + 1, KICKOFF));
      expect(await shownAt(SUNDAY)).not.toBeNull();
      expect(pickReads()).toBe(BOARD_READS);
      db.tv_sports_games.pop();
      expect(await shownAt(SUNDAY)).toBeNull();
      expect(pickReads()).toBe(BOARD_READS + 1);
    });

    it("a game whose pick window has shut is no longer open", async () => {
      db.challenge_campaigns = [nflTarget(1)];
      expect(await shownAt(MONDAY)).not.toBeNull();
      db.venue_game_settings = [
        settings({
          pickem_pick_windows: { nfl: { open_day: "tue", open_time: "12:00", close_day: "sun", close_time: "12:00" } },
        }),
      ];
      expect(await shownAt(MONDAY)).toBeNull();
    });

    it("a failed picks read hides it, and is asked again next time", async () => {
      db.pickem_picks = right("Maya", 9);
      failing.add("pickem_picks");
      clearTvPickEmReads();
      expect((await getVenueScreenCarousel(BAR, MONDAY)).pickEm).toMatchObject({ prize: null, games: [{ pickable: true }] });
      failing.clear();
      expect((await getVenueScreenCarousel(BAR, MONDAY)).pickEm?.prize).not.toBeNull();
    });

    it("the picks are read once a minute", async () => {
      db.pickem_picks = right("Maya", 9);
      db.challenge_campaigns = [nflTarget(10), nflTarget(9, { id: "prize-3" })];
      clearTvPickEmReads();
      reads.length = 0;
      await Promise.all([getVenueScreenCarousel(BAR, MONDAY), getVenueScreenCarousel(BAR, MONDAY)]);
      await getVenueScreenCarousel(BAR, MONDAY + 20_000);
      expect(pickReads()).toBe(3 * BOARD_READS + 1);
      await getVenueScreenCarousel(BAR, MONDAY + TV_PICKEM_VENUE_CACHE_MS);
      expect(pickReads()).toBe(4 * BOARD_READS + 2);
    });

    it("a one-week prize is judged on its week", async () => {
      db.challenge_campaigns = [
        nflTarget(10, {
          recurring_type: "none",
          nfl_week_scope: { kind: "single_week", season: 2026, week: 16 },
          start_date: "2026-12-24",
          end_date: "2026-12-28",
        }),
      ];
      db.pickem_picks = right("Maya", 9, "2026-12-20T18:00:00.000Z");
      expect(await shownAt(MONDAY)).toBeNull();
      db.pickem_picks = right("Maya", 9);
      expect((await shownAt(MONDAY))?.how).toBe("Get 10 picks right in Week 16");
    });

    it("a season prize stays up mid-season, with no extra read; in its last week it is judged", async () => {
      db.challenge_campaigns = [
        nflTarget(60, {
          recurring_type: "none",
          nfl_week_scope: { kind: "season", season: 2026, fromWeek: 9 },
          start_date: "2026-11-05",
          end_date: "2027-01-11",
        }),
      ];
      expect((await shownAt(MONDAY))?.how).toBe("Get 60 picks right this season");
      expect(pickReads()).toBe(BOARD_READS);
      db.nfl_pickem_weeks = [WEEK_16];
      expect(await shownAt(MONDAY)).toBeNull();
      db.pickem_picks = right("Maya", 59, "2026-11-15T18:00:00.000Z");
      expect(await shownAt(MONDAY)).not.toBeNull();
    });
  });

  it("NFL, most right: nothing left to pick and nobody with a pick that can win", async () => {
    const during = at(MONDAY_GAME) + 60_000;
    db.tv_sports_games = [game(1, MONDAY_GAME, live)];
    db.challenge_campaigns = [prize()];
    expect(await shownAt(during)).toBeNull();
    db.pickem_picks = [madePick("Maya", 2, "lost", SATURDAY_GAME)];
    expect(await shownAt(during)).toBeNull();
    db.pickem_picks = [madePick("Maya", 1, "pending", MONDAY_GAME)];
    expect(await shownAt(during)).not.toBeNull();
    // The partner's minimum players, as the award step counts them.
    db.challenge_campaigns = [prize({ min_players: 2 })];
    expect(await shownAt(during)).toBeNull();
  });

  describe("Pick 'Em Prizes", () => {
    const TONIGHT = "2026-12-28T00:00:00.000Z";
    const EARLIER = "2026-12-23T00:00:00.000Z";
    const target = (over: Row = {}): Row =>
      pickemPrize({ win_condition: "points_threshold", points_required_to_win: 3, ...over });
    const made = (name: string, status: string, count: number, from = 100): Row[] =>
      Array.from({ length: count }, (_, index) =>
        nbaPick(name, from + index, status, EARLIER, { created_at: `2026-12-22T12:00:${String(index).padStart(2, "0")}.000Z` }),
      );
    beforeEach(() => {
      db.tv_sports_games = [nba(5, TONIGHT)];
    });

    it("judged only when the period ends tonight: before that the TV doesn't know the games left", async () => {
      db.challenge_campaigns = [target()];
      expect(await shownAt(SUNDAY)).toBeNull();
      db.tv_sports_games = [nba(5, "2026-12-27T00:00:00.000Z")];
      expect(await shownAt(at("2026-12-26T16:00:00.000Z"))).not.toBeNull();
      expect(pickReads()).toBe(BOARD_READS);
    });

    it("only the prize's own games and period count", async () => {
      db.challenge_campaigns = [target()];
      db.pickem_picks = [
        ...made("Maya", "won", 1),
        ...[1, 2, 3].map((id) => madePick("Maya", id, "won", EARLIER)),
        ...[7, 8].map((id) => nbaPick("Maya", id, "won", "2026-12-19T00:00:00.000Z")),
      ];
      expect(await shownAt(SUNDAY)).toBeNull();
      db.pickem_picks = made("Maya", "won", 2);
      expect(await shownAt(SUNDAY)).not.toBeNull();
    });

    it("a sport whose games the TV may not all have is never judged", async () => {
      db.challenge_campaigns = [target({ pickem_scope: { sports: ["nba", "mma"], leagues: [] } })];
      expect(await shownAt(SUNDAY)).not.toBeNull();
    });

    it("tiers: the best one still within reach, inside each player's picks", async () => {
      const tiers = serializePickEmPrizeTiers([tier(1, 2, 10), tier(2, 3, 25), tier(3, 4, 50)]);
      db.challenge_campaigns = [
        pickemPrize({ win_condition: "points_threshold", pickem_pick_limit: 4, pickem_tiers: tiers }),
      ];
      const headline = async () => (await shownAt(SUNDAY))?.headline ?? null;
      expect(await headline()).toBeNull();
      db.pickem_picks = [...made("Maya", "won", 1)];
      expect(await headline()).toBe("$10 Gift Card");
      db.pickem_picks = [...made("Maya", "won", 2), ...made("Maya", "lost", 1, 200)];
      expect(await headline()).toBe("$25 Gift Card");
      db.pickem_picks = made("Maya", "won", 3);
      expect(await headline()).toBe("$50 Gift Card");
      // All four picks used and graded: Maya is done, and one game is not enough for anyone else.
      db.pickem_picks = [...made("Maya", "won", 3), ...made("Maya", "lost", 1, 200)];
      expect(await headline()).toBeNull();
    });

    it("most right with a minimum number of picks: hidden when nobody can still make that many", async () => {
      db.challenge_campaigns = [pickemPrize({ pickem_min_picks: 3 })];
      db.pickem_picks = made("Maya", "won", 1);
      expect(await shownAt(SUNDAY)).toBeNull();
      db.pickem_picks = made("Maya", "won", 2);
      expect((await shownAt(SUNDAY))?.headline).toBe(FREE);
      db.challenge_campaigns = [pickemPrize({ pickem_min_picks: 1 })];
      db.pickem_picks = [];
      expect(await shownAt(SUNDAY)).not.toBeNull();
      expect(pickReads()).toBe(BOARD_READS);
    });
  });
});

describe("spreads (P12)", () => {
  const nflLine = (id: number, spread: number): Row => ({
    game_id: `${id}__${KICKOFF}__Away ${id}__Home ${id}`,
    starts_at: KICKOFF,
    home_team: "",
    away_team: "",
    home_spread: spread,
    away_spread: -spread,
    provider: "x",
    fetched_at: null,
    locked_at: null,
  });

  it("only where the bar plays the game with spreads", async () => {
    db.nfl_pickem_game_lines = [nflLine(1, -3.5)];
    expect(gameOf(await pickEmAt(SUNDAY), 1)?.homeSpread).toBeNull();
    db.venue_game_settings = [settings({ nfl_pickem_scoring_mode: "spread" })];
    expect(gameOf(await pickEmAt(SUNDAY), 1)?.homeSpread).toBe(-3.5);
    failing.add("nfl_pickem_game_lines");
    expect(gameOf(await pickEmAt(SUNDAY), 1)).toMatchObject({ homeSpread: null, pickable: true });
  });

  it("a bar with a pick window shows its own frozen line, the one its players see", async () => {
    db.venue_game_settings = [
      settings({
        nfl_pickem_scoring_mode: "spread",
        pickem_pick_windows: { nfl: { open_day: "sat", open_time: "12:00", close_day: "sun", close_time: "13:00" } },
      }),
    ];
    db.nfl_pickem_game_lines = [nflLine(1, -3.5)];
    db.pickem_venue_frozen_lines = [
      { ...nflLine(1, -6), venue_id: BAR, sport_key: "americanfootball_nfl", source_vendor: "x", frozen_at: KICKOFF },
      { ...nflLine(1, -9), venue_id: "bar-2", sport_key: "americanfootball_nfl", source_vendor: "x", frozen_at: KICKOFF },
    ];
    expect(gameOf(await pickEmAt(SUNDAY), 1)?.homeSpread).toBe(-6);
  });

  it("college: a game whose line isn't out can't be picked; with no line at all we don't know, so it can", async () => {
    db.tv_sports_games = [college(1, KICKOFF), college(2, KICKOFF)];
    expect((await pickEmAt(SUNDAY))?.games.map((entry) => entry.pickable)).toEqual([true, true]);
    db.pickem_game_lines = [{ ...nflLine(1, 7), sport_key: "americanfootball_ncaaf" }];
    const data = await pickEmAt(SUNDAY);
    expect(gameOf(data, 1)).toMatchObject({ pickable: true, homeSpread: 7 });
    expect(gameOf(data, 2)).toMatchObject({ pickable: false, homeSpread: null });
  });

  it("college: spreads that can't be read close the college games", async () => {
    db.venue_game_settings = [settings({ cfb_pickem_scoring_mode: "spread" })];
    db.tv_sports_games = [college(1, KICKOFF)];
    failing.add("pickem_game_lines");
    expect(gameOf(await pickEmAt(SUNDAY), 1)?.pickable).toBe(false);
  });

  it("college: a line saved for another day doesn't close today's games", async () => {
    // The open NFL week keeps college games on the board only for today, so Saturday's line comes with a later game.
    const later = "2026-12-29T18:00:00.000Z";
    db.venue_game_settings = [settings({ cfb_pickem_scoring_mode: "spread" })];
    db.tv_sports_games = [college(1, KICKOFF), college(2, later)];
    db.pickem_game_lines = [
      {
        ...nflLine(2, 7),
        game_id: `2__${later}__Away 2__Home 2`,
        starts_at: later,
        sport_key: "americanfootball_ncaaf",
      },
    ];
    expect(gameOf(await pickEmAt(SUNDAY), 1)?.pickable).toBe(true);
  });
});

describe("cost", () => {
  it("settings, prizes and winners are read once a minute per bar, the weeks less often", async () => {
    db.challenge_campaigns = [prize()];
    clearTvPickEmReads();
    const count = (table: string) => reads.filter((name) => name === table).length;
    await Promise.all([getVenueScreenCarousel(BAR, SUNDAY), getVenueScreenCarousel(BAR, SUNDAY)]);
    await getVenueScreenCarousel(BAR, SUNDAY + 20_000);
    expect([count("venue_game_settings"), count("challenge_cycle_winners"), count("nfl_pickem_weeks")]).toEqual([1, 1, 1]);
    await getVenueScreenCarousel(BAR, SUNDAY + TV_PICKEM_VENUE_CACHE_MS);
    expect([count("venue_game_settings"), count("challenge_cycle_winners"), count("nfl_pickem_weeks")]).toEqual([2, 2, 1]);
  });
});

describe("what was read and had nothing (docs/tv-live-game-polish-plan.md G8)", () => {
  const nothingAt = async (nowMs = SUNDAY) => {
    clearTvPickEmReads();
    return (await getVenueScreenCarousel(BAR, nowMs)).nothingFound;
  };
  const player = (points: number): Row => ({ venue_id: BAR, username: `P${points}`, points });
  const refreshedAt = (dueAt: string, answeredAt: string | null = "2026-12-27T15:30:00.000Z"): Row[] =>
    TV_SPORT_KEYS.map((sport_key) => ({ sport_key, due_at: dueAt, answered_at: answeredAt }));

  beforeEach(() => {
    db.tv_sports_games = [];
    db.tv_sports_refresh = refreshedAt("2026-12-27T20:00:00.000Z");
  });

  it("a bar with nothing at all", async () => {
    expect(await nothingAt()).toEqual({ pickEm: true, allTimeLeaderboard: "none", prizes: true });
  });

  it("a failed read is never nothing", async () => {
    failing.add("users");
    failing.add("challenge_campaigns");
    failing.add("tv_sports_games");
    expect(await nothingAt()).toEqual({});
  });

  it("a slide with something isn't there", async () => {
    db.tv_sports_games = [game(1, KICKOFF)];
    db.users = [player(3), player(2), player(1)];
    expect(await nothingAt()).toEqual({ prizes: true });
  });

  it("one or two players aren't a leaderboard, and aren't nobody", async () => {
    for (const users of [[player(5)], [player(5), player(4)]]) {
      db.users = users;
      clearTvPickEmReads();
      const answer = await getVenueScreenCarousel(BAR, SUNDAY);
      expect(answer.allTimeLeaderboard).toBeNull();
      expect(answer.nothingFound?.allTimeLeaderboard).toBe("few-players");
    }
  });

  it("no games means none only when everything behind that is known", async () => {
    expect((await nothingAt())?.pickEm).toBe(true);
    for (const table of ["nfl_pickem_weeks", "venue_game_settings", "tv_sports_refresh"]) {
      failing.add(table);
      expect(await nothingAt(), table).not.toHaveProperty("pickEm");
      failing.clear();
    }
  });

  it("no games in a copy nobody refreshed lately isn't none: the TV has just been switched on", async () => {
    db.tv_sports_refresh = refreshedAt("2026-12-27T15:55:00.000Z"); // due 5 minutes ago: the next poll gets it
    expect((await nothingAt())?.pickEm).toBe(true);
    db.tv_sports_refresh[3].due_at = "2026-12-27T09:00:00.000Z";
    expect(await nothingAt()).not.toHaveProperty("pickEm");
    db.tv_sports_refresh = [];
    expect(await nothingAt()).not.toHaveProperty("pickEm");
  });

  it("a league claimed, or asked in vain, isn't a league that answered (CR1.3)", async () => {
    const yesterday = "2026-12-26T02:00:00.000Z";
    for (const answeredAt of [yesterday, null]) {
      db.tv_sports_refresh = refreshedAt("2026-12-27T16:02:00.000Z", answeredAt); // claimed just now
      expect(await nothingAt(), "claimed").not.toHaveProperty("pickEm");
      db.tv_sports_refresh = refreshedAt("2026-12-27T16:30:00.000Z", answeredAt); // the feed didn't answer
      expect(await nothingAt(), "no answer").not.toHaveProperty("pickEm");
    }
    // One league without an answer is enough to not know.
    db.tv_sports_refresh = refreshedAt("2026-12-27T20:00:00.000Z");
    db.tv_sports_refresh[3].answered_at = yesterday;
    expect(await nothingAt()).not.toHaveProperty("pickEm");
  });

  it("a routine refresh, or one missed answer, doesn't take the message away (CR1.3)", async () => {
    // Answered 6 h ago, so due again now: claimed, then no answer, then asked again 30 minutes later.
    db.tv_sports_refresh = refreshedAt("2026-12-27T16:02:00.000Z", "2026-12-27T10:00:00.000Z");
    expect((await nothingAt())?.pickEm).toBe(true);
    db.tv_sports_refresh = refreshedAt("2026-12-27T16:30:00.000Z", "2026-12-27T10:00:00.000Z");
    expect((await nothingAt(SUNDAY + 29 * 60_000))?.pickEm).toBe(true);
    // A second miss does.
    db.tv_sports_refresh = refreshedAt("2026-12-27T17:00:00.000Z", "2026-12-27T10:00:00.000Z");
    expect(await nothingAt(SUNDAY + 45 * 60_000)).not.toHaveProperty("pickEm");
  });

  it("a pick window on another sport may take picks for days the board doesn't show", async () => {
    const window = { open_day: "tue", open_time: "12:00", close_day: "sat", close_time: "12:00" };
    db.venue_game_settings = [settings({ pickem_pick_windows: { nfl: window } })];
    expect((await nothingAt())?.pickEm).toBe(true);
    db.venue_game_settings = [settings({ pickem_pick_windows: { ncaaf: window } })];
    expect(await nothingAt()).not.toHaveProperty("pickEm");
  });

  it("asks when the copy was refreshed only with no game to show", async () => {
    db.tv_sports_games = [game(1, KICKOFF)];
    await nothingAt();
    expect(reads).not.toContain("tv_sports_refresh");
  });
});
