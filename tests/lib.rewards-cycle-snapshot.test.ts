import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ── Fake chainable Supabase query builder ───────────────────────────────────
// Mirrors the reusable pattern in tests/lib.category-blitz-continuous-engine.test.ts:
// an in-memory table store with enough of the query-builder surface
// (select/eq/in/is/order/limit/returns/maybeSingle, plain-await via `then`,
// update/upsert) for getChallengeCampaignSnapshotForUser's read path.
type Row = Record<string, unknown>;

// Per-table .from() call counter — lets a test assert the query fan-out no longer
// scales with campaign count / historical cycle count (Phase 5 batching).
let fromCallCounts: Record<string, number> = {};

// Columns a test pretends are not in the database yet (a migration not applied):
// a select naming one answers PostgREST's 42703, like the real thing.
let missingColumns: Record<string, string[]> = {};
// Every select column list, per table — lets a test see the retry.
let selectLog: Array<{ table: string; cols: string }> = [];

function createFakeSupabase(store: Record<string, Row[]>) {
  class Builder {
    private filters: Array<(row: Row) => boolean> = [];
    private selectError: { code: string; message: string } | null = null;

    constructor(private table: string) {}

    select(cols?: string) {
      selectLog.push({ table: this.table, cols: cols ?? "*" });
      const missing = (missingColumns[this.table] ?? []).find((col) =>
        String(cols ?? "").split(",").map((c) => c.trim()).includes(col),
      );
      if (missing) {
        this.selectError = { code: "42703", message: `column ${this.table}.${missing} does not exist` };
      }
      return this;
    }
    eq(col: string, val: unknown) {
      this.filters.push((r) => r[col] === val);
      return this;
    }
    in(col: string, vals: unknown[]) {
      this.filters.push((r) => vals.includes(r[col]));
      return this;
    }
    // Range operators compare by INSTANT, like timestamptz at the DB — the
    // stored value and the bound can render differently ("+00:00" vs "...Z")
    // and still be the same moment.
    gte(col: string, val: string) {
      const boundMs = new Date(val).getTime();
      this.filters.push((r) => new Date(String(r[col])).getTime() >= boundMs);
      return this;
    }
    lt(col: string, val: string) {
      const boundMs = new Date(val).getTime();
      this.filters.push((r) => new Date(String(r[col])).getTime() < boundMs);
      return this;
    }
    is(col: string, val: null) {
      this.filters.push((r) => (r[col] ?? null) === val);
      return this;
    }
    order(_col: string, _opts?: { ascending?: boolean; nullsFirst?: boolean }) {
      return this;
    }
    limit(_n: number) {
      return this;
    }
    // Minimal PostgREST `.or("col.op.val,col.op.val")` support — only the
    // operators listChallengeCampaigns actually emits (array overlap `ov` and
    // `eq`), just enough for the venue_ids-scoping test below.
    or(expr: string) {
      const clauses = expr.split(",").map((clause) => {
        const [col, op, rawVal] = clause.split(".");
        return (r: Row) => {
          const arr = Array.isArray(r[col]) ? (r[col] as unknown[]) : [];
          if (op === "ov") {
            const val = rawVal.replace(/^\{|\}$/g, "");
            return arr.includes(val);
          }
          if (op === "eq") {
            const val = rawVal.replace(/^\{|\}$/g, "");
            return val === "" ? arr.length === 0 : arr.length === 1 && arr[0] === val;
          }
          return false;
        };
      });
      this.filters.push((r) => clauses.some((clause) => clause(r)));
      return this;
    }
    returns<T>() {
      return this as unknown as T;
    }

    private filtered(): Row[] {
      return (store[this.table] ?? []).filter((r) => this.filters.every((f) => f(r)));
    }

    async maybeSingle() {
      const rows = this.filtered();
      return { data: rows[0] ?? null, error: null };
    }

    then(
      resolve: (v: { data: Row[] | null; error: { code: string; message: string } | null }) => unknown,
      reject?: (e: unknown) => unknown,
    ) {
      const result = this.selectError
        ? { data: null, error: this.selectError }
        : { data: this.filtered(), error: null };
      return Promise.resolve(result).then(resolve, reject);
    }

    upsert(_payload: Row, _opts?: Record<string, unknown>) {
      return Promise.resolve({ data: null, error: null });
    }

    update(payload: Row) {
      const table = this.table;
      const filters = this.filters;
      return {
        eq: (col: string, val: unknown) => {
          const rows = (store[table] ?? []).filter(
            (r) => filters.every((f) => f(r)) && r[col] === val
          );
          for (const row of rows) Object.assign(row, payload);
          return Promise.resolve({ data: null, error: null });
        },
      };
    }
  }

  return {
    from: (table: string) => {
      fromCallCounts[table] = (fromCallCounts[table] ?? 0) + 1;
      return new Builder(table);
    },
  };
}

let store: Record<string, Row[]>;

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({
  get supabaseAdmin() {
    return createFakeSupabase(store);
  },
}));
vi.mock("@/lib/notifications", () => ({ createNotification: vi.fn(async () => {}) }));

import { getChallengeCampaignSnapshotForUser, listChallengeCampaigns, listChallengeCampaignWinsForUser, listWonOutCampaignIds } from "@/lib/challengeCampaigns";
import { serializePickEmPrizeTiers } from "@/lib/pickemPrizeTiers";

const VENUE_ID = "venue-1";
const NOW_ISO = "2026-07-20T18:00:00.000Z"; // Monday
const EPOCH_ISO = new Date(0).toISOString();

function campaignRow(overrides: Row = {}): Row {
  return {
    id: "camp-1",
    created_at: "2026-07-01T00:00:00.000Z",
    name: "Live Trivia Challenge",
    image_url: null,
    image_scale: null,
    image_focus_x: null,
    image_focus_y: null,
    image_fit: null,
    rules: "Earn 500 points in Live Trivia",
    venue_ids: [VENUE_ID],
    schedule_type: "single_day",
    active_days: [],
    start_date: null,
    start_time: null,
    end_day: null,
    end_time: null,
    end_date: null,
    game_types: ["live-trivia"],
    point_multiplier: 1,
    points_required_to_win: 500,
    recurring_type: "none",
    display_order: null,
    challenge_mode: "progress",
    leaderboard_display_limit: 10,
    leaderboard_tiebreaker: "first_to_score",
    winner_user_id: null,
    prize_type: "free_appetizer",
    prize_gift_certificate_amount: null,
    is_active: true,
    created_by_owner_id: null,
    winner_quota: 2,
    reward_definition_id: "live_trivia_challenge",
    prize_kind: null,
    prize_menu_item: null,
    prize_menu_item_name: null,
    prize_discount_kind: null,
    prize_discount_value: null,
    ...overrides,
  };
}

