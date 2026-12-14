import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  CATCHPHRASE_NAME,
  MAX_LETTERS,
  MAX_WORDS,
  MIN_LETTERS,
  PUZZLES_PER_MATCH,
  REVEAL_INTERVAL_MS,
  catchphraseChannelName,
  isCatchphraseEnabled,
} from "@/lib/catchphraseShared";
import { buildLayout, layoutLetterCount, normalizeGuess } from "@/lib/catchphraseNormalize";
import { BASE_POINTS, POINTS_PER_HIDDEN, basePointsFor } from "@/lib/catchphraseScoring";
import {
  planCatchphraseSync,
  puzzleListOf,
  validateCatchphrasePuzzles,
  type CatchphraseBankRow,
} from "@/lib/catchphrasePuzzleRules";

// Catchphrase Phase 1 (docs/catchphrase-plan.md): the pure helpers, the content rules, the SQL ↔ TS constants, and the
// PGlite proof of the migration.

const ROOT = path.resolve(__dirname, "..");
const MIGRATION = "supabase/migrations/20261207144209_catchphrase.sql";
const FIXTURES = "tests/fixtures/catchphrase-puzzles.json";
const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8");
const sql = read(MIGRATION);

describe("normalizeGuess (D4: exact letters)", () => {
  it.each([
    ["Dr. Pickle Jones", "DRPICKLEJONES"],
    ["  rock & roll!  ", "ROCKROLL"],
    ["Café Olé", "CAFEOLE"],
    ["naïve piñata", "NAIVEPINATA"],
    ["Aunt Zelda's cousin", "AUNTZELDASCOUSIN"],
    ["route 66", "ROUTE"],
    ["", ""],
  ])("%j → %j", (raw, expected) => {
    expect(normalizeGuess(raw)).toBe(expected);
  });
});

describe("buildLayout", () => {
  it("numbers letters in reading order and shows punctuation as is", () => {
    expect(buildLayout("Rock & Roll!")).toEqual([
      { word: [0, 1, 2, 3].map((i) => ({ kind: "letter", i })) },
      { word: [{ kind: "punct", ch: "&" }] },
      { word: [...[4, 5, 6, 7].map((i) => ({ kind: "letter", i })), { kind: "punct", ch: "!" }] },
    ]);
  });

  it("never carries a letter, and lines up with the normalized answer", () => {
    for (const phrase of ["Dr. Pickle Jones", "Who ordered nachos?", "Glow-up kazoo", "Lamp, rug, and couch"]) {
      const layout = buildLayout(phrase);
      expect(JSON.stringify(layout)).not.toMatch(/"ch":"[A-Za-z]"/);
      expect(layoutLetterCount(layout)).toBe(normalizeGuess(phrase).length);
    }
  });

  it("refuses a character that is more than one letter", () => {
    expect(() => buildLayout("Straße")).toThrow(/not one letter/);
  });
});

describe("scoring (D5)", () => {
  it("is 10 + 1 per hidden letter", () => {
    expect(basePointsFor(0)).toBe(10);
    expect(basePointsFor(8)).toBe(18);
    expect(basePointsFor(20)).toBe(30);
    expect(basePointsFor(-3)).toBe(10);
    expect(basePointsFor(Number.NaN)).toBe(10);
  });

  it("matches the solve RPC's constants", () => {
    expect(sql).toContain(`v_base constant integer := ${BASE_POINTS};`);
    expect(sql).toContain(`v_per_hidden constant integer := ${POINTS_PER_HIDDEN};`);
    expect(sql).toContain(`v_interval_ms constant numeric := ${REVEAL_INTERVAL_MS};`);
    expect(sql).toContain(`letter_count * interval '${REVEAL_INTERVAL_MS / 1000} seconds'`);
    expect(sql).toContain(`check (puzzle_index between 1 and ${PUZZLES_PER_MATCH})`);
    expect(sql).toContain(`check (letter_count between ${MIN_LETTERS} and ${MAX_LETTERS})`);
    expect(sql).toContain(`check (word_count between 1 and ${MAX_WORDS})`);
  });
});

