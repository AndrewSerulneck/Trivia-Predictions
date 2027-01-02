import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IdleVenueScreen } from "@/components/venue-screen/IdleVenueScreen";
import { TvAppCorner } from "@/components/venue-screen/TvAppDock";
import { TvNextLiveTriviaSlide } from "@/components/venue-screen/TvNextLiveTriviaSlide";
import { TvPrizesSlide } from "@/components/venue-screen/TvPrizesSlide";
import { TvTicker } from "@/components/venue-screen/TvTicker";
import {
  TV_CAROUSEL_ORDER,
  TV_CAROUSEL_SLIDE_MS,
  carouselShowsCornerQr,
  carouselSlidesOf,
  nextCarouselSlide,
  tickerLoopSeconds,
  tickerRepeatsFor,
  tickerSegmentsOf,
  type TvCarouselSlideId,
} from "@/lib/tvCarousel";
import type { TvEmptyChannel } from "@/lib/tvEmptyChannel";
import type { VenueScreenState } from "@/lib/venueScreen";
import { debugCarousel, EMPTY_CAROUSEL } from "@/lib/venueScreenCarouselShared";
import {
  formatNextLiveTriviaSentence,
  formatNextLiveTriviaWhen,
  formatPregameCountdown,
  splitNextLiveTriviaLine,
} from "@/lib/venueScreenIdleLine";

// docs/fire-tv-app-plan.md Phase 11: the idle carousel, ticker, "Get the app" QR and their rules (D15, D16, D20, D21).

type IdleState = Extract<VenueScreenState, { mode: "idle" }>;

const NOW = Date.parse("2026-11-22T18:00:00.000Z");
const sunday = debugCarousel("sunday", NOW);
const NEXT = { startsAt: "2026-11-26T20:00:00.000Z", title: "Live Trivia", firstRoundCategory: null, recurringDays: ["thu"] };

const idleState = (carousel = sunday, nextLiveTrivia: IdleState["idle"]["nextLiveTrivia"] = NEXT): IdleState => ({
  ok: true,
  mode: "idle",
  venue: { id: "v1", name: "The Rusty Anchor", displayName: null, screenBrandImageUrl: null, screenBrandPrimary: null, screenBrandSecondary: null },
  liveTrivia: null,
  categoryBlitz: null,
  idle: { nextLiveTrivia, sponsorSlots: [], ...carousel },
  updatedAt: NOW,
});

const render = (previewSlide: TvCarouselSlideId | null, state = idleState()) =>
  renderToStaticMarkup(React.createElement(IdleVenueScreen, { state, nowMs: NOW, previewSlide }));