beforeEach(() => {
  store = {
    challenge_campaigns: [campaignRow()],
    users: [
      { id: "u1", username: "alice" },
      { id: "u2", username: "bob" },
      { id: "u3", username: "carol" },
    ],
    challenge_campaign_progress: [],
    venues: [{ id: VENUE_ID, timezone: "America/New_York" }],
    challenge_cycle_winners: [],
    challenge_campaign_redemptions: [],
  };
  fromCallCounts = {};
  missingColumns = {};
  selectLog = [];
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW_ISO));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getChallengeCampaignSnapshotForUser — multi-winner card state (Phase 6)", () => {
  it("gauge state: no winners yet, viewer has not won, quota remaining > 0", async () => {
    store.challenge_campaign_progress.push({
      id: "p1",
      challenge_id: "camp-1",
      user_id: "u3",
      venue_id: VENUE_ID,
      points_earned: 200,
      updated_at: NOW_ISO,
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });

    expect(card.viewerWon).toBe(false);
    expect(card.quotaRemaining).toBe(2);
    expect(card.winnerUsernames).toEqual([]);
    expect(card.progressPoints).toBe(200);
  });

  it("you-won state: viewer is among the current cycle's winners", async () => {
    store.challenge_cycle_winners.push({
      id: "w1",
      challenge_id: "camp-1",
      cycle_start: EPOCH_ISO,
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      points_earned: 600,
      finalized_at: "2026-07-20T10:00:00.000Z",
      prize_type: "free_appetizer",
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });

    expect(card.viewerWon).toBe(true);
    expect(card.quotaRemaining).toBe(1); // quota 2, 1 winner so far
    expect(card.winnerUsernames).toEqual(["alice"]);
  });

  it("quota-exhausted congrats state: quota filled by others, viewer did not win", async () => {
    store.challenge_cycle_winners.push(
      {
        id: "w1",
        challenge_id: "camp-1",
        cycle_start: EPOCH_ISO,
        winner_user_id: "u1",
        venue_id: VENUE_ID,
        points_earned: 600,
        finalized_at: "2026-07-20T09:00:00.000Z",
        prize_type: "free_appetizer",
      },
      {
        id: "w2",
        challenge_id: "camp-1",
        cycle_start: EPOCH_ISO,
        winner_user_id: "u2",
        venue_id: VENUE_ID,
        points_earned: 550,
        finalized_at: "2026-07-20T11:00:00.000Z",
        prize_type: "free_appetizer",
      }
    );

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });

    expect(card.viewerWon).toBe(false);
    expect(card.quotaRemaining).toBe(0);
    // Oldest-first ordering by finalized_at.
    expect(card.winnerUsernames).toEqual(["alice", "bob"]);
  });

  it("prizeClaimedAt reflects the viewer's OWN redemption row for the current cycle only", async () => {
    store.challenge_cycle_winners.push({
      id: "w1",
      challenge_id: "camp-1",
      cycle_start: EPOCH_ISO,
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      points_earned: 600,
      finalized_at: "2026-07-20T09:00:00.000Z",
      prize_type: "free_appetizer",
    });
    store.challenge_campaign_redemptions.push({
      challenge_id: "camp-1",
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      cycle_start: EPOCH_ISO,
      claimed_at: "2026-07-20T12:00:00.000Z",
      prize_expires_at: "2026-07-27T00:00:00.000Z",
      prize_redeemed_at: null,
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });
    expect(card.prizeClaimedAt).toBe("2026-07-20T12:00:00.000Z");

    const [otherViewerCard] = await getChallengeCampaignSnapshotForUser({ userId: "u2", venueId: VENUE_ID });
    expect(otherViewerCard.prizeClaimedAt).toBeNull();
  });

  it("batched resolution: multiple campaigns with DIFFERENT cycle starts resolve correctly in one snapshot call, ignoring prior-cycle history", async () => {
    // Venue tz is America/New_York (EDT = UTC-4 in July), so this Monday's weekly
    // cycle start is 2026-07-20T00:00 ET = 2026-07-20T04:00:00.000Z.
    const CAMP2_CYCLE = "2026-07-20T04:00:00.000Z";
    store.challenge_campaigns = [
      campaignRow({ id: "camp-1", winner_quota: 2 }), // one-time (epoch cycle)
      campaignRow({ id: "camp-2", recurring_type: "weekly", active_days: ["mon"], winner_quota: 1 }),
    ];
    store.challenge_cycle_winners.push(
      // camp-1 current cycle (epoch): u1 (alice) won.
      { id: "w1", challenge_id: "camp-1", cycle_start: EPOCH_ISO, winner_user_id: "u1", venue_id: VENUE_ID, points_earned: 600, finalized_at: "2026-07-20T10:00:00.000Z", prize_type: "free_appetizer" },
      // camp-2 current week: u2 (bob) won.
      { id: "w2", challenge_id: "camp-2", cycle_start: CAMP2_CYCLE, winner_user_id: "u2", venue_id: VENUE_ID, points_earned: 600, finalized_at: "2026-07-20T11:00:00.000Z", prize_type: "free_appetizer" },
      // camp-2 PRIOR weeks — must be ignored (unbounded history that the old code pulled).
      { id: "w3", challenge_id: "camp-2", cycle_start: "2026-07-13T04:00:00.000Z", winner_user_id: "u3", venue_id: VENUE_ID, points_earned: 600, finalized_at: "2026-07-13T11:00:00.000Z", prize_type: "free_appetizer" },
      { id: "w4", challenge_id: "camp-2", cycle_start: "2026-07-06T04:00:00.000Z", winner_user_id: "u1", venue_id: VENUE_ID, points_earned: 600, finalized_at: "2026-07-06T11:00:00.000Z", prize_type: "free_appetizer" }
    );

    const cards = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });
    const camp1 = cards.find((c) => c.id === "camp-1")!;
    const camp2 = cards.find((c) => c.id === "camp-2")!;

    // camp-1: u1 is the current (only) winner.
    expect(camp1.viewerWon).toBe(true);
    expect(camp1.winnerUsernames).toEqual(["alice"]);
    expect(camp1.quotaRemaining).toBe(1);

    // camp-2: current week's winner is bob; u1's win was a PRIOR week → not viewerWon.
    expect(camp2.viewerWon).toBe(false);
    expect(camp2.winnerUsernames).toEqual(["bob"]);
    expect(camp2.quotaRemaining).toBe(0);
  });

  it("fan-out does not scale with campaign count or cycle history: challenge_cycle_winners is read exactly once", async () => {
    store.challenge_campaigns = [
      campaignRow({ id: "camp-1" }),
      campaignRow({ id: "camp-2", recurring_type: "weekly", active_days: ["mon"], winner_quota: 1 }),
      campaignRow({ id: "camp-3", recurring_type: "weekly", active_days: ["mon"], winner_quota: 3 }),
    ];
    // Pile on historical rows across many cycles — the old per-campaign
    // listChallengeCycleWinners() would have pulled all of these.
    for (let week = 0; week < 10; week++) {
      const iso = new Date(Date.UTC(2026, 4, 4 + week * 7)).toISOString();
      store.challenge_cycle_winners.push(
        { id: `h2-${week}`, challenge_id: "camp-2", cycle_start: iso, winner_user_id: "u1", venue_id: VENUE_ID, points_earned: 600, finalized_at: iso, prize_type: "free_appetizer" },
        { id: `h3-${week}`, challenge_id: "camp-3", cycle_start: iso, winner_user_id: "u2", venue_id: VENUE_ID, points_earned: 600, finalized_at: iso, prize_type: "free_appetizer" }
      );
    }

    await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });

    // One batched read regardless of 3 campaigns × 10+ historical cycles.
    expect(fromCallCounts.challenge_cycle_winners).toBe(1);
  });

  it("recurring campaign resets the winner list per weekly cycle (not the epoch sentinel)", async () => {
    store.challenge_campaigns = [campaignRow({ recurring_type: "weekly", active_days: ["monday"], winner_quota: 1 })];
    // A win recorded in a PRIOR week's cycle must not count toward this week's quota.
    store.challenge_cycle_winners.push({
      id: "w-prior-week",
      challenge_id: "camp-1",
      cycle_start: "2026-07-13T00:00:00.000Z",
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      points_earned: 600,
      finalized_at: "2026-07-13T09:00:00.000Z",
      prize_type: "free_appetizer",
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u2", venueId: VENUE_ID });

    expect(card.viewerWon).toBe(false);
    expect(card.quotaRemaining).toBe(1);
    expect(card.winnerUsernames).toEqual([]);
  });
});

