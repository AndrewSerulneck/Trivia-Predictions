import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/categoryBlitz", () => ({ driveVenueCategoryBlitz: vi.fn(), getRoundResults: vi.fn(), peekCategoryBlitz: vi.fn() }));
vi.mock("@/lib/liveShowdownEngine", () => ({ getLiveShowdownState: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));
vi.mock("@/lib/venues", () => ({ getVenueById: vi.fn(async (id: string) => ({ id, name: "Hightop Pub" })) }));
vi.mock("@/lib/venueScreenCarousel", async (original) => ({
  ...(await original<typeof import("@/lib/venueScreenCarousel")>()),
  getVenueScreenCarousel: vi.fn(async () => ({ pickEm: null, allTime: null, prizes: null, ticker: null })),
}));
vi.mock("@/lib/crowdSourced/server/tv", () => ({ readCrowdSourcedTv: vi.fn(), readCrowdSourcedChannel: vi.fn() }));

import { driveVenueCategoryBlitz, peekCategoryBlitz } from "@/lib/categoryBlitz";
import { readCrowdSourcedTv } from "@/lib/crowdSourced/server/tv";
import type { CrowdSourcedTv, CrowdSourcedTvGame, CrowdSourcedTvNight } from "@/lib/crowdSourced/tv";
import { getLiveShowdownState } from "@/lib/liveShowdownEngine";
import { getVenueScreenState, selectVenueScreenState, type VenueScreenSelectionInput } from "@/lib/venueScreen";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { getVenueScreenPollIntervalMs, LIVE_TRIVIA_PREGAME_PRIORITY_MS } from "@/lib/venueScreenTiming";
import type { SnatchphrasePublicState, CategoryBlitzRound, CategoryBlitzSession } from "@/types";

// Crowd Sourced on the bar's TV (docs/crowd-sourced-plan.md Phase 15, D121; placed beside Category Blitz and Snatchphrase by
// docs/crowd-sourced-tv-display-plan.md Phase 0): a game night in play (D140) > Live Trivia > its last 15 minutes of
// pre-game > Crowd Sourced > Category Blitz > Snatchphrase > the pre-game's earlier 45 minutes > the rest.

const START_ISO = "2026-07-03T00:00:00.000Z";
const startMs = Date.parse(START_ISO);
const venue = { id: "venue-1", name: "Hightop Pub", displayName: null, screenBrandImageUrl: null, screenBrandPrimary: null, screenBrandSecondary: null };

const inactiveLive = (scheduled = true): VenueScreenSelectionInput["liveTrivia"] =>
  ({
    isGameActive: false,
    activePhase: "mid_game_break",
    nextSchedule: scheduled
      ? { id: "sched-1", title: "Thursday Live Trivia", startTime: START_ISO, occurrenceDate: "2026-07-02", recurringDays: ["thu"] }
      : null,
  }) as VenueScreenSelectionInput["liveTrivia"];

const activeLive = (): VenueScreenSelectionInput["liveTrivia"] =>
  ({
    isGameActive: true, scheduleId: "sched-1", occurrenceDate: "2026-07-02", totalRounds: 4, currentRound: 1,
    activePhase: "answering", secondsRemaining: 30, phaseEndsInMs: 30_000, activeQuestion: null, revealedAnswer: null, isFinalResultsWindow: false,
    currentRoundCategory: "History", leaderboard: null,
  }) as VenueScreenSelectionInput["liveTrivia"];

const crowd: CrowdSourcedTv = { kind: "night", nightId: "n1", phase: "playing", startsAt: 0, deadlineAt: null, round: 1, teams: [], result: null, serverNowMs: 0 };

const noBlitz = { session: null, round: null, leaderboard: null, nextRoundStartsAt: null };
const blitz = (nowMs: number): VenueScreenSelectionInput["categoryBlitz"] => ({
  session: { id: "cb", status: "active" } as CategoryBlitzSession,
  round: { id: "r", status: "active", letter: "M", categories: [], endsAt: new Date(nowMs + 45_000).toISOString() } as unknown as CategoryBlitzRound,
  leaderboard: null,
  nextRoundStartsAt: null,
});

// Only `live` matters to the order; the screen itself is Snatchphrase's own test.
const snatchphrase = { live: true } as SnatchphrasePublicState;

const select = (nowMs: number, more: Partial<VenueScreenSelectionInput> = {}) =>
  selectVenueScreenState({ venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, crowdSourced: crowd, updatedAt: nowMs, ...more }).mode;

/** The `?mode=crowd-sourced` fixture's pick-up game, being played. */
const gameOf = (): CrowdSourcedTvGame => {
  const idle = selectVenueScreenState({ venue, liveTrivia: inactiveLive(false), categoryBlitz: noBlitz, updatedAt: 0 });
  const game = applyVenueScreenDebugMode(idle, "crowd-sourced", 0);
  if (game.mode !== "crowd-sourced" || game.crowdSourced.kind !== "game") throw new Error("expected the game fixture");
  return game.crowdSourced;
};
const nightAt = (phase: CrowdSourcedTvNight["phase"]): CrowdSourcedTv => ({ ...crowd, phase } as CrowdSourcedTvNight);

/** The `?mode=crowd-sourced` fixture's game, put back in its lobby. */
const lobbyOf = (): CrowdSourcedTvGame => {
  const idle = selectVenueScreenState({ venue, liveTrivia: inactiveLive(false), categoryBlitz: noBlitz, updatedAt: 0 });
  const game = applyVenueScreenDebugMode(idle, "crowd-sourced", 0);
  if (game.mode !== "crowd-sourced" || game.crowdSourced.kind !== "game") throw new Error("expected the game fixture");
  return { ...game.crowdSourced, joinCode: "BCDF", view: { ...game.crowdSourced.view, phase: "lobby", board: null } };
};

describe("display precedence with Crowd Sourced (D121)", () => {
  it("a live Live Trivia game beats a pick-up game", () => {
    expect(select(startMs + 60_000, { liveTrivia: activeLive(), crowdSourced: gameOf() })).toBe("live-trivia");
  });

  it("the pre-game's last 15 minutes beat a pick-up game; before that, it keeps the screen", () => {
    const game = gameOf();
    expect(select(startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS, { crowdSourced: game })).toBe("live-trivia-pregame");
    expect(select(startMs - 60_000, { crowdSourced: game })).toBe("live-trivia-pregame");
    expect(select(startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS - 1_000, { crowdSourced: game })).toBe("crowd-sourced");
    expect(select(startMs - 59 * 60_000, { crowdSourced: game })).toBe("crowd-sourced");
  });

  it("(d) a game night in play keeps the TV from a Live Trivia game scheduled after it, and its last 15 minutes (D140)", () => {
    for (const phase of ["playing", "break"] as const) {
      expect(select(startMs + 60_000, { liveTrivia: activeLive(), crowdSourced: nightAt(phase) }), phase).toBe("crowd-sourced");
      expect(select(startMs - 60_000, { crowdSourced: nightAt(phase) }), phase).toBe("crowd-sourced");
    }
  });

  it("but not once it's over, nor while it still waits for a second team", () => {
    for (const phase of ["over", "waiting"] as const) {
      expect(select(startMs + 60_000, { liveTrivia: activeLive(), crowdSourced: nightAt(phase) }), phase).toBe("live-trivia");
      expect(select(startMs - 60_000, { crowdSourced: nightAt(phase) }), phase).toBe("live-trivia-pregame");
    }
  });

  it("a night in play shows on Auto and the Crowd Sourced channel only (docs/tv-channels-plan.md C13)", () => {
    const night = nightAt("break");
    expect(select(startMs + 60_000, { liveTrivia: activeLive(), crowdSourced: night, view: "crowd-sourced" })).toBe("crowd-sourced");
    expect(select(startMs + 60_000, { liveTrivia: activeLive(), crowdSourced: night, view: "live-trivia" })).toBe("live-trivia");
    expect(select(startMs - 60_000, { crowdSourced: night, view: "live-trivia" })).toBe("live-trivia-pregame");
    expect(select(startMs - 60_000, { crowdSourced: night, view: "snatchphrase", snatchphraseEnabled: true })).toBe("waiting");
  });

  it("beats Category Blitz, Snatchphrase and the idle screen", () => {
    const now = startMs - 3 * 60 * 60_000;
    expect(select(now, { categoryBlitz: blitz(now), categoryBlitzEnabled: true })).toBe("crowd-sourced");
    expect(select(now, { snatchphrase })).toBe("crowd-sourced");
    expect(select(now, { categoryBlitz: blitz(now), categoryBlitzEnabled: true, snatchphrase })).toBe("crowd-sourced");
    expect(select(now, { liveTrivia: inactiveLive(false) })).toBe("crowd-sourced");
    expect(select(now, { crowdSourced: null })).toBe("idle");
  });

  it("without it, Category Blitz still beats Snatchphrase, and both keep the screen from the pre-game hour", () => {
    const now = startMs - 3 * 60 * 60_000;
    const hour = startMs - 30 * 60_000;
    expect(select(now, { crowdSourced: null, categoryBlitz: blitz(now), categoryBlitzEnabled: true, snatchphrase })).toBe(
      "category-blitz",
    );
    expect(select(now, { crowdSourced: null, snatchphrase })).toBe("snatchphrase");
    expect(select(hour, { crowdSourced: null, categoryBlitz: blitz(hour), categoryBlitzEnabled: true })).toBe("category-blitz");
    expect(select(hour, { crowdSourced: null, snatchphrase })).toBe("snatchphrase");
    expect(select(hour, { crowdSourced: null })).toBe("live-trivia-pregame");
    expect(select(startMs - 60_000, { crowdSourced: null, categoryBlitz: blitz(startMs), categoryBlitzEnabled: true, snatchphrase })).toBe(
      "live-trivia-pregame",
    );
  });

  it("a lobby forming ranks below any game in play and above the pre-game hour (TV plan D8)", () => {
    const now = startMs - 3 * 60 * 60_000;
    const hour = startMs - 30 * 60_000;
    const lobby = lobbyOf();
    expect(select(now, { crowdSourced: lobby })).toBe("crowd-sourced");
    expect(select(now, { crowdSourced: lobby, categoryBlitz: blitz(now), categoryBlitzEnabled: true })).toBe("category-blitz");
    expect(select(now, { crowdSourced: lobby, snatchphrase })).toBe("snatchphrase");
    expect(select(hour, { crowdSourced: lobby })).toBe("crowd-sourced");
    expect(select(startMs - 60_000, { crowdSourced: lobby })).toBe("live-trivia-pregame");
    expect(select(startMs + 60_000, { crowdSourced: lobby, liveTrivia: activeLive() })).toBe("live-trivia");
    // The same game once it has started is a game in play again.
    const started = { ...lobby, view: { ...lobby.view, phase: "board_intro" } } as CrowdSourcedTv;
    expect(select(now, { crowdSourced: started, categoryBlitz: blitz(now), categoryBlitzEnabled: true })).toBe("crowd-sourced");
  });

  it("is the one place the order lives", () => {
    const whole = readFileSync("lib/venueScreen.ts", "utf8");
    const src = whole.slice(whole.indexOf("const selectAutoScreen = "));
    const at = (needle: string): number => {
      const i = src.indexOf(needle);
      expect(i, needle).toBeGreaterThan(-1);
      return i;
    };
    const order = [
      "if (night) return crowdSourcedState(night);",
      "if (liveTrivia.isGameActive) {",
      "LIVE_TRIVIA_PREGAME_PRIORITY_MS) {",
      "if (crowdGame) return crowdSourcedState(crowdGame);",
      "if (pregame && !categoryBlitz.session && !snatchphrase && !crowdLobby) {",
      "if (categoryBlitz.session) return",
      "if (snatchphrase) return",
      "if (crowdLobby) return crowdSourcedState(crowdLobby);",
      "if (pregame) return pregameScreen(venue, pregame, updatedAt);",
      "if (reservedGamesEnabled && input.squares) {",
      "if (reservedGamesEnabled && input.bracket) {",
    ].map(at);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("leaves a screen picked on the TV's menu alone; Auto TVs show the game", () => {
    const now = startMs - 3 * 60 * 60_000;
    expect(select(now, { crowdSourced: crowd, view: "auto" })).toBe("crowd-sourced");
    expect(select(now, { crowdSourced: crowd, view: "snatchphrase", snatchphraseEnabled: true })).toBe("waiting");
    expect(select(now, { crowdSourced: crowd, view: "category-blitz", categoryBlitzEnabled: true })).toBe("waiting");
  });
});

describe("reading Crowd Sourced for the TV", () => {
  beforeEach(() => {
    vi.mocked(readCrowdSourcedTv).mockReset().mockResolvedValue({ tv: crowd, openHere: true });
    // Category Blitz is on every display (fire-tv D44): nobody is playing it here.
    vi.mocked(peekCategoryBlitz).mockResolvedValue(null as never);
    vi.mocked(driveVenueCategoryBlitz).mockResolvedValue(null as never);
  });

  it("isn't asked under a live game or the pre-game's last 15 minutes", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    expect((await getVenueScreenState("venue-1", startMs + 60_000))?.mode).toBe("live-trivia");
    vi.mocked(getLiveShowdownState).mockResolvedValue(inactiveLive() as never);
    expect((await getVenueScreenState("venue-1", startMs - 60_000))?.mode).toBe("live-trivia-pregame");
    expect(readCrowdSourcedTv).not.toHaveBeenCalled();
  });

  it("(d) is asked there only by a TV already showing a night in play, which keeps it until the night is over (D140)", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    expect((await getVenueScreenState("venue-1", startMs + 60_000, "auto", true))?.mode).toBe("crowd-sourced");
    expect(readCrowdSourcedTv).toHaveBeenCalledTimes(1);
    vi.mocked(readCrowdSourcedTv).mockResolvedValue({ tv: nightAt("over"), openHere: true });
    expect((await getVenueScreenState("venue-1", startMs + 60_000, "auto", true))?.mode).toBe("live-trivia");
    vi.mocked(readCrowdSourcedTv).mockRejectedValue(new Error("down"));
    expect((await getVenueScreenState("venue-1", startMs + 60_000, "auto", true))?.mode).toBe("live-trivia");
  });

  it("is asked otherwise, and a failed read leaves the screen as it would be", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(inactiveLive() as never);
    expect((await getVenueScreenState("venue-1", startMs - 30 * 60_000))?.mode).toBe("crowd-sourced");
    vi.mocked(readCrowdSourcedTv).mockRejectedValue(new Error("down"));
    expect((await getVenueScreenState("venue-1", startMs - 30 * 60_000))?.mode).toBe("live-trivia-pregame");
    expect((await getVenueScreenState("venue-1", startMs - 3 * 60 * 60_000))?.mode).toBe("idle");
  });

  it("the same read puts the \"Play Crowd Sourced\" slide on the idle carousel, only where the game is open (TV display plan D11)", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(inactiveLive() as never);
    const later = startMs - 3 * 60 * 60_000;
    const idle = async () => {
      const state = await getVenueScreenState("venue-1", later);
      if (state?.mode !== "idle") throw new Error(`expected idle, got ${state?.mode}`);
      return state.idle;
    };
    vi.mocked(readCrowdSourcedTv).mockResolvedValue({ tv: null, openHere: true });
    expect((await idle()).crowdSourced).toBe(true);
    vi.mocked(readCrowdSourcedTv).mockResolvedValue({ tv: null, openHere: false });
    expect((await idle()).crowdSourced).toBeFalsy();
    vi.mocked(readCrowdSourcedTv).mockRejectedValue(new Error("down"));
    expect((await idle()).crowdSourced).toBeFalsy();
  });
});

