import { beforeEach, describe, expect, it, vi } from "vitest";

// "Contest won" alerts (docs/partner-dashboard-cleanup-plan.md Phase 7): which finished games get one, and which don't.

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  errors: {} as Record<string, string>,
  writes: [] as Array<{ table: string; op: string; value: unknown; options?: unknown }>,
  reads: [] as string[],
}));
const mocks = vi.hoisted(() => ({ ended: vi.fn(), totals: vi.fn(), flags: { squares: false, bracket: false, nights: false } }));

// Answers each read with the table's rows; the filters themselves are the database's job.
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      let write: { table: string; op: string; value: unknown; options?: unknown } | null = null;
      const answer = () => {
        if (state.errors[table]) return { data: null, error: { message: state.errors[table] } };
        if (!write) {
          state.reads.push(table);
          return { data: state.tables[table] ?? [], error: null };
        }
        state.writes.push(write);
        return { data: Array.isArray(write.value) ? write.value : [], error: null };
      };
      const builder: Record<string, unknown> = {
        then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) => Promise.resolve(answer()).then(resolve, reject),
      };
      for (const name of ["select", "eq", "in", "gt", "gte", "like", "lt", "limit", "order", "range", "returns"]) builder[name] = () => builder;
      for (const op of ["upsert", "update", "delete"]) {
        builder[op] = (value: unknown, options?: unknown) => {
          write = { table, op, value, options };
          return builder;
        };
      }
      return builder;
    },
  },
}));
vi.mock("@/lib/liveShowdownEngine", () => ({ findEndedOccurrences: mocks.ended }));
vi.mock("@/lib/liveTriviaWeekTotals", () => ({ loadLiveTriviaWeekTotals: mocks.totals }));
vi.mock("@/lib/results/adapters/liveTrivia", () => ({ liveTriviaGameKey: (schedule: string, date: string) => `${schedule}:${date}` }));
vi.mock("@/lib/results/adapters/bracket", () => ({
  bracketResultsGameKey: (tournament: string, kind: string) => `${tournament}:${kind}`,
  bracketGameTitle: (tournament: { gender: string; season: number }, kind: string) => `${tournament.gender} ${kind} ${tournament.season}`,
}));
vi.mock("@/lib/challengeCampaigns", () => ({}));
vi.mock("@/lib/bracketsStore", () => ({}));
vi.mock("@/lib/crowdSourced/flags", () => ({ canScheduleCrowdSourced: () => mocks.flags.nights, isCrowdSourcedEnabled: () => true }));
vi.mock("@/lib/seasonalGames", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  isSquaresEnabled: () => mocks.flags.squares,
  isBracketsEnabled: () => mocks.flags.bracket,
  isSeasonalAdminMenuOpen: () => true,
}));

import { deleteOldPartnerAlerts } from "@/lib/partnerAlerts/cleanup";
import { recordFinishedContests } from "@/lib/partnerAlerts/contestSweep";

const NOW = Date.parse("2026-12-20T03:00:00Z");
const MINUTE = 60_000;
const at = (minutesAgo: number) => new Date(NOW - minutesAgo * MINUTE).toISOString();
const START = NOW - 120 * MINUTE;

const trivia = (over: Row = {}) => ({ scheduleId: "s1", occurrenceDate: "2026-12-19", venueId: "bar", startMs: START, endMs: NOW - 5 * MINUTE, ...over });
const total = (userId: string, totalPoints: number) => ({ userId, totalPoints, reachedAt: null });
const KEY = "contest_won:live_trivia:s1:2026-12-19:bar";
const prizeAlert = (user: string, cycle: string, definition = "live_trivia_challenge", condition = "game_winner", venue = "bar") => ({
  id: "p1", kind: "prize_won", venue_id: venue, dedupe_key: "prize_won:p1", details: {},
  win: { cycle_start: cycle, winner_user_id: user, campaign: { reward_definition_id: definition, win_condition: condition } },
});
const written = () => state.writes.filter((write) => write.op === "upsert").flatMap((write) => write.value as Row[]);