describe("getChallengeCampaignSnapshotForUser — game-winner rewards", () => {
  // A "game_winner" reward is keyed on the Live Trivia occurrence's own start
  // instant by the resolver cron, never on a computed cycle anchor. Resolving it
  // like a points-threshold reward matched zero rows, so a real winner's card sat
  // on "In Progress" forever while their coupon existed in the database.
  const GAME_START = "2026-07-19T23:00:00.000Z";

  function gameWinnerRow(overrides: Row = {}): Row {
    return campaignRow({
      win_condition: "game_winner",
      points_required_to_win: 1,
      winner_quota: 1,
      rules: "Win the Live Trivia game",
      ...overrides,
    });
  }

  it("recognizes the winner of the most recent game, despite the occurrence-keyed cycle", async () => {
    store.challenge_campaigns = [gameWinnerRow()];
    store.challenge_cycle_winners.push({
      id: "w1",
      challenge_id: "camp-1",
      cycle_start: GAME_START,
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      points_earned: 120,
      finalized_at: "2026-07-20T00:05:00.000Z",
      prize_type: "free_appetizer",
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });

    expect(card.viewerWon).toBe(true);
    expect(card.quotaRemaining).toBe(0);
    expect(card.winnerUsernames).toEqual(["alice"]);
  });

  it("shows a non-winner that the prize is claimed rather than still in progress", async () => {
    store.challenge_campaigns = [gameWinnerRow()];
    store.challenge_cycle_winners.push({
      id: "w1",
      challenge_id: "camp-1",
      cycle_start: GAME_START,
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      points_earned: 120,
      finalized_at: "2026-07-20T00:05:00.000Z",
      prize_type: "free_appetizer",
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });

    expect(card.viewerWon).toBe(false);
    expect(card.quotaRemaining).toBe(0);
    expect(card.winnerUsernames).toEqual(["alice"]);
  });

  it("resolves only the CURRENT cycle's games, not every game in history", async () => {
    // A recurring game-winner reward accumulates one ledger cycle per game
    // played. Venue tz is America/New_York (EDT), so a Monday-anchored weekly
    // reward's current cycle opened 2026-07-20T04:00:00Z.
    const THIS_MONDAY_GAME = "2026-07-20T14:00:00.000Z";
    const LAST_MONDAY_GAME = "2026-07-13T23:00:00.000Z";
    store.challenge_campaigns = [gameWinnerRow({ recurring_type: "weekly", active_days: ["mon"] })];
    store.challenge_cycle_winners.push(
      { id: "w-old", challenge_id: "camp-1", cycle_start: LAST_MONDAY_GAME, winner_user_id: "u2", venue_id: VENUE_ID, points_earned: 90, finalized_at: "2026-07-14T00:05:00.000Z", prize_type: "free_appetizer" },
      { id: "w-new", challenge_id: "camp-1", cycle_start: THIS_MONDAY_GAME, winner_user_id: "u1", venue_id: VENUE_ID, points_earned: 120, finalized_at: "2026-07-20T15:05:00.000Z", prize_type: "free_appetizer" }
    );

    const winnerCard = (await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID }))[0];
    const priorWinnerCard = (await getChallengeCampaignSnapshotForUser({ userId: "u2", venueId: VENUE_ID }))[0];

    expect(winnerCard.viewerWon).toBe(true);
    expect(winnerCard.winnerUsernames).toEqual(["alice"]);
    // Last week's winner does not still read as a winner this week.
    expect(priorWinnerCard.viewerWon).toBe(false);
  });

  // ── Per-PERIOD quota across several games in one cycle ─────────────────────
  // "1 winner reward every week" at a Tue+Thu venue is stored as winner_quota 2
  // (lib/rewardTerms.ts locks the count to the games in the period), and the
  // resolver awards each game under its OWN occurrence instant. Resolving only
  // the newest game's rows left quotaRemaining stuck at 1 forever, so the
  // "All Claimed" state was unreachable no matter how many games were decided.
  // Anchor is activeDays[0] = "tue" → cycle opened 2026-07-14T04:00:00Z (EDT).
  const TUE_GAME = "2026-07-14T23:00:00.000Z";
  const THU_GAME = "2026-07-16T23:00:00.000Z";
  const PRIOR_TUE_GAME = "2026-07-07T23:00:00.000Z";

  function tueThuRow(): Row {
    return gameWinnerRow({
      recurring_type: "weekly",
      active_days: ["tue", "thu"],
      winner_quota: 2,
    });
  }

  it("counts EVERY game inside the current cycle toward the period quota", async () => {
    store.challenge_campaigns = [tueThuRow()];
    store.challenge_cycle_winners.push(
      { id: "w-tue", challenge_id: "camp-1", cycle_start: TUE_GAME, winner_user_id: "u1", venue_id: VENUE_ID, points_earned: 120, finalized_at: "2026-07-15T00:05:00.000Z", prize_type: "free_appetizer" },
      { id: "w-thu", challenge_id: "camp-1", cycle_start: THU_GAME, winner_user_id: "u2", venue_id: VENUE_ID, points_earned: 110, finalized_at: "2026-07-17T00:05:00.000Z", prize_type: "free_appetizer" },
      // Prior cycle — must not leak into this week's count.
      { id: "w-prior", challenge_id: "camp-1", cycle_start: PRIOR_TUE_GAME, winner_user_id: "u3", venue_id: VENUE_ID, points_earned: 100, finalized_at: "2026-07-08T00:05:00.000Z", prize_type: "free_appetizer" }
    );

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });

    // Both of the week's games are decided, so the reward reads as fully claimed.
    expect(card.quotaRemaining).toBe(0);
    expect(card.winnerUsernames).toEqual(["alice", "bob"]);
    expect(card.viewerWon).toBe(true);
  });

  it("still shows quota remaining when only some of the cycle's games are decided", async () => {
    store.challenge_campaigns = [tueThuRow()];
    store.challenge_cycle_winners.push({
      id: "w-tue", challenge_id: "camp-1", cycle_start: TUE_GAME, winner_user_id: "u1", venue_id: VENUE_ID, points_earned: 120, finalized_at: "2026-07-15T00:05:00.000Z", prize_type: "free_appetizer",
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });

    // Tuesday's game is decided; Thursday's prize is still on offer.
    expect(card.quotaRemaining).toBe(1);
    expect(card.winnerUsernames).toEqual(["alice"]);
    expect(card.viewerWon).toBe(false);
  });

  it("finds the coupon for a winner of an EARLIER game in the cycle", async () => {
    // The redemption row is keyed on the occurrence instant its award_cycle_winner
    // transaction ran for — Tuesday's game — not on the cycle anchor, and not on
    // the newest game in the cycle.
    store.challenge_campaigns = [tueThuRow()];
    store.challenge_cycle_winners.push(
      { id: "w-tue", challenge_id: "camp-1", cycle_start: TUE_GAME, winner_user_id: "u1", venue_id: VENUE_ID, points_earned: 120, finalized_at: "2026-07-15T00:05:00.000Z", prize_type: "free_appetizer" },
      { id: "w-thu", challenge_id: "camp-1", cycle_start: THU_GAME, winner_user_id: "u2", venue_id: VENUE_ID, points_earned: 110, finalized_at: "2026-07-17T00:05:00.000Z", prize_type: "free_appetizer" }
    );
    store.challenge_campaign_redemptions.push({
      challenge_id: "camp-1",
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      cycle_start: TUE_GAME,
      claimed_at: "2026-07-15T01:00:00.000Z",
      prize_expires_at: "2026-07-22T00:00:00.000Z",
      prize_redeemed_at: null,
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });
    expect(card.prizeClaimedAt).toBe("2026-07-15T01:00:00.000Z");
  });

  it("reads as a fresh, unwon reward before any game has resolved it", async () => {
    store.challenge_campaigns = [gameWinnerRow()];

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });

    expect(card.viewerWon).toBe(false);
    expect(card.quotaRemaining).toBe(1);
    expect(card.winnerUsernames).toEqual([]);
  });

  it("falls back to the latest-row rule for a recurring reward with no resolvable weekday anchor", async () => {
    // computeCycleStart returns the epoch sentinel for a "weekly" campaign whose
    // activeDays[0] is missing — createReward refuses to create one this way, but
    // an admin-edited row could still land here. It must not be mistaken for a
    // real window starting at the epoch (which would just read as empty).
    store.challenge_campaigns = [gameWinnerRow({ recurring_type: "weekly", active_days: [] })];
    store.challenge_cycle_winners.push({
      id: "w1", challenge_id: "camp-1", cycle_start: GAME_START, winner_user_id: "u1", venue_id: VENUE_ID, points_earned: 120, finalized_at: "2026-07-20T00:05:00.000Z", prize_type: "free_appetizer",
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });

    expect(card.viewerWon).toBe(true);
    expect(card.winnerUsernames).toEqual(["alice"]);
  });

  it("resolves the viewer's claimed-at for an occurrence-keyed redemption", async () => {
    store.challenge_campaigns = [gameWinnerRow()];
    store.challenge_cycle_winners.push({
      id: "w1",
      challenge_id: "camp-1",
      cycle_start: GAME_START,
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      points_earned: 120,
      finalized_at: "2026-07-20T00:05:00.000Z",
      prize_type: "free_appetizer",
    });
    store.challenge_campaign_redemptions.push({
      challenge_id: "camp-1",
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      cycle_start: GAME_START,
      claimed_at: "2026-07-20T01:00:00.000Z",
      prize_expires_at: "2026-07-27T00:00:00.000Z",
      prize_redeemed_at: null,
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });

    expect(card.prizeClaimedAt).toBe("2026-07-20T01:00:00.000Z");
  });

  it("leaves the batched read untouched for venues with no game-winner reward", async () => {
    store.challenge_campaigns = [campaignRow({ id: "camp-1" }), campaignRow({ id: "camp-2" })];

    await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });

    expect(fromCallCounts.challenge_cycle_winners).toBe(1);
  });
});

