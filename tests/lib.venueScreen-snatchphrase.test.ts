// Snatchphrase on the venue TV (docs/snatchphrase-plan.md Phase 4.1): precedence (D9), the peek-only read, poll pacing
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
vi.mock("@/lib/snatchphrase", () => ({
  peekSnatchphrase: vi.fn(),
  driveSnatchphrase: vi.fn(),
  serverNowMs: (read: { snapshot: { nowMs: number } }) => read.snapshot.nowMs,
}));

import { driveSnatchphrase, peekSnatchphrase } from "@/lib/snatchphrase";
import { driveVenueCategoryBlitz, peekCategoryBlitz } from "@/lib/categoryBlitz";
import type { SnatchphraseSnapshot } from "@/lib/snatchphrasePublic";
import { snatchphraseChannelName, REVEAL_INTERVAL_MS } from "@/lib/snatchphraseShared";
import { getLiveShowdownState } from "@/lib/liveShowdownEngine";
import {
  snatchphraseCouldShow,
  getVenueScreenState,
  selectVenueScreenState,
  type VenueScreenSelectionInput,
  type VenueScreenState,
} from "@/lib/venueScreen";
import {
  applyVenueScreenSnatchphraseEvent,
  mergeVenueScreenPoll,
  venueScreenSnatchphraseChannel,
} from "@/lib/venueScreenSnatchphrase";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { getVenueScreenTheme } from "@/lib/venueScreenBrand";
import {
  SNATCHPHRASE_TV_FALLBACK_POLL_MS,
  SNATCHPHRASE_TV_POLL_MS,
  getVenueScreenPollIntervalMs,
  isGoLiveTransition,
  LIVE_TRIVIA_PREGAME_LEAD_MS,
  LIVE_TRIVIA_PREGAME_PRIORITY_MS,
  parseVenueScreenDebugMode,
} from "@/lib/venueScreenTiming";
import { getVenueById } from "@/lib/venues";
import type { SnatchphrasePublicState, CategoryBlitzSession } from "@/types";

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

/** A room in play, from the `?mode=snatchphrase` fixture (made-up phrase). */
const liveRoom = (nowMs: number): SnatchphrasePublicState => {
  const state = applyVenueScreenDebugMode({ ...idleState(nowMs) }, "snatchphrase", nowMs);
  if (state.mode !== "snatchphrase") throw new Error("fixture");
  return state.snatchphrase;
};
const idleRoom = (nowMs: number): SnatchphrasePublicState => ({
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
    snatchphrase?: SnatchphrasePublicState | null;
    reservedGamesEnabled?: boolean;
    squares?: boolean;
  } = {},
) =>
  selectVenueScreenState({
    venue,
    liveTrivia: options.liveTrivia ?? inactiveLive(),
    categoryBlitz: options.categoryBlitz ?? noBlitz,
    snatchphrase: options.snatchphrase === undefined ? liveRoom(nowMs) : options.snatchphrase,
    reservedGamesEnabled: options.reservedGamesEnabled ?? false,
    squares: options.squares ? ({ phase: "live" } as unknown as VenueScreenSelectionInput["squares"]) : null,
    updatedAt: nowMs,
  }).mode;

describe("display precedence with Snatchphrase (D9)", () => {
  const farOut = startMs - LIVE_TRIVIA_PREGAME_LEAD_MS - 60_000;
  const hourOut = startMs - 40 * 60_000;
  const lastStretch = startMs - LIVE_TRIVIA_PREGAME_PRIORITY_MS;

  it.each([
    ["a live Live Trivia game", startMs + 60_000, { liveTrivia: activeLive() }, "live-trivia"],
    ["the pre-game's last 15 minutes", lastStretch, {}, "live-trivia-pregame"],
    ["the pre-game 60 → 15 minutes out", hourOut, {}, "snatchphrase"],
    ["nothing else on", farOut, {}, "snatchphrase"],
    ["no Live Trivia scheduled", farOut, { liveTrivia: inactiveLive(null) }, "snatchphrase"],
    ["a room between matches (not live)", hourOut, { snatchphrase: idleRoom(hourOut) }, "live-trivia-pregame"],
    ["a room between matches, nothing else", farOut, { snatchphrase: idleRoom(farOut) }, "idle"],
    ["Snatchphrase off (no read)", farOut, { snatchphrase: null }, "idle"],
  ] as const)("against %s", (_label, now, options, expected) => {
    expect(select(now, options)).toBe(expected);
  });

  it("with the reserved games back on (R2), Category Blitz keeps its place ahead and Squares stays behind", () => {
    expect(select(farOut, { reservedGamesEnabled: true, categoryBlitz: awakeBlitz })).toBe("category-blitz");
    expect(select(farOut, { reservedGamesEnabled: true, squares: true })).toBe("snatchphrase");
    expect(select(farOut, { reservedGamesEnabled: true, squares: true, snatchphrase: null })).toBe("squares");
    expect(select(lastStretch, { reservedGamesEnabled: true })).toBe("live-trivia-pregame");
  });

  it("carries the room as built for the TV: no viewer", () => {
    const state = selectVenueScreenState({
      venue,
      liveTrivia: inactiveLive(null),
      categoryBlitz: noBlitz,
      snatchphrase: liveRoom(farOut),
      updatedAt: farOut,
    });
    expect(state.mode === "snatchphrase" && state.snatchphrase.viewer).toBeNull();
  });

  it("is peeked only when it could win the screen", () => {
    expect(snatchphraseCouldShow(activeLive(), startMs)).toBe(false);
    expect(snatchphraseCouldShow(inactiveLive(), lastStretch)).toBe(false);
    expect(snatchphraseCouldShow(inactiveLive(), lastStretch - 1)).toBe(true);
    expect(snatchphraseCouldShow(inactiveLive(null), farOut)).toBe(true);
  });
});

