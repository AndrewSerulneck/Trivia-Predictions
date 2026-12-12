// Catchphrase on the venue TV (docs/catchphrase-plan.md Phase 4.1): precedence (D9), the peek-only read, poll pacing
// (D16), the `?mode=` fixtures and how the TV keeps its copy of a room.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/categoryBlitz", () => ({
  driveVenueCategoryBlitz: vi.fn(),
  getRoundResults: vi.fn(),
  peekCategoryBlitz: vi.fn(),
}));
vi.mock("@/lib/liveShowdownEngine", () => ({ getLiveShowdownState: vi.fn() }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));
vi.mock("@/lib/venues", () => ({ getVenueById: vi.fn() }));
vi.mock("@/lib/venueScreenCarousel", async () => ({
  ...(await vi.importActual<typeof import("@/lib/venueScreenCarouselShared")>("@/lib/venueScreenCarouselShared")),
  getVenueScreenCarousel: vi.fn(async () => ({})),
}));
vi.mock("@/lib/catchphrase", () => ({
  peekCatchphrase: vi.fn(),
  driveCatchphrase: vi.fn(),
  serverNowMs: (read: { snapshot: { nowMs: number } }) => read.snapshot.nowMs,
}));

import { driveCatchphrase, peekCatchphrase } from "@/lib/catchphrase";
import { driveVenueCategoryBlitz, peekCategoryBlitz } from "@/lib/categoryBlitz";
import type { CatchphraseSnapshot } from "@/lib/catchphrasePublic";
import { catchphraseChannelName, REVEAL_INTERVAL_MS } from "@/lib/catchphraseShared";
import { getLiveShowdownState } from "@/lib/liveShowdownEngine";
import {
  catchphraseCouldShow,
  getVenueScreenState,
  selectVenueScreenState,
  type VenueScreenSelectionInput,
  type VenueScreenState,
} from "@/lib/venueScreen";
import {
  applyVenueScreenCatchphraseEvent,
  mergeVenueScreenPoll,
  venueScreenCatchphraseChannel,
} from "@/lib/venueScreenCatchphrase";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { getVenueScreenTheme } from "@/lib/venueScreenBrand";
import {
  CATCHPHRASE_TV_FALLBACK_POLL_MS,
  CATCHPHRASE_TV_POLL_MS,
  getVenueScreenPollIntervalMs,
  isGoLiveTransition,
  LIVE_TRIVIA_PREGAME_LEAD_MS,
  LIVE_TRIVIA_PREGAME_PRIORITY_MS,
  parseVenueScreenDebugMode,
} from "@/lib/venueScreenTiming";
import { getVenueById } from "@/lib/venues";
import type { CatchphrasePublicState, CategoryBlitzSession } from "@/types";

const START_ISO = "2026-07-03T00:00:00.000Z";
const startMs = Date.parse(START_ISO);
const venue = {
  id: "venue-1",
  name: "Hightop Pub",
  displayName: null,
  screenBrandImageUrl: null,
  screenBrandPrimary: null,
  screenBrandSecondary: null,
};

const inactiveLive = (startTime: string | null = START_ISO) =>
  ({
    isGameActive: false,
    activePhase: "mid_game_break",
    secondsRemaining: 0,
    totalRounds: 0,
    currentRound: null,
    currentQuestionIndex: null,
    activeQuestion: null,
    revealedAnswer: null,
    emceeAnnouncement: null,
    viewerResult: null,
    nextSchedule: startTime
      ? {
          id: "sched-1",
          title: "Thursday Live Trivia",
          timezone: "America/New_York",
          startTime,
          occurrenceDate: "2026-07-02",
          numRounds: 4,
          firstRoundCategory: null,
          recurringType: "weekly",
          recurringDays: ["thu"],
        }
      : null,
  }) as unknown as VenueScreenSelectionInput["liveTrivia"];