describe("listChallengeCampaignWinsForUser — one-time reward epoch handling", () => {
  // Postgres/PostgREST renders timestamptz as "+00:00"-offset text (no
  // milliseconds), never as a JS Date's toISOString() ("...Z", millisecond
  // padded) — even for the exact same instant. A naive string comparison
  // against `new Date(0).toISOString()` would fail to recognize this as the
  // epoch sentinel.
  const POSTGRES_EPOCH = "1970-01-01T00:00:00+00:00";

  it("treats a Postgres-style epoch cycle_start as a one-time reward (cycleStart null)", async () => {
    store.challenge_campaign_redemptions.push({
      challenge_id: "camp-1",
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      cycle_start: POSTGRES_EPOCH,
      claimed_at: "2026-07-20T12:00:00.000Z",
      prize_expires_at: "2026-07-27T00:00:00.000Z",
      prize_redeemed_at: null,
    });

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.cycleStart).toBeNull();
  });

  it("keeps a real recurring cycle_start intact (not mistaken for the epoch sentinel)", async () => {
    store.challenge_campaigns = [campaignRow({ recurring_type: "weekly", active_days: ["monday"], winner_quota: 1 })];
    store.challenge_campaign_redemptions.push({
      challenge_id: "camp-1",
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      cycle_start: "2026-07-13T00:00:00+00:00",
      claimed_at: "2026-07-13T12:00:00.000Z",
      prize_expires_at: "2026-07-20T00:00:00.000Z",
      prize_redeemed_at: null,
    });

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.cycleStart).toBe("2026-07-13T00:00:00+00:00");
  });

  // docs/reward-live-redemption-plan.md Phase 1: the wallet sends this id back on Redeem so the
  // server redeems exactly the coupon on screen.
  it("carries each coupon's redemptionId (null for a row read without one)", async () => {
    store.challenge_campaign_redemptions.push(
      {
        id: "red-1",
        challenge_id: "camp-1",
        winner_user_id: "u1",
        venue_id: VENUE_ID,
        cycle_start: "2026-07-13T00:00:00+00:00",
        claimed_at: "2026-07-13T12:00:00.000Z",
        prize_expires_at: "2026-07-20T00:00:00.000Z",
        prize_redeemed_at: null,
      },
      {
        challenge_id: "camp-1",
        winner_user_id: "u1",
        venue_id: VENUE_ID,
        cycle_start: "2026-07-06T00:00:00+00:00",
        claimed_at: "2026-07-06T12:00:00.000Z",
        prize_expires_at: "2026-07-13T00:00:00.000Z",
        prize_redeemed_at: null,
      },
    );

    const wins = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(wins.map((win) => win.redemptionId).sort()).toEqual([null, "red-1"].sort());
  });
});