describe("getVenueScreenState reads Snatchphrase look-only", () => {
  const now = startMs - 2 * LIVE_TRIVIA_PREGAME_LEAD_MS;
  // Puzzle 1 of a match, 3 letters due. Made-up phrase.
  const snapshot = (nowMs: number): SnatchphraseSnapshot => ({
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
    vi.mocked(peekSnatchphrase).mockReset();
    vi.mocked(peekSnatchphrase).mockResolvedValue({ snapshot: snapshot(now), readAtMs: now });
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
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "");
    const state = await getVenueScreenState("venue-1", now);
    expect(state?.mode).toBe("idle");
    expect(peekSnatchphrase).not.toHaveBeenCalled();
  });

  it("peeks (never drives) and shows only the letters due", async () => {
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
    const state = await getVenueScreenState("venue-1", now);
    expect(peekSnatchphrase).toHaveBeenCalledWith("venue-1", null);
    expect(driveSnatchphrase).not.toHaveBeenCalled();
    expect(driveVenueCategoryBlitz).not.toHaveBeenCalled();
    expect(state?.mode).toBe("snatchphrase");
    if (state?.mode !== "snatchphrase") return;
    expect(state.snatchphrase.realtimeChannel).toBe(snatchphraseChannelName("venue-1"));
    expect(state.snatchphrase.puzzle?.revealed.map((cell) => cell.position)).toEqual([7, 6, 5]);
    expect(state.snatchphrase.puzzle?.phrase).toBeNull();
    expect(JSON.stringify(state)).not.toContain("ZEBRAKIT");
    expect(JSON.stringify(state)).not.toContain("Zebrakit");
  });

  it("doesn't peek during a Live Trivia game", async () => {
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
    vi.mocked(getLiveShowdownState).mockResolvedValue(activeLive() as never);
    const state = await getVenueScreenState("venue-1", now);
    expect(state?.mode).toBe("live-trivia");
    expect(peekSnatchphrase).not.toHaveBeenCalled();
  });

  it("falls back to the screen it would show when the peek fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
    vi.mocked(peekSnatchphrase).mockRejectedValue(new Error("boom"));
    expect((await getVenueScreenState("venue-1", now))?.mode).toBe("idle");
  });

  it("reads idle once nobody has driven the room for 10 minutes", async () => {
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
    const stale = snapshot(now);
    stale.match = { ...stale.match!, lastDrivenAtMs: now - 10 * 60_000 };
    vi.mocked(peekSnatchphrase).mockResolvedValue({ snapshot: stale, readAtMs: now });
    expect((await getVenueScreenState("venue-1", now))?.mode).toBe("idle");
  });
});

describe("TV pacing and takeover (D16)", () => {
  const state = (nowMs: number): VenueScreenState =>
    applyVenueScreenDebugMode(idleState(nowMs), "snatchphrase", nowMs);

  it("polls slowly while the channel is up and falls back to 2 s while it isn't", () => {
    expect(getVenueScreenPollIntervalMs(state(startMs), { realtimeConnected: true })).toBe(SNATCHPHRASE_TV_POLL_MS);
    expect(getVenueScreenPollIntervalMs(state(startMs), { realtimeConnected: false })).toBe(SNATCHPHRASE_TV_FALLBACK_POLL_MS);
    expect(getVenueScreenPollIntervalMs(state(startMs))).toBe(SNATCHPHRASE_TV_FALLBACK_POLL_MS);
    expect(SNATCHPHRASE_TV_POLL_MS).toBe(10_000);
    expect(SNATCHPHRASE_TV_FALLBACK_POLL_MS).toBe(2_000);
  });

  it("goes live from a waiting screen only", () => {
    expect(isGoLiveTransition("idle", "snatchphrase")).toBe(true);
    expect(isGoLiveTransition("live-trivia-pregame", "snatchphrase")).toBe(true);
    expect(isGoLiveTransition("snatchphrase", "snatchphrase")).toBe(false);
    expect(isGoLiveTransition("snatchphrase", "idle")).toBe(false);
  });

  it("has its own theme", () => {
    expect(getVenueScreenTheme("snatchphrase")).not.toEqual(getVenueScreenTheme("idle"));
  });
});