beforeEach(() => {
  state.tables = { venue_owner_venues: [{ venue_id: "bar" }, { venue_id: "second" }] };
  state.errors = {};
  state.writes = [];
  state.reads = [];
  mocks.ended.mockReset().mockResolvedValue([]);
  mocks.totals.mockReset().mockResolvedValue([total("ana", 40), total("ben", 30)]);
  mocks.flags = { squares: false, bracket: false, nights: false };
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("Live Trivia", () => {
  it("costs only the schedules read while nothing has finished and the other games are off", async () => {
    expect(await recordFinishedContests({ nowMs: NOW })).toEqual({ games: 0, written: 0, corrected: 0, errors: [] });
    expect([mocks.ended.mock.calls.length, state.reads, state.writes]).toEqual([1, [], []]);
  });

  it("writes one alert for a finished game, naming its winner, once", async () => {
    mocks.ended.mockResolvedValue([trivia()]);
    expect(await recordFinishedContests({ nowMs: NOW })).toMatchObject({ games: 1, written: 1, errors: [] });
    expect(state.writes[0]).toMatchObject({ op: "upsert", options: { onConflict: "dedupe_key", ignoreDuplicates: true } });
    expect(written()).toEqual([
      { venue_id: "bar", kind: "contest_won", dedupe_key: KEY, details: { competition_id: "live_trivia", game_key: "s1:2026-12-19", winner_ids: ["ana"] } },
    ]);

    state.writes = [];
    mocks.totals.mockClear();
    state.tables.partner_alerts = [{ id: "a1", kind: "contest_won", venue_id: "bar", dedupe_key: KEY, details: { winner_ids: ["ana"] }, win: null }];
    await recordFinishedContests({ nowMs: NOW });
    expect([state.writes, mocks.totals.mock.calls]).toEqual([[], []]);
  });

  it("names everyone in a tie, and nobody when nobody scored", async () => {
    mocks.ended.mockResolvedValue([trivia()]);
    mocks.totals.mockResolvedValue([total("ana", 40), total("ben", 40), total("cat", 10)]);
    await recordFinishedContests({ nowMs: NOW });
    expect(written()[0].details).toMatchObject({ winner_ids: ["ana", "ben"] });
    state.writes = [];
    mocks.totals.mockResolvedValue([total("ana", 0)]);
    await recordFinishedContests({ nowMs: NOW });
    expect(state.writes).toEqual([]);
  });

  it("skips a venue nobody manages, before reading its scores", async () => {
    mocks.ended.mockResolvedValue([trivia({ venueId: "unmanaged" })]);
    expect((await recordFinishedContests({ nowMs: NOW })).games).toBe(0);
    expect(mocks.totals).not.toHaveBeenCalled();
  });

  it("leaves a game whose prize was won to the prize alert (P14), without reading its scores", async () => {
    mocks.ended.mockResolvedValue([trivia()]);
    state.tables.partner_alerts = [prizeAlert("ana", new Date(START).toISOString())];
    await recordFinishedContests({ nowMs: NOW });
    expect([state.writes, mocks.totals.mock.calls]).toEqual([[], []]);
  });

  it.each([
    ["a weekly prize", prizeAlert("ana", new Date(START).toISOString(), "live_trivia_challenge", "ranked_places")],
    ["another game's prize", prizeAlert("ana", new Date(START - 7 * 24 * 60 * MINUTE).toISOString())],
    ["another kind of prize", prizeAlert("ana", new Date(START).toISOString(), "squares_challenge")],
    ["another venue's prize", prizeAlert("ana", new Date(START).toISOString(), "live_trivia_challenge", "game_winner", "second")],
  ])("%s is a different win: the game keeps its own alert", async (_name, alert) => {
    mocks.ended.mockResolvedValue([trivia()]);
    state.tables.partner_alerts = [alert];
    await recordFinishedContests({ nowMs: NOW });
    expect(written()).toHaveLength(1);
  });

  it("waits up to an hour for prizes that failed this run, then writes anyway", async () => {
    mocks.ended.mockResolvedValue([trivia(), trivia({ scheduleId: "s0", endMs: NOW - 61 * MINUTE })]);
    await recordFinishedContests({ nowMs: NOW, liveTriviaPrizesSettled: false });
    expect(written().map((row) => row.dedupe_key)).toEqual(["contest_won:live_trivia:s0:2026-12-19:bar"]);
  });

  it("one game's scores failing never stops the others", async () => {
    mocks.ended.mockResolvedValue([trivia(), trivia({ scheduleId: "s2", venueId: "second" })]);
    mocks.totals.mockRejectedValueOnce(new Error("totals down"));
    const report = await recordFinishedContests({ nowMs: NOW });
    expect([report.written, report.errors]).toEqual([1, [{ scope: KEY, message: "totals down" }]]);
  });
});

describe("Super Bowl Squares", () => {
  const KICKOFF = "2026-12-19T23:30:00Z";
  const square = (user_id: string | null, points: number, over: Row = {}) => ({ user_id, points, voided_at: null, prize_checked_at: at(10), ...over });
  const event = (results: Row[]) => [{ id: "e1", kickoff_at: KICKOFF, completed_at: at(10), boards: [{ venue_id: "bar", results }] }];
  beforeEach(() => { mocks.flags.squares = true; });

  it("is won on the points the squares paid, voided grades left out", async () => {
    state.tables.squares_events = event([square("ana", 100), square("ben", 60), square("ben", 60), square("cat", 500, { voided_at: at(20) }), square(null, 0)]);
    await recordFinishedContests({ nowMs: NOW });
    expect(written()[0]).toMatchObject({ dedupe_key: "contest_won:squares:e1:bar", details: { competition_id: "squares", winner_ids: ["ben"] } });
  });

  it("only the winner's own prize replaces the alert", async () => {
    state.tables.squares_events = event([square("ana", 100), square("ben", 60)]);
    const halftime = "2026-12-19T23:30:02.001Z";
    state.tables.partner_alerts = [prizeAlert("ben", halftime, "squares_challenge")];
    await recordFinishedContests({ nowMs: NOW });
    expect(written()).toHaveLength(1);
    state.writes = [];
    state.tables.partner_alerts = [prizeAlert("ana", halftime, "squares_challenge")];
    await recordFinishedContests({ nowMs: NOW });
    expect(state.writes).toEqual([]);
  });

  it("waits while a winning square hasn't been checked for prizes", async () => {
    state.tables.squares_events = event([square("ana", 100, { prize_checked_at: null })]);
    await recordFinishedContests({ nowMs: NOW });
    expect(state.writes).toEqual([]);
  });

  it("follows a corrected score, and goes when nobody won after all", async () => {
    const alert = { id: "a1", kind: "contest_won", venue_id: "bar", dedupe_key: "contest_won:squares:e1:bar", details: { winner_ids: ["ana"] }, win: null };
    state.tables.partner_alerts = [alert];
    state.tables.squares_events = event([square("ana", 100)]);
    expect((await recordFinishedContests({ nowMs: NOW })).corrected).toBe(0);
    expect(state.writes).toEqual([]);
    state.tables.squares_events = event([square("ben", 100)]);
    expect((await recordFinishedContests({ nowMs: NOW })).corrected).toBe(1);
    expect(state.writes[0]).toMatchObject({ op: "update", value: { details: { winner_ids: ["ben"] } } });
    state.writes = [];
    state.tables.squares_events = event([square(null, 0)]);
    await recordFinishedContests({ nowMs: NOW });
    expect(state.writes[0].op).toBe("delete");
  });

  describe("a corrected score that changes the winner", () => {
    const HALFTIME = "2026-12-19T23:30:02.001Z";
    const alertFor = (...winner_ids: Array<string | null>) => ({
      id: "a1", kind: "contest_won", venue_id: "bar", dedupe_key: "contest_won:squares:e1:bar", details: { winner_ids }, win: null,
    });

    it("leaves the win to the new winner's prize alert (P14)", async () => {
      state.tables.partner_alerts = [alertFor("ana"), prizeAlert("ben", HALFTIME, "squares_challenge")];
      state.tables.squares_events = event([square("ben", 100)]);
      expect((await recordFinishedContests({ nowMs: NOW })).corrected).toBe(1);
      expect(state.writes.map((write) => write.op)).toEqual(["delete"]);
    });

    it("still follows it when the prize went to somebody else", async () => {
      state.tables.partner_alerts = [alertFor("ana"), prizeAlert("cat", HALFTIME, "squares_challenge")];
      state.tables.squares_events = event([square("ben", 100), square("cat", 20)]);
      await recordFinishedContests({ nowMs: NOW });
      expect(state.writes).toMatchObject([{ op: "update", value: { details: { winner_ids: ["ben"] } } }]);
    });

    it("waits up to an hour for the new winner's prizes, and goes if one lands later still", async () => {
      state.tables.partner_alerts = [alertFor("ana")];
      state.tables.squares_events = event([square("ben", 100, { prize_checked_at: null })]);
      await recordFinishedContests({ nowMs: NOW });
      expect(state.writes).toEqual([]);
      await recordFinishedContests({ nowMs: NOW + 60 * MINUTE });
      expect(state.writes.map((write) => write.op)).toEqual(["update"]);

      state.writes = [];
      state.tables.partner_alerts = [alertFor("ben"), prizeAlert("ben", HALFTIME, "squares_challenge")];
      state.tables.squares_events = event([square("ben", 100)]);
      await recordFinishedContests({ nowMs: NOW + 65 * MINUTE });
      expect(state.writes.map((write) => write.op)).toEqual(["delete"]);
    });

    // squares_results.user_id cascades: a deleted player's squares are gone, so the runner-up looks like the winner.
    it.each([[[null]], [[null, "ben"]]])("never replaces a winner who deleted their account (%j)", async (stored) => {
      state.tables.partner_alerts = [alertFor(...stored)];
      state.tables.squares_events = event([square("ben", 60)]);
      expect((await recordFinishedContests({ nowMs: NOW })).corrected).toBe(0);
      expect(state.writes).toEqual([]);
    });
  });

  it("failing doesn't stop Live Trivia", async () => {
    state.errors.squares_events = "squares down";
    mocks.ended.mockResolvedValue([trivia()]);
    const report = await recordFinishedContests({ nowMs: NOW });
    expect([report.written, report.errors]).toEqual([1, [{ scope: "squares", message: "squares down" }]]);
  });
});

describe("March Madness", () => {
  const entry = (venue_id: string, user_id: string, score: number, tiebreaker: number) => ({ id: `${venue_id}-${user_id}`, venue_id, user_id, score, tiebreaker, submitted_at: at(9000) });
  beforeEach(() => {
    mocks.flags.bracket = true;
    state.tables.bracket_tournaments = [{ id: "t1", gender: "men", created_at: "2026-11-01T10:00:30Z", championship_total: 140, season: 2027, purpose: "live", prizes_settled_at: at(10) }];
    state.tables.bracket_entries = [entry("bar", "ana", 90, 200), entry("bar", "ben", 90, 141), entry("second", "cat", 10, 100)];
  });

  it("names each venue's winner, by the bracket's own tiebreak", async () => {
    await recordFinishedContests({ nowMs: NOW });
    const main = written().filter((row) => String(row.dedupe_key).includes(":main:"));
    expect(main.map((row) => [row.venue_id, (row.details as Row).winner_ids])).toEqual([["bar", ["ben"]], ["second", ["cat"]]]);
  });

  it("keeps each bracket's own title, so two brackets read differently", async () => {
    await recordFinishedContests({ nowMs: NOW });
    const bar = written().filter((row) => row.venue_id === "bar").map((row) => (row.details as Row).game_title);
    expect(bar).toEqual(["men main 2027", "men second 2027"].slice(0, bar.length));
    expect(new Set(bar).size).toBe(bar.length);
  });

  it("reads no entries once the tournament's alerts are written", async () => {
    state.tables.partner_alerts = [{ id: "a1" }];
    await recordFinishedContests({ nowMs: NOW });
    expect([state.reads.includes("bracket_entries"), state.writes]).toEqual([false, []]);
  });
});

describe("Crowd Sourced game nights", () => {
  const night = (over: Row = {}) => ({
    id: "n1", venue_id: "bar", starts_at: new Date(START).toISOString(), ended_at: at(10), prize_checked_at: at(8),
    result: { reason: "played", winners: ["A"], standings: [], rounds: 3 },
    teams: [{ id: "A", name: 0, chosen: "The Regulars" }], members: [{ user_id: "ana", team_id: "A" }, { user_id: "ben", team_id: "B" }], ...over,
  });
  beforeEach(() => { mocks.flags.nights = true; });

  it("names the winning team and keeps nobody's id", async () => {
    state.tables.crowd_sourced_nights = [night()];
    await recordFinishedContests({ nowMs: NOW });
    expect(written()[0].details).toEqual({ competition_id: "crowd_sourced", game_key: "n1", winner_ids: [], team_names: ["The Regulars"] });
  });

  it("leaves a night whose winning team was paid to the prize alerts, and waits until its prizes are checked", async () => {
    state.tables.crowd_sourced_nights = [night()];
    state.tables.partner_alerts = [prizeAlert("ana", new Date(START).toISOString(), "crowd_sourced_challenge")];
    await recordFinishedContests({ nowMs: NOW });
    state.tables = { ...state.tables, partner_alerts: [], crowd_sourced_nights: [night({ prize_checked_at: null })] };
    await recordFinishedContests({ nowMs: NOW });
    expect(state.writes).toEqual([]);
  });
});

describe("the yearly cleanup", () => {
  it("deletes once, and nothing on a dry run or silently on an error", async () => {
    await deleteOldPartnerAlerts({ dryRun: true, nowMs: NOW });
    expect(state.writes).toEqual([]);
    await deleteOldPartnerAlerts({ nowMs: NOW });
    expect(state.writes).toMatchObject([{ table: "partner_alerts", op: "delete" }]);
    state.errors.partner_alerts = "locked";
    await expect(deleteOldPartnerAlerts({ nowMs: NOW })).rejects.toThrow("locked");
  });
});