describe("listChallengeCampaignWinsForUser — a coupon only describes terms it was won under (F6)", () => {
  // The redemption's created_at is the award time; terms_updated_at is stamped by
  // a trigger only when the terms the "You won …" sentence reads change
  // (supabase/migrations/20261004170244_challenge_campaigns_terms_updated_at.sql).
  const redemption = (overrides: Row = {}): Row => ({
    challenge_id: "camp-1",
    winner_user_id: "u1",
    venue_id: VENUE_ID,
    cycle_start: "2026-07-13T00:00:00+00:00",
    created_at: "2026-07-13T12:00:00+00:00",
    // Claiming later moves claimed_at; it must not be read as the win time.
    claimed_at: "2026-07-19T12:00:00+00:00",
    prize_expires_at: "2026-07-27T00:00:00.000Z",
    prize_redeemed_at: null,
    ...overrides,
  });

  it("never-edited terms → describes the win, carrying the pinned game slots", async () => {
    store.challenge_campaigns = [
      campaignRow({
        recurring_type: "weekly",
        win_condition: "game_winner",
        terms_updated_at: null,
        game_winner_slots: [{ scheduleId: "sched-1", weekday: "mon" }],
      }),
    ];
    store.challenge_campaign_redemptions.push(redemption());

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.rewardTerms).toMatchObject({
      rewardDefinitionId: "live_trivia_challenge",
      winCondition: "game_winner",
      gameWinnerSlots: [{ scheduleId: "sched-1", weekday: "mon" }],
    });
  });

  it("terms edited before the win → still describes it", async () => {
    store.challenge_campaigns = [campaignRow({ terms_updated_at: "2026-07-10T00:00:00+00:00" })];
    store.challenge_campaign_redemptions.push(redemption());

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.rewardTerms).not.toBeNull();
  });

  it("terms edited after the win → no terms, so the coupon says 'Won from: {name}'", async () => {
    // Edited between the award (Jul 13) and the claim (Jul 19): the award time decides.
    store.challenge_campaigns = [campaignRow({ terms_updated_at: "2026-07-15T00:00:00+00:00" })];
    store.challenge_campaign_redemptions.push(redemption());

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.rewardTerms).toBeNull();
    // Everything else on the coupon still comes from the live reward.
    expect(win.challengeName).toBe("Live Trivia Challenge");
    expect(win.prizeType).toBe("free_appetizer");
  });

  it("column not migrated yet → retries once without it and behaves as before", async () => {
    missingColumns = { challenge_campaigns: ["terms_updated_at"] };
    store.challenge_campaigns = [campaignRow()];
    store.challenge_campaign_redemptions.push(redemption());
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.rewardTerms).not.toBeNull();
    expect(win.challengeName).toBe("Live Trivia Challenge");
    const campaignSelects = selectLog.filter((entry) => entry.table === "challenge_campaigns");
    expect(campaignSelects).toHaveLength(2);
    expect(campaignSelects[0].cols).toContain("terms_updated_at");
    expect(campaignSelects[1].cols).not.toContain("terms_updated_at");
    expect(warn).toHaveBeenCalledWith("[ChallengeWallet] terms-updated-at-column-missing");
    warn.mockRestore();
  });
});

// docs/square-scannable-prizes-plan.md Phase S1 — how the coupon is taken at a Square register.
describe("listChallengeCampaignWinsForUser — a Pick 'Em Prize coupon carries the prize's own terms (Phase 6)", () => {
  // The terms read only asks for real campaign ids (uuids).
  const PICKEM_ID = "6f1b2a40-5c1d-4c1e-9a55-0d6f3a9b7c21";
  const pickemRedemption = (overrides: Row = {}): Row => ({
    challenge_id: PICKEM_ID,
    winner_user_id: "u1",
    venue_id: VENUE_ID,
    // Saturday Nov 7 2026 midnight in Chicago (06:00Z) + tier 2 in seconds.
    cycle_start: "2026-11-07T06:00:02+00:00",
    created_at: "2026-11-08T03:00:00+00:00",
    claimed_at: "2026-11-08T03:00:00+00:00",
    prize_expires_at: "2026-11-15T00:00:00.000Z",
    prize_redeemed_at: null,
    ...overrides,
  });
  const pickemCampaign = (overrides: Row = {}): Row =>
    campaignRow({
      id: PICKEM_ID,
      reward_definition_id: "pickem_challenge",
      game_types: ["pickem"],
      terms_updated_at: null,
      pickem_scope: { sports: ["ncaaf"], leagues: [] },
      pickem_window: { kind: "day", date: "2026-11-07" },
      pickem_pick_limit: 20,
      pickem_min_picks: null,
      pickem_tiers: null,
      ...overrides,
    });

  it("adds the scope, window and limit so the coupon can say what it was won for", async () => {
    const giftPlace = (place: number, amount: number) => ({
      place,
      prizeKind: "gift_card" as const,
      prizeGiftCertificateAmount: amount,
      prizeMenuItem: null,
      prizeMenuItemName: null,
      prizeDiscountKind: null,
      prizeDiscountValue: null,
      prizePosValueCents: null,
      prizePosDelivery: null,
    });
    const tiers = serializePickEmPrizeTiers([
      { ...giftPlace(1, 10), correct: 12, quantity: 5 },
      { ...giftPlace(2, 20), correct: 15, quantity: 3 },
    ]);
    store.challenge_campaigns = [pickemCampaign({ pickem_tiers: tiers })];
    store.challenge_campaign_redemptions.push(pickemRedemption());

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.rewardTerms).toMatchObject({
      rewardDefinitionId: "pickem_challenge",
      pickemScope: { sports: ["ncaaf"], leagues: [] },
      pickemWindow: { kind: "day", date: "2026-11-07" },
      pickemPickLimit: 20,
    });
    expect(win.rewardTerms?.pickemTiers?.map((tier) => tier.correct)).toEqual([12, 15]);
  });

  it("reads the prize's terms only when the wallet holds a Pick 'Em coupon", async () => {
    store.challenge_campaigns = [campaignRow()];
    store.challenge_campaign_redemptions.push(pickemRedemption({ challenge_id: "camp-1" }));
    selectLog = [];

    await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(selectLog.filter((entry) => entry.cols.includes("pickem_scope"))).toHaveLength(0);
  });

  it("a failed terms read keeps the coupon (it falls back to 'Won from: …')", async () => {
    missingColumns = { challenge_campaigns: ["pickem_scope"] };
    store.challenge_campaigns = [pickemCampaign()];
    store.challenge_campaign_redemptions.push(pickemRedemption());
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.rewardTerms?.pickemScope).toBeUndefined();
    expect(win.challengeName).toBe("Live Trivia Challenge");
    error.mockRestore();
  });
});

describe("listChallengeCampaignWinsForUser — prizePosDelivery comes from the coupon's own snapshot", () => {
  const redemption = (overrides: Row = {}): Row => ({
    id: "red-1",
    challenge_id: "camp-1",
    winner_user_id: "u1",
    venue_id: VENUE_ID,
    cycle_start: "2026-07-13T00:00:00+00:00",
    created_at: "2026-07-13T12:00:00+00:00",
    claimed_at: "2026-07-13T12:00:00+00:00",
    prize_expires_at: "2026-07-27T00:00:00.000Z",
    prize_redeemed_at: null,
    ...overrides,
  });

  it("carries 'gift_card' from the coupon, whatever the live reward now says", async () => {
    store.challenge_campaigns = [campaignRow({ prize_pos_delivery: null })];
    store.challenge_campaign_redemptions.push(redemption({ prize_pos_delivery: "gift_card" }));

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.prizePosDelivery).toBe("gift_card");
  });

  it("null and unknown values read as null (= discount)", async () => {
    store.challenge_campaigns = [campaignRow({ prize_pos_delivery: "gift_card" })];
    store.challenge_campaign_redemptions.push(
      redemption({ prize_pos_delivery: null }),
      redemption({ id: "red-2", cycle_start: "2026-07-06T00:00:00+00:00", prize_pos_delivery: "bogus" }),
    );

    const wins = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(wins.map((win) => win.prizePosDelivery)).toEqual([null, null]);
  });

  it("column not migrated yet → retries once without it, every coupon reads as discount", async () => {
    missingColumns = { challenge_campaign_redemptions: ["prize_pos_delivery"] };
    store.challenge_campaigns = [campaignRow()];
    // Before the migration the column does not exist, so the row cannot carry it.
    store.challenge_campaign_redemptions.push(redemption());
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.prizePosDelivery).toBeNull();
    expect(win.challengeName).toBe("Live Trivia Challenge");
    const reads = selectLog.filter((entry) => entry.table === "challenge_campaign_redemptions");
    expect(reads).toHaveLength(2);
    expect(reads[0].cols).toContain("prize_pos_delivery");
    expect(reads[1].cols).not.toContain("prize_pos_delivery");
    expect(warn).toHaveBeenCalledWith("[ChallengeWallet] pos-delivery-column-missing");
    warn.mockRestore();
  });

  it("a scannable coupon shows its OWN prize (what the money path funds), not the live reward's", async () => {
    store.challenge_campaigns = [
      campaignRow({ prize_kind: "menu_item", prize_menu_item: "appetizer", prize_discount_kind: "percent", prize_discount_value: 50 }),
    ];
    store.challenge_campaign_redemptions.push(
      redemption({
        prize_kind: "menu_item",
        prize_menu_item: "appetizer",
        prize_discount_kind: "dollar",
        prize_discount_value: 5,
        prize_pos_delivery: "gift_card",
      }),
    );

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win).toMatchObject({ prizeKind: "menu_item", prizeDiscountKind: "dollar", prizeDiscountValue: 5, prizePosDelivery: "gift_card" });
  });

  it("an unrelated missing column is not mistaken for prize_pos_delivery", async () => {
    missingColumns = { challenge_campaign_redemptions: ["reward_name"] };
    store.challenge_campaigns = [campaignRow()];
    store.challenge_campaign_redemptions.push(redemption());
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID })).rejects.toThrow(/reward_name/);
    expect(warn).not.toHaveBeenCalledWith("[ChallengeWallet] pos-delivery-column-missing");
    expect(selectLog.filter((entry) => entry.table === "challenge_campaign_redemptions")).toHaveLength(1);
    warn.mockRestore();
  });
});

