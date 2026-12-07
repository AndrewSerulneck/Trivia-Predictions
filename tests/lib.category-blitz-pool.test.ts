import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  // The row `maybeSingle()` resolves to for the next resolveContinuousConfig call.
  configRow: null as Record<string, unknown> | null,
  configError: null as { message: string } | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: mocks.from,
  },
}));

import letterIndexData from "@/data/category-blitz/category-letter-index.json";
import { ROUND_CATEGORY_COUNT } from "@/lib/categoryBlitzShared";
import {
  assembleContinuousBoard,
  resolveContinuousConfig,
  CONTINUOUS_DEFAULT_ROUND_DURATION_SECONDS,
  CONTINUOUS_DEFAULT_INTERMISSION_SECONDS,
  CONTINUOUS_DEFAULT_MODE_SELECTION,
  CONTINUOUS_DEFAULT_MIN_CATEGORIES_PER_LETTER,
} from "@/lib/categoryBlitzPool";

function installConfigTableMock() {
  mocks.from.mockImplementation((table: string) => {
    expect(table).toBe("category_blitz_continuous_config");
    return {
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: mocks.configRow,
            error: mocks.configError,
          })),
        })),
      })),
    };
  });
}

const ORIGINAL_FLAG = process.env.NEXT_PUBLIC_CATEGORY_BLITZ_CONTINUOUS_DEFAULT;

describe("resolveContinuousConfig", () => {
  beforeEach(() => {
    mocks.from.mockReset();
    mocks.configRow = null;
    mocks.configError = null;
    installConfigTableMock();
  });

  afterEach(() => {
    if (ORIGINAL_FLAG === undefined) {
      delete process.env.NEXT_PUBLIC_CATEGORY_BLITZ_CONTINUOUS_DEFAULT;
    } else {
      process.env.NEXT_PUBLIC_CATEGORY_BLITZ_CONTINUOUS_DEFAULT = ORIGINAL_FLAG;
    }
  });

  it("returns the override row when present and active", async () => {
    mocks.configRow = {
      is_active: true,
      round_duration_seconds: 90,
      intermission_seconds: 45,
      mode_selection: "weighted_reverse",
      category_pool: ["Fruits", "Animals"],
      min_categories_per_letter: 8,
    };
    // Flag off — an active override still wins regardless of the default flag.
    delete process.env.NEXT_PUBLIC_CATEGORY_BLITZ_CONTINUOUS_DEFAULT;

    const config = await resolveContinuousConfig("venue-1");
    expect(config).toEqual({
      isActive: true,
      roundDurationSeconds: 90,
      intermissionSeconds: 45,
      modeSelection: "weighted_reverse",
      categoryPool: ["Fruits", "Animals"],
      minCategoriesPerLetter: 8,
    });
  });

  it("treats an inactive override row as an explicit opt-out (null) even when the flag is on", async () => {
    mocks.configRow = {
      is_active: false,
      round_duration_seconds: 180,
      intermission_seconds: 300,
      mode_selection: "random",
      category_pool: [],
      min_categories_per_letter: 12,
    };
    process.env.NEXT_PUBLIC_CATEGORY_BLITZ_CONTINUOUS_DEFAULT = "true";

    expect(await resolveContinuousConfig("venue-1")).toBeNull();
  });

  it("returns the global default when no row exists and the flag is on", async () => {
    mocks.configRow = null;
    process.env.NEXT_PUBLIC_CATEGORY_BLITZ_CONTINUOUS_DEFAULT = "true";

    const config = await resolveContinuousConfig("venue-1");
    expect(config).toEqual({
      isActive: true,
      roundDurationSeconds: CONTINUOUS_DEFAULT_ROUND_DURATION_SECONDS,
      intermissionSeconds: CONTINUOUS_DEFAULT_INTERMISSION_SECONDS,
      modeSelection: CONTINUOUS_DEFAULT_MODE_SELECTION,
      categoryPool: [],
      minCategoriesPerLetter: CONTINUOUS_DEFAULT_MIN_CATEGORIES_PER_LETTER,
    });
  });

  it("returns null when no row exists and the flag is off (legacy behavior)", async () => {
    mocks.configRow = null;
    delete process.env.NEXT_PUBLIC_CATEGORY_BLITZ_CONTINUOUS_DEFAULT;

    expect(await resolveContinuousConfig("venue-1")).toBeNull();
  });

  it("fails safe to null on a read error, even with the flag on", async () => {
    mocks.configRow = null;
    mocks.configError = { message: "boom" };
    process.env.NEXT_PUBLIC_CATEGORY_BLITZ_CONTINUOUS_DEFAULT = "true";

    expect(await resolveContinuousConfig("venue-1")).toBeNull();
  });
});