describe("carousel order and skipping (D20)", () => {
  it("runs Next Live Trivia, Pick 'Em, All-Time, Prizes, Get the app: 15 s each, a 75 s loop", () => {
    // Plus "Play Crowd Sourced" before Get the app, only where the game is open (Crowd Sourced TV display plan D11).
    expect([...TV_CAROUSEL_ORDER]).toEqual(["next", "pick-em", "all-time", "prizes", "crowd-sourced", "app"]);
    expect(TV_CAROUSEL_SLIDE_MS * carouselSlidesOf(sunday, true).length).toBe(75_000);
  });

  it("shows Play Crowd Sourced only where the game is open", () => {
    expect(carouselSlidesOf({ ...sunday, crowdSourced: true }, true)).toEqual(["next", "pick-em", "all-time", "prizes", "crowd-sourced", "app"]);
    expect(carouselSlidesOf({ ...EMPTY_CAROUSEL, crowdSourced: true }, false)).toEqual(["crowd-sourced", "app"]);
    expect(carouselSlidesOf({ ...sunday, crowdSourced: false }, true)).not.toContain("crowd-sourced");
    expect(EMPTY_CAROUSEL.crowdSourced).toBeFalsy();
  });

  it("skips a slide with nothing to show; Get the app is always there", () => {
    expect(carouselSlidesOf(sunday, true)).toEqual(["next", "pick-em", "all-time", "prizes", "app"]);
    expect(carouselSlidesOf(sunday, false)).toEqual(["pick-em", "all-time", "prizes", "app"]);
    expect(carouselSlidesOf(EMPTY_CAROUSEL, false)).toEqual(["app"]);
    expect(carouselSlidesOf({ ...sunday, prizes: [] }, true)).not.toContain("prizes");
    expect(carouselSlidesOf({ ...sunday, allTimeLeaderboard: null }, true)).not.toContain("all-time");
    expect(carouselSlidesOf({ ...sunday, pickEm: { games: [], leaders: null } }, true)).not.toContain("pick-em");
  });

  it("changes slide in whole 15 s steps from the mount, so a poll tick never moves it", () => {
    const slides = carouselSlidesOf(sunday, true);
    // Walks the clock the way the carousel does: one tick a second from slide 1.
    const at = (elapsedMs: number): TvCarouselSlideId => {
      let position = nextCarouselSlide(slides, null, 0, 0);
      for (let ms = 1_000; ms <= elapsedMs; ms += 1_000) position = nextCarouselSlide(slides, position.slide, position.shownAtMs, ms);
      return position.slide;
    };
    expect(at(0)).toBe("next");
    expect(at(14_000)).toBe("next");
    expect(at(15_000)).toBe("pick-em");
    expect(at(74_000)).toBe("app");
    expect(at(75_000)).toBe("next");
    expect(nextCarouselSlide(slides, "next", 0, -5).slide).toBe("next");
    expect(nextCarouselSlide([], null, 0, 1_000).slide).toBe("app");
  });

  it("puts the corner QR on every slide but those with a big one of their own (D16: one QR per screen)", () => {
    const own = ["app", "crowd-sourced", "pick-em"];
    for (const slide of TV_CAROUSEL_ORDER) expect(carouselShowsCornerQr(slide)).toBe(!own.includes(slide));
  });
});

describe("carousel markup", () => {
  it("starts at slide 1 on the server and on the first client render, so hydration agrees", () => {
    expect(render(null)).toContain('data-slide="next"');
    expect(render(null)).toBe(render(null));
  });

  it("draws one dot per slide, the active one marked", () => {
    const html = render("prizes");
    expect(html.match(/data-active="true"/g)).toHaveLength(1);
    expect(html.match(/data-active="(true|false)"/g)).toHaveLength(5);
    expect(render("app", idleState(EMPTY_CAROUSEL, null)).match(/data-active=/g)).toBeNull();
  });

  it("shows the corner QR on the other slides and not on Get the app", () => {
    for (const slide of ["next", "all-time", "prizes"] as const) {
      const html = render(slide);
      expect(html.match(/data-testid="app-download-qr"/g), slide).toHaveLength(1);
      expect(html).toContain('data-testid="tv-app-dock"');
    }
    const app = render("app");
    expect(app.match(/data-testid="app-download-qr"/g)).toHaveLength(1);
    expect(app).not.toContain('data-testid="tv-app-dock"');
  });

  it("the Pick 'Em screen carries its own code and hides the corner one (docs/tv-pickem-channel-plan.md P8)", () => {
    const html = render("pick-em");
    expect(html).toContain('data-testid="tv-pickem-qr"');
    expect(html).not.toContain('data-testid="tv-app-dock"');
    expect(html).not.toContain('data-testid="app-download-qr"');
  });

  it("Play Crowd Sourced carries its own QR to the game and hides the corner one (Crowd Sourced TV display plan D11)", () => {
    const html = render("crowd-sourced", idleState({ ...sunday, crowdSourced: true }));
    expect(html).toContain('data-slide="crowd-sourced"');
    expect(html).toContain('data-testid="tv-crowd-sourced-qr"');
    expect(html).not.toContain('data-testid="app-download-qr"');
    expect(html).not.toContain('data-testid="tv-app-dock"');
    expect(html.match(/data-active="(true|false)"/g)).toHaveLength(6);
    expect(html).toContain("Scan to start a game");
    // Not where the game isn't open: the pin is ignored.
    expect(render("crowd-sourced")).not.toContain('data-slide="crowd-sourced"');
  });

  it("carries the ticker on every slide when there are games, and drops it when there are none (D15)", () => {
    for (const slide of TV_CAROUSEL_ORDER) expect(render(slide)).toContain('data-testid="tv-ticker"');
    expect(render("app", idleState(EMPTY_CAROUSEL))).not.toContain('data-testid="tv-ticker"');
  });

  it("is today's app-download screen when nothing else has anything to show", () => {
    const html = render(null, idleState(EMPTY_CAROUSEL, null));
    expect(html).toContain('data-slide="app"');
    expect(html).toContain("Brought to you by Hightop Challenge");
    expect(html).not.toContain('data-testid="tv-ticker"');
    expect(html).not.toContain('data-testid="tv-carousel-dots"');
  });

  it("drops the footer line under the ticker", () => {
    expect(render("app")).not.toContain("Brought to you by");
  });

  it("names the app in full: Hightop Challenge, never Hightop alone (D10)", () => {
    expect(render("app")).toContain("Hightop<br/>Challenge");
  });
});

