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
vi.mock("@/lib/crowdSourced/server/tv", () => ({ getCrowdSourcedTv: vi.fn() }));

import { getCrowdSourcedTv } from "@/lib/crowdSourced/server/tv";
import type { CrowdSourcedTv } from "@/lib/crowdSourced/tv";
import { getLiveShowdownState } from "@/lib/liveShowdownEngine";
import { getVenueScreenState, selectVenueScreenState, type VenueScreenSelectionInput } from "@/lib/venueScreen";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { getVenueScreenPollIntervalMs, LIVE_TRIVIA_PREGAME_PRIORITY_MS } from "@/lib/venueScreenTiming";
import type { CategoryBlitzRound, CategoryBlitzSession } from "@/types";

// Crowd Sourced on the bar's TV (docs/crowd-sourced-plan.md Phase 15, D91): Live Trivia > its last 15 minutes of
// pre-game > Crowd Sourced > Category Blitz > the pre-game's earlier 45 minutes > the rest.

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
    activePhase: "answering", secondsRemaining: 30, activeQuestion: null, revealedAnswer: null, isFinalResultsWindow: false,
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

const select = (nowMs: number, more: Partial<VenueScreenSelectionInput> = {}) =>
  selectVenueScreenState({ venue, liveTrivia: inactiveLive(), categoryBlitz: noBlitz, crowdSourced: crowd, updatedAt: nowMs, ...more }).mode;

describe("display precedence with Crowd Sourced (D91)", () => {
  it("a live Live Trivia game wins", () => {
    expect(select(startMs + 60_000, { liveTrivia: activeLive() })).toBe("live-trivia");
  });

  it("the pre-game's last 15 minutes win; before that, Crowd Sourced keeps the screen", () => {
    expect(select(startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS)).toBe("live-trivia-pregame");
    expect(select(startMs - 60_000)).toBe("live-trivia-pregame");
    expect(select(startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS - 1_000)).toBe("crowd-sourced");
    expect(select(startMs - 59 * 60_000)).toBe("crowd-sourced");
  });

  it("beats Category Blitz (once it is back on TVs) and the idle screen", () => {
    const now = startMs - 3 * 60 * 60_000;
    expect(select(now, { categoryBlitz: blitz(now), reservedGamesEnabled: true })).toBe("crowd-sourced");
    expect(select(now, { liveTrivia: inactiveLive(false) })).toBe("crowd-sourced");
    expect(select(now, { crowdSourced: null })).toBe("idle");
    expect(select(now, { crowdSourced: null, categoryBlitz: blitz(now), reservedGamesEnabled: true })).toBe("category-blitz");
  });

  it("is the one place the order lives", () => {
    const src = readFileSync("lib/venueScreen.ts", "utf8");
    const at = (needle: string): number => src.indexOf(needle);
    expect(at("LIVE_TRIVIA_PREGAME_PRIORITY_MS) {")).toBeLessThan(at("if (input.crowdSourced) {"));
    expect(at("if (input.crowdSourced) {")).toBeLessThan(at("if (pregame && !categoryBlitz.session)"));
  });
});

describe("reading Crowd Sourced for the TV", () => {
  beforeEach(() => {
    vi.mocked(getCrowdSourcedTv).mockReset().mockResolvedValue(crowd);
  });

  it("isn't asked under a live game or the pre-game's last 15 minutes", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    expect((await getVenueScreenState("venue-1", startMs + 60_000))?.mode).toBe("live-trivia");
    vi.mocked(getLiveShowdownState).mockResolvedValue(inactiveLive() as never);
    expect((await getVenueScreenState("venue-1", startMs - 60_000))?.mode).toBe("live-trivia-pregame");
    expect(getCrowdSourcedTv).not.toHaveBeenCalled();
  });

  it("is asked otherwise, and a failed read leaves the screen as it would be", async () => {
    vi.mocked(getLiveShowdownState).mockResolvedValue(inactiveLive() as never);
    expect((await getVenueScreenState("venue-1", startMs - 30 * 60_000))?.mode).toBe("crowd-sourced");
    vi.mocked(getCrowdSourcedTv).mockRejectedValue(new Error("down"));
    expect((await getVenueScreenState("venue-1", startMs - 30 * 60_000))?.mode).toBe("live-trivia-pregame");
    expect((await getVenueScreenState("venue-1", startMs - 3 * 60 * 60_000))?.mode).toBe("idle");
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
});