const activeLive = () =>
  ({
    isGameActive: true,
    scheduleId: "sched-1",
    occurrenceDate: "2026-07-02",
    venueName: null,
    totalRounds: 4,
    currentRound: 1,
    activePhase: "answering",
    secondsRemaining: 30,
    activeQuestion: null,
    revealedAnswer: null,
    isFinalResultsWindow: false,
    currentRoundCategory: "History",
    leaderboard: null,
  }) as unknown as VenueScreenSelectionInput["liveTrivia"];

const noBlitz = { session: null, round: null, leaderboard: null, nextRoundStartsAt: null };
const awakeBlitz = {
  session: { id: "cb", status: "active" } as CategoryBlitzSession,
  round: null,
  leaderboard: null,
  nextRoundStartsAt: null,
};

/** A room in play, from the `?mode=catchphrase` fixture (made-up phrase). */
const liveRoom = (nowMs: number): CatchphrasePublicState => {
  const state = applyVenueScreenDebugMode({ ...idleState(nowMs) }, "catchphrase", nowMs);
  if (state.mode !== "catchphrase") throw new Error("fixture");
  return state.catchphrase;
};
const idleRoom = (nowMs: number): CatchphrasePublicState => ({
  ...liveRoom(nowMs),
  phase: "idle",
  phaseEndsAtMs: null,
  live: false,
  matchId: null,
  puzzle: null,
  standings: [],
});
function idleState(nowMs: number): VenueScreenState {
  return selectVenueScreenState({ venue, liveTrivia: inactiveLive(null), categoryBlitz: noBlitz, updatedAt: nowMs });
}

const select = (
  nowMs: number,
  options: {
    liveTrivia?: VenueScreenSelectionInput["liveTrivia"];
    categoryBlitz?: VenueScreenSelectionInput["categoryBlitz"];
    catchphrase?: CatchphrasePublicState | null;
    reservedGamesEnabled?: boolean;
    squares?: boolean;
  } = {},
) =>
  selectVenueScreenState({
    venue,
    liveTrivia: options.liveTrivia ?? inactiveLive(),
    categoryBlitz: options.categoryBlitz ?? noBlitz,
    catchphrase: options.catchphrase === undefined ? liveRoom(nowMs) : options.catchphrase,
    reservedGamesEnabled: options.reservedGamesEnabled ?? false,
    squares: options.squares ? ({ phase: "live" } as unknown as VenueScreenSelectionInput["squares"]) : null,
    updatedAt: nowMs,
  }).mode;

describe("display precedence with Catchphrase (D9)", () => {
  const farOut = startMs - LIVE_TRIVIA_PREGAME_LEAD_MS - 60_000;
  const hourOut = startMs - 40 * 60_000;
  const lastStretch = startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS;

  it.each([
    ["a live Live Trivia game", startMs + 60_000, { liveTrivia: activeLive() }, "live-trivia"],
    ["the pre-game's last 15 minutes", lastStretch, {}, "live-trivia-pregame"],
    ["the pre-game 60 → 15 minutes out", hourOut, {}, "catchphrase"],
    ["nothing else on", farOut, {}, "catchphrase"],
    ["no Live Trivia scheduled", farOut, { liveTrivia: inactiveLive(null) }, "catchphrase"],
    ["a room between matches (not live)", hourOut, { catchphrase: idleRoom(hourOut) }, "live-trivia-pregame"],
    ["a room between matches, nothing else", farOut, { catchphrase: idleRoom(farOut) }, "idle"],
    ["Catchphrase off (no read)", farOut, { catchphrase: null }, "idle"],
  ] as const)("against %s", (_label, now, options, expected) => {
    expect(select(now, options)).toBe(expected);
  });

  it("with the reserved games back on (R2), Category Blitz keeps its place ahead and Squares stays behind", () => {
    expect(select(farOut, { reservedGamesEnabled: true, categoryBlitz: awakeBlitz })).toBe("category-blitz");
    expect(select(farOut, { reservedGamesEnabled: true, squares: true })).toBe("catchphrase");
    expect(select(farOut, { reservedGamesEnabled: true, squares: true, catchphrase: null })).toBe("squares");
    expect(select(lastStretch, { reservedGamesEnabled: true })).toBe("live-trivia-pregame");
  });

  it("carries the room as built for the TV: no viewer", () => {
    const state = selectVenueScreenState({
      venue,
      liveTrivia: inactiveLive(null),
      categoryBlitz: noBlitz,
      catchphrase: liveRoom(farOut),
      updatedAt: farOut,
    });
    expect(state.mode === "catchphrase" && state.catchphrase.viewer).toBeNull();
  });

  it("is peeked only when it could win the screen", () => {
    expect(catchphraseCouldShow(activeLive(), startMs)).toBe(false);
    expect(catchphraseCouldShow(inactiveLive(), lastStretch)).toBe(false);
    expect(catchphraseCouldShow(inactiveLive(), lastStretch - 1)).toBe(true);
    expect(catchphraseCouldShow(inactiveLive(null), farOut)).toBe(true);
  });
});