describe("catchphraseShared", () => {
  const saved = process.env.NEXT_PUBLIC_CATCHPHRASE_ENABLED;
  afterEach(() => {
    if (saved === undefined) delete process.env.NEXT_PUBLIC_CATCHPHRASE_ENABLED;
    else process.env.NEXT_PUBLIC_CATCHPHRASE_ENABLED = saved;
  });

  it("is off unless the flag is set (D12)", () => {
    delete process.env.NEXT_PUBLIC_CATCHPHRASE_ENABLED;
    expect(isCatchphraseEnabled()).toBe(false);
    process.env.NEXT_PUBLIC_CATCHPHRASE_ENABLED = "false";
    expect(isCatchphraseEnabled()).toBe(false);
    process.env.NEXT_PUBLIC_CATCHPHRASE_ENABLED = "true";
    expect(isCatchphraseEnabled()).toBe(true);
  });

  it("reads the flag literally, so Next inlines it into the browser", () => {
    expect(read("lib/catchphraseShared.ts")).toContain("process.env.NEXT_PUBLIC_CATCHPHRASE_ENABLED");
  });

  it("hashes the room id into the channel name", () => {
    const name = catchphraseChannelName("venue-hightop-123");
    expect(name).toMatch(/^catchphrase:[0-9a-z]+$/);
    expect(name).not.toContain("venue-hightop-123");
    expect(catchphraseChannelName("venue-hightop-123")).toBe(name);
    expect(catchphraseChannelName("venue-hightop-124")).not.toBe(name);
  });

  it("has one on-screen name", () => {
    expect(CATCHPHRASE_NAME).toBe("Catchphrase");
  });
});

describe("content rules", () => {
  const fixtureList = () => puzzleListOf(JSON.parse(read(FIXTURES))) ?? [];
  const valid = { slug: "made-up-puzzle", category: "Phrase", phrase: "Purple walrus parade", status: "active" };
  const errorsFor = (overrides: Record<string, unknown>) =>
    validateCatchphrasePuzzles([{ ...valid, ...overrides }]).errors.join("\n");

  it("passes every fixture, and every fixture is marked made-up", () => {
    const list = fixtureList();
    expect(list.length).toBeGreaterThanOrEqual(30);
    const { errors, puzzles } = validateCatchphrasePuzzles(list);
    expect(errors).toEqual([]);
    expect(puzzles.every((p) => p.fixture && p.slug.startsWith("fixture-"))).toBe(true);
  });

  it("stores the normalized answer and counts", () => {
    expect(validateCatchphrasePuzzles([{ ...valid, phrase: "Dr. Pickle Jones" }]).puzzles[0]).toMatchObject({
      answer_normalized: "DRPICKLEJONES",
      letter_count: 13,
      word_count: 3,
      status: "active",
      fixture: false,
    });
  });

  it.each([
    [{ phrase: "Tiny cat" }, /7 letters/],
    [{ phrase: "Supercalifragilistic expialidocious" }, /letters; must be/],
    [{ phrase: "One two three four five six" }, /6 words/],
    [{ phrase: "Unbelievably good" }, /12 letters; at most 11/],
    [{ phrase: "Route sixty 66" }, /no digits/],
    [{ phrase: "Café olé ole" }, /only A–Z/],
    [{ phrase: "Hello  there pal" }, /single spaces/],
    [{ phrase: " Hello there pal" }, /single spaces/],
    [{ phrase: "Hello; there pal" }, /only A–Z/],
    [{ category: "Wheel" }, /category must be/],
    [{ slug: "Bad_Slug" }, /slug must be/],
    [{ status: "hidden" }, /status must be/],
    [{ fixture: "yes" }, /fixture must be/],
  ])("rejects %j", (overrides, message) => {
    expect(errorsFor(overrides)).toMatch(message);
  });

  it("rejects duplicate slugs and duplicate answers", () => {
    const { errors } = validateCatchphrasePuzzles([
      valid,
      { ...valid, phrase: "Purple walrus parades" },
      { ...valid, slug: "another-one", phrase: "Purple Walrus-Parade!" },
    ]);
    expect(errors.join("\n")).toMatch(/duplicate slug/);
    expect(errors.join("\n")).toMatch(/same answer as made-up-puzzle/);
  });
});

