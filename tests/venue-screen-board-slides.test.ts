import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IdleVenueScreen } from "@/components/venue-screen/IdleVenueScreen";
import { TvAllTimeLeaderboard } from "@/components/venue-screen/TvAllTimeLeaderboard";
import { TvPickEmBoard } from "@/components/venue-screen/TvPickEmBoard";
import type { TvCarouselSlideId } from "@/lib/tvCarousel";
import type { VenueScreenState } from "@/lib/venueScreen";
import {
  debugCarousel,
  debugPickEmFrame,
  EMPTY_CAROUSEL,
  TV_PICKEM_FRAMES,
  type TvPickEmFrame,
} from "@/lib/venueScreenCarouselShared";
import { parseVenueScreenPreviewSlide } from "@/lib/venueScreenTiming";

type IdleState = Extract<VenueScreenState, { mode: "idle" }>;

const NOW = Date.parse("2026-11-22T18:00:00.000Z");
const data = debugCarousel("sunday", NOW);

const idleState = (carousel = data): IdleState => ({
  ok: true,
  mode: "idle",
  venue: { id: "v1", name: "The Rusty Anchor", displayName: null, screenBrandImageUrl: null, screenBrandPrimary: null, screenBrandSecondary: null },
  liveTrivia: null,
  categoryBlitz: null,
  idle: { nextLiveTrivia: null, sponsorSlots: [], ...carousel },
  updatedAt: NOW,
});

const board = (props: Partial<React.ComponentProps<typeof TvPickEmBoard>> = {}) =>
  renderToStaticMarkup(
    React.createElement(TvPickEmBoard, {
      venueName: "The Rusty Anchor",
      venueId: "v1",
      games: data.pickEm?.games ?? [],
      leaders: data.pickEm?.leaders ?? null,
      nowMs: NOW,
      ...props,
    }),
  );
const frame = (name: TvPickEmFrame) => {
  const pickEm = debugPickEmFrame(name, NOW);
  return board({ ...pickEm, leaders: pickEm.leaders });
};

describe("Pick 'Em slide (docs/tv-pickem-channel-plan.md Phase 5)", () => {
  it("draws four tiles with a league on each, the venue and today's top three", () => {
    const html = board();
    expect(html.match(/data-testid="pickem-tile"/g)).toHaveLength(4);
    expect(html).toContain("NFL Pick &#x27;Em");
    expect(html).toContain("The Rusty Anchor");
    expect(html.match(/data-testid="pickem-leader"/g)).toHaveLength(3);
    expect(html).toContain("TODAY");
    expect(html).toContain("9–3");
    expect(html.match(/>NFL</g)?.length).toBeGreaterThanOrEqual(4);
  });

  it("has one code of its own in every state, and no 'Get the app'", () => {
    for (const name of TV_PICKEM_FRAMES) {
      const html = frame(name);
      expect(html.match(/data-testid="tv-pickem-qr"/g), name).toHaveLength(1);
      expect(html.match(/<svg/g), name).toHaveLength(1);
      expect(html, name).not.toContain("Get the app");
      expect(html.match(/data-testid="pickem-prize"/g), name).toHaveLength(1);
    }
    expect(frame("sunday")).toContain("Scan to pick");
    expect(frame("closed")).toContain("Scan to play");
    expect(frame("closed")).not.toContain("Scan to pick");
    expect(readFileSync("components/venue-screen/TvPickEmBoard.tsx", "utf8")).toContain("gameScanUrl(");
  });

  it("before kickoff shows picks, never a dash, and asks where nobody has picked", () => {
    const html = frame("sunday");
    expect(html).toContain("Free Appetizer");
    expect(html).toContain("Most picks right this week");
    expect(html).toContain("64%");
    expect(html).toContain("14 picks");
    expect(html).toContain("Be the first.");
    expect(html).not.toContain("–");
    expect(html).not.toContain("Maya");
    const empty = frame("empty");
    expect(empty.match(/Be the first\./g)).toHaveLength(4);
    expect(empty).toContain("10 points");
    expect(empty).toContain("for every right pick");
    expect(empty).not.toContain("pickem-leader");
  });

  it("after kickoff shows names, and the graded side of a final", () => {
    const html = frame("finals");
    expect(html).toContain("Maya R. and Dre T. got it right");
    expect(html).toContain("Sam O. picked SEA");
    expect(frame("midgame")).toContain("Maya R., Big Mike and 7 more");
    expect(frame("spread")).toContain("and 3 more");
    expect(frame("closed")).toContain("Picks closed");
  });

  // Server markup is the screen before its clock is known (useHydrated), so no time may be in it.
  it("shows no countdown before the TV's clock is known", () => {
    expect(frame("finals")).not.toContain("locks in");
    expect(frame("sunday")).not.toContain("Picks lock");
  });

  it("shows no flash on the first render", () => {
    expect(board()).not.toContain("pickem-ribbon");
  });

  it("never prints an unknown score as 0", () => {
    const unknown = (data.pickEm?.games ?? []).slice(0, 1).map((g) => ({ ...g, homeScore: null, awayScore: null }));
    const html = board({ games: unknown, leaders: null });
    expect(html).toContain("–");
    expect(html).not.toMatch(/>0</);
  });
});