describe("getVenueScreenState reads Catchphrase look-only", () => {
  const now = startMs - 2 * LIVE_TRIVIA_PREGAME_LEAD_MS;
  // Puzzle 1 of a match, 3 letters due. Made-up phrase.
  const snapshot = (nowMs: number): CatchphraseSnapshot => ({
    nowMs,
    match: { id: "m-1", status: "active", startedAtMs: nowMs - 35_000, lastDrivenAtMs: nowMs - 2_000, completedAtMs: null },
    puzzles: [
      {
        id: "p-1",
        index: 1,
        category: "Thing",
        layout: [{ word: Array.from({ length: 8 }, (_, i) => ({ kind: "letter" as const, i })) }],
        letterCount: 8,
        startedAtMs: nowMs - 35_000,
        endsAtMs: nowMs - 35_000 + 8 * REVEAL_INTERVAL_MS,
        status: "open",
        solvedAtMs: null,
        broadcastStep: 3,
        hiddenAtSolve: null,
        basePoints: null,
        pointsAwarded: null,
        winnerUserId: null,
        winnerUsername: null,
        viewerAttempt: null,
        secret: { phrase: "Zebrakit", answer: "ZEBRAKIT", revealOrder: [7, 6, 5, 4, 3, 2, 1, 0] },
      },
    ],
  });

  beforeEach(() => {
    vi.mocked(getVenueById).mockResolvedValue({ id: "venue-1", name: "Hightop Pub" } as never);
    vi.mocked(getLiveShowdownState).mockResolvedValue(inactiveLive(START_ISO) as never);
    vi.mocked(peekCatchphrase).mockReset();
    vi.mocked(peekCatchphrase).mockResolvedValue({ snapshot: snapshot(now), readAtMs: now });
    // Category Blitz is on TVs (D44) and asleep here: continuous, nobody playing.
    vi.mocked(peekCategoryBlitz).mockResolvedValue({
      continuousConfig: {} as never,
      session: null,
      latestRound: null,
      awake: false,
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("does nothing while the switch is off (D12)", async () => {
    vi.stubEnv("NEXT_PUBLIC_CATCHPHRASE_ENABLED", "");
    const state = await getVenueScreenState("venue-1", now);
    expect(state?.mode).toBe("idle");
    expect(peekCatchphrase).not.toHaveBeenCalled();
  });

  it("peeks (never drives) and shows only the letters due", async () => {
    vi.stubEnv("NEXT_PUBLIC_CATCHPHRASE_ENABLED", "true");
    const state = await getVenueScreenState("venue-1", now);
    expect(peekCatchphrase).toHaveBeenCalledWith("venue-1", null);
    expect(driveCatchphrase).not.toHaveBeenCalled();
    expect(driveVenueCategoryBlitz).not.toHaveBeenCalled();
    expect(state?.mode).toBe("catchphrase");
    if (state?.mode !== "catchphrase") return;
    expect(state.catchphrase.realtimeChannel).toBe(catchphraseChannelName("venue-1"));
    expect(state.catchphrase.puzzle?.revealed.map((cell) => cell.position)).toEqual([7, 6, 5]);
    expect(state.catchphrase.puzzle?.phrase).toBeNull();
    expect(JSON.stringify(state)).not.toContain("ZEBRAKIT");
    expect(JSON.stringify(state)).not.toContain("Zebrakit");
  });

  it("doesn't peek during a Live Trivia game", async () => {
    vi.stubEnv("NEXT_PUBLIC_CATCHPHRASE_ENABLED", "true");
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    const state = await getVenueScreenState("venue-1", now);
    expect(state?.mode).toBe("live-trivia");
    expect(peekCatchphrase).not.toHaveBeenCalled();
  });

  it("falls back to the screen it would show when the peek fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_CATCHPHRASE_ENABLED", "true");
    vi.mocked(peekCatchphrase).mockRejectedValue(new Error("boom"));
    expect((await getVenueScreenState("venue-1", now))?.mode).toBe("idle");
  });

  it("reads idle once nobody has driven the room for 10 minutes", async () => {
    vi.stubEnv("NEXT_PUBLIC_CATCHPHRASE_ENABLED", "true");
    const stale = snapshot(now);
    stale.match = { ...stale.match!, lastDrivenAtMs: now - 10 * 60_000 };
    vi.mocked(peekCatchphrase).mockResolvedValue({ snapshot: stale, readAtMs: now });
    expect((await getVenueScreenState("venue-1", now))?.mode).toBe("idle");
  });
});

describe("TV pacing and takeover (D16)", () => {
  const state = (nowMs: number): VenueScreenState =>
    applyVenueScreenDebugMode(idleState(nowMs), "catchphrase", nowMs);

  it("polls slowly while the channel is up and falls back to 2 s while it isn't", () => {
    expect(getVenueScreenPollIntervalMs(state(startMs), { realtimeConnected: true })).toBe(CATCHPHRASE_TV_POLL_MS);
    expect(getVenueScreenPollIntervalMs(state(startMs), { realtimeConnected: false })).toBe(CATCHPHRASE_TV_FALLBACK_POLL_MS);
    expect(getVenueScreenPollIntervalMs(state(startMs))).toBe(CATCHPHRASE_TV_FALLBACK_POLL_MS);
    expect(CATCHPHRASE_TV_POLL_MS).toBe(10_000);
    expect(CATCHPHRASE_TV_FALLBACK_POLL_MS).toBe(2_000);
  });

  it("goes live from a waiting screen only", () => {
    expect(isGoLiveTransition("idle", "catchphrase")).toBe(true);
    expect(isGoLiveTransition("live-trivia-pregame", "catchphrase")).toBe(true);
    expect(isGoLiveTransition("catchphrase", "catchphrase")).toBe(false);
    expect(isGoLiveTransition("catchphrase", "idle")).toBe(false);
  });

  it("has its own theme", () => {
    expect(getVenueScreenTheme("catchphrase")).not.toEqual(getVenueScreenTheme("idle"));
  });
});

describe("?mode= fixtures", () => {
  const now = startMs;
  it.each(["catchphrase", "catchphrase-solved", "catchphrase-standings"] as const)("%s parses and builds a live room", (mode) => {
    expect(parseVenueScreenDebugMode(mode)).toBe(mode);
    const state = applyVenueScreenDebugMode(idleState(now), mode, now);
    expect(state.mode).toBe("catchphrase");
    if (state.mode !== "catchphrase") return;
    const puzzle = state.catchphrase.puzzle!;
    const letters = puzzle.layout.flatMap((word) => word.word).filter((cell) => cell.kind === "letter");
    expect(letters).toHaveLength(puzzle.letterCount);
    expect(state.catchphrase.live).toBe(true);
    expect(state.catchphrase.viewer).toBeNull();
  });

  it("an open puzzle shows six letters and no phrase", () => {
    const state = applyVenueScreenDebugMode(idleState(now), "catchphrase", now);
    expect(state.mode === "catchphrase" && state.catchphrase.puzzle?.revealed).toHaveLength(6);
    expect(state.mode === "catchphrase" && state.catchphrase.puzzle?.phrase).toBeNull();
    const standings = applyVenueScreenDebugMode(idleState(now), "catchphrase-standings", now);
    expect(standings.mode === "catchphrase" && standings.catchphrase.phase).toBe("standings");
  });
});

describe("the TV's copy of a room", () => {
  const now = startMs;
  const shown = applyVenueScreenDebugMode(idleState(now), "catchphrase", now) as Extract<VenueScreenState, { mode: "catchphrase" }>;
  const puzzleId = shown.catchphrase.puzzle!.id;

  it("takes a broadcast's letters", () => {
    const revealed = [...shown.catchphrase.puzzle!.revealed, { position: 2, letter: "L" }];
    const next = applyVenueScreenCatchphraseEvent(shown, "letters_revealed", { puzzleId, step: 7, revealed });
    expect(next.mode === "catchphrase" && next.catchphrase.puzzle?.step).toBe(7);
  });

  it("a later poll never takes back a letter a broadcast showed", () => {
    const revealed = [...shown.catchphrase.puzzle!.revealed, { position: 2, letter: "L" }];
    const ahead = applyVenueScreenCatchphraseEvent(shown, "letters_revealed", { puzzleId, step: 7, revealed });
    const poll = { ...shown, catchphrase: { ...shown.catchphrase, serverNowMs: now + 1_000 } };
    const merged = mergeVenueScreenPoll(ahead, poll);
    expect(merged.mode === "catchphrase" && merged.catchphrase.puzzle?.step).toBe(7);
  });

  it("leaves other screens alone and lets a poll change the mode", () => {
    const idle = idleState(now);
    expect(applyVenueScreenCatchphraseEvent(idle, "letters_revealed", { puzzleId, step: 9, revealed: [] })).toBe(idle);
    expect(mergeVenueScreenPoll(shown, idle)).toBe(idle);
    expect(mergeVenueScreenPoll(idle, shown)).toBe(shown);
  });

  it("listens only on a real, polling Catchphrase screen", () => {
    expect(venueScreenCatchphraseChannel(shown, { poll: true, debug: false })).toBe(shown.catchphrase.realtimeChannel);
    expect(venueScreenCatchphraseChannel(shown, { poll: false, debug: false })).toBeNull();
    expect(venueScreenCatchphraseChannel(shown, { poll: true, debug: true })).toBeNull();
    expect(venueScreenCatchphraseChannel(idleState(now), { poll: true, debug: false })).toBeNull();
  });
});

describe("contract: the TV only peeks and only listens (sleep rule, D1)", () => {
  const read = (path: string) => readFileSync(path, "utf8");

  it("the screen state never drives a room", () => {
    const src = read("lib/venueScreen.ts");
    expect(src).not.toMatch(/driveCatchphrase/);
    expect(src).toMatch(/peekCatchphrase\(venueId, null\)/);
  });

  it("the TV client never loads, kicks or guesses", () => {
    for (const path of [
      "components/venue-screen/VenueScreenClient.tsx",
      "components/venue-screen/useCatchphraseTvChannel.ts",
      "components/venue-screen/CatchphraseScreen.tsx",
      "components/venue-screen/TvCatchphraseBoard.tsx",
      "lib/venueScreenCatchphrase.ts",
    ]) {
      const src = read(path);
      expect(src, path).not.toMatch(/createCatchphraseTransport|\/api\/catchphrase|useCatchphraseGame/);
    }
  });

  it("the on-screen name comes from CATCHPHRASE_NAME", () => {
    expect(read("components/venue-screen/VenueScreenClient.tsx")).not.toMatch(/"Catchphrase"/);
  });
});
