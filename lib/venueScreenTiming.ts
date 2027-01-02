import { tvPollMs } from "@/lib/crowdSourced/tv";
import { isTvCarouselSlideId, type TvCarouselSlideId } from "@/lib/tvCarousel";
import type { TvEmptyChannel } from "@/lib/tvEmptyChannel";
import { tvMsLeft } from "@/lib/tvServerClock";
import type { VenueScreenState } from "@/lib/venueScreen";
import { TV_PICKEM_FRAMES, type TvPickEmFrame } from "@/lib/venueScreenCarouselShared";

/**
 * `?mode=` fixtures (lib/venueScreenDebug.ts). The state modes, plus (docs/fire-tv-app-plan.md Phase 9 step 7):
 * - `pregame-hour`: the pre-game screen 59:30 before the start (the D13 hour)
 * - `carousel`: idle with every carousel slide filled (NFL Sunday board)
 * - `carousel-weeknight`: idle, an NBA + NHL weeknight board
 * - `carousel-empty`: idle with nothing to show but "Get the app"
 * - `empty-<channel>`: a TV set to that channel with nothing on (docs/tv-live-game-polish-plan.md Phase 7);
 *   `empty-leaderboard-few` is a leaderboard with one or two players
 * - `crowd-sourced-night`: a Crowd Sourced game night between rounds (`crowd-sourced` is a pick-up game's turn)
 * - `crowd-sourced-<scene>`: the same pick-up game at each of its TV screens (TV display plan Phase 4)
 * - `crowd-sourced-games`: the same game with two more groups at the bar, one still in its lobby (docs/tv-channels-plan.md)
 * - `snatchphrase-solved` / `snatchphrase-standings`: Snatchphrase's answer card and match standings (`snatchphrase` is a
 *   puzzle in play)
 * - `category-blitz-results`: Category Blitz between rounds (`category-blitz` is a round in play)
 * - `category-blitz-waiting` / `snatchphrase-waiting`: a TV set to that game with nobody playing
 *   (docs/tv-remote-control-plan.md D18)
 */
/** The screens of a pick-up game's lobby and round, for `?mode=crowd-sourced-<scene>`. */
export const CROWD_SOURCED_DEBUG_SCENES = [
  "lobby",
  "intro",
  "tip-off",
  "tip-off-reveal",
  "hit",
  "miss",
  "swing",
  "swing-result",
  "board-reveal",
  "halftime",
  "closing-intro",
  "closing",
  "closing-reveal",
  "winner",
  "tie",
  "forfeit",
  "rematch",
] as const;
export type CrowdSourcedDebugScene = (typeof CROWD_SOURCED_DEBUG_SCENES)[number];

export const TV_EMPTY_CHANNEL_DEBUG_MODES = [
  "empty-live-trivia",
  "empty-crowd-sourced",
  "empty-pickem",
  "empty-leaderboard",
  "empty-leaderboard-few",
  "empty-prizes",
  "empty-category-blitz",
  "empty-snatchphrase",
] as const satisfies readonly (`empty-${TvEmptyChannel["view"]}` | "empty-leaderboard-few")[];
export type TvEmptyChannelDebugMode = (typeof TV_EMPTY_CHANNEL_DEBUG_MODES)[number];

export type VenueScreenDebugMode =
  | Exclude<VenueScreenState["mode"], "waiting">
  | `crowd-sourced-${CrowdSourcedDebugScene}`
  | "category-blitz-waiting"
  | "snatchphrase-waiting"
  | "category-blitz-results"
  | "snatchphrase-solved"
  | "snatchphrase-standings"
  | "crowd-sourced-night"
  | "crowd-sourced-games"
  | "pregame-hour"
  | "carousel"
  | "carousel-weeknight"
  | "carousel-empty"
  | TvEmptyChannelDebugMode
  | `carousel-pickem-${TvPickEmFrame}`;

/** `?slide=` with a `carousel*` debug mode pins one idle carousel slide (`lib/tvCarousel.ts`): preview and screenshots. */
export type VenueScreenPreviewSlide = TvCarouselSlideId;

export const parseVenueScreenPreviewSlide = (
  value: string | string[] | undefined,
  debugMode: VenueScreenDebugMode | null,
): VenueScreenPreviewSlide | null => {
  if (!debugMode || !debugMode.startsWith("carousel")) return null;
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toLowerCase();
  return isTvCarouselSlideId(raw) ? raw : null;
};

export const VENUE_SCREEN_DEBUG_MODES: VenueScreenDebugMode[] = [
  "live-trivia",
  "live-trivia-pregame",
  "category-blitz",
  "category-blitz-results",
  "snatchphrase",
  "snatchphrase-solved",
  "snatchphrase-standings",
  "crowd-sourced",
  "crowd-sourced-night",
  "crowd-sourced-games",
  ...CROWD_SOURCED_DEBUG_SCENES.map((scene) => `crowd-sourced-${scene}` as const),
  "category-blitz-waiting",
  "snatchphrase-waiting",
  "idle",
  "pregame-hour",
  "carousel",
  "carousel-weeknight",
  "carousel-empty",
  ...TV_EMPTY_CHANNEL_DEBUG_MODES,
  // The Pick 'Em screen's states (docs/tv-pickem-channel-plan.md Phase 5); add &slide=pick-em to hold the screen.
  ...TV_PICKEM_FRAMES.map((frame) => `carousel-pickem-${frame}` as const),
];

