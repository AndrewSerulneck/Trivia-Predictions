import { beforeEach, describe, expect, it, vi } from "vitest";

// CR-LT1 (docs/rewards-system-plan.md): two payments to one player at the same moment both count toward a prize.
// Every table read and write here waits a tick, so two calls that read before they write really do overlap.
type ProgressRow = { id: string; challenge_id: string; user_id: string; venue_id: string; cycle_start: string; points_earned: number };

const db = vi.hoisted(() => ({
  progress: [] as Array<Record<string, unknown>>,
  campaigns: [] as Array<Record<string, unknown>>,
  awards: [] as Array<Record<string, unknown>>,
  failProgress: false,
}));

const tick = () => new Promise<void>((done) => setTimeout(done, 1));

const from = (table: string) => {
  const rows = () => (table === "challenge_campaigns" ? db.campaigns : table === "challenge_campaign_progress" ? db.progress : []);
  const filters: Array<[string, unknown]> = [];
  let patch: Record<string, unknown> | null = null;
  const run = async () => {
    await tick();
    const found = rows().filter((row) => filters.every(([col, value]) => row[col] === value));
    if (patch) found.forEach((row) => Object.assign(row, patch));
    return { data: found.map((row) => ({ ...row })), error: null };
  };
  const builder: Record<string, unknown> = {
    eq: (col: string, value: unknown) => {
      if (table !== "challenge_campaigns" || patch) filters.push([col, value]);
      return builder;
    },
    update: (values: Record<string, unknown>) => {
      patch = values;
      return builder;
    },
    insert: async (row: Record<string, unknown>) => {
      await tick();
      rows().push({ id: `row-${rows().length + 1}`, ...row });
      return { data: null, error: null };
    },
    maybeSingle: async () => ({ data: (await run()).data[0] ?? null, error: null }),
    then: (resolve: (value: unknown) => unknown, reject?: (error: unknown) => unknown) => run().then(resolve, reject),
  };
  for (const chained of ["select", "is", "in", "or", "order", "limit", "returns", "gte", "lte", "gt", "lt"]) builder[chained] = () => builder;
  return builder;
};

const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
  await tick();
  if (name === "add_challenge_campaign_progress") {
    if (db.failProgress) return { data: null, error: { code: "57014", message: "statement timeout" } };
    // One statement in Postgres: nothing runs between finding the row and adding to it.
    const row = (db.progress as ProgressRow[]).find(
      (r) => r.challenge_id === args.p_challenge_id && r.user_id === args.p_user_id && r.venue_id === args.p_venue_id && r.cycle_start === args.p_cycle_start,
    );
    if (row) {
      row.points_earned += Number(args.p_points);
      return { data: row.points_earned, error: null };
    }
    db.progress.push({
      id: "new", challenge_id: args.p_challenge_id, user_id: args.p_user_id, venue_id: args.p_venue_id,
      cycle_start: args.p_cycle_start, points_earned: Number(args.p_points),
    });
    return { data: Number(args.p_points), error: null };
  }
  if (name === "award_cycle_winner") {
    const won = !db.awards.some((award) => award.p_winner_user_id === args.p_winner_user_id);
    if (won) db.awards.push(args);
    return { data: [{ won, exhausted: false }], error: null };
  }
  throw new Error(`unexpected rpc: ${name}`);
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { from: (table: string) => from(table), rpc: (name: string, args: Record<string, unknown>) => rpc(name, args) } }));
vi.mock("@/lib/notifications", () => ({ createNotification: vi.fn(async () => {}) }));

import { applyChallengeCampaignPoints } from "@/lib/challengeCampaigns";

const EPOCH = new Date(0).toISOString();
const campaign = (overrides: Record<string, unknown> = {}) => ({
  id: "camp-1", created_at: "2026-12-01T00:00:00.000Z", name: "Earn 110 points", rules: "", venue_ids: ["bar"], schedule_type: "single_day",
  start_date: null, end_date: null, active_days: [], start_time: null, end_time: null, game_types: ["live-trivia", "bingo"],
  challenge_mode: "progress", point_multiplier: 1, points_required_to_win: 110, recurring_type: "none", winner_user_id: null,
  win_condition: "points_threshold", winner_quota: 5, is_active: true, ...overrides,
});
const pay = (gameType: "live-trivia" | "bingo", basePoints = 10) =>
  applyChallengeCampaignPoints({ userId: "player", venueId: "bar", gameType, basePoints, occurredAt: new Date("2026-12-31T20:00:00.000Z") });
const total = () => db.progress.map((row) => row.points_earned);

beforeEach(() => {
  db.progress = [{ id: "row-1", challenge_id: "camp-1", user_id: "player", venue_id: "bar", cycle_start: EPOCH, points_earned: 90 }];
  db.campaigns = [campaign()];
  db.awards = [];
  db.failProgress = false;
  rpc.mockClear();
});

describe("prize progress when two games pay at once", () => {
  it("counts both payments, and pays the prize they reach together once", async () => {
    const results = await Promise.all([pay("live-trivia"), pay("bingo")]);
    expect(total()).toEqual([110]);
    expect(results.map((result) => result.campaignUpdates[0]?.progress).sort()).toEqual([100, 110]);
    expect(db.awards).toHaveLength(1);
    expect(db.awards[0]).toMatchObject({ p_winner_user_id: "player", p_points_earned: 110 });
  });

  it("counts both when they are the player's first", async () => {
    db.progress = [];
    await Promise.all([pay("live-trivia"), pay("bingo")]);
    expect(total()).toEqual([20]);
  });

  it("still applies the prize's own multiplier", async () => {
    db.campaigns = [campaign({ point_multiplier: 2, points_required_to_win: 500 })];
    const result = await pay("bingo");
    expect(total()).toEqual([110]);
    expect(result).toMatchObject({ finalPoints: 20, multiplierApplied: 2, campaignUpdates: [{ challengeId: "camp-1", progress: 110, won: false }] });
  });
});

describe("prize progress when the database call fails", () => {
  it("still returns the game's points, awards nothing, and says so in the log", async () => {
    db.failProgress = true;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await pay("live-trivia", 50);
    expect(result).toEqual({ finalPoints: 50, multiplierApplied: 1, campaignUpdates: [] });
    expect(total()).toEqual([90]);
    expect(db.awards).toEqual([]);
    expect(log).toHaveBeenCalledWith("[PrizeProgress] add-failed", expect.objectContaining({ campaignId: "camp-1" }));
    // Not retried: a timed-out call may have been saved, and adding again would count it twice.
    expect(rpc).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