describe("the TV's pace and fixtures", () => {
  it("polls every 2 s in a game, 4 s on a night, a result or halftime", () => {
    const idle = selectVenueScreenState({ venue, liveTrivia: inactiveLive(false), categoryBlitz: noBlitz, updatedAt: 0 });
    const game = applyVenueScreenDebugMode(idle, "crowd-sourced", 0);
    expect(game.mode === "crowd-sourced" && game.crowdSourced.kind).toBe("game");
    expect(getVenueScreenPollIntervalMs(game)).toBe(2_000);
    const night = applyVenueScreenDebugMode(game, "crowd-sourced-night", 0);
    expect(night.mode === "crowd-sourced" && night.crowdSourced.kind).toBe("night");
    expect(getVenueScreenPollIntervalMs(night)).toBe(4_000);
  });

  it("with the game's channel up, a game polls every 10 s; a night isn't on a channel (TV plan D3)", () => {
    const idle = selectVenueScreenState({ venue, liveTrivia: inactiveLive(false), categoryBlitz: noBlitz, updatedAt: 0 });
    const game = applyVenueScreenDebugMode(idle, "crowd-sourced", 0);
    expect(getVenueScreenPollIntervalMs(game, { realtimeConnected: true })).toBe(10_000);
    expect(getVenueScreenPollIntervalMs(game, { realtimeConnected: false })).toBe(2_000);
    const night = applyVenueScreenDebugMode(game, "crowd-sourced-night", 0);
    expect(getVenueScreenPollIntervalMs(night, { realtimeConnected: true })).toBe(4_000);
  });
});
