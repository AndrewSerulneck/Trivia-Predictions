import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Isolated PostgreSQL only (PGlite). Never contacts Supabase. CR-LT1 of docs/rewards-system-plan.md.
const PRIZE = "00000000-0000-4000-8000-000000000001";
const PLAYER = "00000000-0000-4000-8000-000000000002";
const OTHER = "00000000-0000-4000-8000-000000000003";
const WEEK_1 = "2026-12-21T05:00:00.000Z";
const WEEK_2 = "2026-12-28T05:00:00.000Z";
const migration = (name: string) => readFileSync(`supabase/migrations/${name}`, "utf8");

let db: PGlite;
const add = async (points: number, { user = PLAYER, venue = "bar", cycle = WEEK_1 } = {}) => {
  const { rows } = await db.query<{ total: number | null }>("select add_challenge_campaign_progress($1, $2, $3, $4, $5) as total", [PRIZE, user, venue, cycle, points]);
  return rows[0]?.total ?? null;
};
const saved = async () =>
  (await db.query<{ points_earned: number }>("select points_earned from challenge_campaign_progress order by points_earned")).rows.map((row) => row.points_earned);
const as = async (role: string, run: () => Promise<unknown>) => {
  await db.exec(`set role ${role}`);
  try {
    return await run();
  } finally {
    await db.exec("reset role");
  }
};

beforeAll(async () => {
  db = new PGlite();
  // The table as the first migration made it, then the migration that put cycle_start in its unique key.
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create table challenge_campaign_progress (
      id uuid primary key default gen_random_uuid(),
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      challenge_id uuid not null, user_id uuid not null, venue_id text not null,
      points_earned integer not null default 0,
      constraint challenge_campaign_progress_points_non_negative check (points_earned >= 0),
      constraint challenge_campaign_progress_unique unique (challenge_id, user_id, venue_id)
    );
    grant all privileges on challenge_campaign_progress to anon, authenticated, service_role;`);
  await db.exec(migration("20260617000001_add_cycle_start_to_challenge_progress.sql"));
  await db.exec(migration("20261231200000_add_challenge_campaign_progress.sql"));
}, 30_000);
afterAll(async () => { await db.close(); });
beforeEach(async () => { await db.exec("delete from challenge_campaign_progress"); });

describe("add_challenge_campaign_progress", () => {
  it("creates the row, then adds to it, and returns the new total, as the server", async () => {
    await as("service_role", async () => {
      expect(await add(90)).toBe(90);
      expect(await add(10)).toBe(100);
      expect(await add(10)).toBe(110);
    });
    expect(await saved()).toEqual([110]);
  });

  it("keeps players, bars and weeks apart", async () => {
    await add(1);
    await add(2, { cycle: WEEK_2 });
    await add(3, { venue: "other-bar" });
    await add(4, { user: OTHER });
    expect(await saved()).toEqual([1, 2, 3, 4]);
  });

  it("never lowers a total", async () => {
    await add(5);
    expect(await add(0)).toBeNull();
    expect(await add(-5)).toBeNull();
    expect(await saved()).toEqual([5]);
  });

  it.each(["anon", "authenticated"])("%s can't call it", async (role) => {
    await expect(as(role, () => add(1000))).rejects.toThrow(/permission denied for function/);
    expect(await saved()).toEqual([]);
  });
});