// docs/live-trivia-weekly-places-reward-plan.md Phase 3: a weekly places reward has NO single
// prize (each place has its own, in place_prizes), so its coupon must read its OWN snapshot.
describe("listChallengeCampaignWinsForUser — weekly places coupons", () => {
  const rankedCampaign = () =>
    campaignRow({
      win_condition: "ranked_places",
      recurring_type: "weekly",
      active_days: ["wed", "thu", "fri"],
      winner_quota: 3,
      prize_type: null,
      prize_kind: null,
      prize_gift_certificate_amount: null,
      place_prizes: [
        { place: 1, prize_kind: "gift_card", prize_gift_certificate_amount: 30 },
        { place: 2, prize_kind: "gift_card", prize_gift_certificate_amount: 20 },
      ],
    });
  const coupon = (overrides: Row = {}): Row => ({
    challenge_id: "camp-1",
    winner_user_id: "u1",
    venue_id: VENUE_ID,
    cycle_start: "2026-07-15T04:00:00+00:00",
    created_at: "2026-07-18T03:00:00+00:00",
    claimed_at: "2026-07-18T03:00:00+00:00",
    prize_expires_at: "2026-07-25T03:00:00.000Z",
    prize_redeemed_at: null,
    reward_name: "Live Trivia Challenge",
    prize_type: null,
    prize_kind: "gift_card",
    prize_gift_certificate_amount: 20,
    place: 2,
    ...overrides,
  });

  it("shows the place's own prize and its place, not the live reward's empty prize", async () => {
    store.challenge_campaigns = [rankedCampaign()];
    store.challenge_campaign_redemptions.push(coupon());

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.prizeKind).toBe("gift_card");
    expect(win.prizeGiftCertificateAmount).toBe(20);
    expect(win.place).toBe(2);
    expect(win.rewardTerms?.winCondition).toBe("ranked_places");
  });

  it("every other coupon still reads the live reward and has no place", async () => {
    store.challenge_campaigns = [campaignRow({ prize_kind: "gift_card", prize_gift_certificate_amount: 50, prize_type: null })];
    store.challenge_campaign_redemptions.push(coupon({ place: null, prize_gift_certificate_amount: 40 }));

    const [win] = await listChallengeCampaignWinsForUser({ userId: "u1", venueId: VENUE_ID });

    expect(win.prizeGiftCertificateAmount).toBe(50);
    expect(win.place).toBeNull();
  });
});

describe("getChallengeCampaignSnapshotForUser — Super Bowl Squares prizes (squares plan Phase 4)", () => {
  // One prize, one cycle per moment (lib/squaresPrizes.ts): every row counts toward the quota (its
  // moment count), and a guest who won ANY moment — not just the latest — sees their coupon.
  const Q1 = "2027-02-14T23:30:01.001Z";
  const FINAL = "2027-02-14T23:30:04.001Z";
  const squaresRow = () =>
    campaignRow({
      reward_definition_id: "squares_challenge",
      game_types: ["squares"],
      win_condition: "game_winner",
      points_required_to_win: 1,
      winner_quota: 2,
      end_date: "2027-02-15",
    });
  const won = (id: string, cycleStart: string, userId: string) => ({
    id,
    challenge_id: "camp-1",
    cycle_start: cycleStart,
    winner_user_id: userId,
    venue_id: VENUE_ID,
    points_earned: 25,
    finalized_at: "2027-02-15T00:00:00.000Z",
    prize_type: null,
  });

  it("counts every moment's winner and recognizes the winner of an earlier moment", async () => {
    store.challenge_campaigns = [squaresRow()];
    store.challenge_cycle_winners.push(won("w-q1", Q1, "u1"), won("w-final", FINAL, "u2"));
    store.challenge_campaign_redemptions.push({
      challenge_id: "camp-1",
      winner_user_id: "u1",
      venue_id: VENUE_ID,
      cycle_start: Q1,
      claimed_at: "2027-02-15T00:01:00.000Z",
      prize_expires_at: "2027-02-22T00:00:00.000Z",
      prize_redeemed_at: null,
    });

    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u1", venueId: VENUE_ID });
    expect(card.viewerWon).toBe(true);
    expect(card.prizeClaimedAt).toBe("2027-02-15T00:01:00.000Z");
    expect(card.quotaRemaining).toBe(0);
    expect(card.gameTypes).toEqual(["squares"]);
  });

  it("still shows a prize left while a moment is undecided", async () => {
    store.challenge_campaigns = [squaresRow()];
    store.challenge_cycle_winners.push(won("w-q1", Q1, "u1"));
    const [card] = await getChallengeCampaignSnapshotForUser({ userId: "u2", venueId: VENUE_ID });
    expect(card.viewerWon).toBe(false);
    expect(card.quotaRemaining).toBe(1);
  });
});