describe("Next Live Trivia slide (D12)", () => {
  const slide = (nowMs = NOW) =>
    renderToStaticMarkup(
      React.createElement(TvNextLiveTriviaSlide, { venueName: "The Rusty Anchor", next: { startsAt: NEXT.startsAt, recurringDays: ["thu"] }, nowMs }),
    );

  it("makes LIVE TRIVIA the biggest text and names the venue", () => {
    const html = slide();
    expect(html).toContain("LIVE TRIVIA");
    expect(html).toContain("font-size:250px");
    expect(html).toContain("The Rusty Anchor");
  });

  it("leaves the TV's own time to after hydration (no line on the server)", () => {
    expect(slide()).not.toContain("next-live-trivia-when");
  });

  it("words the line per D12", () => {
    const sun = new Date(2026, 10, 22, 15).getTime(); // a Sunday afternoon, the TV's local time
    const thu = new Date(2026, 10, 26, 20).toISOString();
    expect(formatNextLiveTriviaWhen({ startsAt: thu, recurringDays: ["thu"] }, sun)?.line).toBe("Every Thursday · 8:00 PM");
    expect(splitNextLiveTriviaLine("Every Thursday · 8:00 PM")).toEqual({ lead: "Every ", accent: "Thursday", time: "8:00 PM" });
    expect(splitNextLiveTriviaLine("Tonight · 8:00 PM")).toEqual({ lead: "", accent: "Tonight", time: "8:00 PM" });
  });
});

describe("Get the app slide's line", () => {
  it("reads as a sentence", () => {
    expect(formatNextLiveTriviaSentence({ line: "Every Thursday · 8:00 PM", showCountdown: false })).toBe(
      "Live Trivia every Thursday · 8:00 PM",
    );
    expect(formatNextLiveTriviaSentence({ line: "Tomorrow · 8:00 PM", showCountdown: false })).toBe(
      "Live Trivia · Tomorrow 8:00 PM",
    );
    expect(formatNextLiveTriviaSentence(null)).toBeNull();
  });
});

describe("Prizes slide (D28)", () => {
  const html = renderToStaticMarkup(React.createElement(TvPrizesSlide, { prizes: sunday.prizes ?? [] }));

  it("shows each prize and its points target, with no progress bar", () => {
    expect(html.match(/data-testid="tv-prize"/g)).toHaveLength(3);
    expect(html).toContain("Free Appetizer");
    expect(html).toContain("500 pts");
    expect(html).toContain("Prizes up for grabs");
    expect(html).not.toMatch(/progress|Reward/i);
  });

  it("shows no points line for a prize without a target", () => {
    const one = renderToStaticMarkup(
      React.createElement(TvPrizesSlide, { prizes: [{ id: "p", prize: "$10 Gift Card", name: "Weekly", pointsRequired: null }] }),
    );
    expect(one).not.toContain("pts");
  });
});

