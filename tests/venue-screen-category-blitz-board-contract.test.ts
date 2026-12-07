import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BOARD, categoryFontPx, TvLetterReveal } from "@/components/venue-screen/TvLetterReveal";
import { ROUND_CATEGORY_COUNT } from "@/lib/categoryBlitzShared";

// Category Blitz TV round board (docs/category-blitz-six-categories-tv-plan.md, Phase 2): six big rows that read
// from across a bar. Sizes are canvas px (the screen is a 2304x1296 canvas scaled to the TV: x0.833 at 1080p,
// x0.556 at 720p), so 80 canvas px is ~67 TV px at 1080p and ~44 at 720p.

const SIX = ["A species of bird", "A kitchen item", "A city in Europe", "A famous painter", "A board game", "A type of tree"];
const LONG = ["A type of government or political system", ...SIX.slice(1)];
const TWELVE = [...SIX, ...SIX.map((c) => `${c} (2)`)];

const render = (categories: string[]) =>
  renderToStaticMarkup(
    React.createElement(TvLetterReveal, {
      letter: "M",
      categories,
      secondsRemaining: 60,
      nowMs: 0,
      updatedAtMs: 0,
      roundId: "r1",
    }),
  );

const read = (path: string) => readFileSync(path, "utf8");

describe("TV Category Blitz round board", () => {
  it("a six-category round never uses a category size under 80 canvas px", () => {
    expect(ROUND_CATEGORY_COUNT).toBe(6);
    expect(categoryFontPx(SIX)).toBeGreaterThanOrEqual(80);
    expect(categoryFontPx(LONG)).toBeGreaterThanOrEqual(80);
    expect(BOARD.categoryPx.long).toBeGreaterThanOrEqual(80);
  });

  it("uses the larger size only when every name is short", () => {
    expect(categoryFontPx(SIX)).toBe(BOARD.categoryPx.short);
    expect(categoryFontPx(LONG)).toBe(BOARD.categoryPx.long);
  });

  it("lays six categories in one column and renders their numbers and names", () => {
    const html = render(SIX);
    expect(html).toContain("grid-template-columns:minmax(0, 1fr);");
    expect(html).toContain("grid-template-rows:repeat(6, minmax(min-content, 1fr))");
    expect(html).toContain("A species of bird");
    expect(html).toContain("A type of tree");
    expect((html.match(/<li /g) ?? []).length).toBe(6);
  });

  it("a 12-category round already in progress still renders, in two smaller columns", () => {
    const html = render(TWELVE);
    expect(html).toContain("grid-template-columns:minmax(0, 1fr) minmax(0, 1fr)");
    expect((html.match(/<li /g) ?? []).length).toBe(12);
    expect(categoryFontPx(TWELVE)).toBe(BOARD.categoryPx.crowded);
  });

  it("the letter glyph is at least 420 and the timer digits at least 180 canvas px", () => {
    expect(BOARD.letterGlyph).toBeGreaterThanOrEqual(420);
    expect(BOARD.timerDigits).toBeGreaterThanOrEqual(180);
    const html = render(SIX);
    expect(html).toContain(`font-size:${BOARD.letterGlyph}px`);
    expect(html).toContain(`font-size:${BOARD.timerDigits}px`);
  });

  it("has no headline, round label or other small text", () => {
    const html = render(SIX);
    expect(html).not.toContain("Twelve categories");
    expect(html).not.toContain("Your letter");
    expect(html).not.toContain("Seconds");
    const source = read("components/venue-screen/TvLetterReveal.tsx");
    expect(source).not.toContain("<h1");
  });

  it("the last 10 seconds use one accent (amber), not a second red", () => {
    const source = read("components/venue-screen/TvLetterReveal.tsx");
    expect(source).toContain("if (seconds <= 10) return { main: BRAND.amber");
    expect(source).not.toContain("#ef4444");
  });

  it("the shared header shrinks to a slim strip during Category Blitz", () => {
    const client = read("components/venue-screen/VenueScreenClient.tsx");
    expect(client).toContain('compact={state.mode === "category-blitz"}');
    expect(client).toContain('compact ? "size-14" : "size-24"');
  });

  // CR1.2 (F2): a row that wraps grows the grid so AutoScaleToFit shrinks the board, not overlaps the next row.
  it("row tracks floor at min-content, never minmax(0, 1fr)", () => {
    expect(render(SIX)).not.toContain("minmax(0, 1fr))");
    expect(render(["x".repeat(70), ...SIX.slice(1)])).toContain("minmax(min-content, 1fr)");
  });
});