// docs/pickem-college-football-and-prize-plan.md Phase 7.2 (finding F2): a Pick 'Em Prize's card follows
// ITS periods — the winners at the period's tier 0–3 keys, "Upcoming" before a period, "Ended" once it
// is over — read inside the one batched ledger read.
describe("getChallengeCampaignSnapshotForUser — Pick 'Em Prizes (Phase 7.2)", () => {
  // Saturday Jul 25 2026 and Saturday Jul 18 2026 midnight in New York (EDT, UTC−4).
  const SAT_25 = "2026-07-25T04:00:00.000Z";
  const SAT_18 = "2026-07-18T04:00:00.000Z";
  const tierKey = (periodStart: string, tier: number) => new Date(Date.parse(periodStart) + tier * 1000).toISOString();
  const giftTier = (place: number, correct: number, quantity: number) => ({
    place,
    correct,
    quantity,
    prizeKind: "gift_card" as const,
    prizeGiftCertificateAmount: 10 * place,
    prizeMenuItem: null,
    prizeMenuItemName: null,
    prizeDiscountKind: null,
    prizeDiscountValue: null,
    prizePosValueCents: null,
    prizePosDelivery: null,
  });
  const pickemRow = (overrides: Row = {}): Row =>
    campaignRow({
      id: "pk-1",
      name: "Pick 'Em Prize",
      reward_definition_id: "pickem_challenge",
      game_types: ["pickem"],
      win_condition: "points_threshold",
      points_required_to_win: 5,
      winner_quota: 2,
      recurring_type: "none",
      start_date: "2026-07-25",
      end_date: "2026-07-25",
      pickem_scope: { sports: ["mlb"], leagues: [] },
      pickem_window: { kind: "day", date: "2026-07-25" },
      pickem_pick_limit: null,
      pickem_tiers: null,
      pickem_min_picks: null,
      ...overrides,
    });
  const saturdaysRow = (overrides: Row = {}): Row =>
    pickemRow({
      recurring_type: "weekly",
      active_days: ["sat"],
      start_date: null,
      end_date: null,
      pickem_window: { kind: "weekday", weekday: "sat" },
      ...overrides,
    });
  const won = (id: string, cycleStart: string, userId: string, challengeId = "pk-1") => ({
    id,
    challenge_id: challengeId,
    cycle_start: cycleStart,
    winner_user_id: userId,
    venue_id: VENUE_ID,
    points_earned: 5,
    finalized_at: cycleStart,
    prize_type: null,
  });
  const cardFor = async (userId: string, id = "pk-1") =>
    (await getChallengeCampaignSnapshotForUser({ userId, venueId: VENUE_ID })).find((card) => card.id === id)!;

  it("a one-day prize before its day is Upcoming on that day, with nothing won", async () => {
    store.challenge_campaigns = [pickemRow()];
    const card = await cardFor("u3");
    expect(card.upcomingStartDate).toBe("2026-07-25");
    expect(card.viewerWon).toBe(false);
    expect(card.quotaRemaining).toBe(2);
    expect(card.prizeEnded).toBeUndefined();
  });

  it("a one-day winner sees You Won: the day's midnight key, not the epoch", async () => {
    vi.setSystemTime(new Date("2026-07-25T20:00:00.000Z"));
    store.challenge_campaigns = [pickemRow()];
    store.challenge_cycle_winners.push(won("w-epoch", EPOCH_ISO, "u1"), won("w-day", SAT_25, "u3"));
    const card = await cardFor("u3");
    expect(card.viewerWon).toBe(true);
    expect(card.winnerUsernames).toEqual(["carol"]);
    expect(card.quotaRemaining).toBe(1);
    expect(card.upcomingStartDate).toBeUndefined();
  });

  it('an "X out of N" tier winner sees You Won and the quota counts every tier', async () => {
    vi.setSystemTime(new Date("2026-07-25T20:00:00.000Z"));
    store.challenge_campaigns = [
      pickemRow({
        winner_quota: 3,
        pickem_pick_limit: 10,
        pickem_tiers: serializePickEmPrizeTiers([giftTier(1, 6, 2), giftTier(2, 8, 1)]),
      }),
    ];
    store.challenge_cycle_winners.push(
      won("w-t1", tierKey(SAT_25, 1), "u1"),
      won("w-t2", tierKey(SAT_25, 2), "u3"),
      // Another day's tier win of the same prize never counts.
      won("w-old", tierKey(SAT_18, 2), "u2"),
    );
    store.challenge_campaign_redemptions.push({
      challenge_id: "pk-1",
      winner_user_id: "u3",
      venue_id: VENUE_ID,
      cycle_start: tierKey(SAT_25, 2),
      claimed_at: "2026-07-26T02:00:00.000Z",
      prize_expires_at: "2026-08-02T00:00:00.000Z",
      prize_redeemed_at: null,
    });
    const card = await cardFor("u3");
    expect(card.viewerWon).toBe(true);
    expect(card.prizeClaimedAt).toBe("2026-07-26T02:00:00.000Z");
    expect(card.winnerUsernames).toEqual(["alice", "carol"]);
    expect(card.quotaRemaining).toBe(1);
  });

  it("shows All Claimed to the others once every prize is won", async () => {
    vi.setSystemTime(new Date("2026-07-25T20:00:00.000Z"));
    store.challenge_campaigns = [pickemRow()];
    store.challenge_cycle_winners.push(won("w-a", SAT_25, "u1"), won("w-b", SAT_25, "u2"));
    const card = await cardFor("u3");
    expect(card.viewerWon).toBe(false);
    expect(card.quotaRemaining).toBe(0);
  });

  it("after its day: still in progress while it settles, Ended once the sweep ends it or the sweep stopped looking", async () => {
    store.challenge_campaigns = [pickemRow()];
    store.challenge_cycle_winners.push(won("w-a", SAT_25, "u1"));

    vi.setSystemTime(new Date("2026-07-26T12:00:00.000Z"));
    const settling = await cardFor("u3");
    expect(settling.prizeEnded).toBeUndefined();
    expect(settling.upcomingStartDate).toBeUndefined();

    store.challenge_campaigns = [pickemRow({ is_active: false })];
    const ended = await cardFor("u3");
    expect(ended.prizeEnded).toBe(true);
    expect(ended.winnerUsernames).toEqual(["alice"]);

    // Its day ended Jul 26 04:00Z: 23 h later the Ended card is still there, 25 h later it is gone (7.6.2, F22).
    vi.setSystemTime(new Date("2026-07-27T03:00:00.000Z"));
    expect((await cardFor("u3")).prizeEnded).toBe(true);
    vi.setSystemTime(new Date("2026-07-27T05:00:00.000Z"));
    const list = await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });
    expect(list.find((card) => card.id === "pk-1")).toBeUndefined();
  });

  it("an active prize past the sweep's look-back leaves the panel too", async () => {
    store.challenge_campaigns = [pickemRow()];
    vi.setSystemTime(new Date("2026-08-01T12:00:00.000Z"));
    const list = await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });
    expect(list.find((card) => card.id === "pk-1")).toBeUndefined();
  });

  it("an archived prize with no period to show leaves the panel at once, never Upcoming", async () => {
    store.challenge_campaigns = [pickemRow({ is_active: false })];
    const list = await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });
    expect(list.find((card) => card.id === "pk-1")).toBeUndefined();
  });

  it("a Saturdays prize on a Monday shows last Saturday's winners and names next Saturday", async () => {
    store.challenge_campaigns = [saturdaysRow({ win_condition: "game_winner", winner_quota: 1 })];
    store.challenge_cycle_winners.push(won("w-18", SAT_18, "u3"), won("w-11", "2026-07-11T04:00:00.000Z", "u1"));
    const card = await cardFor("u3");
    expect(card.viewerWon).toBe(true);
    expect(card.winnerUsernames).toEqual(["carol"]);
    expect(card.upcomingStartDate).toBe("2026-07-25");
  });

  it("a Saturdays prize created after last Saturday is Upcoming with nothing won", async () => {
    store.challenge_campaigns = [saturdaysRow({ created_at: "2026-07-19T15:00:00.000Z" })];
    store.challenge_cycle_winners.push(won("w-18", SAT_18, "u3"));
    const card = await cardFor("u3");
    expect(card.viewerWon).toBe(false);
    expect(card.upcomingStartDate).toBe("2026-07-25");
  });

  it("on its Saturday the card is live: no upcoming date", async () => {
    vi.setSystemTime(new Date("2026-07-25T20:00:00.000Z"));
    store.challenge_campaigns = [saturdaysRow()];
    const card = await cardFor("u3");
    expect(card.upcomingStartDate).toBeUndefined();
    expect(card.prizeEnded).toBeUndefined();
  });

  it("rides the one batched ledger read and carries its terms (no request of its own)", async () => {
    store.challenge_campaigns = [
      campaignRow(),
      pickemRow(),
      saturdaysRow({ id: "pk-2", win_condition: "game_winner", winner_quota: 1 }),
    ];
    const cards = await getChallengeCampaignSnapshotForUser({ userId: "u3", venueId: VENUE_ID });
    expect(fromCallCounts.challenge_cycle_winners).toBe(1);
    expect(fromCallCounts.challenge_campaigns).toBe(1);
    expect(cards.find((card) => card.id === "pk-2")?.pickemWindow).toEqual({ kind: "weekday", weekday: "sat" });
    expect(cards.find((card) => card.id === "camp-1")?.pickemWindow).toBeUndefined();
  });

  it("terms columns missing: retries once without them and still finds the day's winners", async () => {
    missingColumns = { challenge_campaigns: ["pickem_window"] };
    vi.setSystemTime(new Date("2026-07-25T20:00:00.000Z"));
    store.challenge_campaigns = [pickemRow()];
    store.challenge_cycle_winners.push(won("w-t1", tierKey(SAT_25, 1), "u3"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await cardFor("u3");
    expect(card.viewerWon).toBe(true);
    expect(card.upcomingStartDate).toBeUndefined();
    const campaignSelects = selectLog.filter((entry) => entry.table === "challenge_campaigns");
    expect(campaignSelects).toHaveLength(2);
    expect(campaignSelects[1].cols).not.toContain("pickem_");
    expect(error).toHaveBeenCalledWith("[PickEmPrize] terms-columns-missing");
    error.mockRestore();
  });
});

