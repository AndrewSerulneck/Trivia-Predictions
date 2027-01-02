import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RESULTS_BOARD, TvBlitzResults } from "@/components/venue-screen/TvBlitzResults";

// Category Blitz TV results / break screen (docs/category-blitz-six-categories-tv-plan.md, Phase 3): big names,
// scores and countdown. Top four since the "Get the app" corner QR joined it (docs/fire-tv-app-plan.md D16, R2a). Sizes are canvas px (2304x1296 canvas; x0.833 at 1080p, x0.556 at 720p).

const ENTRIES = ["wilhelmina_the_great_92", "bartholomew_jones_III", "xX_quizmaster_Xx_2000", "christopher_p", "mo", "sixth", "seventh"].map(
  (name, i) => ({ id: name, name, score: 100 - i * 10 }),
);

const render = (phase: "results" | "next" = "results") =>
  renderToStaticMarkup(
    React.createElement(TvBlitzResults, {
      leaderboard: ENTRIES,
      letter: "M",
      secondsRemaining: 118,
      phase,
      updatedAtMs: 0,
      roundId: "r1",
    }),
  );

describe("TV Category Blitz results board", () => {
  it("shows the top four only", () => {
    const html = render();
    expect(RESULTS_BOARD.rows).toBe(4);
    expect(html).toContain("wilhelmina_the_great_92");
    expect(html).toContain("christopher_p");
    expect(html).not.toContain(">mo<");
    expect(html).not.toContain("sixth");
    expect(html).not.toContain("seventh");
  });

  it("counts down to the next round in minutes and seconds (G9)", () => {
    expect(render("next")).toContain(">1:58<");
  });

  it("ends its last row above the corner QR", () => {
    expect(RESULTS_BOARD.boardBottom).toBeLessThanOrEqual(RESULTS_BOARD.dockTop - 24);
  });

  it("names and scores are at least 72 canvas px, the countdown at least 180", () => {
    expect(RESULTS_BOARD.namePx).toBeGreaterThanOrEqual(72);
    expect(RESULTS_BOARD.scorePx).toBeGreaterThanOrEqual(72);
    expect(RESULTS_BOARD.rankPx).toBeGreaterThanOrEqual(72);
    expect(RESULTS_BOARD.digitsPx).toBeGreaterThanOrEqual(180);
  });

  it("has no small secondary labels or round chips", () => {
    const html = render("next");
    expect(html).not.toContain("Category Blitz");
    expect(html).not.toContain("Next letter in");
    expect(html).not.toContain("Starting in");
    const sizes = [...html.matchAll(/font-size:(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(72);
  });

  it("titles the break by phase", () => {
    expect(render("results")).toContain("Round results");
    expect(render("next")).toContain("Next round");
  });

  // CR1.2 (F3): fewer players keep the full-board row size, top-aligned, instead of stretching to fill the panel.
  it("rows have a fixed height from RESULTS_BOARD and never flex-grow", () => {
    expect(RESULTS_BOARD.rowHeight).toBeGreaterThan(150);
    const source = readFileSync("components/venue-screen/TvBlitzResults.tsx", "utf8");
    expect(source).not.toMatch(/min-h-0 flex-1 items-center/);
    const one = renderToStaticMarkup(
      React.createElement(TvBlitzResults, {
        leaderboard: [{ id: "solo", name: "solo", score: 5 }],
        letter: "M",
        secondsRemaining: 118,
        phase: "results",
        updatedAtMs: 0,
        roundId: "r1",
      }),
    );
    expect(one).toContain(`height:${RESULTS_BOARD.rowHeight}px`);
  });
});
