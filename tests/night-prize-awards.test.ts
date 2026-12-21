import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NightPayload } from "@/lib/crowdSourced/nights/live";
import type { NightResult } from "@/lib/crowdSourced/nights/shapes";
import { CROWD_SOURCED_NIGHT as NIGHT_RULES } from "@/lib/crowdSourced/rules";
import { CROWD_SOURCED_PRIZE_DEFINITION_ID } from "@/lib/crowdSourcedPrizes";
import type { ChallengeCampaign, OwnerSchedule } from "@/types";
import { advanceClock, api, closeWorld, openWorld, query, serverNow, uid, world } from "./helpers/crowdSourcedServer";

// Paying a Crowd Sourced game night's Prizes (docs/crowd-sourced-plan.md Phase 14): the real sweep on the real night SQL
// and the real award_cycle_winner. Only the campaigns themselves are stubbed.
const engine = vi.hoisted(() => ({
  prizes: [] as Record<string, unknown>[], updates: [] as Record<string, unknown>[], lists: [] as unknown[], calls: 0,
  failAfter: Infinity, failUpdate: false, failList: false, definitionLists: 0,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/crowdSourcedServer")).fakeAdmin }));
vi.mock("@/lib/challengeCampaigns", () => ({
  getCampaignCloseTimestampMs: (c: { endDate?: string }) => (c.endDate ? Date.parse(`${c.endDate}T23:59:59Z`) : null),
  listChallengeCampaigns: async (params: unknown) => {
    engine.lists.push(params);
    if (engine.failList) throw new Error("list down");
    // Everything, so the sweep has to choose its own.
    return engine.prizes.map((p) => ({ ...p }));
  },
  listActiveCampaignsForDefinition: async (definitionId: string) => {
    engine.definitionLists += 1;
    if (engine.failList) throw new Error("list down");
    return engine.prizes.filter((p) => p.rewardDefinitionId === definitionId && p.isActive && !p.winnerUserId).map((p) => ({ ...p }));
  },
  updateChallengeCampaign: async (input: Record<string, unknown>) => {
    if (engine.failUpdate) throw new Error("update down");
    engine.updates.push(input);
    Object.assign(engine.prizes.find((p) => p.id === input.id) ?? {}, input);
  },
  awardCycleWinner: async (a: { campaign: { id: string }; userId: string; venueId: string; cycleStart: Date; pointsEarned: number; winnerQuota: number }) => {
    engine.calls += 1;
    if (engine.calls > engine.failAfter) throw new Error("award down");
    const { query: run } = await import("./helpers/crowdSourcedServer");
    const [row] = await run<{ won: boolean; exhausted: boolean }>(
      `select * from award_cycle_winner($1, $2, $3, $4, $5, $6, null, null, now() + interval '7 days')`,
      [a.campaign.id, a.cycleStart.toISOString(), a.userId, a.venueId, a.pointsEarned, a.winnerQuota],
    );
    return row;
  },
}));

const { payNightPrizes: sweep } = await import("@/lib/nightPrizeAwards");
const { readUnpaidNights } = await import("@/lib/crowdSourced/server/nightPrizes");
const { nightSlots } = await import("@/lib/nightPrizeSlots");
/** The sweep without its hourly look, whatever the time; the hourly look has its own tests (CR2.4). */
const payNightPrizes = (options: Parameters<typeof sweep>[0] = {}) => sweep({ hourly: false, ...options });
const { changeNight, previewNightChange, settleNightPrizeBeforeEnding } = await import("@/lib/nightPrizeCascade");
const { cancelNightSchedule, updateNightSchedule } = await import("@/lib/crowdSourced/server/schedules");
const { isScheduleChangeSettlementError } = await import("@/lib/rewardGameSlotCascade");

const [NIGHT, SCHEDULE, PRIZE] = [uid(9101), uid(9001), uid(9201)];
const DATE = "2026-12-10"; // a Thursday
const START = Date.parse("2026-12-11T01:00:00Z");
const result = (more: Partial<NightResult> = {}): NightResult => ({
  reason: "played", winners: ["a"], rounds: 3,
  standings: [
    { team: "a", place: 1, total: 900, closing: 90, games: 3, finished: 3 },
    { team: "b", place: 2, total: 500, closing: 50, games: 3, finished: 3 },
  ],
  ...more,
});

/** One of a night's games, ended, with each player's answers in its summary (CR2.2: only answers count). */
type GameAt = { teams: [string, string]; answers: Record<number, number | string | undefined>; extraFor?: string; summary?: Record<string, unknown> };
let gameNo = 0;
const games = async (nightId: string, venue: string, teams: Record<string, number[]>, list: GameAt[]): Promise<void> => {
  for (const [round, g] of list.entries()) {
    gameNo += 1;
    const seats = g.teams.flatMap((team, side) => (teams[team] ?? []).filter((n) => n in g.answers).map((n) => ({
      id: `m${n}`, team: side === 0 ? "regulars" : "walk_ins", left: false, away: false, ...(g.answers[n] === undefined ? {} : { answers: g.answers[n] }),
    })));
    const game = uid(9500 + gameNo);
    await query(
      `insert into crowd_sourced_games (id, host_venue_id, code, channel_key, team_channel_keys, version, phase, phase_key, summary, ended_at)
       values ($1, $2, 'BCDF', 'k', '{}', 1, 'complete', 'complete:0', $3, now())`,
      [game, venue, JSON.stringify(g.summary ?? { phase: "complete", reason: "played", seats })],
    );
    await query(`insert into crowd_sourced_night_games (game_id, night_id, round, regulars_team, walk_ins_team, extra_for) values ($1, $2, $3, $4, $5, $6)`,
      [game, nightId, round + 1, g.teams[0], g.teams[1], g.extraFor ?? null]);
  }
};
/** Three games between the first two teams, every player answering in each. */
const allAnswer = (teams: Record<string, number[]>): GameAt[] => {
  const [a, b] = Object.keys(teams);
  if (!b) return [];
  const answers = Object.fromEntries(Object.values(teams).flat().map((n) => [n, 1]));
  return [1, 2, 3].map(() => ({ teams: [a, b], answers }));
};

const night = async (more: { id?: string; schedule?: string; date?: string; venue?: string; start?: number; over?: boolean; result?: NightResult; teams?: Record<string, number[]>; games?: GameAt[] } = {}) => {
  const id = more.id ?? NIGHT;
  const schedule = more.schedule ?? SCHEDULE;
  const [start, venue, over] = [more.start ?? START, more.venue ?? "v1", more.over ?? true];
  await query(`insert into crowd_sourced_schedules (id, venue_id, title, start_time, window_minutes) values ($1, $2, 'Night', now(), 90) on conflict do nothing`, [schedule, venue]);
  await query(
    `insert into crowd_sourced_nights (id, schedule_id, venue_id, occurrence_date, starts_at, ends_at, channel_key, version, phase, state, result, ended_at)
     values ($1, $2, $3, $4, to_timestamp($5::bigint / 1000.0), to_timestamp($5::bigint / 1000.0) + interval '90 minutes', 'k', 9, $6, '{}', $7, $8)`,
    [id, schedule, venue, more.date ?? DATE, start, over ? "over" : "playing", over ? JSON.stringify(more.result ?? result()) : null, over ? new Date(await serverNow()).toISOString() : null],
  );
  const teams = more.teams ?? { a: [1, 2, 3], b: [4, 5] };
  for (const [team, players] of Object.entries(teams)) {
    for (const n of players) {
      await query(`insert into crowd_sourced_night_members (night_id, member_id, user_id, venue_id, team_id, games, joined_at) values ($1, $2, $3, $4, $5, 3, to_timestamp($6))`, [id, `m${n}`, uid(n), venue, team, n]);
    }
  }
  if (over) await games(id, venue, teams, more.games ?? allAnswer(teams));
};
const prize = (more: Partial<ChallengeCampaign> & { pinned?: string } = {}) => {
  const { pinned, ...rest } = more;
  engine.prizes.push({
    id: PRIZE, name: "Crowd Sourced Challenge", createdAt: new Date(START - 86_400_000).toISOString(), venueIds: ["v1"], isActive: true, winnerUserId: null,
    winCondition: "game_winner", rewardDefinitionId: CROWD_SOURCED_PRIZE_DEFINITION_ID, recurringType: "weekly", winnerQuota: 5, minPlayers: null,
    gameWinnerSlots: [{ scheduleId: pinned ?? SCHEDULE, weekday: "thu" }], ...rest,
  });
};
const ledger = async (): Promise<string[]> =>
  (await query<{ winner_user_id: string }>(`select winner_user_id from challenge_cycle_winners order by n`)).map((r) => String(Number(r.winner_user_id.slice(-12))));
const unchecked = async (): Promise<number> => (await query(`select 1 from crowd_sourced_nights where ended_at is not null and prize_checked_at is null`)).length;

beforeEach(async () => {
  Object.assign(engine, { prizes: [], updates: [], lists: [], calls: 0, failAfter: Infinity, failUpdate: false, failList: false, definitionLists: 0 });
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "true");
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await openWorld();
  const award = /create or replace function public\.award_cycle_winner\([\s\S]*?\n\$\$;/.exec(readFileSync("supabase/migrations/20261014010000_live_trivia_ranked_places.sql", "utf8"));
  await world.db?.exec(`reset role;
    alter table challenge_campaigns add win_condition text, add name text, add prize_type text, add prize_gift_certificate_amount numeric, add prize_kind text,
      add prize_menu_item text, add prize_menu_item_name text, add prize_discount_kind text, add prize_discount_value numeric, add prize_pos_value_cents int, add prize_pos_delivery text;
    create table challenge_cycle_winners(n serial, challenge_id uuid, cycle_start timestamptz, winner_user_id uuid references users(id) on delete set null, venue_id text,
      points_earned int, prize_type text, prize_gift_certificate_amount numeric, unique (challenge_id, cycle_start, winner_user_id));
    create table challenge_campaign_redemptions(challenge_id uuid, winner_user_id uuid, venue_id text, cycle_start timestamptz, prize_expires_at timestamptz, reward_name text,
      prize_type text, prize_gift_certificate_amount numeric, prize_kind text, prize_menu_item text, prize_menu_item_name text, prize_discount_kind text, prize_discount_value numeric,
      prize_pos_value_cents int, prize_pos_delivery text, unique (challenge_id, winner_user_id, cycle_start));
    ${award?.[0]}
    insert into challenge_campaigns(id, win_condition, name) values ('${PRIZE}', 'game_winner', 'Crowd Sourced Challenge'), ('${uid(9202)}', 'game_winner', 'Other');`);
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a finished night", () => {
  it("pays each member of the winning team a coupon, for the night's own cycle, and is stamped", async () => {
    prize();
    await night();
    expect(await payNightPrizes()).toEqual({ nights: 1, awarded: 3, errors: [] });
    expect(await ledger()).toEqual(["1", "2", "3"]);
    const coupons = await query<{ cycle_start: Date; venue_id: string }>(`select cycle_start, venue_id from challenge_campaign_redemptions`);
    expect(coupons.map((c) => [new Date(c.cycle_start).getTime(), c.venue_id])).toEqual(Array(3).fill([START, "v1"]));
    expect((await query<{ points_earned: number }>(`select points_earned from challenge_cycle_winners`)).map((r) => r.points_earned)).toEqual([900, 900, 900]);
    expect([await unchecked(), engine.updates]).toEqual([0, []]);
  });

  it("is paid once, however often the sweep runs, and read once", async () => {
    prize();
    await night();
    await payNightPrizes();
    expect(await payNightPrizes()).toEqual({ nights: 0, awarded: 0, errors: [] });
    await query(`update crowd_sourced_nights set prize_checked_at = null`); // a stamp that was lost
    expect(await payNightPrizes()).toEqual({ nights: 1, awarded: 0, errors: [] });
    expect(await ledger()).toEqual(["1", "2", "3"]);
  });

  it("two sweeps at once pay each person once", async () => {
    prize({ winnerQuota: 2 });
    await night();
    const reports = await Promise.all([payNightPrizes(), payNightPrizes(), payNightPrizes()]);
    expect(reports.reduce((sum, r) => sum + (r?.awarded ?? 0), 0)).toBe(2);
    expect(await ledger()).toEqual(["1", "2"]);
  });

  it("stops at the partner's maximum, which the database holds too", async () => {
    prize({ winnerQuota: 2 });
    await night();
    await payNightPrizes();
    expect([await ledger(), engine.calls]).toEqual([["1", "2"], 2]);
    // Somebody paid deletes their account: their Prize isn't handed on.
    await query(`delete from users where id = $1`, [uid(1)]);
    await query(`update crowd_sourced_nights set prize_checked_at = null`);
    await payNightPrizes();
    expect((await query(`select 1 from challenge_cycle_winners`)).length).toBe(2);
  });

  it("pays both teams of a tie", async () => {
    prize();
    await night({ result: result({ winners: ["a", "b"], standings: result().standings.map((s) => ({ ...s, place: 1, total: 900, closing: 90 })) }) });
    await payNightPrizes();
    expect(await ledger()).toEqual(["1", "4", "2", "5", "3"]);
  });

  it("pays nobody, and isn't looked at again, when it wasn't a contest or too few came", async () => {
    prize({ minPlayers: 6 });
    await night();
    expect(await payNightPrizes()).toMatchObject({ nights: 1, awarded: 0 });
    for (const [i, bad] of [result({ reason: "cancelled" }), result({ reason: "no_show", winners: [], standings: [] }),
      result({ standings: result().standings.map((s) => ({ ...s, finished: 2, walkedOut: 1 })) })].entries()) {
      engine.prizes[0].minPlayers = null;
      await night({ id: uid(9110 + i), date: `2026-12-${17 + 7 * i}`, start: START + (i + 1) * 7 * 86_400_000, result: bad, teams: {} });
      expect(await payNightPrizes()).toMatchObject({ nights: 1, awarded: 0, errors: [] });
    }
    expect([await ledger(), await unchecked()]).toEqual([[], 0]);
  });

  it("stays unstamped until every award answered, then pays the rest", async () => {
    prize();
    await night();
    engine.failAfter = 1;
    expect(await payNightPrizes()).toMatchObject({ awarded: 0, errors: [{ scope: `${PRIZE}@${NIGHT}`, message: "award down" }] });
    expect([await ledger(), await unchecked()]).toEqual([["1"], 1]);
    engine.failAfter = Infinity;
    expect(await payNightPrizes()).toMatchObject({ awarded: 2, errors: [] });
    expect([await ledger(), await unchecked()]).toEqual([["1", "2", "3"], 0]);
  });

  it("isn't lost when the prizes can't be read, and one bad night doesn't stop the next", async () => {
    prize();
    await night();
    engine.failList = true;
    expect(await payNightPrizes()).toMatchObject({ errors: [{ scope: NIGHT, message: "list down" }] });
    expect(await unchecked()).toBe(1);
    engine.failList = false;
    await night({ id: uid(9120), date: "2026-12-17", start: START + 7 * 86_400_000, teams: { a: [1, 2], b: [3] } });
    expect(await payNightPrizes()).toMatchObject({ nights: 2, awarded: 5, errors: [] });
    expect(engine.lists.length, "a bar's prizes are read once a run").toBe(2);
  });

  it("a weekly Prize pays each week's night", async () => {
    prize();
    await night();
    await payNightPrizes();
    await night({ id: uid(9120), date: "2026-12-17", start: START + 7 * 86_400_000 });
    expect(await payNightPrizes()).toMatchObject({ awarded: 3 });
    expect(engine.updates).toEqual([]);
  });
});

describe("who answered, as the database counts it (CR2.2)", () => {
  it("a game counts for somebody only if they answered in it; an extra game counts toward the night's players, not its own team's games", async () => {
    const teams = { a: [1, 2], b: [3], c: [6, 7] };
    await night({
      teams,
      games: [
        { teams: ["a", "b"], answers: { 1: 1, 2: 0, 3: 2 } },
        { teams: ["a", "b"], answers: { 1: 1, 2: undefined, 3: 1 } }, // 2's count missing: none
        { teams: ["b", "c"], answers: { 3: 1, 6: 1 }, extraFor: "b" },
        { teams: ["a", "c"], answers: { 1: 4, 7: 1 }, extraFor: "c" },
        { teams: ["a", "b"], answers: {}, summary: { phase: "abandoned" } }, // closed by the cleanup: no seats
        { teams: ["a", "b"], answers: { 2: "lots" } }, // not a number: none, and no error
      ],
    });
    const read = async () => (await readUnpaidNights(null, 10))[0];
    const first = await read();
    expect(first.members.map((m) => `${Number(m.userId.slice(-12))}:${m.answered}`)).toEqual(["1:3", "2:0", "3:2", "6:1", "7:0"]);
    expect(first.players, "1, 3, 6 and 7").toBe(4);
    await query(`delete from users where id = $1`, [uid(3)]);
    const after = await read();
    expect([after.members.length, after.players], "a deleted account still counts").toEqual([4, 4]);
  });

  it("an out-of-date database function is an error, not a night with nobody in it", async () => {
    await night();
    world.rpcOverride = (name: string) => (name === "crowd_sourced_nights_unpaid" ? { data: [{ id: NIGHT, members: [] }], error: null } : null);
    prize();
    expect((await payNightPrizes().catch((e: Error) => e)) as Error).toBeInstanceOf(Error);
    world.rpcOverride = null;
    expect(await unchecked()).toBe(1);
    expect(await payNightPrizes()).toEqual({ nights: 1, awarded: 3, errors: [] });
  });
});

describe("a single night's Prize", () => {
  it("is spent by its night, whether or not anyone won", async () => {
    prize({ recurringType: "none" });
    await night();
    await payNightPrizes();
    expect(engine.updates).toEqual([{ id: PRIZE, isActive: false, winnerUserId: uid(1) }]);
    Object.assign(engine, { prizes: [], updates: [] });
    prize({ recurringType: "none", minPlayers: 50 });
    await night({ id: uid(9120), date: "2026-12-17", start: START + 7 * 86_400_000 });
    await payNightPrizes();
    expect(engine.updates).toEqual([{ id: PRIZE, isActive: false }]);
  });

  it("isn't spent by a night that was cancelled: its new date has it (F15)", async () => {
    prize({ recurringType: "none" });
    await night({ result: result({ reason: "cancelled" }) });
    expect(await payNightPrizes()).toMatchObject({ nights: 1, awarded: 0, errors: [] });
    expect([engine.updates, await ledger(), await unchecked()]).toEqual([[], [], 0]);
    await night({ id: uid(9120), date: "2026-12-17", start: START + 7 * 86_400_000, result: result({ reason: "no_show", winners: [], standings: [] }) });
    await payNightPrizes();
    expect(engine.updates, "a night nobody came to was still held").toEqual([{ id: PRIZE, isActive: false }]);
  });

  it("is spent later if that couldn't be saved, without paying again", async () => {
    prize({ recurringType: "none" });
    await night();
    engine.failUpdate = true;
    expect(await payNightPrizes()).toMatchObject({ errors: [{ message: "update down" }] });
    expect(await unchecked()).toBe(1);
    engine.failUpdate = false;
    expect(await payNightPrizes()).toMatchObject({ awarded: 0, errors: [] });
    expect([engine.updates.length, await ledger()]).toEqual([1, ["1", "2", "3"]]);
  });
});

describe("one sweep that sees two nights of a single night's Prize (CR2.4, F17)", () => {
  const twoNights = async (first: Partial<NightResult> = {}, more: Partial<ChallengeCampaign> = {}) => {
    prize({ recurringType: "none", winnerQuota: 1, ...more });
    await night({ teams: { a: [1], b: [4] }, result: result(first) });
    await night({ id: uid(9120), date: "2026-12-17", start: START + 7 * 86_400_000, teams: { a: [2], b: [5] } });
  };

  it("V: pays the first night only, and spends it once", async () => {
    await twoNights();
    expect(await payNightPrizes()).toEqual({ nights: 2, awarded: 1, errors: [] });
    expect([await ledger(), engine.updates, await unchecked()]).toEqual([["1"], [{ id: PRIZE, isActive: false, winnerUserId: uid(1) }], 0]);
  });

  it("only the first, also when its payment failed: the next run pays it, and the later night never does", async () => {
    await twoNights();
    engine.failAfter = 0;
    expect(await payNightPrizes()).toMatchObject({ nights: 2, awarded: 0, errors: [{ scope: `${PRIZE}@${NIGHT}` }] });
    expect([await ledger(), engine.calls, await unchecked()]).toEqual([[], 1, 1]);
    engine.failAfter = Infinity;
    expect(await payNightPrizes()).toMatchObject({ nights: 1, awarded: 1, errors: [] });
    expect([await ledger(), await unchecked(), engine.updates.length]).toEqual([["1"], 0, 1]);
  });

  it("a cancelled night before it doesn't spend it: the later night is paid (F15)", async () => {
    await twoNights({ reason: "cancelled" });
    expect(await payNightPrizes()).toMatchObject({ nights: 2, awarded: 1, errors: [] });
    expect(await ledger()).toEqual(["2"]);
  });

  it("a weekly Prize still pays both", async () => {
    await twoNights({}, { recurringType: "weekly" });
    expect(await payNightPrizes()).toMatchObject({ nights: 2, awarded: 2, errors: [] });
    expect([await ledger(), engine.updates]).toEqual([["1", "2"], []]);
  });
});

describe("a night that can't be ended (CR2.4, F23)", () => {
  /** Due long ago, at `venue`, and impossible to read: its state is empty. */
  const broken = async (id: string, venue: string, date = "2026-01-01") => {
    await query(`insert into crowd_sourced_schedules (id, venue_id, title, start_time, window_minutes) values ($1, $2, 'x', now() - interval '10 hours', 90) on conflict do nothing`, [uid(9002), venue]);
    await query(
      `insert into crowd_sourced_nights (id, schedule_id, venue_id, occurrence_date, starts_at, ends_at, channel_key, version, phase, state)
       values ($1, $2, $3, $4, public.test_now() - interval '10 hours', public.test_now() - interval '9 hours', 'k', 1, 'waiting', '{}')`,
      [id, uid(9002), venue, date],
    );
  };

  it("is reported under its own bar, and doesn't stop what is over from being paid", async () => {
    prize();
    await night();
    await broken(uid(9301), "v2");
    expect(await payNightPrizes()).toMatchObject({ awarded: 3, errors: [{ scope: `settle@${uid(9301)}`, venueId: "v2" }] });
  });

  it("doesn't hold up another bar's change, but does its own bar's", async () => {
    prize();
    await night();
    await broken(uid(9301), "v2");
    const write = vi.fn(async () => "written");
    const schedule: OwnerSchedule = {
      id: SCHEDULE, venueId: "v1", title: "Night", startTime: new Date(START).toISOString(), endTime: new Date(START + 5_400_000).toISOString(),
      timezone: "America/New_York", recurringType: "weekly", recurringDays: ["thu"], windowMinutes: 90, isActive: true, gameType: "crowd_sourced",
      createdAt: "", updatedAt: "",
    };
    expect((await changeNight(schedule, null, write)).value).toBe("written");
    expect(await ledger()).toEqual(["1", "2", "3"]);
    // The control: the same night at this bar, and the Prize back.
    engine.prizes[0].isActive = true;
    await query(`update crowd_sourced_nights set venue_id = 'v1' where id = $1`, [uid(9301)]);
    await query(`update crowd_sourced_schedules set venue_id = 'v1' where id = $1`, [uid(9002)]);
    const error = await changeNight(schedule, null, write).catch((e: unknown) => e);
    expect([isScheduleChangeSettlementError(error), write.mock.calls.length]).toEqual([true, 1]);
  });

  it("one whose bar can't be told holds up every change: it may be this bar's", async () => {
    prize();
    await night();
    world.rpcOverride = (name) => (name === "crowd_sourced_nights_due" ? { data: null, error: { message: "down" } } : null);
    const write = vi.fn(async () => "written");
    const schedule = { id: SCHEDULE, venueId: "v1", recurringType: "weekly", recurringDays: ["thu"], startTime: new Date(START).toISOString(), timezone: "America/New_York" } as OwnerSchedule;
    const error = await changeNight(schedule, null, write).catch((e: unknown) => e);
    expect([isScheduleChangeSettlementError(error), write.mock.calls.length]).toEqual([true, 0]);
  });

  it("a whole run of them is logged as stuck", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (let i = 0; i < 20; i += 1) await broken(uid(9310 + i), "v2", `2026-01-${String(i + 1).padStart(2, "0")}`);
    expect((await payNightPrizes())?.errors).toHaveLength(20);
    expect(errors.mock.calls.filter(([tag]) => tag === "[NightPrize] settle-failed")).toHaveLength(20);
    expect(errors.mock.calls.filter(([tag]) => tag === "[NightPrize] settle-stuck")).toEqual([["[NightPrize] settle-stuck", { failed: 20, limit: 20 }]]);
  });
});

describe("the wizard's nights (CR2.4, F24)", () => {
  const MIN = 60_000;
  const start = Date.parse("2026-12-11T01:00:00Z");
  const schedule = (recurringType: "none" | "weekly") => ({
    id: SCHEDULE, venueId: "v1", title: "Night", startTime: new Date(start).toISOString(), endTime: new Date(start + 90 * MIN).toISOString(),
    timezone: "America/New_York", recurringType, recurringDays: [], windowMinutes: 90, isActive: true, createdAt: "", updatedAt: "",
  });

  it("Q: a single night is offered until it begins, never after", () => {
    expect([-5, 0, 10, 89, 91].map((at) => nightSlots([schedule("none")], new Date(start + at * MIN)).length)).toEqual([1, 0, 0, 0, 0]);
  });

  it("a repeating one stays, whatever is being played", () => {
    expect([-5, 10, 89, 91].map((at) => nightSlots([schedule("weekly")], new Date(start + at * MIN)).length)).toEqual([1, 1, 1, 1]);
  });
});

describe("which Prizes", () => {
  const refused: [string, () => void][] = [
    ["another game's", () => prize({ rewardDefinitionId: "live_trivia_challenge" })],
    ["no definition's", () => prize({ rewardDefinitionId: null })],
    ["a points target's", () => prize({ winCondition: "points_threshold" })],
    ["an archived one", () => prize({ isActive: false })],
    ["one already spent", () => prize({ winnerUserId: uid(9) })],
    ["another bar's", () => prize({ venueIds: ["v2"] })],
    ["every bar's", () => prize({ venueIds: [] })],
    ["one pinned to another night", () => prize({ pinned: uid(9002) })],
    ["one pinned to another day", () => prize({ gameWinnerSlots: [{ scheduleId: SCHEDULE, weekday: "fri" }] })],
    ["one pinned to nothing", () => prize({ gameWinnerSlots: null })],
    ["one made after the night began", () => prize({ createdAt: new Date(START + 1000).toISOString() })],
    ["one with no date", () => prize({ createdAt: "" })],
    ["one that had ended", () => prize({ endDate: "2026-12-09" })],
    ["one with no maximum", () => prize({ winnerQuota: 0 })],
    ["one with a maximum nobody could have chosen", () => prize({ winnerQuota: 11 })],
  ];
  it("never one that wasn't this night's to win", async () => {
    await night();
    for (const [name, make] of refused) {
      engine.prizes = [];
      make();
      await query(`update crowd_sourced_nights set prize_checked_at = null`);
      expect(await payNightPrizes(), name).toMatchObject({ nights: 1, awarded: 0, errors: [] });
      expect([await ledger(), engine.calls, engine.updates], name).toEqual([[], 0, []]);
    }
    engine.prizes = [];
    prize({ createdAt: new Date(START).toISOString(), endDate: DATE.replace("10", "11") });
    await query(`update crowd_sourced_nights set prize_checked_at = null`);
    expect(await payNightPrizes(), "the control: one that was").toMatchObject({ awarded: 3 });
  });

  it("each of a night's own, independently", async () => {
    prize({ winnerQuota: 1 });
    prize({ id: uid(9202), winnerQuota: 2 });
    await night();
    expect(await payNightPrizes()).toMatchObject({ awarded: 3 });
    expect((await query<{ n: number }>(`select count(*)::int n from challenge_cycle_winners group by challenge_id order by 1`)).map((r) => r.n)).toEqual([1, 2]);
  });
});

it("switched off, it reads and pays nothing", async () => {
  prize();
  await night();
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
  world.calls = [];
  expect(await payNightPrizes()).toBeNull();
  expect([world.calls, engine.lists, await ledger()]).toEqual([[], [], []]);
});

it("on and idle, it costs two small calls", async () => {
  world.calls = [];
  expect(await payNightPrizes()).toEqual({ nights: 0, awarded: 0, errors: [] });
  expect(world.calls).toEqual(["crowd_sourced_nights_due", "crowd_sourced_nights_unpaid"]);
});

it("pays what is over even if an old night couldn't be ended", async () => {
  prize();
  await night();
  world.rpcOverride = (name) => (name === "crowd_sourced_nights_due" ? { data: null, error: { message: "down" } } : null);
  expect(await payNightPrizes()).toMatchObject({ awarded: 3, errors: [{ scope: "settle" }] });
});

describe("a partner's change to the night", () => {
  const schedule = (more: Partial<OwnerSchedule> = {}): OwnerSchedule => ({
    id: SCHEDULE, venueId: "v1", title: "Night", startTime: new Date(START).toISOString(), endTime: new Date(START + 5_400_000).toISOString(),
    timezone: "America/New_York", recurringType: "weekly", recurringDays: ["thu"], windowMinutes: 90, isActive: true, gameType: "crowd_sourced",
    createdAt: "", updatedAt: "", ...more,
  });
  const to = (more: Partial<OwnerSchedule> = {}) => {
    const { startTime, timezone, recurringType, recurringDays } = schedule(more);
    return { startTime, timezone, recurringType, recurringDays };
  };
  const write = vi.fn(async () => "written");
  beforeEach(() => write.mockClear());

  it("pays a night that just ended, then retires the Prize, then says so", async () => {
    prize();
    await night();
    const { value, report } = await changeNight(schedule(), null, write);
    expect([value, report.deactivated, await ledger()]).toEqual(["written", [PRIZE], ["1", "2", "3"]]);
    expect(engine.updates).toEqual([{ id: PRIZE, isActive: false }]);
  });

  it("changes nothing if what is owed couldn't be paid", async () => {
    prize();
    await night();
    engine.failAfter = 0;
    const error = await changeNight(schedule(), null, write).catch((e: unknown) => e);
    expect(isScheduleChangeSettlementError(error)).toBe(true);
    expect([write.mock.calls.length, engine.updates]).toEqual([0, []]);
  });

  it("is refused while the night is being played, with words the partner can act on", async () => {
    prize();
    await night({ over: false });
    const error = (await changeNight(schedule(), null, write).catch((e: unknown) => e)) as Error;
    expect([isScheduleChangeSettlementError(error), error.message]).toEqual([true, "This game night has a prize and is being played. Try again when it's over."]);
    expect([write.mock.calls.length, engine.updates]).toEqual([0, []]);
    engine.prizes = [];
    expect((await changeNight(schedule(), null, write)).value, "without a Prize nothing stands in the way").toBe("written");
  });

  it("keeps the Prize through a new time or title, and retires it when the night moves day or stops repeating", async () => {
    const keeps = [to({ startTime: new Date(START + 3_600_000).toISOString() }), to({ recurringDays: ["thu", "fri"] }), to({ recurringType: "daily", recurringDays: [] })];
    for (const change of keeps) {
      engine.prizes = [];
      prize();
      expect((await changeNight(schedule(), change, write)).report).toMatchObject({ deactivated: [], retiredForRecurrenceChange: [] });
    }
    const ends: [ReturnType<typeof to>, string][] = [[to({ recurringDays: ["fri"] }), "deactivated"], [to({ recurringType: "none", recurringDays: [] }), "retiredForRecurrenceChange"]];
    for (const [change, where] of ends) {
      engine.prizes = [];
      prize();
      expect((await changeNight(schedule(), change, write)).report).toMatchObject({ [where]: [PRIZE] });
    }
  });

  it("touches no other Prize", async () => {
    prize({ pinned: uid(9002) });
    prize({ id: uid(9202), rewardDefinitionId: "live_trivia_challenge" });
    await changeNight(schedule(), null, write);
    expect(engine.updates).toEqual([]);
    expect(await previewNightChange(schedule(), null)).toBeNull();
  });

  it("is told before they confirm, and nothing is written", async () => {
    prize();
    expect(await previewNightChange(schedule(), null)).toBe("Also ends: Crowd Sourced Challenge.");
    expect(await previewNightChange(schedule(), to())).toBeNull();
    expect([engine.updates, await ledger()]).toEqual([[], []]);
  });

  it("still happens if a Prize can't be retired, and reports it", async () => {
    prize();
    engine.failUpdate = true;
    const { value, report } = await changeNight(schedule(), null, write);
    expect([value, report.deactivated, report.errors]).toEqual(["written", [], [{ campaignId: PRIZE, message: "update down" }]]);
  });
});

describe("a partner's change while players are there (CR2.1)", () => {
  const [MIN, WEEK, NY] = [60_000, 7 * 86_400_000, "America/New_York"];
  const UNDER_WAY = "This game night has a prize and is being played. Try again when it's over.";
  let start = 0;
  const iso = (ms: number): string => new Date(ms).toISOString();
  const weekdayOf = (ms: number): string => new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: NY }).format(new Date(ms)).toLowerCase().slice(0, 3);
  type Type = "none" | "weekly";

  /** A night five minutes from now; with a Prize unless `more` is null. */
  const open = async (type: Type, more: Partial<ChallengeCampaign> | null = {}): Promise<void> => {
    start = Math.floor(((await serverNow()) + 5 * MIN) / 1000) * 1000;
    await query(
      `insert into crowd_sourced_schedules (id, venue_id, title, start_time, timezone, recurring_type, window_minutes)
       values ($1, 'v1', 'Game night', to_timestamp($2::bigint / 1000.0), $3, $4, $5)`,
      [SCHEDULE, start, NY, type, NIGHT_RULES.windowMinutes],
    );
    if (more) {
      prize({ recurringType: type, createdAt: iso(start - 86_400_000), gameWinnerSlots: [{ scheduleId: SCHEDULE, weekday: weekdayOf(start) }] as ChallengeCampaign["gameWinnerSlots"], ...more });
    }
  };
  const owner = (type: Type): OwnerSchedule => ({
    id: SCHEDULE, venueId: "v1", title: "Game night", startTime: iso(start), endTime: iso(start + NIGHT_RULES.windowMinutes * MIN), timezone: NY, recurringType: type,
    recurringDays: [], windowMinutes: NIGHT_RULES.windowMinutes, isActive: true, gameType: "crowd_sourced", createdAt: "", updatedAt: "",
  });
  /** What PATCH /api/owner/schedule/[id] does once validated; `between` runs after the look and before the write. */
  const edit = (type: Type, to: number, between?: () => Promise<unknown>, title = "Game night") =>
    changeNight(owner(type), { startTime: iso(to), timezone: NY, recurringType: type, recurringDays: [] }, async (protect) => {
      await between?.();
      return updateNightSchedule(SCHEDULE, { title, startTimeIso: iso(to), timezone: NY, recurringType: type, recurringDays: [] }, protect);
    });
  const cancel = (type: Type, between?: () => Promise<unknown>) =>
    changeNight(owner(type), null, async (protect) => {
      await between?.();
      return cancelNightSchedule(SCHEDULE, protect);
    });
  const refusal = async (change: Promise<unknown>): Promise<[boolean, string]> => {
    const error = (await change.catch((e: unknown) => e)) as Error;
    return [isScheduleChangeSettlementError(error), error?.message];
  };
  const stored = async () => (await query<{ start_ms: string; title: string; is_active: boolean }>(
    `select floor(extract(epoch from start_time) * 1000)::bigint::text start_ms, title, is_active from crowd_sourced_schedules where id = $1`, [SCHEDULE]))[0];

  const post = async (n: number, body: Record<string, unknown>) => {
    const { POST } = await import("@/app/api/crowd-sourced/night/route");
    const r = await POST(api.raw.post({ userId: uid(n), ...body }));
    return { status: r.status, body: (await r.json()) as NightPayload & { code: string } };
  };
  const sit = (n: number) => post(n, { type: "sit", team: null });
  const nightRow = async () =>
    (await query<{ id: string; phase: string; version: number; result: NightResult | null }>(`select id, phase, version, result from crowd_sourced_nights order by starts_at desc, created_at desc`))[0];
  const tick = async () => post(1, { type: "tick", nightId: (await nightRow()).id });
  const pass = async (ms: number): Promise<void> => {
    await advanceClock(ms);
    await query(`update crowd_sourced_night_members set last_seen_at = public.test_now(), rate_calls = 0 where live`);
    await query(`update crowd_sourced_seats set last_seen_at = public.test_now(), rate_calls = 0 where live`);
  };
  /**
   * Every game being played ends; the team `best` gets 500 and the other 100. Player n sent `answers(n)` answers (one each by default).
   * `summary` replaces any of the summary's fields (`phase: "abandoned"`: both teams had gone).
   */
  const endGames = async (best: string, answers: (n: number) => number = () => 1, more: Record<string, unknown> = {}): Promise<void> => {
    const games = await query<{ id: string; a: string; state: { seats: { id: string }[] } }>(
      `select g.id, n.regulars_team a, g.state from crowd_sourced_games g join crowd_sourced_night_games n on n.game_id = g.id where g.ended_at is null`);
    for (const g of games) {
      const first = g.a === best;
      const users = new Map((await query<{ seat_id: string; user_id: string }>(`select seat_id, user_id from crowd_sourced_seats where game_id = $1`, [g.id]))
        .map((s) => [s.seat_id, Number(s.user_id.slice(-12))]));
      const seats = g.state.seats.map((seat) => ({ ...seat, answers: answers(users.get(seat.id) ?? 0) }));
      const summary = { phase: "complete", reason: "played", winners: [first ? "regulars" : "walk_ins"], scores: { regulars: first ? 500 : 100, walk_ins: first ? 100 : 500 },
        closingPoints: { regulars: 10, walk_ins: 5 }, boardsFinished: 5, seats, ...more };
      await query(`update crowd_sourced_games set phase = $3, summary = $2, ended_at = public.test_now() where id = $1`,
        [g.id, JSON.stringify(summary), String(summary.phase)]);
      await query(`update crowd_sourced_seats set live = false where game_id = $1`, [g.id]);
    }
  };
  const nextRound = async () => {
    let reply = await tick();
    for (let i = 0; i < 6 && reply.body.night?.phase === "break"; i += 1) {
      await pass(20_000);
      reply = await tick();
    }
    return reply;
  };
  /** Players 1 and 2, a team each, the first round being played. Answers player 1's team. */
  const begin = async (type: Type, more: Partial<ChallengeCampaign> | null = {}): Promise<string> => {
    await open(type, more);
    const mine = (await sit(1)).body.me?.team ?? "";
    await sit(2);
    await pass(5 * MIN);
    await tick();
    return mine;
  };
  /** Plays to the end from a round being played; `best` wins every game. */
  const finish = async (best: string): Promise<void> => {
    for (let i = 0; i < 4; i += 1) {
      await endGames(best);
      await pass(10 * MIN);
      if ((await nextRound()).body.night?.phase === "over") return;
    }
  };

  beforeEach(async () => {
    for (const [key, value] of Object.entries({ CROWD_SOURCED_REHEARSAL_ENABLED: "", SESSION_SECRET: "", VENUE_PRESENCE_ENFORCEMENT: "", CROWD_SOURCED_AI_JUDGE_OFF: "true" })) {
      vi.stubEnv(key, value);
    }
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await query(`delete from crowd_sourced_boards`);
    const { makeBoard } = await import("./helpers/crowdSourcedSim");
    for (let i = 1; i <= 64; i += 1) {
      const b = makeBoard(`b${i}`, [40, 25, 15, 8], { style: i % 2 ? "spicy" : "standard" });
      await query(`insert into crowd_sourced_boards (id, question, style, topic, people, answers) values ($1, $2, $3, $4, $5, $6)`, [b.id, b.question, b.style, b.topic, b.people, JSON.stringify(b.answers)]);
    }
  });

  it("the control: a whole night pays its winner", async () => {
    const mine = await begin("weekly");
    await finish(mine);
    expect([(await nightRow()).result?.reason, await payNightPrizes()]).toEqual(["played", { nights: 1, awarded: 1, errors: [] }]);
  });

  it("J: the Wi-Fi drops for both teams in round 2: the winners of the other two are still paid (CR2.5, F20)", async () => {
    const mine = await begin("weekly");
    await endGames(mine);
    await pass(10 * MIN);
    await nextRound();
    await endGames(mine, () => 0, { phase: "abandoned", reason: undefined, winners: [] });
    await pass(MIN);
    await nextRound();
    await finish(mine);
    const done = await nightRow();
    expect([done.phase, done.result?.standings.map(({ team, games, finished, walkedOut }) => ({ team, games, finished, walkedOut }))]).toEqual(["over", [
      { team: mine, games: 3, finished: 2, walkedOut: 0 }, { team: expect.any(String), games: 3, finished: 2, walkedOut: 0 }]]);
    expect(await payNightPrizes()).toMatchObject({ nights: 1, awarded: 1, errors: [] });
    expect(await ledger()).toEqual(["1"]);
  });

  it("T: the winners' last opponent walks out: the winners are paid, and the one who left isn't (CR2.5, F20)", async () => {
    const mine = await begin("weekly");
    for (let round = 1; round <= 2; round += 1) {
      await endGames(mine);
      await pass(10 * MIN);
      await nextRound();
    }
    await endGames(mine, () => 1, { reason: "forfeit" });
    await pass(10 * MIN);
    await nextRound();
    const done = await nightRow();
    expect([done.phase, done.result?.standings.map(({ games, finished, walkedOut }) => [games, finished, walkedOut])]).toEqual(["over", [[3, 2, 0], [3, 2, 1]]]);
    expect(await payNightPrizes()).toMatchObject({ awarded: 1 });
    expect(await ledger()).toEqual(["1"]);
  });

  it.each([
    ["weekly, the last round, moved a week on", "weekly", 2, WEEK],
    ["a one-off, the last round, moved a week on", "none", 2, WEEK],
    ["weekly, the second round, two hours earlier from next week", "weekly", 1, -2 * 60 * MIN],
  ] as const)("%s: refused, and the night plays on and pays (F14)", async (_name, type, rounds, by) => {
    const mine = await begin(type);
    for (let i = 0; i < rounds; i += 1) {
      await endGames(mine);
      await pass(10 * MIN);
      await nextRound();
    }
    expect((await nightRow()).phase).toBe("playing");
    expect(await refusal(edit(type, start + by))).toEqual([true, UNDER_WAY]);
    expect([Number((await stored()).start_ms), engine.updates]).toEqual([start, []]);
    await finish(mine);
    const done = await nightRow();
    expect([done.result?.reason, done.result?.standings.map((row) => row.finished)]).toEqual(["played", [3, 3]]);
    expect(await payNightPrizes()).toMatchObject({ awarded: 1 });
    expect(await ledger()).toEqual(["1"]);
  });

  it("a one-off moved a week after one team sat down: cancelled tonight, the Prize kept, next week's winners paid (F15)", async () => {
    await open("none");
    await sit(1);
    await pass(25 * MIN);
    await tick();
    expect((await edit("none", start + WEEK)).report).toMatchObject({ deactivated: [], retiredForRecurrenceChange: [], errors: [] });
    await tick();
    expect((await nightRow()).result?.reason).toBe("cancelled");
    await payNightPrizes();
    expect([engine.updates, engine.prizes[0].isActive]).toEqual([[], true]);

    await advanceClock(start + WEEK - 5 * MIN - (await serverNow()));
    const mine = (await sit(1)).body.me?.team ?? "";
    await sit(2);
    await pass(5 * MIN);
    await tick();
    await finish(mine);
    expect((await nightRow()).result?.reason).toBe("played");
    expect(await payNightPrizes()).toMatchObject({ awarded: 1 });
    expect([await ledger(), engine.updates]).toEqual([["1"], [{ id: PRIZE, isActive: false, winnerUserId: uid(1) }]]);
  });

  it("a round that starts after the look but before the write: the database refuses, and nothing is retired (F16)", async () => {
    await open("weekly");
    await sit(1);
    await sit(2);
    await pass(5 * MIN);
    expect(await refusal(cancel("weekly", () => tick()))).toEqual([true, UNDER_WAY]);
    expect([(await nightRow()).phase, (await stored()).is_active, engine.updates]).toEqual(["playing", true, []]);
  });

  it("a change that gets there first: the round being started reads the calendar again, and none begins", async () => {
    await open("weekly");
    await sit(1);
    await sit(2);
    await pass(5 * MIN);
    world.beforeNightCommit = async () => {
      await cancel("weekly");
    };
    expect((await tick()).body.night?.phase).toBe("over");
    expect([(await nightRow()).result?.reason, (await query(`select 1 from crowd_sourced_night_games`)).length]).toEqual(["cancelled", 0]);
    expect(engine.updates).toEqual([{ id: PRIZE, isActive: false }]);
  });

  it("only the title can change while it is played", async () => {
    const mine = await begin("weekly");
    await edit("weekly", start, undefined, "Quiz night");
    expect([(await stored()).title, Number((await stored()).start_ms)]).toEqual(["Quiz night", start]);
    await finish(mine);
    expect(await payNightPrizes()).toMatchObject({ awarded: 1 });
  });

  it("without a Prize, a night being played can still be changed, as before", async () => {
    await begin("weekly", null);
    await edit("weekly", start + WEEK);
    expect(Number((await stored()).start_ms)).toBe(start + WEEK);
  });

  it("another bar's night being played doesn't stop this one's change", async () => {
    await open("weekly");
    await query(`insert into crowd_sourced_schedules (id, venue_id, title, start_time, window_minutes) values ($1, 'v2', 'x', public.test_now(), 90)`, [uid(9002)]);
    await query(`insert into crowd_sourced_nights (id, schedule_id, venue_id, occurrence_date, starts_at, ends_at, channel_key, version, phase, state)
      values ($1, $2, 'v2', '2026-12-01', public.test_now(), public.test_now() + interval '90 minutes', 'k', 1, 'playing', '{}')`, [uid(9301), uid(9002)]);
    await edit("weekly", start + 60 * MIN);
    expect(Number((await stored()).start_ms)).toBe(start + 60 * MIN);
  });

  it("two changes at once both land, one after the other, and a waiting night hears of each", async () => {
    await open("weekly");
    await sit(1);
    const before = (await nightRow()).version;
    await Promise.all([edit("weekly", start + 60 * MIN), edit("weekly", start + 30 * MIN, undefined, "Quiz night")]);
    expect((await nightRow()).version).toBe(before + 2);
    expect([start + 30 * MIN, start + 60 * MIN]).toContain(Number((await stored()).start_ms));
  });

  it("ending the Prize: refused while its night is played; after the last game, its winners are paid first (F25)", async () => {
    const mine = await begin("weekly");
    expect(await refusal(settleNightPrizeBeforeEnding(PRIZE, ["v1"]))).toEqual([true, UNDER_WAY]);
    expect(await ledger()).toEqual([]);
    await finish(mine);
    await settleNightPrizeBeforeEnding(PRIZE, ["v1"]);
    expect(await ledger()).toEqual(["1"]);
    engine.prizes[0].isActive = false; // archived, as deleteOwnerCompetition does next
    expect(await payNightPrizes()).toMatchObject({ awarded: 0 });
    expect(await ledger()).toEqual(["1"]);
  });

  describe("only people who answer count (CR2.2: F18, F21, F22)", () => {
    const sitOn = (n: number, team: string) => post(n, { type: "sit", team });
    /** Only `only` keep their phones open while the clock moves. */
    const passFor = async (ms: number, only: number[]): Promise<void> => {
      await advanceClock(ms);
      await query(`update crowd_sourced_night_members set last_seen_at = public.test_now(), rate_calls = 0 where live and user_id = any($1)`, [only.map(uid)]);
      await query(`update crowd_sourced_seats set last_seen_at = public.test_now(), rate_calls = 0 where live and user_id = any($1)`, [only.map(uid)]);
    };
    const nextRoundFor = async (only: number[]) => {
      let reply = await tick();
      for (let i = 0; i < 6 && reply.body.night?.phase === "break"; i += 1) {
        await passFor(20_000, only);
        reply = await tick();
      }
      return reply;
    };
    /** Plays the rounds left, `only` there throughout; player n answers `answers(n)` a game. */
    const finishWith = async (best: string, only: number[], answers: (n: number) => number): Promise<void> => {
      for (let i = 0; i < 4; i += 1) {
        await endGames(best, answers);
        await passFor(10 * MIN, only);
        if ((await nextRoundFor(only)).body.night?.phase === "over") return;
      }
    };
    /** The night is paid again from scratch, as if never checked. */
    const again = async (more: Partial<ChallengeCampaign>): Promise<void> => {
      for (const sql of ["delete from challenge_cycle_winners", "delete from challenge_campaign_redemptions", "update crowd_sourced_nights set prize_checked_at = null"]) await query(sql);
      Object.assign(engine.prizes[0], { isActive: true, winnerUserId: null, ...more });
    };

    it("one answer a game is enough", async () => {
      const mine = await begin("weekly", { minPlayers: 2 });
      await finish(mine);
      expect(await payNightPrizes()).toMatchObject({ awarded: 1, errors: [] });
      expect(await ledger()).toEqual(["1"]);
    });

    it("E: two who answered and eight who sat down and shut the page don't make a minimum of ten", async () => {
      await open("weekly", { minPlayers: 10, winnerQuota: 10 });
      const a = (await sit(1)).body.me?.team ?? "";
      const b = (await sit(2)).body.me?.team ?? "";
      await passFor(4 * MIN, [1, 2]);
      for (const n of [3, 4, 5, 6]) await sitOn(n, a);
      for (const n of [7, 8, 9, 10]) await sitOn(n, b);
      await passFor(MIN, [1, 2]);
      await tick();
      expect((await query(`select 1 from crowd_sourced_seats`)).length, "all ten have a seat").toBe(10);
      await finishWith(a, [1, 2], (n) => (n <= 2 ? 1 : 0));
      expect((await nightRow()).result?.reason).toBe("played");
      expect(await payNightPrizes()).toMatchObject({ awarded: 0, errors: [] });
      expect(await ledger()).toEqual([]);
      expect(console.info).toHaveBeenCalledWith("[NightPrize] checked", expect.objectContaining({ outcome: "below_minimum", players: 2, minPlayers: 10 }));
      await again({ minPlayers: 2 });
      expect(await payNightPrizes()).toMatchObject({ awarded: 1 });
      expect(await ledger(), "of team a, only the one who answered").toEqual(["1"]);
    });

    it("F: gone home in round 2 without a word: not paid, like the one who tapped Leave", async () => {
      await open("weekly");
      const a = (await sit(1)).body.me?.team ?? "";
      await sit(2);
      await sitOn(3, a);
      await sitOn(4, a);
      await pass(5 * MIN);
      await tick();
      await endGames(a);
      await pass(10 * MIN);
      await nextRound();
      await post(4, { type: "leave", nightId: (await nightRow()).id });
      // Player 3 has a seat in round 2 but answers nothing in it, and is gone after.
      await finishWith(a, [1, 2], (n) => (n === 3 || n === 4 ? 0 : 1));
      const seated = await query<{ games: number }>(`select games from crowd_sourced_night_members where user_id = $1`, [uid(3)]);
      expect(seated[0]?.games, "a seat in two games").toBe(2);
      expect(await payNightPrizes()).toMatchObject({ errors: [] });
      expect(await ledger()).toEqual(["1"]);
    });

    it("G: sat down early, played nothing, hopped onto the leaders after round 1: the founders are paid first", async () => {
      await open("weekly", { winnerQuota: 2 });
      await sit(9); // a team of their own, then quiet
      const a = (await sit(1)).body.me?.team ?? "";
      await sit(2);
      await sitOn(3, a);
      await passFor(5 * MIN, [1, 2, 3]);
      await tick();
      await endGames(a);
      await passFor(10 * MIN, [1, 2, 3]);
      expect((await sitOn(9, a)).status).toBe(200);
      await pass(0);
      await nextRound();
      await finish(a);
      const games = await query<{ n: string; games: number }>(`select right(user_id::text, 1) n, games from crowd_sourced_night_members where team_id = $1 order by joined_at`, [a]);
      expect(games.map((m) => `${m.n}:${m.games}`), "9 sat first and played two").toEqual(["9:2", "1:3", "3:3"]);
      await payNightPrizes();
      expect(await ledger()).toEqual(["1", "3"]);
    });

    it("H: a loser who deletes their account before the sweep still counts toward the minimum", async () => {
      const mine = await begin("weekly", { minPlayers: 2 });
      await finish(mine);
      await query(`delete from users where id = $1`, [uid(2)]);
      expect(await payNightPrizes()).toMatchObject({ awarded: 1, errors: [] });
      expect(await ledger()).toEqual(["1"]);
    });

    it.each([
      ["only stays open: below a minimum of 2, nobody is paid", false, []],
      ["types one letter a game: still wins at a minimum of 2, which is what choice (b)'s minimum of 6 is for", true, ["1"]],
    ] as const)("Y: one person, two phones, real games; the second phone %s", async (_name, second, paid) => {
      const { runUntil, secretBoards } = await import("./helpers/crowdSourcedServer");
      await begin("weekly", { minPlayers: 2 });
      // Real games to the end: phone 1 gives every answer; phone 2 types "q" a game (a wrong answer), or nothing.
      {
        for (let g = 0; g < 3; g += 1) {
          const [{ id }] = await query<{ id: string }>(`select id::text from crowd_sourced_games where ended_at is null`);
          const table = { id, code: "", players: [{ n: 1, seatId: "", team: "regulars" as const }] };
          const boards = await secretBoards(id);
          for (let guard = 0; guard < 120; guard += 1) {
            const view = await runUntil(table, (v) => ["tip_off", "turn", "swing", "closing", "complete", "abandoned"].includes(v.phase));
            if (view.phase === "complete" || view.phase === "abandoned") break;
            if (second) await api.act(2, id, { type: "submit", phaseKey: view.phaseKey, submissionId: `q${g}-${guard}`, text: "q" });
            const at = view.phase === "closing" ? 4 + (view.closing?.number ?? 1) : (view.board?.number ?? 1) - 1;
            for (const [i, answer] of boards[at].answers.entries()) {
              const now = (await api.view(1, id)).body.view;
              if (now.phaseKey !== view.phaseKey) break;
              await api.act(1, id, { type: "submit", phaseKey: now.phaseKey, submissionId: `x${g}-${guard}-${i}`, text: answer.label });
            }
            await runUntil(table, (v) => v.phaseKey !== view.phaseKey);
          }
          await pass(0);
          await nextRound();
        }
      }
      const done = await nightRow();
      expect([done.phase, done.result?.reason, done.result?.standings.map((row) => row.finished)]).toEqual(["over", "played", [3, 3]]);
      expect(await payNightPrizes()).toMatchObject({ errors: [] });
      expect(await ledger()).toEqual(paid);
    }, 120_000);
  });

  describe("the hourly look: a single night's Prize ends with its night (CR2.4, F24)", () => {
    const hourly = async (more: Parameters<typeof sweep>[0] = {}) => sweep({ hourly: true, now: new Date(await serverNow()), ...more });
    /** From the night's start to an hour after its end. */
    const AFTER_END = (NIGHT_RULES.windowMinutes + 60) * MIN;

    it("L: nobody ever opened the night: retired an hour after its end, never before, and nobody paid", async () => {
      await open("none");
      await advanceClock(5 * MIN + AFTER_END - MIN);
      expect(await hourly()).toMatchObject({ retired: 0, errors: [] });
      await advanceClock(2 * MIN);
      expect(await hourly()).toMatchObject({ retired: 1, errors: [] });
      expect([engine.updates, await ledger()]).toEqual([[{ id: PRIZE, isActive: false }], []]);
      expect(await hourly(), "and isn't read again").toMatchObject({ retired: 0 });
    });

    it("M: made after its night began: never paid, and retired once the night is over and checked", async () => {
      const mine = await begin("none", { createdAt: iso(Date.now() + 365 * 86_400_000) });
      await finish(mine);
      expect(await hourly()).toMatchObject({ nights: 1, awarded: 0, retired: 0 });
      await advanceClock(AFTER_END);
      expect(await hourly()).toMatchObject({ nights: 0, retired: 1 });
      expect([engine.updates, await ledger()]).toEqual([[{ id: PRIZE, isActive: false }], []]);
    });

    it("cancelled, or gone: retired at once, if no night of it is owed", async () => {
      await open("none");
      await query(`update crowd_sourced_schedules set is_active = false`);
      expect(await hourly()).toMatchObject({ retired: 1 });
      Object.assign(engine, { prizes: [], updates: [] });
      prize({ recurringType: "none", gameWinnerSlots: [{ scheduleId: uid(9009), weekday: "thu" }] as ChallengeCampaign["gameWinnerSlots"] });
      expect(await hourly()).toMatchObject({ retired: 1 });
    });

    it("kept: a night moved to a later date", async () => {
      await open("none");
      await advanceClock(5 * MIN + AFTER_END + MIN);
      await query(`update crowd_sourced_schedules set start_time = public.test_now() + interval '1 day'`);
      expect(await hourly()).toMatchObject({ retired: 0 });
      expect(engine.updates).toEqual([]);
    });

    it("kept: a night still being played after its schedule says it ended", async () => {
      await open("none");
      await sit(1);
      // Moved earlier behind the night's back: the night keeps its own end.
      await query(`update crowd_sourced_schedules set start_time = start_time - interval '3 hours'`);
      expect((await nightRow()).phase).toBe("waiting");
      expect(await hourly()).toMatchObject({ retired: 0 });
      expect(engine.updates).toEqual([]);
    });

    it("(e) kept: a night still being played an hour after its calendar block, with nothing reported failed (D138)", async () => {
      const mine = await begin("none");
      for (let m = 0; m <= NIGHT_RULES.windowMinutes + 60; m += 10) await pass(10 * MIN);
      expect(await hourly()).toMatchObject({ nights: 0, awarded: 0, retired: 0, errors: [] });
      expect([(await nightRow()).phase, engine.updates]).toEqual(["playing", []]);
      await finish(mine);
      expect((await nightRow()).result?.reason).toBe("played");
      expect(await hourly()).toMatchObject({ nights: 1, awarded: 1, errors: [] });
    });

    it("kept: a night over but not yet paid; then paid, and spent by its night", async () => {
      const mine = await begin("none");
      await finish(mine);
      await advanceClock(AFTER_END);
      engine.failAfter = 0;
      expect(await hourly()).toMatchObject({ awarded: 0, retired: 0 });
      expect(engine.updates).toEqual([]);
      engine.failAfter = Infinity;
      expect(await hourly()).toMatchObject({ awarded: 1, retired: 0 });
      expect([engine.updates, await ledger()]).toEqual([[{ id: PRIZE, isActive: false, winnerUserId: uid(1) }], ["1"]]);
    });

    it("kept: a single night's Prize whose night now repeats (a partner's change decides that one)", async () => {
      await open("none");
      await advanceClock(5 * MIN + AFTER_END + MIN);
      await query(`update crowd_sourced_schedules set recurring_type = 'weekly'`);
      expect(await hourly()).toMatchObject({ retired: 0 });
      expect(engine.updates).toEqual([]);
    });

    it("kept: a weekly Prize, whatever has passed", async () => {
      await open("weekly");
      await advanceClock(5 * MIN + AFTER_END + MIN);
      world.calls = [];
      expect(await hourly()).toMatchObject({ retired: 0 });
      expect([engine.updates, world.calls.includes("from:crowd_sourced_schedules")], "no schedules read without a single night's Prize").toEqual([[], false]);
    });

    it("once an hour, by the cron only: the run in the first five minutes, never a partner's change", async () => {
      await open("none");
      await advanceClock(5 * MIN + AFTER_END + MIN);
      const now = await serverNow();
      /** Minute `minute` of the next hour. */
      const at = (minute: number) => new Date(Math.floor(now / 3_600_000) * 3_600_000 + 3_600_000 + minute * MIN);
      expect(await sweep({ now: at(30) })).not.toHaveProperty("retired");
      expect(await sweep({ venueId: "v1", now: at(2) })).not.toHaveProperty("retired");
      expect(await sweep({ venueId: "v1", hourly: true })).not.toHaveProperty("retired");
      expect(engine.definitionLists).toBe(0);
      world.calls = [];
      expect(await sweep({ now: at(2) })).toMatchObject({ retired: 1 });
      expect([engine.definitionLists, world.calls]).toEqual([1, ["crowd_sourced_nights_due", "crowd_sourced_nights_unpaid", "from:crowd_sourced_schedules"]]);
    });

    it("a read that fails is reported, and retires nothing", async () => {
      await open("none");
      engine.failList = true;
      expect(await hourly()).toMatchObject({ errors: [{ scope: "retire", message: "list down" }] });
      expect(engine.updates).toEqual([]);
    });

    it("switched off, it reads nothing", async () => {
      await open("none");
      vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
      world.calls = [];
      expect(await hourly()).toBeNull();
      expect([world.calls, engine.definitionLists]).toEqual([[], 0]);
    });
  });
});
