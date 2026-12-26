import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Isolated PostgreSQL only (PGlite). Never contacts Supabase. The scan counter of docs/tv-pickem-channel-plan.md Phase 4.
const FILE = readdirSync("supabase/migrations").find((name) => name.endsWith("_tv_scan_counts.sql")) ?? "";

let db: PGlite;
const count = (venue: string, game = "pickem", step = "scan") => db.query("select count_tv_scan($1, $2, $3)", [venue, game, step]);
const rows = async () => (await db.query("select venue_id, game, step, count from tv_scan_counts order by venue_id, game, step")).rows;
/** Runs as one of the API's roles, then puts the test's own role back. */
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
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create table venues(id text primary key); insert into venues values ('bar'), ('other');
    grant select on venues to service_role;`);
  await db.exec(`begin; ${readFileSync(`supabase/migrations/${FILE}`, "utf8")} commit;`);
}, 30_000);
afterAll(async () => { await db.close(); });
beforeEach(async () => { await db.exec("delete from tv_scan_counts"); });

describe("count_tv_scan", () => {
  it("adds one per bar, game and step, as the server", async () => {
    await as("service_role", async () => {
      await count("bar");
      await count("bar");
      await count("bar", "nfl-pickem", "get_app");
      await count("other");
    });
    expect(await rows()).toEqual([
      { venue_id: "bar", game: "nfl-pickem", step: "get_app", count: 1 },
      { venue_id: "bar", game: "pickem", step: "scan", count: 2 },
      { venue_id: "other", game: "pickem", step: "scan", count: 1 },
    ]);
  });

  it("uses the day in New York", async () => {
    await count("bar");
    const { rows: found } = await db.query<{ same: boolean }>("select day = (now() at time zone 'America/New_York')::date as same from tv_scan_counts");
    expect(found).toEqual([{ same: true }]);
  });

  it("ignores a bar that doesn't exist, and refuses junk", async () => {
    await count("nowhere");
    expect(await rows()).toEqual([]);
    await expect(count("bar", "<x>")).rejects.toThrow(/tv_scan_counts_game_valid/);
    await expect(count("bar", "pickem", "won")).rejects.toThrow(/tv_scan_counts_step_valid/);
  });

  it("a deleted bar takes its counts with it", async () => {
    await db.exec("insert into venues values ('closing')");
    await count("closing");
    await db.exec("delete from venues where id = 'closing'");
    expect(await rows()).toEqual([]);
  });

  it.each(["anon", "authenticated"])("%s can neither call it nor read the table", async (role) => {
    await expect(as(role, () => count("bar"))).rejects.toThrow(/permission denied/);
    await expect(as(role, () => db.query("select * from tv_scan_counts"))).rejects.toThrow(/permission denied/);
  });
});