/**
 * Category Blitz on venue displays (docs/fire-tv-app-plan.md R2a, D44): on 2026-12-10, on the TV app and the Silk
 * Display URL alike (D26). The TV only peeks at the game (never drives it), so a TV left on doesn't keep it awake.
 */
export const VENUE_SCREEN_CATEGORY_BLITZ_ENABLED = true;

/**
 * Still reserved (docs/fire-tv-app-plan.md D21, D26, D44): Super Bowl Squares and March Madness stay built but off on
 * every display, and their reads are skipped (selectVenueScreenState / getVenueScreenState), and so are their prizes
 * on the Prizes slide. Reserved phase R2b turns this on, only when Andrew says go.
 * Crowd Sourced shows wherever its own switches allow (docs/crowd-sourced-plan.md Phase 15), with no display switch.
 */
export const VENUE_SCREEN_RESERVED_GAMES_ENABLED = false;

/**
 * The display switches to the Live Trivia pre-game screen this long before the scheduled start: 60 minutes
 * (docs/fire-tv-app-plan.md D13; was 15).
 */
export const LIVE_TRIVIA_PREGAME_LEAD_MS = 60 * 60_000;
/**
 * The pre-game's last stretch, which beats even a Category Blitz round in play (D14). Before it (60 → 15 minutes),
 * a round people are already playing keeps the screen.
 */
export const LIVE_TRIVIA_PREGAME_PRIORITY_MS = 15 * 60_000;
/** Pre-game poll pace; the last {@link PREGAME_FINAL_STRETCH_MS} polls faster so go-live lands on time. */
export const PREGAME_POLL_MS = 10_000;
export const PREGAME_FINAL_STRETCH_MS = 60_000;
export const PREGAME_FINAL_STRETCH_POLL_MS = 2_000;
/**
 * A game's own panel mounts this long into the "We're live" takeover (`TvGoLiveTakeover`, 1.85 s), as it fades away, so
 * the two never animate together (docs/tv-live-game-polish-plan.md Phase 3).
 */
export const GO_LIVE_PANEL_MOUNT_MS = 1_600;
const IDLE_POLL_MS = 20_000;
/**
 * Live Trivia and Category Blitz rounds (docs/tv-live-game-polish-plan.md Phase 4): the TV asks when the screen is due to
 * change, this long after so the server has moved on, and not in between but for a safety poll.
 */
export const CHANGE_POLL_MARGIN_MS = 150;
export const GAME_SAFETY_POLL_MS = 10_000;
/** A safety poll is skipped this close to the change, so its answer can't still be on its way when the change is due. */
const SAFETY_POLL_CLEARANCE_MS = 2_000;
/** Past due, or a screen still missing its question or its answer: ask each second. */
export const OVERDUE_POLL_MS = 1_000;
/** Category Blitz's break and Live Trivia's final standings: nothing says when their scores land. */
const SCORES_POLL_MS = 4_000;
/**
 * Snatchphrase on the TV (docs/snatchphrase-plan.md D16): broadcasts move the board, so a poll is only a safety net while
 * the TV's Realtime channel is up, and the board itself while it isn't (≈ 360 vs 1,800 requests per TV-hour).
 */
export const SNATCHPHRASE_TV_POLL_MS = 10_000;
export const SNATCHPHRASE_TV_FALLBACK_POLL_MS = 2_000;

/**
 * The go-live takeover fires only when a poll sees the display move from a waiting screen
 * (idle or the Live Trivia pre-game) into a live game. Never on the first render, so a reload
 * mid-game stays quiet, and never on idle → pre-game.
 */
export function isGoLiveTransition(
  previous: VenueScreenState["mode"],
  next: VenueScreenState["mode"],
): boolean {
  // `waiting`: a TV set to Category Blitz or Snatchphrase with nothing in play (docs/tv-remote-control-plan.md D18).
  const wasWaiting = previous === "idle" || previous === "live-trivia-pregame" || previous === "waiting";
  return wasWaiting && (next === "live-trivia" || next === "category-blitz" || next === "snatchphrase");
}

export function parseVenueScreenDebugMode(value: unknown): VenueScreenDebugMode | null {
  const mode = String(Array.isArray(value) ? value[0] : value ?? "").trim().toLowerCase();
  return VENUE_SCREEN_DEBUG_MODES.includes(mode as VenueScreenDebugMode)
    ? (mode as VenueScreenDebugMode)
    : null;
}

/**
 * Until a timed game screen is due to change, by the server's own numbers; 0 once it is due. Null on every other screen:
 * nothing says when it will change.
 */
export function getVenueScreenMsToChange(state: VenueScreenState, nowMs: number = state.updatedAt): number | null {
  if (state.mode === "live-trivia" && state.liveTrivia.phase !== "final") {
    return tvMsLeft(state.liveTrivia.secondsRemaining, state.updatedAt, nowMs);
  }
  // No round yet: no time to count from.
  if (state.mode === "category-blitz" && state.categoryBlitz.roundId) {
    return tvMsLeft(state.categoryBlitz.secondsRemaining, state.updatedAt, nowMs);
  }
  return null;
}