describe("sync plan (never deletes)", () => {
  const puzzles = validateCatchphrasePuzzles([
    { slug: "kept-same", category: "Thing", phrase: "Velvet teapot" },
    { slug: "reworded", category: "Thing", phrase: "Rubber duck armor" },
    { slug: "retire-me", category: "Thing", phrase: "Squeaky closet door", status: "retired" },
    { slug: "brand-new", category: "Place", phrase: "Lake Wobblegon" },
  ]).puzzles;
  const bankRow = (slug: string, phrase: string, status: "active" | "retired" = "active"): CatchphraseBankRow => ({
    slug,
    category: "Thing",
    phrase,
    answer_normalized: normalizeGuess(phrase),
    letter_count: normalizeGuess(phrase).length,
    word_count: phrase.split(" ").length,
    status,
    layout: buildLayout(phrase),
  });

  it("adds, updates and retires; leaves bank-only rows alone", () => {
    const { upserts, counts } = planCatchphraseSync(
      [
        bankRow("kept-same", "Velvet teapot"),
        bankRow("reworded", "Rubber duck armour"),
        bankRow("retire-me", "Squeaky closet door"),
        bankRow("only-in-bank", "Mount Fizzbuzz"),
      ],
      puzzles,
    );
    expect(counts).toEqual({ added: 1, changed: 1, retired: 1, unchanged: 1, notInFile: 1 });
    expect(upserts.map((u) => u.slug).sort()).toEqual(["brand-new", "retire-me", "reworded"]);
    expect(upserts.find((u) => u.slug === "retire-me")?.status).toBe("retired");
    expect(upserts.every((u) => u.source === "writer-repo")).toBe(true);
  });

  it("refuses, before any write, a file answer that clashes with a different active slug", () => {
    const file = validateCatchphrasePuzzles([{ slug: "happy-hour", category: "Thing", phrase: "Happy hour" }]).puzzles;
    const plan = planCatchphraseSync([bankRow("old-x", "Happy hour")], file);
    expect(plan.upserts).toEqual([]);
    expect(plan.refused).toMatch(/happy-hour.*old-x/);
    expect(planCatchphraseSync([bankRow("old-x", "Happy hour", "retired")], file).refused).toBeUndefined();
  });

  it("has no delete anywhere in the sync script", () => {
    expect(read("scripts/sync-catchphrase-puzzles.cjs")).not.toMatch(/\.delete\(|delete from/i);
  });
});

describe("scripts", () => {
  const run = (script: string, args: string[]) =>
    spawnSync("node", ["--import", "tsx", script, ...args], { cwd: ROOT, encoding: "utf8", env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "" } });

  it("the validator passes the fixtures and fails a bad file", () => {
    const ok = run("scripts/validate-catchphrase-puzzles.cjs", ["--file", FIXTURES]);
    expect(ok.status, ok.stderr).toBe(0);
    expect(ok.stdout).toMatch(/30 puzzle\(s\) valid/);

    const dir = mkdtempSync(path.join(tmpdir(), "catchphrase-"));
    const bad = path.join(dir, "bad.json");
    writeFileSync(bad, JSON.stringify([{ slug: "x", category: "Phrase", phrase: "Tiny cat" }]));
    const failed = run("scripts/validate-catchphrase-puzzles.cjs", ["--file", bad]);
    expect(failed.status).toBe(1);
    expect(failed.stderr).toMatch(/letters; must be/);
  });

  it("the sync refuses fixtures and files inside this repo, and dry-runs a good file offline", () => {
    const inRepo = run("scripts/sync-catchphrase-puzzles.cjs", ["--file", FIXTURES, "--dry-run"]);
    expect(inRepo.status).toBe(1);
    expect(inRepo.stderr).toMatch(/inside this public repo/);

    const dir = mkdtempSync(path.join(tmpdir(), "catchphrase-"));
    const copied = path.join(dir, "fixtures.json");
    writeFileSync(copied, read(FIXTURES));
    const fixtures = run("scripts/sync-catchphrase-puzzles.cjs", ["--file", copied, "--dry-run"]);
    expect(fixtures.status).toBe(1);
    expect(fixtures.stderr).toMatch(/refusing fixture rows/);

    const good = path.join(dir, "good.json");
    writeFileSync(good, JSON.stringify([{ slug: "made-up", category: "Phrase", phrase: "Purple walrus parade" }]));
    const dry = run("scripts/sync-catchphrase-puzzles.cjs", ["--file", good, "--dry-run"]);
    expect(dry.status, dry.stderr).toBe(0);
    expect(dry.stdout).toMatch(/checked the file only/);

    const real = run("scripts/sync-catchphrase-puzzles.cjs", ["--file", good]);
    expect(real.status).toBe(1);
    expect(real.stderr).toMatch(/Nothing synced/);
  });
});

describe("migration (PGlite)", () => {
  it("passes scripts/test-catchphrase-sql.cjs", () => {
    expect(execFileSync("node", ["scripts/test-catchphrase-sql.cjs"], { cwd: ROOT, encoding: "utf8" })).toContain(
      "all checks passed",
    );
  }, 60_000);
});
