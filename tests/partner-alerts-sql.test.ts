import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Isolated PostgreSQL only (PGlite). Never contacts Supabase. supabase/migrations/20261226030418_partner_alerts.sql
// (docs/partner-dashboard-cleanup-plan.md Phase 7) on top of the real prize ledger, award and redeem migrations, then
// 20261226033500_partner_alert_emails.sql (Phase 9).
const BASE = [
  "20260509024500_add_challenge_campaign_redemptions.sql",
  "20260612000001_add_challenge_prizes.sql",
  "20260612000002_add_prize_expiry_notification_tracking.sql",
  "20260617000003_challenge_cycle_winners.sql",
  "20260720130000_rewards_multi_winner.sql",
  "20260720140000_rewards_lock_key_tz_independent.sql",
  "20260720150000_rewards_atomic_redemption.sql",
  "20260721120000_rewards_game_winner_condition.sql",
  "20260726120000_rewards_detachable_redemptions.sql",
  "20260726120100_award_cycle_winner_prize_snapshot.sql",
  "20261004192844_pos_foundation.sql",
  "20261005123950_reward_redeem_once.sql",
  "20261007030714_square_scannable_prizes.sql",
  "20261014010000_live_trivia_ranked_places.sql",
];
const ALERTS = "20261226030418_partner_alerts.sql";
const EMAILS = "20261226033500_partner_alert_emails.sql";
const sqlOf = (name: string) => readFileSync(`supabase/migrations/${name}`, "utf8");

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const OWNER = id(1);
const OTHER_OWNER = id(2);
const [ANA, BEN, CAT] = [id(11), id(12), id(13)];
const GAME_PRIZE = id(21);
const WEEKLY_PRIZE = id(22);
const GAME = "2026-12-20T01:00:00Z";
const GAME_2 = "2026-12-27T01:00:00Z";

/** Built once; each test gets its own copy. */
let built: PGlite;
let db: PGlite;
const rows = async <T,>(sql: string, args: unknown[] = []): Promise<T[]> => (await db.query<T>(sql, args)).rows;
const alerts = () => rows<{ kind: string; venue_id: string }>("select kind, venue_id from partner_alerts order by created_at, id");
const award = (user: string, { venue = "bar", cycle = GAME, quota = 5 } = {}) =>
  rows<{ won: boolean }>("select * from award_cycle_winner($1, $2, $3, $4, 40, $5, null, null, now() + interval '7 days')", [
    GAME_PRIZE, cycle, user, venue, quota,
  ]);
type Page = {
  id: string; kind: string; created_at: string; is_new: boolean; details: Record<string, unknown>;
  usernames: Array<string | null>; reward_name: string | null; prize: Record<string, unknown> | null;
};
const page = (venues = ["bar"], limit = 50, before: [string, string] | [null, null] = [null, null]) =>
  rows<Page>("select *, created_at::text as created_at from partner_alerts_page($1, $2, $3, $4, $5)", [OWNER, venues, ...before, limit]);
const unread = async (venues = ["bar"]) =>
  (await rows<{ n: number }>("select partner_alerts_unread($1, $2) as n", [OWNER, venues]))[0].n;