describe("ticker (D15)", () => {
  it("carries the games after the board while the board is up, and all of them otherwise", () => {
    const games = sunday.pickEm?.games ?? [];
    const withBoard = tickerSegmentsOf(sunday.pickEm, true).filter((s) => s.kind === "game");
    const without = tickerSegmentsOf(sunday.pickEm, false).filter((s) => s.kind === "game");
    expect(without).toHaveLength(games.length);
    expect(withBoard).toHaveLength(games.length - 4);
    expect(withBoard.map((s) => s.key)).not.toContain(games[0].key);
  });

  it("ends with the Pick 'Em leader, and is empty without data", () => {
    const segments = tickerSegmentsOf(sunday.pickEm, false);
    expect(segments[segments.length - 1]).toMatchObject({ kind: "leader", username: "Maya R.", record: "9–3" });
    expect(tickerSegmentsOf(null, false)).toEqual([]);
  });

  it("never shows an unknown score as 0", () => {
    const scheduled = tickerSegmentsOf(sunday.pickEm, false).find((s) => s.kind === "game" && s.statusText === null);
    expect(scheduled).toMatchObject({ scored: false });
    const html = renderToStaticMarkup(
      React.createElement(TvTicker, { segments: scheduled ? [scheduled] : [], nextLiveTriviaStartsAt: null, nowMs: NOW }),
    );
    expect(html).not.toMatch(/>0</);
  });

  it("repeats a short list to fill the band, at a steady pace", () => {
    expect(tickerRepeatsFor(0)).toBe(0);
    expect(tickerRepeatsFor(1)).toBe(8);
    expect(tickerRepeatsFor(8)).toBe(1);
    expect(tickerRepeatsFor(12)).toBe(1);
    expect(tickerLoopSeconds(1)).toBeGreaterThanOrEqual(30);
  });

  it("says LIVE only while a game is live, and keeps its loop out of the data's identity", () => {
    const segments = tickerSegmentsOf(sunday.pickEm, false);
    const html = renderToStaticMarkup(React.createElement(TvTicker, { segments, nextLiveTriviaStartsAt: null, nowMs: NOW }));
    expect(html).toContain(">LIVE<");
    const final = segments.filter((s) => s.kind === "game" && !s.live);
    const quiet = renderToStaticMarkup(React.createElement(TvTicker, { segments: final, nextLiveTriviaStartsAt: null, nowMs: NOW }));
    expect(quiet).toContain(">TODAY<");
    const src = readFileSync("components/venue-screen/TvTicker.tsx", "utf8");
    expect(src).toContain("tickerLoopSeconds(segments.length)");
    expect(src).not.toMatch(/key=\{[^}]*updatedAt/);
  });
});

// docs/tv-remote-control-plan.md Phase 5: a screen picked on the TV's menu holds its slide.
describe("a held slide (a picked screen)", () => {
  const holding = (heldSlide: TvCarouselSlideId, carousel = sunday): IdleState => {
    const state = idleState(carousel);
    return { ...state, idle: { ...state.idle, heldSlide } };
  };

  it("shows only that slide: no dots, the ticker and corner QR stay", () => {
    const html = render(null, holding("all-time"));
    expect(html).toContain('data-slide="all-time"');
    expect(html).not.toContain("tv-carousel-dots");
    expect(html).toContain('data-testid="tv-app-dock"');
    expect(html).toContain(">LIVE<");
  });

  it("keeps the corner QR with nothing for the ticker to say", () => {
    const html = render(null, holding("all-time", { ...sunday, pickEm: null }));
    expect(html).toContain('data-slide="all-time"');
    expect(html).toContain('data-testid="tv-app-dock"');
  });

  it("holds \"Play Crowd Sourced\" with its own QR only (docs/tv-channels-plan.md C12)", () => {
    const html = render(null, holding("crowd-sourced", { ...sunday, crowdSourced: true }));
    expect(html).toContain('data-slide="crowd-sourced"');
    expect(html).not.toContain("tv-carousel-dots");
    expect(html).not.toContain('data-testid="tv-app-dock"');
  });

  it("rotates again when the held slide has nothing to show", () => {
    const html = render(null, holding("prizes", { ...sunday, prizes: [] }));
    expect(html).toContain('data-slide="next"');
    expect(html).toContain("tv-carousel-dots");
  });
});

