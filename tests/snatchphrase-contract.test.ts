import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";

// The standing rules of docs/snatchphrase-plan.md, read off the source: who may touch an answer, who may move a room or
// points, no timer on the server, one on-screen name, and no real puzzle in this public repo. What the code DOES is
// tested elsewhere (lib.snatchphrase-public: nothing undue leaves; api.snatchphrase: peeks never write).

const ROOT = path.resolve(__dirname, "..");
const read = (file: string): string => readFileSync(path.join(ROOT, file), "utf8");

const walk = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : walk(file);
    return /\.(ts|tsx)$/.test(entry.name) ? [file] : [];
  });

/** Comments out; strings kept (a "//" inside a URL is not a comment). */
const code = (file: string): string =>
  read(file)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");

const SOURCE = ["app", "components", "lib", "types"].flatMap(walk).concat("proxy.ts");
const CODE = new Map(SOURCE.map((file) => [file, code(file)]));
const filesWith = (pattern: RegExp): string[] => SOURCE.filter((file) => pattern.test(CODE.get(file) as string)).sort();

const ROUTES = walk("app/api/snatchphrase");

describe("answers stay on the server", () => {
  it("only lib/snatchphrasePublic.ts reads a puzzle's answer or reveal order", () => {
    expect(filesWith(/\breveal_order\b|\brevealOrder\b/)).toEqual(["lib/snatchphrasePublic.ts"]);
    expect(filesWith(/snatchphrase_puzzle_secrets/)).toEqual([]);
    // The second file builds the BANK rows for the content scripts; nothing in the app imports it (next test).
    expect(filesWith(/\banswer_normalized\b/)).toEqual(["lib/snatchphrasePublic.ts", "lib/snatchphrasePuzzleRules.ts"]);
    expect(filesWith(/from\s+["']@\/lib\/snatchphrasePuzzleRules["']/)).toEqual([]);
  });

  it("no code reads a Snatchphrase table directly, except the leaderboard's winners and points", () => {
    expect(filesWith(/\.from\(\s*["'`]snatchphrase_/)).toEqual(["lib/leaderboard.ts"]);
    const reads = (CODE.get("lib/leaderboard.ts") as string).match(/\.from\(\s*["'`]snatchphrase_\w+["'`]\)\s*\.select\([^)]*\)/g);
    expect(reads?.map((found) => found.replace(/\s+/g, ""))).toEqual([
      '.from("snatchphrase_puzzles").select("winner_user_id,points_awarded")',
    ]);
  });

  it("the modules that hold answers are server-only, and no route handles them itself", () => {
    for (const file of ["lib/snatchphrase.ts", "lib/snatchphrasePublic.ts", "lib/snatchphraseGuess.ts"]) {
      expect(read(file).startsWith('import "server-only";'), file).toBe(true);
    }
    expect(ROUTES.sort()).toEqual([
      "app/api/snatchphrase/guess/route.ts",
      "app/api/snatchphrase/kick/route.ts",
      "app/api/snatchphrase/state/route.ts",
    ]);
    for (const route of ROUTES) {
      expect(CODE.get(route), route).not.toMatch(/supabaseAdmin|snatchphrasePublic|SnatchphraseSnapshot|\.secret\b/);
    }
  });
});

describe("who may move a room or points", () => {
  const callers = (rpc: string): string[] => filesWith(new RegExp(`\\.rpc\\(\\s*["'\`]${rpc}["'\`]`));

  it("each database function has one caller (credit has two: the solve and its repair)", () => {
    expect(callers("snatchphrase_submit_guess")).toEqual(["lib/snatchphraseGuess.ts"]);
    expect(callers("snatchphrase_credit_points")).toEqual(["lib/snatchphrase.ts", "lib/snatchphraseGuess.ts"]);
    expect(callers("snatchphrase_drive")).toEqual(["lib/snatchphrase.ts"]);
    expect(callers("snatchphrase_peek")).toEqual(["lib/snatchphrase.ts"]);
  });

  it("only the open game page's two routes can drive; everyone else peeks", () => {
    expect(filesWith(/\bdriveSnatchphrase\b/)).toEqual(["lib/snatchphrase.ts", "lib/snatchphraseRoute.ts"]);
    expect(filesWith(/\bdriveOrPeekReply\b/)).toEqual([
      "app/api/snatchphrase/kick/route.ts",
      "app/api/snatchphrase/state/route.ts",
      "lib/snatchphraseRoute.ts",
    ]);
    const peek = (read("lib/snatchphrase.ts").split("export const peekSnatchphrase")[1] ?? "");
    expect(peek).toContain('"snatchphrase_peek"');
    expect(peek).not.toMatch(/snatchphrase_drive|driveSnatchphrase|broadcast/);
  });

  it("no Snatchphrase module writes a table, so points move only through the credit function", () => {
    for (const file of SOURCE.filter((f) => /snatchphrase/i.test(f))) {
      expect(CODE.get(file), file).not.toMatch(/\.(update|insert|upsert|delete)\(\s*\{/);
      expect(CODE.get(file), file).not.toMatch(/\.from\(\s*["'`]users/);
    }
  });

  it("nothing runs on a schedule: no cron", () => {
    expect(read("vercel.json").toLowerCase()).not.toContain("snatchphrase");
    expect(SOURCE.filter((f) => f.startsWith("app/api/cron/") && /snatchphrase/i.test(CODE.get(f) as string))).toEqual([]);
  });
});

describe("one on-screen name (D10)", () => {
  it("is written once, in lib/snatchphraseShared.ts", () => {
    const word = new RegExp(`\\b${SNATCHPHRASE_NAME}\\b`);
    const literals = /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g;
    const jsxText = />[^<>{}()=;]*</g;
    const offenders = SOURCE.filter((file) => {
      const source = CODE.get(file) as string;
      const strings = (source.match(literals) ?? []).filter((s) => !s.slice(1).startsWith("@/"));
      const text = file.endsWith(".tsx") ? (source.match(jsxText) ?? []) : [];
      return [...strings, ...text].some((piece) => word.test(piece));
    });
    expect(offenders).toEqual(["lib/snatchphraseShared.ts"]);
  });
});

describe("no real puzzle in this public repo (D8)", () => {
  it("the only puzzle file is the made-up fixtures, every row marked so the sync refuses it", () => {
    const rows = (JSON.parse(read("tests/fixtures/snatchphrase-puzzles.json")) as { puzzles: { fixture?: boolean }[] }).puzzles;
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.fixture === true)).toBe(true);
    for (const home of ["data/snatchphrase", "snatchphrase"]) expect(existsSync(path.join(ROOT, home)), home).toBe(false);
    expect(code("scripts/sync-snatchphrase-puzzles.cjs")).toMatch(/fixture/);
  });
});