describe("assembleContinuousBoard", () => {
  const B_LETTERS = letterIndexData.bLetters as Record<string, string[]>;
  const STANDARD_LETTERS = letterIndexData.letters as Record<string, string[]>;

  it("standard: a usable letter and a full board from the standard index", () => {
    for (let i = 0; i < 20; i += 1) {
      const board = assembleContinuousBoard("standard");
      expect(board).not.toBeNull();
      expect(letterIndexData.usableLetters).toContain(board!.letter);
      expect(board!.categories).toHaveLength(ROUND_CATEGORY_COUNT);
      expect(new Set(board!.categories).size).toBe(ROUND_CATEGORY_COUNT);
      for (const c of board!.categories) expect(STANDARD_LETTERS[board!.letter]).toContain(c);
    }
  });

  it("Majority Rules: a Blend In! letter and a full board from the Blend In! index", () => {
    for (let i = 0; i < 20; i += 1) {
      const board = assembleContinuousBoard("reverse");
      expect(board).not.toBeNull();
      expect(letterIndexData.bUsableLetters).toContain(board!.letter);
      expect(board!.categories).toHaveLength(ROUND_CATEGORY_COUNT);
      for (const c of board!.categories) expect(B_LETTERS[board!.letter]).toContain(c);
    }
  });

  it("Majority Rules respects a custom pool and only picks a letter the pool can fill", () => {
    const letter = letterIndexData.bUsableLetters[0];
    const pool = B_LETTERS[letter].slice(0, letterIndexData.bSetSize);
    const board = assembleContinuousBoard("reverse", pool);
    // The pool may fill more than one letter; any letter that can fill it is valid.
    expect(board).not.toBeNull();
    for (const c of pool) expect(B_LETTERS[board!.letter]).toContain(c);
    expect(board!.categories).toHaveLength(ROUND_CATEGORY_COUNT);
    for (const c of board!.categories) expect(pool).toContain(c);
  });

  it("D3: a letter needs a full vetted set (setSize) even though a round draws only ROUND_CATEGORY_COUNT", () => {
    expect(ROUND_CATEGORY_COUNT).toBeLessThan(letterIndexData.setSize);
    const letter = letterIndexData.usableLetters[0];
    const thin = STANDARD_LETTERS[letter].slice(0, letterIndexData.setSize - 1);
    // Enough for a 6-category board, one short of the usable-letter bar.
    expect(thin.length).toBeGreaterThanOrEqual(ROUND_CATEGORY_COUNT);
    // 11 categories in all, so no letter can reach the bar.
    expect(assembleContinuousBoard("standard", thin)).toBeNull();
  });

  it("Majority Rules falls back to the standard index when a custom pool leaves no Blend In! board", () => {
    const blendIn = new Set(Object.values(B_LETTERS).flat());
    const letter = letterIndexData.usableLetters.find(
      (l) => STANDARD_LETTERS[l].filter((c) => !blendIn.has(c)).length >= letterIndexData.setSize,
    )!;
    const pool = STANDARD_LETTERS[letter].filter((c) => !blendIn.has(c));
    const board = assembleContinuousBoard("reverse", pool);
    expect(board).not.toBeNull();
    expect(board!.categories).toHaveLength(ROUND_CATEGORY_COUNT);
    for (const c of board!.categories) expect(pool).toContain(c);
  });

  it("returns null when no letter can fill a board at all", () => {
    expect(assembleContinuousBoard("standard", ["Not a real category"])).toBeNull();
    expect(assembleContinuousBoard("reverse", ["Not a real category"])).toBeNull();
  });
});