/** `minute`: each a minute after the last, when the order matters (PGlite's clock can repeat a time). */
const contest = (key: string, winners: string[], venue = "bar", minute: number | null = null) =>
  db.query(
    `insert into partner_alerts(venue_id, kind, dedupe_key, details, created_at)
     values ($1, 'contest_won', $2, $3, coalesce('2026-12-20T02:00:00.123456Z'::timestamptz + $4::integer * interval '1 minute', clock_timestamp()))`,
    [venue, key, JSON.stringify({ competition_id: "live_trivia", game_key: key, winner_ids: winners }), minute],
  );

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create table users(id uuid primary key, username text); create table venues(id text primary key);
    create table venue_owners(id uuid primary key, email text unique not null);
    create table venue_owner_venues(owner_id uuid references venue_owners(id), venue_id text references venues(id));
    create table challenge_campaigns(id uuid primary key, name text, prize_type text, prize_gift_certificate_amount numeric(10,2),
      prize_kind text, prize_menu_item text, prize_menu_item_name text, prize_discount_kind text, prize_discount_value numeric(10,2));
    create table live_showdown_answers(id uuid primary key default gen_random_uuid(), user_id uuid, schedule_id uuid,
      occurrence_date date, points_awarded integer, answered_at timestamptz default now());`);
  for (const name of BASE) await db.exec(sqlOf(name));
  // As 20261008044524_player_account_deletion.sql: a deleted player's win stays, with nobody's name.
  await db.exec(`alter table challenge_cycle_winners alter column winner_user_id drop not null;`);
  await db.exec(`insert into users values ('${ANA}','ana'),('${BEN}','ben'),('${CAT}','cat');
    insert into venues values ('bar'),('second'),('unmanaged');
    insert into venue_owners values ('${OWNER}','owner@bar.example'),('${OTHER_OWNER}','other@bar.example');
    insert into venue_owner_venues values ('${OWNER}','bar'),('${OWNER}','second'),('${OTHER_OWNER}','bar');
    insert into challenge_campaigns(id, name, win_condition, prize_kind, prize_menu_item, prize_discount_kind, prize_discount_value)
      values ('${GAME_PRIZE}', 'Live Trivia Challenge', 'game_winner', 'menu_item', 'appetizer', 'percent', 100);
    insert into challenge_campaigns(id, name, win_condition, place_prizes) values ('${WEEKLY_PRIZE}', 'Live Trivia Challenge', 'ranked_places',
      '[{"place":1,"prize_kind":"gift_card","prize_gift_certificate_amount":20},{"place":2,"prize_kind":"menu_item","prize_menu_item":"dessert","prize_discount_kind":"percent","prize_discount_value":100}]');`);
  // A win from before the bell existed.
  await award(CAT, { cycle: "2026-12-01T01:00:00Z" });
  await db.exec(`begin; ${sqlOf(ALERTS)} commit;`);
  await db.exec(`begin; ${sqlOf(EMAILS)} commit;`);
  built = db;
}, 30_000);
afterAll(async () => { await built.close(); });
beforeEach(async () => { db = (await built.clone()) as PGlite; });
afterEach(async () => { await db.close(); });

describe("prize alerts", () => {
  it("starts empty, then records each win once, at the venue it was won", async () => {
    expect(await alerts()).toEqual([]);
    expect((await award(ANA))[0].won).toBe(true);
    expect((await award(ANA))[0].won).toBe(false);
    await award(BEN, { venue: "second" });
    expect(await alerts()).toEqual([{ kind: "prize_won", venue_id: "bar" }, { kind: "prize_won", venue_id: "second" }]);
  });

  it("records every place of a weekly prize", async () => {
    await db.query("select * from award_ranked_cycle_places($1, $2, 'bar', $3, 6, now() + interval '7 days')", [
      WEEKLY_PRIZE, GAME, JSON.stringify([{ user_id: ANA, place: 1, points: 90 }, { user_id: BEN, place: 2, points: 80 }]),
    ]);
    const shown = await page();
    expect(shown.map((row) => row.usernames[0]).sort()).toEqual(["ana", "ben"]);
    expect(shown.find((row) => row.usernames[0] === "ana")?.prize).toMatchObject({ prize_kind: "gift_card", prize_gift_certificate_amount: 20 });
    expect(shown.find((row) => row.usernames[0] === "ben")?.prize).toMatchObject({ prize_menu_item: "dessert" });
  });

  it("writes nothing for a venue nobody manages", async () => {
    expect((await award(ANA, { venue: "unmanaged" }))[0].won).toBe(true);
    await db.exec("update challenge_campaign_redemptions set prize_redeemed_at = now() where venue_id = 'unmanaged'");
    expect(await alerts()).toEqual([]);
  });

  it("records a redemption, forgets it if the coupon is given back, and records it again", async () => {
    await award(ANA);
    const redeemed = async () => (await alerts()).filter((row) => row.kind === "prize_redeemed").length;
    const set = (value: string) => db.exec(`update challenge_campaign_redemptions set prize_redeemed_at = ${value} where winner_user_id = '${ANA}'`);
    await set("now()");
    expect(await redeemed()).toBe(1);
    await set("now() + interval '1 minute'");
    expect(await redeemed()).toBe(1);
    await set("null");
    expect(await redeemed()).toBe(0);
    await set("now()");
    expect(await redeemed()).toBe(1);
  });

  it("goes with a withdrawn win", async () => {
    await award(ANA);
    await db.query("select * from redeem_challenge_prize($1, $2, 'bar')", [GAME_PRIZE, ANA]);
    expect((await alerts()).map((row) => row.kind)).toEqual(["prize_won", "prize_redeemed"]);
    await db.exec(`delete from challenge_campaign_redemptions where winner_user_id = '${ANA}'`);
    expect((await alerts()).map((row) => row.kind)).toEqual(["prize_won"]);
    await db.exec(`delete from challenge_cycle_winners where winner_user_id = '${ANA}'`);
    expect(await alerts()).toEqual([]);
  });

  // The standing rule: an alert never blocks, delays or fails a prize.
  it.each([
    ["the table refuses the row", "alter table partner_alerts add constraint broken check (false) not valid"],
    ["the table is gone", "drop table partner_alerts cascade"],
  ])("never blocks a prize or a redemption when %s", async (_name, breakIt) => {
    await db.exec(breakIt);
    expect((await award(ANA))[0].won).toBe(true);
    await db.exec(`update challenge_campaign_redemptions set prize_redeemed_at = now() where winner_user_id = '${ANA}'`);
    expect(await rows("select 1 from challenge_cycle_winners where winner_user_id = $1", [ANA])).toHaveLength(1);
    expect(await rows("select 1 from challenge_campaign_redemptions where winner_user_id = $1 and prize_redeemed_at is not null", [ANA])).toHaveLength(1);
    await db.exec(`delete from users where id = '${BEN}'`);
    expect(await rows("select 1 from users where id = $1", [BEN])).toHaveLength(0);
  });
});

describe("a deleted player", () => {
  it("leaves no id in a contest alert, and reads as nobody", async () => {
    await contest("tie", [ANA, BEN]);
    await contest("other", [CAT]);
    await award(ANA);
    // As delete_player_account does it: the ledger is blanked first, then the profile goes (and its coupons with it).
    await db.exec(`update challenge_cycle_winners set winner_user_id = null where winner_user_id = '${ANA}'; delete from users where id = '${ANA}';`);
    const stored = await rows<{ details: string }>("select details::text from partner_alerts");
    expect(stored.some((row) => row.details.includes(ANA))).toBe(false);
    const shown = await page();
    expect(shown.find((row) => row.details.game_key === "tie")?.usernames).toEqual([null, "ben"]);
    expect(shown.find((row) => row.details.game_key === "other")?.usernames).toEqual(["cat"]);
    // The coupon went with the player; the prize is still known from the reward.
    expect(shown.find((row) => row.kind === "prize_won")).toMatchObject({ usernames: [null], prize: { prize_menu_item: "appetizer" } });
  });
});

describe("reading", () => {
  it("pages newest first, never repeating or missing one, even when several share an instant", async () => {
    for (let i = 0; i < 7; i += 1) await contest(`game-${i}`, [ANA]);
    await db.exec("update partner_alerts set created_at = '2026-12-20T02:00:00.123456Z' where dedupe_key in ('game-2','game-3','game-4')");
    await contest("elsewhere", [ANA], "second");
    const all = (await page()).map((row) => row.id);
    expect(all).toHaveLength(7);
    const seen: string[] = [];
    let cursor: [string, string] | [null, null] = [null, null];
    for (;;) {
      const next = await page(["bar"], 2, cursor);
      if (next.length === 0) break;
      seen.push(...next.map((row) => row.id));
      cursor = [next[next.length - 1].created_at, next[next.length - 1].id];
    }
    expect(seen).toEqual(all);
    expect(await page([])).toEqual([]);
    expect(await page(["bar", "second"])).toHaveLength(8);
  });

  it("never returns a player id, and says the prize as it was won", async () => {
    await award(ANA);
    await db.exec(`update challenge_campaigns set prize_menu_item = 'dessert' where id = '${GAME_PRIZE}'`);
    await db.exec("update partner_alerts set created_at = created_at - interval '1 hour'");
    await contest("game", [BEN]);
    const shown = await page();
    expect(JSON.stringify(shown)).not.toContain(ANA);
    expect(JSON.stringify(shown)).not.toContain(BEN);
    expect(shown.map((row) => [row.kind, row.usernames])).toEqual([["contest_won", ["ben"]], ["prize_won", ["ana"]]]);
    expect(shown[1]).toMatchObject({ reward_name: "Live Trivia Challenge", prize: { prize_menu_item: "appetizer" } });
  });

  it("keeps a redeemed prize's alert after the partner deletes the reward", async () => {
    await award(ANA);
    await db.exec(`update challenge_campaign_redemptions set prize_redeemed_at = now() where winner_user_id = '${ANA}';
      delete from challenge_campaigns where id = '${GAME_PRIZE}';`);
    expect(await page()).toMatchObject([{ kind: "prize_redeemed", usernames: ["ana"], reward_name: "Live Trivia Challenge", prize: { prize_menu_item: "appetizer" } }]);
  });

  it("counts what this partner hasn't seen: per partner, never moving back, never past now", async () => {
    await contest("one", [ANA], "bar", 1);
    await contest("two", [ANA], "bar", 2);
    await contest("three", [ANA], "second", 3);
    expect([await unread(), await unread(["bar", "second"]), await unread([])]).toEqual([2, 3, 0]);

    const [two, one] = await page();
    const seen = (at: string) => db.query("select partner_alerts_mark_seen($1, $2)", [OWNER, at]);
    await seen(one.created_at);
    expect([await unread(), (await page()).map((row) => row.is_new)]).toEqual([1, [true, false]]);
    await seen(two.created_at);
    await seen(one.created_at);
    expect(await unread()).toBe(0);
    expect((await rows<{ n: number }>("select partner_alerts_unread($1, array['bar']) as n", [OTHER_OWNER]))[0].n).toBe(2);

    await seen("2099-01-01T00:00:00Z");
    expect(await rows("select 1 from venue_owners where alerts_seen_at > clock_timestamp()")).toHaveLength(0);
  });

  it("stops counting at 100", async () => {
    await db.exec("insert into partner_alerts(venue_id, kind, dedupe_key) select 'bar', 'contest_won', 'n' || n from generate_series(1, 130) n");
    expect(await unread()).toBe(100);
  });
});

describe("alerts to email", () => {
  type Claim = { owner_id: string; email: string; venue_ids: string[]; alert_ids: string[] };
  const claim = async () => (await rows<Claim>("select * from partner_alert_emails_claim()")).sort((a, b) => a.owner_id.localeCompare(b.owner_id));
  const payment = (key: string, kind = "payment_failed", venue = "bar", age = "0 minutes") =>
    db.query("insert into partner_alerts(venue_id, kind, dedupe_key, created_at) values ($1, $2, $3, clock_timestamp() - $4::interval)", [venue, kind, key, age]);

  it("hands each partner all their new alerts at once, and never again", async () => {
    await award(ANA);
    await award(BEN, { venue: "second" });
    await payment("in_1");
    await payment("ending", "access_ending", "second");
    const claims = await claim();
    expect(claims.map(({ email, venue_ids, alert_ids }) => [email, venue_ids, alert_ids.length])).toEqual([
      ["owner@bar.example", ["bar", "second"], 4],
      ["other@bar.example", ["bar"], 2],
    ]);
    expect(await claim()).toEqual([]);
    await award(CAT, { cycle: GAME_2 });
    expect((await claim()).map((row) => row.alert_ids.length)).toEqual([1, 1]);
  });

  it("leaves out contests and redemptions, which only the bell shows", async () => {
    await contest("game", [ANA]);
    await award(ANA);
    await claim();
    await db.exec(`update challenge_campaign_redemptions set prize_redeemed_at = now() where winner_user_id = '${ANA}'`);
    expect(await claim()).toEqual([]);
    expect(await rows("select kind from partner_alerts where emailed_at is null order by kind")).toEqual([{ kind: "contest_won" }, { kind: "prize_redeemed" }]);
  });

  it("skips a partner who turned them off, and doesn't send the old ones when they are turned on again", async () => {
    await db.exec(`update venue_owners set alert_emails_enabled = false where id = '${OWNER}'`);
    await payment("in_1");
    expect((await claim()).map((row) => row.owner_id)).toEqual([OTHER_OWNER]);
    await payment("in_2", "payment_failed", "second");
    expect(await claim()).toEqual([]);
    await db.exec("update venue_owners set alert_emails_enabled = true");
    expect(await claim()).toEqual([]);
  });

  it("never emails anything more than an hour old", async () => {
    await payment("old", "payment_failed", "bar", "61 minutes");
    await payment("new", "payment_failed", "bar", "59 minutes");
    expect((await claim()).map((row) => row.alert_ids.length)).toEqual([1, 1]);
  });
});

describe("access", () => {
  it("is the server's only: no browser role reads the table or calls a function", async () => {
    await award(ANA, { cycle: GAME_2 });
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`reset role; set role ${role};`);
      await expect(db.query("select * from partner_alerts")).rejects.toThrow(/permission denied/);
      await expect(page()).rejects.toThrow(/permission denied/);
      await expect(unread()).rejects.toThrow(/permission denied/);
      await expect(db.query("select partner_alerts_mark_seen($1, now())", [OWNER])).rejects.toThrow(/permission denied/);
      await expect(db.query("select * from partner_alert_emails_claim()")).rejects.toThrow(/permission denied/);
    }
    await db.exec("reset role;");
    expect(await rows("select relrowsecurity, relforcerowsecurity from pg_class where relname = 'partner_alerts'")).toEqual([
      { relrowsecurity: true, relforcerowsecurity: true },
    ]);
  });
});
