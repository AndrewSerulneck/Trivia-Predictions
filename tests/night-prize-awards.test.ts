import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NightResult } from "@/lib/crowdSourced/nights/shapes";
import { CROWD_SOURCED_PRIZE_DEFINITION_ID } from "@/lib/crowdSourcedPrizes";
import type { ChallengeCampaign, OwnerSchedule } from "@/types";
import { closeWorld, openWorld, query, serverNow, uid, world } from "./helpers/crowdSourcedServer";

// Paying a Crowd Sourced game night's Prizes (docs/crowd-sourced-plan.md Phase 14): the real sweep on the real night SQL
// and the real award_cycle_winner. Only the campaigns themselves are stubbed.
const engine = vi.hoisted(() => ({
  prizes: [] as Record<string, unknown>[], updates: [] as Record<string, unknown>[], lists: [] as unknown[], calls: 0,
  failAfter: Infinity, failUpdate: false, failList: false,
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

const { payNightPrizes } = await import("@/lib/nightPrizeAwards");
const { changeNight, previewNightChange } = await import("@/lib/nightPrizeCascade");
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

const night = async (more: { id?: string; schedule?: string; date?: string; venue?: string; start?: number; over?: boolean; result?: NightResult; teams?: Record<string, number[]> } = {}) => {
  const id = more.id ?? NIGHT;
  const schedule = more.schedule ?? SCHEDULE;
  const [start, venue, over] = [more.start ?? START, more.venue ?? "v1", more.over ?? true];
  await query(`insert into crowd_sourced_schedules (id, venue_id, title, start_time, window_minutes) values ($1, $2, 'Night', now(), 90) on conflict do nothing`, [schedule, venue]);
  await query(
    `insert into crowd_sourced_nights (id, schedule_id, venue_id, occurrence_date, starts_at, ends_at, channel_key, version, phase, state, result, ended_at)
     values ($1, $2, $3, $4, to_timestamp($5::bigint / 1000.0), to_timestamp($5::bigint / 1000.0) + interval '90 minutes', 'k', 9, $6, '{}', $7, $8)`,
    [id, schedule, venue, more.date ?? DATE, start, over ? "over" : "playing", over ? JSON.stringify(more.result ?? result()) : null, over ? new Date(await serverNow()).toISOString() : null],
  );
  for (const [team, players] of Object.entries(more.teams ?? { a: [1, 2, 3], b: [4, 5] })) {
    for (const n of players) {
      await query(`insert into crowd_sourced_night_members (night_id, member_id, user_id, venue_id, team_id, games, joined_at) values ($1, $2, $3, $4, $5, 3, to_timestamp($6))`, [id, `m${n}`, uid(n), venue, team, n]);
    }
  }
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
  Object.assign(engine, { prizes: [], updates: [], lists: [], calls: 0, failAfter: Infinity, failUpdate: false, failList: false });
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
    await night({ result: result({ winners: ["a", "b"] }) });
    await payNightPrizes();
    expect(await ledger()).toEqual(["1", "4", "2", "5", "3"]);
  });

  it("pays nobody, and isn't looked at again, when it wasn't a contest or too few came", async () => {
    prize({ minPlayers: 6 });
    await night();
    expect(await payNightPrizes()).toMatchObject({ nights: 1, awarded: 0 });
    for (const [i, bad] of [result({ reason: "cancelled" }), result({ reason: "no_show", winners: [], standings: [] }),
      result({ standings: result().standings.map((s) => ({ ...s, finished: 2 })) })].entries()) {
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