describe("a channel with nothing on (docs/tv-live-game-polish-plan.md Phase 7)", () => {
  const empty = (emptyChannel: TvEmptyChannel, carousel = EMPTY_CAROUSEL): string => {
    const state = idleState(carousel, null);
    return render(null, { ...state, idle: { ...state.idle, emptyChannel } });
  };

  it.each<[TvEmptyChannel, string, string]>([
    [{ view: "live-trivia" }, "Live Trivia", "No Live Trivia game scheduled."],
    [{ view: "pickem" }, "Pick &#x27;Em", "No games to pick right now."],
    [{ view: "leaderboard" }, "Leaderboard", "No scores yet."],
    [{ view: "leaderboard", fewPlayers: true }, "Leaderboard", "Not enough players yet."],
    [{ view: "prizes" }, "Prizes", "No prizes right now."],
    [{ view: "crowd-sourced" }, "Crowd Sourced", "Not available here."],
  ])("%j says its name and one line, with the corner QR", (channel, name, line) => {
    const html = empty(channel);
    expect(html).toContain(`data-slide="empty:${channel.view}"`);
    expect(html).toContain(`>${name}<`);
    expect(html).toContain(`>${line}<`);
    expect(html).toContain("The Rusty Anchor");
    expect(html.match(/data-testid="app-download-qr"/g)).toHaveLength(1);
  });

  it("has no dots, no ticker and no slide of Auto's, whatever else came with it", () => {
    const html = empty({ view: "prizes" }, { ...sunday, prizes: [] });
    expect(html).not.toMatch(/tv-carousel-dots|>LIVE<|>TODAY<|tv-pickem|tv-alltime/);
  });
});

describe("the corner QR everywhere (D16)", () => {
  const client = readFileSync("components/venue-screen/VenueScreenClient.tsx", "utf8");

  it("is one still QR with no motion", () => {
    const html = renderToStaticMarkup(React.createElement(TvAppCorner, { low: true }));
    expect(html.match(/data-testid="app-download-qr"/g)).toHaveLength(1);
    expect(html).toContain("Scan to play");
    expect(html).toContain("App or browser");
    const src = readFileSync("components/venue-screen/TvAppDock.tsx", "utf8");
    expect(src).not.toMatch(/framer-motion|motion\.|animate=|transition=/);
  });

  it("is drawn once, by the client, over the game screens (which ones: tests/venue-screen-corner-qr.test.ts)", () => {
    expect(client).toContain("<TvCornerQr state={state} />");
    expect(client.match(/<TvAppCorner/g)).toHaveLength(1);
    // The twinkles stay off every screen with the QR (never covered).
    expect(client).toMatch(/state\.mode === "live-trivia-pregame" \|\|\s*state\.mode === "waiting" \|\|\s*showsCornerQr/);
    // No game screen draws its own.
    for (const file of [
      "LiveTriviaScreen", "LiveTriviaRevealScreen", "TvQuestionReveal", "TvAnswerReveal", "CategoryBlitzScreen",
      "CategoryBlitzIntermissionScreen", "TvBlitzResults", "TvLetterReveal", "TvConnectScreen",
    ]) {
      expect(readFileSync(`components/venue-screen/${file}.tsx`, "utf8"), file).not.toMatch(/AppDownloadQr|<TvAppCorner|<TvAppDock/);
    }
  });

  it("keeps the round break's list above the corner QR", () => {
    const src = readFileSync("components/venue-screen/LiveTriviaIntermissionScreen.tsx", "utf8");
    expect(src).toContain("ROUND_BREAK_MAX_ROWS = 7");
    expect(src).toContain("maxRows={ROUND_BREAK_MAX_ROWS}");
  });

  it("is not on the reserved screens until R2b (D21, D44)", () => {
    for (const file of ["SquaresTvScreen", "BracketTvScreen"]) {
      expect(readFileSync(`components/venue-screen/${file}.tsx`, "utf8"), file).not.toMatch(/TvAppCorner|TvAppDock/);
    }
  });
});

describe("pre-game countdown (D13)", () => {
  it("counts in minutes from 60:00", () => {
    expect(formatPregameCountdown(3_600)).toBe("60:00");
    expect(formatPregameCountdown(3_599)).toBe("59:59");
    expect(formatPregameCountdown(65)).toBe("1:05");
    expect(formatPregameCountdown(0)).toBe("0:00");
    expect(formatPregameCountdown(-3)).toBe("0:00");
  });
});