describe("?mode= fixtures", () => {
  const now = startMs;
  it.each(["snatchphrase", "snatchphrase-solved", "snatchphrase-standings"] as const)("%s parses and builds a live room", (mode) => {
    expect(parseVenueScreenDebugMode(mode)).toBe(mode);
    const state = applyVenueScreenDebugMode(idleState(now), mode, now);
    expect(state.mode).toBe("snatchphrase");
    if (state.mode !== "snatchphrase") return;
    const puzzle = state.snatchphrase.puzzle!;
    const letters = puzzle.layout.flatMap((word) => word.word).filter((cell) => cell.kind === "letter");
    expect(letters).toHaveLength(puzzle.letterCount);
    expect(state.snatchphrase.live).toBe(true);
    expect(state.snatchphrase.viewer).toBeNull();
  });

  it("an open puzzle shows six letters and no phrase", () => {
    const state = applyVenueScreenDebugMode(idleState(now), "snatchphrase", now);
    expect(state.mode === "snatchphrase" && state.snatchphrase.puzzle?.revealed).toHaveLength(6);
    expect(state.mode === "snatchphrase" && state.snatchphrase.puzzle?.phrase).toBeNull();
    const standings = applyVenueScreenDebugMode(idleState(now), "snatchphrase-standings", now);
    expect(standings.mode === "snatchphrase" && standings.snatchphrase.phase).toBe("standings");
  });
});

describe("the TV's copy of a room", () => {
  const now = startMs;
  const shown = applyVenueScreenDebugMode(idleState(now), "snatchphrase", now) as Extract<VenueScreenState, { mode: "snatchphrase" }>;
  const puzzleId = shown.snatchphrase.puzzle!.id;

  it("takes a broadcast's letters", () => {
    const revealed = [...shown.snatchphrase.puzzle!.revealed, { position: 2, letter: "L" }];
    const next = applyVenueScreenSnatchphraseEvent(shown, "letters_revealed", { puzzleId, step: 7, revealed });
    expect(next.mode === "snatchphrase" && next.snatchphrase.puzzle?.step).toBe(7);
  });

  it("a later poll never takes back a letter a broadcast showed", () => {
    const revealed = [...shown.snatchphrase.puzzle!.revealed, { position: 2, letter: "L" }];
    const ahead = applyVenueScreenSnatchphraseEvent(shown, "letters_revealed", { puzzleId, step: 7, revealed });
    const poll = { ...shown, snatchphrase: { ...shown.snatchphrase, serverNowMs: now + 1_000 } };
    const merged = mergeVenueScreenPoll(ahead, poll);
    expect(merged.mode === "snatchphrase" && merged.snatchphrase.puzzle?.step).toBe(7);
  });

  it("leaves other screens alone and lets a poll change the mode", () => {
    const idle = idleState(now);
    expect(applyVenueScreenSnatchphraseEvent(idle, "letters_revealed", { puzzleId, step: 9, revealed: [] })).toBe(idle);
    expect(mergeVenueScreenPoll(shown, idle)).toBe(idle);
    expect(mergeVenueScreenPoll(idle, shown)).toBe(shown);
  });

  it("listens only on a real, polling Snatchphrase screen", () => {
    expect(venueScreenSnatchphraseChannel(shown, { poll: true, debug: false })).toBe(shown.snatchphrase.realtimeChannel);
    expect(venueScreenSnatchphraseChannel(shown, { poll: false, debug: false })).toBeNull();
    expect(venueScreenSnatchphraseChannel(shown, { poll: true, debug: true })).toBeNull();
    expect(venueScreenSnatchphraseChannel(idleState(now), { poll: true, debug: false })).toBeNull();
  });
});

describe("contract: the TV only peeks and only listens (sleep rule, D1)", () => {
  const read = (path: string) => readFileSync(path, "utf8");

  it("the screen state never drives a room", () => {
    const src = read("lib/venueScreen.ts");
    expect(src).not.toMatch(/driveSnatchphrase/);
    expect(src).toMatch(/peekSnatchphrase\(venueId, null\)/);
  });

  it("the TV client never loads, kicks or guesses", () => {
    for (const path of [
      "components/venue-screen/VenueScreenClient.tsx",
      "components/venue-screen/useSnatchphraseTvChannel.ts",
      "components/venue-screen/SnatchphraseScreen.tsx",
      "components/venue-screen/TvSnatchphraseBoard.tsx",
      "lib/venueScreenSnatchphrase.ts",
    ]) {
      const src = read(path);
      expect(src, path).not.toMatch(/createSnatchphraseTransport|\/api\/snatchphrase|useSnatchphraseGame/);
    }
  });

  it("the on-screen name comes from SNATCHPHRASE_NAME", () => {
    expect(read("components/venue-screen/VenueScreenClient.tsx")).not.toMatch(/"Snatchphrase"/);
  });
});
