// Catchphrase's TV look (docs/catchphrase-plan.md Phase 4.2): only revealed letters are drawn, what each phase shows,
// the corner QR, and that flips and confetti are keyed moments.
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { CatchphraseScreen } from "@/components/venue-screen/CatchphraseScreen";
import { tvTileSize } from "@/components/venue-screen/TvCatchphraseBoard";
import { buildLayout } from "@/lib/catchphraseNormalize";
import type { VenueScreenState } from "@/lib/venueScreen";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";

type CatchphraseState = Extract<VenueScreenState, { mode: "catchphrase" }>;

const fixture = (mode: "catchphrase" | "catchphrase-solved" | "catchphrase-standings"): CatchphraseState =>
  applyVenueScreenDebugMode(
    { mode: "idle", venue: { id: "v", name: "Test Bar" } } as unknown as VenueScreenState,
    mode,
    1_000_000,
  ) as CatchphraseState;

const render = (state: CatchphraseState) => renderToStaticMarkup(React.createElement(CatchphraseScreen, { state }));
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const tiles = (html: string, kind: "shown" | "hidden") => html.split(`data-tile="${kind}"`).length - 1;

describe("Catchphrase on the TV", () => {
  it("draws only the revealed letters, with the category, the count and the next-letter ring", () => {
    const html = render(fixture("catchphrase"));
    expect(tiles(html, "shown")).toBe(6);
    expect(tiles(html, "hidden")).toBe(8);
    expect(text(html)).toContain("Phrase");
    expect(text(html)).toContain("3 of 5");
    expect(text(html)).toContain("Next letter");
    // 4 s into the interval on the fixture's clock.
    expect(text(html)).toContain(" 6 ");
    expect(html).not.toContain("tv-catchphrase-result");
  });

  it("names the winner and the points over the full board", () => {
    const html = render(fixture("catchphrase-solved"));
    expect(tiles(html, "hidden")).toBe(0);
    expect(text(html)).toContain("trivia_ace got it +18");
    expect(html).not.toContain("tv-catchphrase-ring");
  });

  it("says nobody got an unsolved puzzle", () => {
    const state = fixture("catchphrase-solved");
    const puzzle = { ...state.catchphrase.puzzle!, status: "unsolved" as const, winner: null };
    const html = render({ ...state, catchphrase: { ...state.catchphrase, puzzle } });
    expect(text(html)).toContain("No one got it");
  });

  it("lists the match standings, or says nobody scored", () => {
    const state = fixture("catchphrase-standings");
    expect(text(render(state))).toContain("Standings 1 trivia_ace 31 2 wordsmith42 16 3 barstool_bob 12");
    expect(text(render({ ...state, catchphrase: { ...state.catchphrase, standings: [] } }))).toContain("No one scored");
  });

  it("uses smaller tiles for a long word or a long phrase", () => {
    expect(tvTileSize(buildLayout("Tile Board")).width).toBe(188);
    expect(tvTileSize(buildLayout("Marshmallow Pie")).width).toBe(150);
    expect(tvTileSize(buildLayout("Gigantic Pretend Pans")).width).toBe(150);
  });

  it("carries the corner QR, with the twinkles off under it", () => {
    const client = readFileSync("components/venue-screen/VenueScreenClient.tsx", "utf8");
    expect(client).toMatch(/function venueScreenShowsCornerQr\(state: VenueScreenState\): boolean \{\s*return \(\s*state\.mode === "catchphrase" \|\|/);
    // The twinkles and the corner QR both follow it.
    expect(client.match(/const showsCornerQr = venueScreenShowsCornerQr\(state\);/g)).toHaveLength(2);
  });

  it("flips and confetti are keyed moments, and confetti ends above the QR", () => {
    const board = readFileSync("components/venue-screen/TvCatchphraseBoard.tsx", "utf8");
    expect(board).toMatch(/useFxMoment\(seen\.fresh\.length > 0 \? `catchphrase:\$\{puzzle\.id\}:\$\{seen\.count\}` : null\)/);
    const screen = readFileSync("components/venue-screen/CatchphraseScreen.tsx", "utf8");
    expect(screen).toMatch(/useFxMoment\(winner \? `catchphrase:\$\{puzzle\.id\}:solved` : null\)/);
    expect(screen).toContain("area: appDockClearArea()");
  });
});
