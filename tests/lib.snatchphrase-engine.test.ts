import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildLayout, normalizeGuess } from "@/lib/snatchphraseNormalize";
import {
  CREDIT_REPAIR_AFTER_MS,
  MATCH_STANDINGS_MS,
  MAX_LETTERS,
  NO_REPEAT_DAYS,
  PUZZLES_PER_MATCH,
  REVEAL_INTERVAL_MS,
  SOLVED_HOLD_MS,
  STALE_MATCH_MS,
} from "@/lib/snatchphraseShared";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));

const { randomShuffle } = await import("@/lib/snatchphrase");

const require = createRequire(import.meta.url);
const sqlHarness = require("../scripts/test-snatchphrase-sql.cjs") as {
  setup: (db: PGlite) => Promise<void>;
  RENAME_MIGRATION: string;
};
// The live function bodies: the 2026-12-07 engine migration's, recreated under the new names by the rename migration.
const ENGINE_SQL = readFileSync(path.resolve(__dirname, "..", sqlHarness.RENAME_MIGRATION), "utf8");

const constant = (name: string): string => {
  const match = ENGINE_SQL.match(new RegExp(`${name} constant [a-z]+ := ([^;]+);`));
  if (!match) throw new Error(`no ${name} in the rename migration`);
  return match[1].trim();
};
const seconds = (literal: string): number => {
  const m = literal.match(/^interval '(\d+) (seconds|minutes|days)'$/);
  if (!m) throw new Error(`not an interval literal: ${literal}`);
  return Number(m[1]) * { seconds: 1, minutes: 60, days: 86_400 }[m[2] as "seconds" | "minutes" | "days"] * 1000;
};

describe("SQL constants match lib/snatchphraseShared.ts", () => {
  it("timing, match length and letter limit", () => {
    expect(Number(constant("v_interval_ms"))).toBe(REVEAL_INTERVAL_MS);
    expect(seconds(constant("v_interval"))).toBe(REVEAL_INTERVAL_MS);
    expect(seconds(constant("v_hold"))).toBe(SOLVED_HOLD_MS);
    expect(seconds(constant("v_standings"))).toBe(MATCH_STANDINGS_MS);
    expect(seconds(constant("v_stale"))).toBe(STALE_MATCH_MS);
    expect(seconds(constant("v_credit_overdue"))).toBe(CREDIT_REPAIR_AFTER_MS);
    expect(Number(constant("v_puzzles_per_match"))).toBe(PUZZLES_PER_MATCH);
    expect(Number(constant("v_max_letters"))).toBe(MAX_LETTERS);
    expect(ENGINE_SQL).toContain(`interval '${NO_REPEAT_DAYS} days'`);
  });
});

describe("randomShuffle", () => {
  it("is a permutation of 0..MAX_LETTERS−1", () => {
    for (let i = 0; i < 50; i += 1) {
      expect([...randomShuffle()].sort((a, b) => a - b)).toEqual(Array.from({ length: MAX_LETTERS }, (_, k) => k));
    }
  });

  it("is Fisher–Yates over the given picker", () => {
    expect(randomShuffle(() => 0)).toEqual([...Array.from({ length: MAX_LETTERS - 1 }, (_, k) => k + 1), 0]);
    expect(randomShuffle((n) => n - 1)).toEqual(Array.from({ length: MAX_LETTERS }, (_, k) => k));
  });
});

