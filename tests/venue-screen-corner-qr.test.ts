// One QR on every game screen, and where (docs/tv-live-game-polish-plan.md Phase 6, G2–G4). The boxes themselves are
// measured in a real browser: `scripts/verify-venue-screen-qr.mjs`.

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
// The display loads Crowd Sourced on demand; here it is simply there.
vi.mock("next/dynamic", async () => {
  const { CrowdSourcedTvScreen } = await import("@/components/venue-screen/CrowdSourcedTvScreen");
  return { default: () => CrowdSourcedTvScreen };
});

import { TV_APP_DOCK_STAGE } from "@/components/venue-screen/TvAppDock";
import { BOARD } from "@/components/venue-screen/TvLetterReveal";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import type { VenueScreenState } from "@/lib/venueScreen";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { venueScreenCornerQr, type TvCornerQrPlace } from "@/lib/venueScreenQr";
import { TV_EMPTY_CHANNEL_DEBUG_MODES, VENUE_SCREEN_DEBUG_MODES, type VenueScreenDebugMode } from "@/lib/venueScreenTiming";

const NOW = 1_800_000_000_000;
const idle = { ok: true, mode: "idle", venue: { id: "v", name: "Test Bar" }, idle: {}, updatedAt: NOW } as unknown as VenueScreenState;
const screen = (mode: VenueScreenDebugMode): VenueScreenState => applyVenueScreenDebugMode(idle, mode, NOW);

const liveTrivia = (phase: "question" | "reveal" | "intermission" | "final"): VenueScreenState => {
  const state = screen("live-trivia") as Extract<VenueScreenState, { mode: "live-trivia" }>;
  return { ...state, liveTrivia: { ...state.liveTrivia, phase, correctAnswer: "Maine", leaderboard: [] } };
};

const QR = /data-testid="(app-download-qr|tv-cs-join-qr|tv-crowd-sourced-qr|tv-pickem-qr)"/g;
const render = (state: VenueScreenState): string =>
  renderToStaticMarkup(React.createElement(VenueScreenClient, { venueId: "v", initialState: state, intro: false, poll: false }));

describe("one QR on every game screen (G3)", () => {
  const cases: [string, VenueScreenState, TvCornerQrPlace | null][] = [
    ["Live Trivia question", liveTrivia("question"), "corner"],
    ["Live Trivia answer", liveTrivia("reveal"), "corner"],
    ["Live Trivia round break", liveTrivia("intermission"), "corner"],
    ["Live Trivia final standings", liveTrivia("final"), "corner"],
    // Its step 1 is the code.
    ["Live Trivia pre-game", screen("live-trivia-pregame"), null],
    ["Category Blitz round", screen("category-blitz"), "corner"],
    ["Category Blitz results", screen("category-blitz-results"), "corner"],
    ["Category Blitz waiting", screen("category-blitz-waiting"), null],
    ["Snatchphrase puzzle", screen("snatchphrase"), "corner"],
    ["Snatchphrase solved", screen("snatchphrase-solved"), "corner"],
    ["Snatchphrase standings", screen("snatchphrase-standings"), "corner"],
    ["Snatchphrase waiting", screen("snatchphrase-waiting"), null],
    // The lobby and "Run it back?" keep the code that joins a game (G4).
    ["Crowd Sourced lobby", screen("crowd-sourced-lobby"), null],
    ["Crowd Sourced rematch", screen("crowd-sourced-rematch"), null],
    ["Crowd Sourced intro", screen("crowd-sourced-intro"), "crowd-round"],
    ["Crowd Sourced Tip-Off", screen("crowd-sourced-tip-off"), "crowd-round"],
    ["Crowd Sourced turn", screen("crowd-sourced"), "crowd-round"],
    ["Crowd Sourced halftime", screen("crowd-sourced-halftime"), "corner"],
    ["Crowd Sourced closing question", screen("crowd-sourced-closing"), "corner"],
    ["Crowd Sourced closing answers", screen("crowd-sourced-closing-reveal"), "corner"],
    ["Crowd Sourced winner", screen("crowd-sourced-winner"), "corner"],
    ["Crowd Sourced game night", screen("crowd-sourced-night"), "corner"],
  ];

  it.each(cases)("%s", (_name, state, place) => {
    expect(venueScreenCornerQr(state, NOW)).toBe(place);
    const html = render(state);
    expect(html.match(QR), "QR codes on screen").toHaveLength(1);
    if (place) expect(html).toContain(`data-place="${place}"`);
    else expect(html).not.toContain('data-testid="tv-app-dock"');
  });

  it("has one on every made-up screen a TV can be shown", () => {
    for (const mode of VENUE_SCREEN_DEBUG_MODES) {
      if (mode.startsWith("carousel") || mode === "idle") continue;
      expect(render(screen(mode)).match(QR), mode).toHaveLength(1);
    }
  });

  it("a channel with nothing on carries it too", () => {
    expect(TV_EMPTY_CHANNEL_DEBUG_MODES).toHaveLength(8);
    for (const mode of TV_EMPTY_CHANNEL_DEBUG_MODES) expect(render(screen(mode)), mode).toContain('data-testid="tv-app-dock"');
  });

  it("reads Scan to play, with App or browser under it", () => {
    expect(render(liveTrivia("question"))).toContain("Scan to play<small");
    expect(render(liveTrivia("question"))).toContain("App or browser");
  });
});

describe("the room left for it, in the stage's own pixels", () => {
  it("the corner is the dock's box on the 2304×1296 stage", () => {
    expect(TV_APP_DOCK_STAGE).toEqual({ left: 1588, reach: 305, right: 84 });
  });

  it("Category Blitz's letter and clock sit in a column over it, right of the categories", () => {
    expect(BOARD.column).toBe(2304 - TV_APP_DOCK_STAGE.left - TV_APP_DOCK_STAGE.right);
    // The column is as tall as the panel under the slim header, less the corner: both must fit.
    expect(BOARD.padTop + BOARD.letterTile + BOARD.timer).toBeLessThan(1188 - TV_APP_DOCK_STAGE.reach);
  });
});