describe("All-Time Leaderboard slide", () => {
  const html = renderToStaticMarkup(
    React.createElement(TvAllTimeLeaderboard, { venueName: "The Rusty Anchor", entries: data.allTimeLeaderboard ?? [] }),
  );

  it("shows ten rows with thousands separators and pts", () => {
    expect(html.match(/data-testid="alltime-row"/g)).toHaveLength(10);
    expect(html).toContain("48,210");
    expect(html).toContain("25,190");
    expect(html).toContain("pts");
    expect(html).toContain("All-Time Leaderboard");
  });

  it("makes only #1 gold", () => {
    expect(html.match(/rgba\(252,211,77,0\.32\)/g)).toHaveLength(1);
  });

  it("has no QR of its own (the carousel's shared corner owns it)", () => {
    expect(html).not.toContain("app-download-qr");
  });
});

describe("idle preview", () => {
  const render = (previewSlide: TvCarouselSlideId | null, state = idleState()) =>
    renderToStaticMarkup(React.createElement(IdleVenueScreen, { state, nowMs: NOW, previewSlide }));

  it("pins a slide when asked; otherwise the carousel starts at its first slide with something to show", () => {
    expect(render("pick-em")).toContain("tv-pickem-board");
    expect(render("all-time")).toContain("tv-alltime-leaderboard");
    expect(render("app")).not.toContain("tv-pickem-board");
    // No Live Trivia is scheduled in this state, so the Pick 'Em board is the first slide.
    expect(render(null)).toContain("tv-pickem-board");
  });

  it("falls back to the rotation when the pinned slide has no data", () => {
    const html = render("pick-em", idleState(EMPTY_CAROUSEL));
    expect(html).not.toContain("tv-pickem-board");
    expect(html).toContain("Get the app");
  });

  it("reads ?slide= only with a carousel debug mode", () => {
    expect(parseVenueScreenPreviewSlide("pick-em", "carousel")).toBe("pick-em");
    expect(parseVenueScreenPreviewSlide(["all-time"], "carousel-weeknight")).toBe("all-time");
    expect(parseVenueScreenPreviewSlide("pick-em", null)).toBeNull();
    expect(parseVenueScreenPreviewSlide("pick-em", "idle")).toBeNull();
    expect(parseVenueScreenPreviewSlide("nope", "carousel")).toBeNull();
    for (const slide of ["next", "pick-em", "all-time", "prizes", "app"]) {
      expect(parseVenueScreenPreviewSlide(slide, "carousel-empty")).toBe(slide);
    }
  });
});
