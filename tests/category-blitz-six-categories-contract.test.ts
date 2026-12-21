import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));

import letterIndexData from "@/data/category-blitz/category-letter-index.json";
import {
  INTERMISSION_SECONDS,
  ROUND_CATEGORY_COUNT,
  ROUND_DURATION_SECONDS,
  ROUND_INTERVAL_SECONDS,
  TEST_MODE_ROUND_DURATION_SECONDS,
} from "@/lib/categoryBlitzShared";
import {
  CONTINUOUS_DEFAULT_INTERMISSION_SECONDS,
  CONTINUOUS_DEFAULT_ROUND_DURATION_SECONDS,
} from "@/lib/categoryBlitzPool";
import {
  CATEGORY_BLITZ_RULES,
  CATEGORY_BLITZ_TAGLINE,
  CATEGORY_BLITZ_TUTORIAL_CARDS,
  ROUND_LENGTH_LABEL,
} from "@/lib/categoryBlitzHowToPlay";
import { GAME_IDENTITY_SUBTITLE } from "@/components/venue/GameIdentityPanel";

// docs/category-blitz-six-categories-tv-plan.md Phase 1: 6 categories in 60 s
// (D1), a 120 s break (D2), letters still need 12 vetted categories (D3), and the
// scheduled engine shares the same constants (D5).

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("Category Blitz: 6 categories, 1 minute", () => {
  it("draws 6 categories in a 60 s round with a 120 s break", () => {
    expect(ROUND_CATEGORY_COUNT).toBe(6);
    expect(ROUND_DURATION_SECONDS).toBe(60);
    expect(INTERMISSION_SECONDS).toBe(120);
    expect(ROUND_INTERVAL_SECONDS).toBe(180);
    expect(TEST_MODE_ROUND_DURATION_SECONDS).toBe(30);
  });

  it("the continuous defaults match the scheduled constants (D5)", () => {
    expect(CONTINUOUS_DEFAULT_ROUND_DURATION_SECONDS).toBe(ROUND_DURATION_SECONDS);
    expect(CONTINUOUS_DEFAULT_INTERMISSION_SECONDS).toBe(INTERMISSION_SECONDS);
  });

  it("a letter still needs a full set of 12 vetted categories (D3)", () => {
    expect(letterIndexData.setSize).toBe(12);
    expect(letterIndexData.bSetSize).toBe(12);
    const pool = read("lib/categoryBlitzPool.ts");
    expect(pool).toMatch(/LETTER_SET_SIZE: number = letterIndexData\.setSize/);
    expect(pool).toMatch(/B_LETTER_SET_SIZE: number = letterIndexData\.bSetSize/);
    // Both engines draw ROUND_CATEGORY_COUNT from the shared module, never setSize.
    for (const path of ["lib/categoryBlitzPool.ts", "lib/categoryBlitz.ts"]) {
      const source = read(path);
      expect(source).not.toMatch(/ROUND_CATEGORY_COUNT = letterIndexData/);
      expect(source).toMatch(/slice\(0, ROUND_CATEGORY_COUNT\)/);
    }
  });

  it("the phone board is never sized to a fixed 12", () => {
    const dir = join(root, "components/category-blitz");
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
      const source = readFileSync(join(dir, file), "utf8");
      expect(source, file).not.toMatch(/Array\(12\)/);
      expect(source, file).not.toMatch(/,\s*12\)/);
    }
  });

  it("copy says 6 categories and 1 minute", () => {
    expect(ROUND_LENGTH_LABEL).toBe("1 minute");
    expect(CATEGORY_BLITZ_TAGLINE).toBe("One letter · 6 categories · 1 minute");
    expect(GAME_IDENTITY_SUBTITLE["category-blitz"]).toBe("Live word game — one letter, 6 categories, 1 minute.");
    expect(CATEGORY_BLITZ_TUTORIAL_CARDS.find((card) => card.art === "timer")?.statement).toBe(
      "Each round lasts 1 minute! Your responses get graded when time runs out."
    );
    expect(CATEGORY_BLITZ_RULES).toContain("Each round lasts 1 minute. Your answers are graded when time runs out.");
  });

  it("no player-facing Category Blitz copy still says 12 categories or 3 minutes", () => {
    const stale = /12 categories|twelve categories|all 12|3 minutes|three minutes|3-minute|3:00/i;
    for (const path of [
      "lib/categoryBlitzHowToPlay.ts",
      "components/category-blitz/CategoryBlitzGame.tsx",
      "components/venue/GameIdentityPanel.tsx",
      "components/venue/CategoryBlitzTutorialArt.tsx",
      "lib/promo/themes/categoryBlitz.ts",
      "app/faqs/page.tsx",
      "data/category-blitz/CATEGORY_TEST.md",
    ]) {
      // Code comments may still describe history; only shipped text counts.
      const text = read(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      expect(text, path).not.toMatch(stale);
    }
    const info = read("components/info/infoContent.ts");
    expect(info).toContain("One letter, six categories, one minute");
    expect(info).not.toMatch(/twelve categories|all 12 categories/);
  });

  it("the migration sets the global room and the column defaults to 60 / 120", () => {
    const file = readdirSync(join(root, "supabase/migrations")).find((f) =>
      f.endsWith("_category_blitz_six_categories_one_minute.sql")
    );
    expect(file).toBeDefined();
    const sql = read(`supabase/migrations/${file}`).replace(/--.*$/gm, "");
    expect(sql).toMatch(/alter column round_duration_seconds set default 60/);
    expect(sql).toMatch(/alter column intermission_seconds set default 120/);
    expect(sql).toMatch(/set round_duration_seconds = 60,\s*intermission_seconds = 120/);
    expect(sql).toMatch(/where venue_id = 'hc-cbz-live'\s*and round_duration_seconds = 180\s*and intermission_seconds = 180/);
    // CR1.3 (F5): the undo's guard matches too, so it never resets a hand-set break.
    expect(read(`supabase/migrations/${file}`)).toMatch(/and round_duration_seconds = 60 and intermission_seconds = 120/);
  });

  it("tutorial answers use categories from the board art, and taglines are not text-sm (CR1.2)", () => {
    const art = read("components/venue/CategoryBlitzTutorialArt.tsx");
    const cats = (block: string) => [...block.matchAll(/"([A-Za-z ]+)"/g)].map((m) => m[1]);
    const board = art.match(/CB_CATEGORIES = \[([\s\S]*?)\]/)?.[1] ?? "";
    const answers = [...(art.match(/CB_ANSWERS = \[([\s\S]*?)\] as const/)?.[1] ?? "").matchAll(/cat: "([^"]+)"/g)].map((m) => m[1]);
    expect(answers.length).toBe(6);
    for (const cat of answers) expect(cats(board), cat).toContain(cat);
    const game = read("components/category-blitz/CategoryBlitzGame.tsx");
    expect(game).not.toMatch(/text-sm[^\n]*\{CATEGORY_BLITZ_TAGLINE\}/);
  });

  it("no category text is longer than 45 characters, so a TV row wraps at most twice (CR1.2)", () => {
    const pool = JSON.parse(read("data/category-blitz/category-pool.json")) as { categories: { text: string }[] };
    for (const c of pool.categories) expect(c.text.length, c.text).toBeLessThanOrEqual(45);
  });
});