/** Right after the change when it is near, else the safety poll. */
const askAtChange = (msToChange: number, safetyPollMs: number): number => {
  if (msToChange <= 0) return OVERDUE_POLL_MS;
  return msToChange < safetyPollMs + SAFETY_POLL_CLEARANCE_MS ? msToChange + CHANGE_POLL_MARGIN_MS : safetyPollMs;
};

/**
 * Screens whose answer is shared between TVs for up to 30 s (the state route's `Cache-Control`), so it can be older than
 * the question: nothing on them is timed.
 */
export const isSharedVenueScreenAnswer = (mode: VenueScreenState["mode"]): boolean =>
  mode === "idle" || mode === "squares" || mode === "bracket" || mode === "waiting";

export function getVenueScreenPollIntervalMs(
  state: VenueScreenState,
  options: { realtimeConnected?: boolean; /** The server's time now (`TvServerClock`); left out, the answer is fresh. */ nowMs?: number } = {},
): number {
  const msToChange = getVenueScreenMsToChange(state, options.nowMs);
  if (state.mode === "live-trivia") {
    const { phase, question, correctAnswer } = state.liveTrivia;
    if (phase === "final" || msToChange === null) return SCORES_POLL_MS;
    // The game's questions can still be on their way in when it starts.
    if ((phase === "question" && !question) || (phase === "reveal" && !correctAnswer)) return OVERDUE_POLL_MS;
    return askAtChange(msToChange, GAME_SAFETY_POLL_MS);
  }
  if (state.mode === "category-blitz") {
    if (msToChange === null) return SCORES_POLL_MS;
    return askAtChange(msToChange, state.categoryBlitz.phase === "round" ? GAME_SAFETY_POLL_MS : SCORES_POLL_MS);
  }
  // The clock counts down on the TV from the game's deadline, so a poll only has to catch the next phase; while the
  // game's channel is up it brings every change, and a poll is a safety net (docs/crowd-sourced-tv-display-plan.md D3).
  if (state.mode === "crowd-sourced") return tvPollMs(state.crowdSourced, options.realtimeConnected === true);
  if (state.mode === "snatchphrase") {
    return options.realtimeConnected ? SNATCHPHRASE_TV_POLL_MS : SNATCHPHRASE_TV_FALLBACK_POLL_MS;
  }
  // Squares re-reads the board server-side at most every 15 s, so polling faster only repeats it.
  if (state.mode === "squares") return 15_000;
  // March Madness results land at most every couple of minutes (the bracket sync's pace).
  if (state.mode === "bracket") return 30_000;
  if (state.mode === "live-trivia-pregame") {
    const msToStart = Date.parse(state.pregame.startsAt) - state.updatedAt;
    return Number.isFinite(msToStart) && msToStart <= PREGAME_FINAL_STRETCH_MS
      ? PREGAME_FINAL_STRETCH_POLL_MS
      : PREGAME_POLL_MS;
  }
  // Idle: wake up exactly when the pre-game hour opens, instead of up to one idle poll late. Only where the pre-game can
  // show: Auto, and the Live Trivia channel's "Next Live Trivia" slide. Every other channel stays put (docs/tv-channels-plan.md C2).
  // A channel with nothing on stays put too.
  if (state.mode === "idle" && !state.idle.emptyChannel && (!state.idle.heldSlide || state.idle.heldSlide === "next")) {
    const msToEdge = Date.parse(state.idle.nextLiveTrivia?.startsAt ?? "") - LIVE_TRIVIA_PREGAME_LEAD_MS - state.updatedAt;
    if (msToEdge > 0 && msToEdge < IDLE_POLL_MS) return Math.max(1_000, msToEdge);
  }
  return IDLE_POLL_MS;
}

/** `msToChange`: until the screen is due to change (`getVenueScreenMsToChange`). It is never slept through. */
export function getVenueScreenRetryDelayMs(failureCount: number, msToChange: number | null = null): number {
  const safeFailures = Math.max(1, Math.floor(Number(failureCount) || 1));
  const backoff = Math.min(15_000, 1_000 * 2 ** Math.min(safeFailures - 1, 4));
  if (msToChange === null) return backoff;
  if (msToChange > 0) return Math.min(backoff, msToChange + CHANGE_POLL_MARGIN_MS);
  // Due now: the first retry is at once.
  return safeFailures === 1 ? CHANGE_POLL_MARGIN_MS : backoff;
}

export function getVenueScreenBurnInTransform(nowMs: number): string {
  const offsets = [
    [0, 0],
    [6, -4],
    [-5, 5],
    [4, 6],
    [-6, -3],
    [3, -6],
    [-4, 2],
    [5, 4],
  ];
  const index = Math.floor(Math.max(0, nowMs) / 300_000) % offsets.length;
  const [x, y] = offsets[index] ?? [0, 0];
  return `translate3d(${x}px, ${y}px, 0)`;
}