describe("engine SQL (PGlite)", () => {
  let db: PGlite;
  const ENGINE_FNS = [
    "public.snatchphrase_drive(text, uuid, integer[])",
    "public.snatchphrase_peek(text, uuid)",
    "public.snatchphrase_snapshot_at(text, uuid, timestamptz)",
    "public.snatchphrase_pick_bank(text, timestamptz)",
    "public.snatchphrase_layout_letters(jsonb)",
    "public.snatchphrase_epoch_ms(timestamptz)",
  ];
  const IDENTITY = Array.from({ length: MAX_LETTERS }, (_, k) => k);
  // Only a player of the venue drives it (CR1.1 F3); everyone else peeks.
  const DRIVER = "00000000-0000-4000-8000-000000000001";

  beforeAll(async () => {
    db = new PGlite();
    await sqlHarness.setup(db);
    await db.exec(`insert into venues values ('v1');`);
    await db.query(`insert into users (id, venue_id, username) values ($1, 'v1', 'driver')`, [DRIVER]);
    const phrase = "Purple walrus parade";
    await db.query(
      `insert into snatchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, layout)
       values ('fixture-one', 'Phrase', $1, $2, $3, 3, $4)`,
      [phrase, normalizeGuess(phrase), normalizeGuess(phrase).length, JSON.stringify(buildLayout(phrase))],
    );
  });
  afterAll(async () => {
    await db.close();
  });

  it("only the server may call the engine functions; drive and peek run as their owner", async () => {
    for (const fn of ENGINE_FNS) {
      for (const role of ["anon", "authenticated"]) {
        const { rows } = await db.query<{ ok: boolean }>(`select has_function_privilege($1, $2, 'execute') ok`, [role, fn]);
        expect(rows[0].ok, `${role} ${fn}`).toBe(false);
      }
      const { rows } = await db.query<{ ok: boolean }>(`select has_function_privilege('service_role', $1, 'execute') ok`, [fn]);
      expect(rows[0].ok, fn).toBe(true);
    }
    const { rows } = await db.query<{ proname: string; prosecdef: boolean }>(
      `select proname, prosecdef from pg_proc where proname in ('snatchphrase_drive', 'snatchphrase_peek') order by proname`,
    );
    expect(rows).toEqual([
      { proname: "snatchphrase_drive", prosecdef: true },
      { proname: "snatchphrase_peek", prosecdef: true },
    ]);
  });

  it("refuses a bank row whose board doesn't match its answer", async () => {
    await expect(
      db.query(
        `insert into snatchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, layout)
         values ('fixture-two', 'Phrase', 'Lake Wobblegon', 'LAKEWOBBLEGON', 13, 2, $1)`,
        [JSON.stringify(buildLayout("Lake Wobble"))],
      ),
    ).rejects.toThrow(/snatchphrase_bank_layout_valid/);
    await expect(
      db.query(
        `insert into snatchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, layout)
         values ('fixture-three', 'Phrase', 'Lake Wobblegon', 'LAKEWOBBLEGON', 13, 2, '{"word": []}')`,
      ),
    ).rejects.toThrow(/snatchphrase_bank_layout_valid/);
  });

  it("refuses a shuffle that isn't a permutation of 0..19", async () => {
    for (const bad of [[0, 1, 2], [...IDENTITY.slice(0, 19), 0], [...IDENTITY.slice(0, 19), 20]]) {
      await expect(
        db.query(`select public.snatchphrase_drive('v1', null, $1::integer[])`, [bad]),
      ).rejects.toThrow(/permutation/);
    }
  });

  it("a new puzzle's reveal order is the shuffle's entries below its letter count, in order", async () => {
    const shuffle = [19, 3, 17, 0, 18, 5, 16, 1, 15, 2, 14, 4, 13, 6, 12, 7, 11, 8, 10, 9];
    const { rows } = await db.query<{ r: { events: { type: string; puzzle_id?: string }[] } }>(
      `select public.snatchphrase_drive('v1', $2, $1::integer[]) r`,
      [shuffle, DRIVER],
    );
    expect(rows[0].r.events.map((e) => e.type)).toEqual(["match_started", "puzzle_started"]);
    const puzzleId = rows[0].r.events[1].puzzle_id;
    const secret = await db.query<{ reveal_order: number[] }>(`select reveal_order from snatchphrase_puzzle_secrets where puzzle_id = $1`, [puzzleId]);
    expect(secret.rows[0].reveal_order).toEqual(shuffle.filter((x) => x < 18));
    // An unknown venue: nothing, and no lock-step error.
    const missing = await db.query<{ r: unknown }>(`select public.snatchphrase_drive('nowhere', null, $1::integer[]) r`, [IDENTITY]);
    expect(missing.rows[0].r).toEqual({ error: "not_found" });
  });
});