// docs/cancelled-prizes-pick-windows-away-mode-plan.md Phase A1: a retired prize (is_active false,
// winner_user_id null: archived, or its last game cancelled) never reaches VenueChallengesPanel unless
// the viewer won it this cycle. Won-out prizes and Pick 'Em Prizes keep their own behaviour (above).
describe("getChallengeCampaignSnapshotForUser — retired prizes leave the panel (plan A1)", () => {
  const winRow = (id: string, userId: string, cycleStart = EPOCH_ISO): Row => ({
    id,
    challenge_id: "camp-1",
    cycle_start: cycleStart,
    winner_user_id: userId,
    venue_id: VENUE_ID,
    points_earned: 600,
    finalized_at: "2026-07-20T10:00:00.000Z",
    prize_type: "free_appetizer",
  });
  const cardsFor = (userId: string) => getChallengeCampaignSnapshotForUser({ userId, venueId: VENUE_ID });

  it("a retired prize nobody won is gone", async () => {
    store.challenge_campaigns = [campaignRow({ is_active: false })];
    expect(await cardsFor("u3")).toEqual([]);
  });

  it("a retired game-winner prize (its last game cancelled) is gone", async () => {
    store.challenge_campaigns = [campaignRow({ is_active: false, win_condition: "game_winner", winner_quota: 1 })];
    expect(await cardsFor("u3")).toEqual([]);
  });

  it("a retired prize others won this cycle is gone for a viewer who didn't win", async () => {
    store.challenge_campaigns = [campaignRow({ is_active: false })];
    store.challenge_cycle_winners.push(winRow("w1", "u1"), winRow("w2", "u2"));
    expect(await cardsFor("u3")).toEqual([]);
  });

  it("a retired prize the viewer won this cycle stays, so they can claim it", async () => {
    store.challenge_campaigns = [campaignRow({ is_active: false })];
    store.challenge_cycle_winners.push(winRow("w1", "u1"));
    const [card] = await cardsFor("u1");
    expect(card.id).toBe("camp-1");
    expect(card.viewerWon).toBe(true);
    expect(card.prizeEnded).toBe(true);
  });

  it("a recurring prize the viewer won in an EARLIER week, then archived, is gone (the coupon stays in the wallet)", async () => {
    store.challenge_campaigns = [
      campaignRow({ is_active: false, recurring_type: "weekly", active_days: ["monday"], winner_quota: 1 }),
    ];
    store.challenge_cycle_winners.push(winRow("w-prior-week", "u1", "2026-07-13T00:00:00.000Z"));
    expect(await cardsFor("u1")).toEqual([]);
  });

  it("'viewer won' comes from the ledger, never from winner_user_id", async () => {
    // A won-out row whose resolved marker names the viewer but no ledger row of theirs: kept (won out,
    // not retired), and not shown as theirs.
    store.challenge_campaigns = [campaignRow({ is_active: false, winner_user_id: "u3" })];
    store.challenge_cycle_winners.push(winRow("w1", "u1"), winRow("w2", "u2"));
    const [card] = await cardsFor("u3");
    expect(card.viewerWon).toBe(false);
    expect(card.prizeEnded).toBeUndefined();
  });

  it("a won-out prize keeps today's congrats card", async () => {
    store.challenge_campaigns = [campaignRow({ is_active: false, winner_user_id: "u2" })];
    store.challenge_cycle_winners.push(winRow("w1", "u1"), winRow("w2", "u2"));
    const [card] = await cardsFor("u3");
    expect(card.quotaRemaining).toBe(0);
    expect(card.winnerUsernames).toEqual(["alice", "bob"]);
    expect(card.prizeEnded).toBeUndefined();
  });

  it("an active prize is untouched", async () => {
    const [card] = await cardsFor("u3");
    expect(card.id).toBe("camp-1");
    expect(card.prizeEnded).toBeUndefined();
  });
});

describe("listWonOutCampaignIds — what an automatic post may still promise (instagram-growth-plan C3)", () => {
  const winner = (over: Row = {}): Row => ({
    id: crypto.randomUUID(), challenge_id: "camp-1", cycle_start: EPOCH_ISO, winner_user_id: "u1", venue_id: VENUE_ID, points_earned: 500, finalized_at: NOW_ISO, prize_type: null, ...over,
  });
  const wonOut = async (at = NOW_ISO) => {
    const campaigns = await listChallengeCampaigns({ venueId: VENUE_ID, withPickEmTerms: true });
    return [...(await listWonOutCampaignIds({ campaigns, venueTimezone: "America/New_York", at: new Date(at) }))];
  };

  it("a one-off is won out only when every winner is found", async () => {
    store.challenge_cycle_winners.push(winner());
    expect(await wonOut()).toEqual([]);
    store.challenge_cycle_winners.push(winner({ winner_user_id: "u2" }));
    expect(await wonOut()).toEqual(["camp-1"]);
  });

  it("a weekly game-winner prize won this week is won out for this week's game, and open again for next week's", async () => {
    store.challenge_campaigns = [campaignRow({ win_condition: "game_winner", recurring_type: "weekly", active_days: ["mon"], winner_quota: 1 })];
    // Monday's game, won.
    store.challenge_cycle_winners.push(winner({ cycle_start: "2026-07-21T00:00:00.000Z" }));
    expect(await wonOut("2026-07-23T00:00:00.000Z")).toEqual(["camp-1"]);
    expect(await wonOut("2026-07-28T00:00:00.000Z")).toEqual([]);
  });
});
