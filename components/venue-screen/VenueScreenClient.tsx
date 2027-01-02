"use client";

import { motion, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BracketTvScreen } from "@/components/venue-screen/BracketTvScreen";
import { SnatchphraseScreen } from "@/components/venue-screen/SnatchphraseScreen";
import { CategoryBlitzIntermissionScreen } from "@/components/venue-screen/CategoryBlitzIntermissionScreen";
import { CategoryBlitzScreen } from "@/components/venue-screen/CategoryBlitzScreen";
import { IdleVenueScreen } from "@/components/venue-screen/IdleVenueScreen";
import { LiveTriviaIntermissionScreen } from "@/components/venue-screen/LiveTriviaIntermissionScreen";
import { LiveTriviaRevealScreen } from "@/components/venue-screen/LiveTriviaRevealScreen";
import { LiveTriviaScreen } from "@/components/venue-screen/LiveTriviaScreen";
import { BrandStage } from "@/components/venue-screen/fx/BrandStage";
import { FxProvider } from "@/components/venue-screen/fx/FxCanvas";
import { StageTwinkles } from "@/components/venue-screen/fx/StageTwinkles";
import { ShineSweep } from "@/components/venue-screen/fx/ShineSweep";
import { SquaresTvScreen } from "@/components/venue-screen/SquaresTvScreen";
import { ScreenTransition } from "@/components/venue-screen/ScreenTransition";
import { TvAppCorner } from "@/components/venue-screen/TvAppDock";
import { TvGoLiveTakeover, type GameLabel } from "@/components/venue-screen/TvGoLiveTakeover";
import { TvGameWaiting } from "@/components/venue-screen/TvGameWaiting";
import { TvLiveTriviaPregame } from "@/components/venue-screen/TvLiveTriviaPregame";
import { TvChangeVenue } from "@/components/venue-screen/TvChangeVenue";
import { TvGameBarStage, tvGameBarContent, type TvGameOnScreen } from "@/components/venue-screen/TvGameBar";
import { TvMenu, TvMenuHint } from "@/components/venue-screen/TvMenu";
import { TvLogoReveal } from "@/components/venue-screen/TvLogoReveal";
import { TvClockContext, TvOnTheSecond, useTvClock } from "@/components/venue-screen/useTvClock";
import { useTvScreenReady } from "@/components/venue-screen/useTvScreenReady";
import { useSnatchphraseTvChannel } from "@/components/venue-screen/useSnatchphraseTvChannel";
import { useCrowdSourcedTvChannel } from "@/components/venue-screen/useCrowdSourcedTvChannel";
import { useLiveTriviaTvChannel } from "@/components/venue-screen/useLiveTriviaTvChannel";
import { VenueScreenStatus } from "@/components/venue-screen/VenueScreenStatus";
import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import type { SnatchphraseEvent } from "@/lib/snatchphraseLive";
import { teamLabel } from "@/lib/crowdSourced/teamName";
import { nightInPlay, tvScreenKey } from "@/lib/crowdSourced/tv";
import { TEAM_IDS } from "@/lib/crowdSourced/types";
import {
  applyVenueScreenCrowdSourcedMessage,
  crowdSourcedTvMessageAsksAgain,
  mergeCrowdSourcedPoll,
  readCrowdSourcedTvMessage,
  venueScreenCrowdSourcedChannel,
} from "@/lib/venueScreenCrowdSourced";
import { liveTriviaChannelName } from "@/lib/liveTriviaShared";
import { venueScreenCornerQr } from "@/lib/venueScreenQr";
import { tvWholeScreen } from "@/lib/venueScreenCrowdSourcedRound";
import { useTvMenu, type TvMenuGames } from "@/components/venue-screen/useTvMenu";
import { useTvScreenPreload } from "@/components/venue-screen/useTvScreenPreload";
import { browserNightKeepStorage, tvNightKeep } from "@/lib/tvNightKeep";
import { isTvGroupGameView } from "@/lib/tvGroupGames";
import { requestVenueScreenState, venueScreenStateUrl } from "@/lib/tvScreenPreload";
import { createTvServerClock } from "@/lib/tvServerClock";
import { DEFAULT_TV_VIEW, type TvView } from "@/lib/tvView";
import { BRACKET_GAME_NAME, SQUARES_GAME_NAME } from "@/lib/venueGameCards";
import { getVenueScreenTheme, type VenueScreenMode, type VenueScreenTheme } from "@/lib/venueScreenBrand";
import type { VenueScreenState } from "@/lib/venueScreen";
import {
  applyVenueScreenSnatchphraseEvent,
  mergeVenueScreenPoll,
  venueScreenSnatchphraseChannel,
} from "@/lib/venueScreenSnatchphrase";
import { KeepAwakeReadout } from "@/components/venue-screen/KeepAwakeReadout";
import { TvPerfReadout } from "@/components/venue-screen/TvPerfReadout";
import { tvPerfMark } from "@/lib/tvPerf";
import { useKeepScreenAwake } from "@/lib/useKeepScreenAwake";
import {
  GO_LIVE_PANEL_MOUNT_MS,
  getVenueScreenBurnInTransform,
  getVenueScreenMsToChange,
  getVenueScreenPollIntervalMs,
  getVenueScreenRetryDelayMs,
  isGoLiveTransition,
  isSharedVenueScreenAnswer,
  OVERDUE_POLL_MS,
  type VenueScreenDebugMode,
  type VenueScreenPreviewSlide,
} from "@/lib/venueScreenTiming";

// Crowd Sourced brings the crowd's own engine: loaded only by a TV that has a game to show (docs/crowd-sourced-plan.md
// Phase 15), never by the others.
const CrowdSourcedTvScreen = dynamic(() => import("@/components/venue-screen/CrowdSourcedTvScreen"), { ssr: false });

type VenueScreenClientProps = {
  venueId: string;
  initialState: VenueScreenState;
  debugMode?: VenueScreenDebugMode | null;
  /** Pin one idle carousel slide (`?mode=carousel&slide=pick-em`, Try demo). Null = the carousel rotates. */
  previewSlide?: VenueScreenPreviewSlide | null;
  /** Play the logo reveal on open. False for `intro=skip` (the TV app after Reload and the like) and `intro=0`. */
  intro?: boolean;
  /** The dashboard thumbnail (`intro=0`): no intro and never a sound. `intro=skip` is a real display without the intro. */
  thumbnail?: boolean;
  /** Show the keep-awake readout (`?awake=debug`). */
  awakeDebug?: boolean;
  /** Poll the state API. False only for the TV app's Try demo (`/tv-app/demo`), which supplies every state itself. */
  poll?: boolean;
};

const VENUE_SCREEN_FETCH_TIMEOUT_MS = 10_000;

// The venue screen is authored for a fixed TV-like 16:9 canvas. Rather than
// re-flow it responsively for every possible viewport, we render that fixed
// canvas and transform-scale it to fit whatever viewport actually loaded the
// route (a phone, a laptop window, or a true 16:9 TV), letterboxing the extra
// space on black — the same technique the dashboard preview uses (see
// ScaledPreview in app/owner/display/page.tsx). On a 16:9 viewport the fit is
// exact (scale is uniform, no letterboxing); any other aspect ratio centers
// with black bars instead of overflowing/clipping.
//
// 2304×1296 (not 1280×720): the `Tv*` panels are authored in hard-coded
// pixels sized for a larger design space than 1280×720, and `overflow-hidden`
// was silently clipping most of them (see docs/venue-tv-display-content-fit-plan.md
// Phase 0 — worst measured case was 2194×1190, category-blitz round with the
// longest real category names, with the live-trivia answer-reveal text
// entirely below the fold). This is a 16:9 size with ~5–9% headroom over that
// worst case; both dimensions are multiples of 16 for clean scale-factor math
// against common TV resolutions (2304/1920 = 1296/1080 = 1.2).
const VENUE_SCREEN_CANVAS_WIDTH = 2304;
const VENUE_SCREEN_CANVAS_HEIGHT = 1296;

// Measures the live viewport and renders the fixed-size venue-screen canvas
// scaled to fit inside it, centered on a black backdrop. Fit-to-viewport is
// always on (no flag) — a browser viewport always equals the real screen size,
// so scale-to-fit self-adapts: a true 16:9 TV computes a uniform scale with no
// visible change, everything else letterboxes automatically.
function ViewportFitCanvas({ children }: { children: ReactNode }) {
  // `null` until the first client measure. Server render and the first client
  // render both use scale 1 (matching HTML → no hydration mismatch); the effect
  // corrects the scale on mount before paint settles.
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    const update = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    update();
    window.addEventListener("resize", update);
    // Some mobile browsers (notably iOS Safari) fire `orientationchange` without
    // a reliable `resize`, so listen for both to keep the scale in sync when the
    // phone is rotated.
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  const scale = viewport
    ? Math.min(
        viewport.width / VENUE_SCREEN_CANVAS_WIDTH,
        viewport.height / VENUE_SCREEN_CANVAS_HEIGHT,
      )
    : 1;

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black">
      <div
        className="shrink-0 origin-center"
        style={{
          width: VENUE_SCREEN_CANVAS_WIDTH,
          height: VENUE_SCREEN_CANVAS_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** A game is on screen, its breaks and standings included: the header holds still too. */
const gameInPlay = ({ mode }: VenueScreenState): boolean =>
  mode === "live-trivia" || mode === "category-blitz" || mode === "snatchphrase" || mode === "crowd-sourced";

/**
 * The colours behind the screen hold still: behind a game, and behind the idle slides, which mostly cover them. Drifting
 * there cost more than everything on the slide (docs/tv-live-game-polish-plan.md Phase 5).
 */
const stageHolds = (state: VenueScreenState): boolean => state.mode === "idle" || gameInPlay(state);

// `compact` (Category Blitz): the board owns the screen, so the header shrinks to a slim strip. Memoized: only a new
// answer draws it again, never the clock (docs/tv-app-smoothness-plan.md Phase 6).
const VenueTitle = memo(function VenueTitle({
  state,
  theme,
  compact = false,
}: {
  state: VenueScreenState;
  theme: VenueScreenTheme;
  compact?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const { accent, accentSoft } = theme;
  // Nothing in the header moves while a game is on screen (docs/tv-live-game-polish-plan.md Phase 3).
  const still = gameInPlay(state);
  const modeLabel =
    state.mode === "live-trivia" || state.mode === "live-trivia-pregame"
      ? "Live Trivia"
      : state.mode === "category-blitz" || (state.mode === "waiting" && state.waiting.game === "category-blitz")
        ? "Category Blitz"
        : state.mode === "snatchphrase" || state.mode === "waiting"
          ? SNATCHPHRASE_NAME
          : state.mode === "crowd-sourced"
            ? "Crowd Sourced"
            : state.mode === "squares"
              ? SQUARES_GAME_NAME
              : state.mode === "bracket"
                ? BRACKET_GAME_NAME
                : state.mode;
  return (
    <>
      <header className={`flex w-full items-center justify-between gap-8 px-8 lg:px-10 ${compact ? "py-3" : "py-6"}`}>
        <div className="flex min-w-0 items-center gap-6">
          <div className={`relative shrink-0 overflow-hidden rounded-2xl ${compact ? "size-14" : "size-24"}`}>
            <img src="/brand/web/htc-logo-192.webp" alt="" className="size-full object-contain" />
            {still ? null : <ShineSweep periodMs={45_000} delayMs={6_000} />}
          </div>
          <div className="min-w-0">
            <p
              className="bg-clip-text text-xl font-black uppercase tracking-[0.24em] text-transparent lg:text-2xl"
              style={{ backgroundImage: `linear-gradient(90deg, ${accent}, ${accentSoft})` }}
            >
              Hightop Challenge
            </p>
            <h1
              className={`-mx-12 -mb-6 -mt-4 truncate px-12 py-6 font-black leading-none text-white ${compact ? "text-4xl lg:text-4xl" : "text-5xl lg:text-6xl"}`}
              style={{ textShadow: `0 0 44px ${accent}55` }}
            >
              {state.venue.displayName ?? state.venue.name}
            </h1>
          </div>
        </div>
        <div className="relative shrink-0">
          <div
            aria-hidden
            className="absolute -inset-2 rounded-3xl opacity-60"
            style={{ background: `radial-gradient(closest-side, ${accent}66, transparent)` }}
          />
          <div
            className="relative rounded-2xl p-[3px]"
            style={{ backgroundImage: `linear-gradient(135deg, ${accent}, ${accentSoft})` }}
          >
            <div className="rounded-[0.85rem] bg-slate-950/90 px-5 py-3 text-xl font-black uppercase tracking-[0.12em] text-slate-50 lg:text-2xl">
              {modeLabel}
            </div>
          </div>
        </div>
      </header>
      <div aria-hidden className="relative mx-8 h-1 shrink-0 overflow-hidden rounded-full lg:mx-10">
        <div
          className="absolute inset-0 opacity-40"
          style={{ backgroundImage: `linear-gradient(90deg, transparent, ${accent}, ${accentSoft}, transparent)` }}
        />
        {/* Same markup under reduced motion (parked off the left edge) so hydration matches. */}
        {still ? null : (
          <motion.div
            className="absolute inset-y-0 left-0 w-1/6 will-change-transform"
            style={{ backgroundImage: `linear-gradient(90deg, transparent, ${accent}, transparent)`, x: "-100%" }}
            animate={reduceMotion ? undefined : { x: ["-100%", "600%"] }}
            transition={{ duration: 3.2, repeat: Infinity, repeatDelay: 9, ease: "easeInOut" }}
          />
        )}
      </div>
    </>
  );
});

function LiveTriviaPanel({ state }: { state: Extract<VenueScreenState, { mode: "live-trivia" }> }) {
  const phase = state.liveTrivia.phase;
  if (phase === "question") return <LiveTriviaScreen state={state} />;
  if (phase === "reveal") return <LiveTriviaRevealScreen state={state} />;
  return <LiveTriviaIntermissionScreen state={state} />;
}

function CategoryBlitzPanel({ state }: { state: Extract<VenueScreenState, { mode: "category-blitz" }> }) {
  return state.categoryBlitz.phase === "round" ? (
    <CategoryBlitzScreen state={state} />
  ) : (
    <CategoryBlitzIntermissionScreen state={state} />
  );
}

// Identity of the current view for the phase-level cross-fade. Deliberately
// EXCLUDES secondsRemaining so the once-per-second poll tick doesn't retrigger
// the swap — only real phase/round changes do. Finer motion (question word
// reveal, letter slam) is keyed inside each panel on its own identity.
function getScreenTransitionKey(state: VenueScreenState): string {
  if (state.mode === "live-trivia") {
    // The final-standings beat has no roundNumber that distinguishes two
    // back-to-back games (both can end on the same round), so key it on the
    // stable per-game gameId; other phases stay keyed on roundNumber.
    const identity =
      state.liveTrivia.phase === "final" ? state.liveTrivia.gameId : state.liveTrivia.roundNumber ?? "x";
    return `lt:${state.liveTrivia.phase}:${identity}`;
  }
  if (state.mode === "live-trivia-pregame") return `ltp:${state.pregame.gameId}`;
  if (state.mode === "category-blitz") {
    return `cb:${state.categoryBlitz.phase}:${state.categoryBlitz.roundId ?? "x"}`;
  }
  if (state.mode === "crowd-sourced") return tvScreenKey(state.crowdSourced);
  if (state.mode === "snatchphrase") {
    // One cross-fade per puzzle and one into the standings; reveals and the answer card change inside the panel.
    const room = state.snatchphrase;
    return room.phase === "standings" ? `cp:standings:${room.matchId ?? "x"}` : `cp:${room.puzzle?.id ?? "x"}`;
  }
  if (state.mode === "squares") return `sq:${state.squares.phase}`;
  if (state.mode === "bracket") return `br:${state.bracket.key}`;
  if (state.mode === "waiting") return `wait:${state.waiting.game}`;
  return "idle";
}

function modeToGameLabel(mode: VenueScreenState["mode"]): GameLabel | null {
  if (mode === "live-trivia") return "Live Trivia";
  if (mode === "category-blitz") return "Category Blitz";
  if (mode === "snatchphrase") return SNATCHPHRASE_NAME;
  return null;
}

// The screen's colours. Memoized on what they come from, so memoized children see the same object between polls.
function useVenueScreenTheme(state: VenueScreenState): VenueScreenTheme {
  const themeMode: VenueScreenMode =
    state.mode === "live-trivia-pregame" ? "live-trivia" : state.mode === "waiting" ? state.waiting.game : state.mode;
  const primary = state.venue.screenBrandPrimary;
  const secondary = state.venue.screenBrandSecondary;
  return useMemo(() => getVenueScreenTheme(themeMode, { primary, secondary }), [primary, secondary, themeMode]);
}

// The corner QR, over whatever the screens are doing. It reads the clock only for Crowd Sourced's "Run it back?", which
// brings a code of its own, and draws again only when its place changes.
const TvCornerQr = ({ state }: { state: VenueScreenState }) => {
  const place = useTvClock((nowMs) => venueScreenCornerQr(state, nowMs) ?? "none");
  return place === "none" ? null : <TvAppCorner low place={place} />;
};

type ScreenBodyProps = {
  state: VenueScreenState;
  introPlaying: boolean;
  /** The go-live takeover covers the screen: a game's panel waits, so its entrance isn't played where nobody sees it. */
  covered: boolean;
  /** There is a go-live takeover, covering or fading: the game's first panel enters after it. */
  afterTakeover: boolean;
  previewSlide: VenueScreenPreviewSlide | null;
  thumbnail: boolean;
};

// The game screen itself, memoized (docs/tv-app-smoothness-plan.md Phase 6): it re-renders when the state changes, never
// for the TV's menu, the hint or a poll's loading flags. Every prop is a primitive or the polled state object, so nothing
// here changes identity on a menu press. Nor for the clock: a game's countdown reads it alone (`useTvClock`), and the
// screens drawn from the clock as a whole are the ones inside `TvOnTheSecond`.
const ScreenBody = memo(function ScreenBody({ state, introPlaying, covered, afterTakeover, previewSlide, thumbnail }: ScreenBodyProps) {
  const theme = useVenueScreenTheme(state);
  const transitionKey = getScreenTransitionKey(state);
  const showsCornerQr = venueScreenCornerQr(state, 0) !== null;
  // A Crowd Sourced lobby and round are drawn over the whole TV, without the venue header (TV display plan Phase 4).
  const wholeScreen = state.mode === "crowd-sourced" && state.crowdSourced.kind === "game" && tvWholeScreen(state.crowdSourced.view);
  // A new value every 5 minutes, so that is how often it draws this again.
  const burnInTransform = useTvClock(getVenueScreenBurnInTransform);
  const screenTransform =
    state.mode === "idle" ||
    state.mode === "squares" ||
    state.mode === "bracket" ||
    state.mode === "live-trivia-pregame" ||
    state.mode === "waiting" ||
    (state.mode === "live-trivia" && state.liveTrivia.phase === "final")
      ? burnInTransform : "translate3d(0, 0, 0)";
  return (
    <>
      {/* The twinkle canvas sits above the stage, so it stays off every screen with the app QR (never covered), and off
          Crowd Sourced, whose crowd is the stage. */}
      {state.mode === "crowd-sourced" ||
      introPlaying ||
      state.mode === "idle" ||
      state.mode === "live-trivia-pregame" ||
      state.mode === "waiting" ||
      showsCornerQr ? null : (
        <StageTwinkles />
      )}
      <div
        className="flex h-full flex-col will-change-transform"
        style={{ transform: screenTransform }}
      >
        {state.mode !== "idle" && !wholeScreen ? <VenueTitle state={state} theme={theme} compact={state.mode === "category-blitz"} /> : null}
        {covered ? null : state.mode === "live-trivia" ||
        state.mode === "live-trivia-pregame" ||
        state.mode === "category-blitz" ||
        state.mode === "waiting" ? (
          <ScreenTransition transitionKey={transitionKey} enterFirst={afterTakeover} className="flex min-h-0 flex-1 flex-col">
            {state.mode === "live-trivia" ? <LiveTriviaPanel state={state} /> : null}
            {state.mode === "live-trivia-pregame" ? (
              <TvOnTheSecond>{(nowMs) => <TvLiveTriviaPregame state={state} nowMs={nowMs} accent={theme.accent} />}</TvOnTheSecond>
            ) : null}
            {state.mode === "category-blitz" ? <CategoryBlitzPanel state={state} /> : null}
            {state.mode === "waiting" ? <TvGameWaiting state={state} accent={theme.accent} /> : null}
          </ScreenTransition>
        ) : null}
        {state.mode === "crowd-sourced" ? (
          <ScreenTransition transitionKey={transitionKey} enterFirst={afterTakeover} className="flex min-h-0 flex-1 flex-col">
            {/* Never on the dashboard's thumbnail (`intro=0`): only a real display makes sound (D10). */}
            <CrowdSourcedTvScreen state={state} sound={!thumbnail && state.venue.screenSound === true} />
          </ScreenTransition>
        ) : null}
        {state.mode === "snatchphrase" && !covered ? (
          <ScreenTransition transitionKey={transitionKey} enterFirst={afterTakeover} className="flex min-h-0 flex-1 flex-col">
            <SnatchphraseScreen state={state} />
          </ScreenTransition>
        ) : null}
        {state.mode === "squares" ? (
          <ScreenTransition transitionKey={transitionKey} enterFirst={afterTakeover} className="flex min-h-0 flex-1 flex-col">
            <SquaresTvScreen state={state} accent={theme.accent} />
          </ScreenTransition>
        ) : null}
        {state.mode === "bracket" ? (
          <ScreenTransition transitionKey={transitionKey} enterFirst={afterTakeover} className="flex min-h-0 flex-1 flex-col">
            <BracketTvScreen state={state} accent={theme.accent} />
          </ScreenTransition>
        ) : null}
        {state.mode === "idle" ? (
          <TvOnTheSecond>{(nowMs) => <IdleVenueScreen state={state} nowMs={nowMs} previewSlide={previewSlide} />}</TvOnTheSecond>
        ) : null}
      </div>
    </>
  );
});

/**
 * The group's game on screen, or null: for the check in the TV's "Which game?" list, and its team names for the bar once
 * it has finished and left the list. A new team game adds its own here.
 */
const groupGameOnScreen = (state: VenueScreenState): TvGameOnScreen | null => {
  if (state.mode !== "crowd-sourced" || state.crowdSourced.kind !== "game") return null;
  const { gameId, view } = state.crowdSourced;
  return { id: gameId, teams: TEAM_IDS.map((team) => teamLabel(view.teamNames, team)) };
};

// What a pick changes on screen: which group's game, else the transition key, plus the slide an idle screen holds. A pick
// that lands on the same screen (picking Live Trivia while a game is on, or the game already showing) updates in place,
// with no fade and nothing replayed.
function pickSwapKey(state: VenueScreenState): string {
  const gameId = groupGameOnScreen(state)?.id;
  if (gameId) return `game:${gameId}`;
  if (state.mode !== "idle") return getScreenTransitionKey(state);
  const { emptyChannel, heldSlide } = state.idle;
  return emptyChannel ? `idle:empty:${emptyChannel.view}` : `idle:${heldSlide ?? "rotate"}`;
}

/** A picked screen's fade (docs/tv-app-smoothness-plan.md Phase 7): opacity only, both screens overlapping. */
const PICK_FADE_S = 0.25;
/** Drops the old screen even if the fade's end never arrives (a throttled frame loop). */
const PICK_FADE_BACKSTOP_MS = 1_000;

// One screen layer. Every screen is drawn in one of these, always, so the screen on show keeps its instance (and its
// carousel slide, clocks and effects) while a picked one fades in over it. Poll-driven changes happen inside a layer,
// through `ScreenTransition`, as before.
function ScreenLayer({
  phase,
  onFadedOut,
  children,
}: {
  phase: "in" | "out" | "still";
  onFadedOut?: () => void;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      data-testid="tv-screen-layer"
      data-phase={phase}
      className="absolute inset-0 flex flex-col"
      initial={phase === "in" ? { opacity: 0 } : false}
      animate={{ opacity: phase === "out" ? 0 : 1 }}
      transition={{ duration: reduceMotion ? 0 : PICK_FADE_S, ease: "linear" }}
      onAnimationComplete={phase === "out" ? onFadedOut : undefined}
    >
      {children}
    </motion.div>
  );
}

/** What the perf readout calls this screen, behind a key that changes whenever what's on it does. */
const tvPerfScreen = (state: VenueScreenState): [key: string, name: string] => {
  if (state.mode === "live-trivia") {
    const { phase, roundNumber, questionIndex } = state.liveTrivia;
    const name = phase === "intermission" ? "break" : phase;
    return [`${name}:${roundNumber}:${questionIndex}`, name];
  }
  if (state.mode === "category-blitz") {
    const { phase, roundId } = state.categoryBlitz;
    return [`blitz:${phase}:${roundId}`, `blitz ${phase}`];
  }
  return [state.mode, state.mode];
};

/** The only words a failed refresh puts on the TV; the error itself (a parser's, fetch's) is only logged. */
const getRefreshErrorMessage = (error: unknown): string => {
  if (error instanceof DOMException && error.name === "AbortError") {
    return "Refresh timed out. Keeping the last venue screen live.";
  }
  console.error(error);
  return "Unable to refresh venue screen. Keeping the last venue screen live.";
};

export function VenueScreenClient({
  venueId,
  initialState,
  debugMode = null,
  previewSlide = null,
  intro = true,
  thumbnail = false,
  awakeDebug = false,
  poll = true,
}: VenueScreenClientProps) {
  const [state, setState] = useState(initialState);
  // The logo reveal plays over the screen on every open (docs/tv-logo-reveal-plan.md); the poll loop runs underneath.
  // A go-live takeover that lands meanwhile waits for it.
  const [introPlaying, setIntroPlaying] = useState(intro);
  const endIntro = useCallback(() => setIntroPlaying(false), []);
  useKeepScreenAwake();
  useTvScreenReady(true);
  const [clock] = useState(() => createTvServerClock(initialState.updatedAt));
  // The screen menu, inside a TV app that can drive it (never in the Try demo, which has its own arrow keys).
  const gamesRef = useRef<(view: TvView) => TvMenuGames | null>(() => null);
  const tvMenu = useTvMenu({ venueId, enabled: poll, introPlaying, gamesRef });
  const { adoptPickedGame, followGames, pickCount, pickedGameRef } = tvMenu;
  const tvView: TvView | null = tvMenu.available ? tvMenu.view : null;
  // What the poll loop last saw. It restarts when this TV picks another screen, and must not forget these.
  const pollMemory = useRef<{ view: TvView; pickCount: number; state: VenueScreenState; mode: VenueScreenState["mode"] | null }>({
    view: DEFAULT_TV_VIEW,
    pickCount: 0,
    state: initialState,
    mode: initialState.mode,
  });
  // The screen the poll asks for, read by the preload: resting on its own tile asks for nothing.
  const polledView = useRef<TvView>(DEFAULT_TV_VIEW);
  // The menu's focus resting on a screen tile asks for that screen ahead of the press (Phase 7).
  const preloader = useTvScreenPreload({
    enabled: tvMenu.available && poll,
    focusStore: tvMenu.focusStore,
    venueId,
    debugMode,
    shownViewRef: polledView,
  });
  // Screen layers: `gen` is the layer on show; `leaving` the one fading out after a pick.
  const [layers, setLayers] = useState<{ gen: number; leaving: { gen: number; state: VenueScreenState } | null }>({
    gen: 0,
    leaving: null,
  });
  const shownState = useRef(initialState);
  // A group game channel's games, for the menu's list: from the screen on show when the TV is on that channel, else from
  // the preload that ran while the focus rested on its tile. Neither here yet: null, and the pick goes straight there.
  useEffect(() => {
    gamesRef.current = (view) => {
      const { groupGames } =
        (view === polledView.current ? shownState.current : preloader.peek(venueScreenStateUrl({ venueId, debugMode, view }))) ?? {};
      return groupGames ? { groupGames, onScreenId: groupGameOnScreen(shownState.current)?.id ?? null } : null;
    };
  }, [debugMode, preloader, venueId]);
  useEffect(() => {
    shownState.current = state;
    followGames();
  }, [followGames, state]);
  const [error, setError] = useState<string | null>(null);
  const [failureCount, setFailureCount] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Fires the "We're live" takeover exactly when a poll observes a genuine
  // idle → live transition (never on the initial mount/reload — see the
  // detection logic in the polling effect below and the comment atop
  // TvGoLiveTakeover for why that fully replaces the original design's
  // Date.now()-based staleness guard).
  const [liveTakeover, setLiveTakeover] = useState<{ key: number; gameLabel: GameLabel; uncovered?: boolean } | null>(null);
  // The game's panel mounts as the takeover fades. Timed here, not by the takeover: the screen never waits on an effect.
  const takeoverCovers = liveTakeover && !liveTakeover.uncovered && !introPlaying ? liveTakeover.key : null;
  useEffect(() => {
    if (takeoverCovers === null) return undefined;
    const id = window.setTimeout(
      () => setLiveTakeover((current) => (current?.key === takeoverCovers ? { ...current, uncovered: true } : current)),
      GO_LIVE_PANEL_MOUNT_MS,
    );
    return () => window.clearTimeout(id);
  }, [takeoverCovers]);
  // Snatchphrase: listen to the room while it's on screen (never on a fixture or the Try demo). The TV never kicks.
  const onSnatchphraseEvent = useCallback((event: SnatchphraseEvent, payload: unknown) => {
    setState((prev) => applyVenueScreenSnatchphraseEvent(prev, event, payload));
  }, []);
  const snatchphraseConnected = useSnatchphraseTvChannel(
    venueScreenSnatchphraseChannel(state, { poll, debug: debugMode !== null }),
    onSnatchphraseEvent,
  );
  // Crowd Sourced: listen to the game on screen (docs/crowd-sourced-tv-display-plan.md D3). A message that says the game
  // left the TV, or a lobby closed, makes the TV ask again at once.
  const pollNow = useRef<() => void>(() => undefined);
  const onCrowdSourcedMessage = useCallback((payload: unknown) => {
    if (crowdSourcedTvMessageAsksAgain(payload)) pollNow.current();
    const message = readCrowdSourcedTvMessage(payload);
    if (message?.kind === "game") clock.heard(message.serverNowMs);
    setState((prev) => applyVenueScreenCrowdSourcedMessage(prev, payload));
  }, [clock]);
  const crowdSourcedConnected = useCrowdSourcedTvChannel(
    venueScreenCrowdSourcedChannel(state, { poll, debug: debugMode !== null }),
    onCrowdSourcedMessage,
  );

  // A game scheduled, changed or deleted shows at once (docs/tv-live-game-polish-plan.md Phase 8). All three channels share
  // one connection. Not for the dashboard's thumbnail: it isn't a TV.
  const scheduleJustChanged = useLiveTriviaTvChannel(
    poll && !thumbnail && debugMode === null ? liveTriviaChannelName(venueId) : null,
    pollNow,
  );

  // Try demo: the page hands over each state itself; follow it (nothing polls).
  useEffect(() => {
    if (poll) return;
    clock.heard(initialState.updatedAt);
    setState(initialState);
  }, [clock, initialState, poll]);

  useEffect(() => {
    if (!poll) return;
    let active = true;
    let timeoutId: number | null = null;
    let requestTimeoutId: number | null = null;
    let activeController: AbortController | null = null;
    let failures = 0;
    /** `pollNow` was called with a request on its way, whose answer may be from before. */
    let askAgain = false;
    let load: (preloaded?: Promise<VenueScreenState | null> | null) => Promise<void>;
    // `memory.mode` tracks the mode across polls so a genuine idle → live flip can be detected without ever firing on
    // the very first poll of a fresh mount/reload, even if that reload lands mid-game. Nor on the first answer for a
    // newly picked screen: a menu press is not a game starting.
    const memory = pollMemory.current;
    const picked = (tvView ?? DEFAULT_TV_VIEW) !== memory.view || pickCount !== memory.pickCount;
    if (picked) {
      tvPerfMark("pick");
      memory.view = tvView ?? DEFAULT_TV_VIEW;
      memory.pickCount = pickCount;
      polledView.current = memory.view;
      memory.mode = null;
    }
    // Read as each request is made: the server moves the pick on (to a rematch, or to none) without restarting this loop.
    const pickedGame = () => (tvView && isTvGroupGameView(tvView) ? pickedGameRef.current : null);
    const stateUrl = (keepNight = false, fresh = scheduleJustChanged()) =>
      venueScreenStateUrl({ venueId, debugMode, view: tvView, keepNight, game: pickedGame(), fresh });
    // The first answer for a picked screen fades in over the old one; poll answers after it change the screen in place.
    let pickPending = picked;
    // A game night in play on the screen keeps it, even from Live Trivia (D140): the server is told so it looks. The TV
    // remembers it across a reload, the app's restart and a menu pick (CR1.3). A debug fixture never touches the marker.
    // Only Auto asks (docs/tv-channels-plan.md C13): another channel shows no night, so its answer would say the night is
    // over and lose the marker Auto still needs. The Crowd Sourced channel gets a night without asking.
    const nightKeep = debugMode ? null : tvNightKeep(browserNightKeepStorage());
    const onAuto = (tvView ?? DEFAULT_TV_VIEW) === "auto";
    const keepingNight = () =>
      onAuto &&
      ((memory.state.mode === "crowd-sourced" && nightInPlay(memory.state.crowdSourced) !== null) ||
        (nightKeep?.shouldKeep(venueId, Date.now()) ?? false));

    /** Whether the channel of what the last answer put on screen is up: another game's connection never counts for it. */
    const realtimeConnected = () => {
      const options = { poll, debug: debugMode !== null };
      const channel = venueScreenCrowdSourcedChannel(memory.state, options) ?? venueScreenSnatchphraseChannel(memory.state, options);
      return channel !== null && (channel === crowdSourcedConnected.current || channel === snatchphraseConnected.current);
    };

    const schedule = (delayMs: number) => {
      timeoutId = window.setTimeout(() => void load(), delayMs);
    };

    const handleFailure = (message: string) => {
      failures += 1;
      setFailureCount(failures);
      setError(message);
    };

    load = async (preloaded: Promise<VenueScreenState | null> | null = null) => {
      // Seen only on a debug screen: anywhere else it would draw the display twice more for every request.
      if (debugMode) setIsRefreshing(true);
      const controller = new AbortController();
      activeController = controller;
      askAgain = false;
      const askedGame = pickedGame();

      try {
        // A preloaded pick needs no request of its own; a failed preload falls back to one.
        let json = preloaded ? await preloaded : null;
        if (!active) return;
        let askedToKeepNight = false;
        let askedFresh = false;
        let askedAt: number | undefined;
        if (!json) {
          // Timed from here, not from the pick: waiting on the preload never shortens this request.
          requestTimeoutId = window.setTimeout(() => controller.abort(), VENUE_SCREEN_FETCH_TIMEOUT_MS);
          askedToKeepNight = keepingNight();
          askedFresh = scheduleJustChanged();
          askedAt = performance.now();
          json = await requestVenueScreenState(
            stateUrl(askedToKeepNight, askedFresh),
            controller.signal,
          );
        }
        if (!active) return;
        // An answer shared between TVs can be older than the screen: it never takes a change back. A pick's first answer is
        // another screen's, so it is always shown.
        if (!pickPending && !askedFresh && isSharedVenueScreenAnswer(json.mode) && json.updatedAt < memory.state.updatedAt) {
          failures = 0;
          setError(null);
          setFailureCount(0);
          return;
        }
        // A night in play renews the marker. Only an answer to a request that asked to keep it says the night is over:
        // an answer to one that didn't (a preloaded pick) never forgets it.
        const nightShown = json.mode === "crowd-sourced" ? nightInPlay(json.crowdSourced) : null;
        if (nightShown) nightKeep?.remember(venueId, nightShown.nightId, Date.now());
        else if (askedToKeepNight) nightKeep?.forget(venueId);
        // The server decides whether the picked game still counts; the TV keeps what it says (docs/tv-channels-plan.md C14).
        if (json.groupGames && tvView && isTvGroupGameView(tvView)) adoptPickedGame(askedGame, json.groupGames.pickedId);
        // Idle or pre-game → live game. Pre-game → live is the real Live Trivia start.
        const flippedLive = memory.mode !== null && isGoLiveTransition(memory.mode, json.mode);
        memory.mode = json.mode;
        memory.state = json;
        failures = 0;
        if (pickPending) {
          pickPending = false;
          const before = shownState.current;
          if (pickSwapKey(before) === pickSwapKey(json)) tvPerfMark("shown");
          else setLayers((current) => ({ gen: current.gen + 1, leaving: { gen: current.gen, state: before } }));
        }
        // A Snatchphrase reply never takes back a letter a broadcast already showed, nor a Crowd Sourced one a move.
        clock.heard(json.updatedAt, isSharedVenueScreenAnswer(json.mode) ? undefined : askedAt);
        setState((prev) => mergeCrowdSourcedPoll(prev, mergeVenueScreenPoll(prev, json)));
        setError(null);
        setFailureCount(0);
        if (flippedLive) {
          const gameLabel = modeToGameLabel(json.mode);
          if (gameLabel) setLiveTakeover({ key: json.updatedAt, gameLabel });
        }
      } catch (loadError) {
        if (active) handleFailure(getRefreshErrorMessage(loadError));
      } finally {
        if (requestTimeoutId !== null) {
          window.clearTimeout(requestTimeoutId);
          requestTimeoutId = null;
        }
        if (activeController === controller) {
          activeController = null;
        }
        if (active) {
          if (debugMode) setIsRefreshing(false);
          const nowMs = clock.now();
          const nextDelayMs =
            failures > 0
              ? getVenueScreenRetryDelayMs(failures, getVenueScreenMsToChange(memory.state, nowMs))
              : askAgain
                ? 0
                : getVenueScreenPollIntervalMs(memory.state, { realtimeConnected: realtimeConnected(), nowMs });
          schedule(nextDelayMs);
        }
      }
    };

    // Now, or as soon as the request on its way is back.
    pollNow.current = () => {
      if (!active) return;
      if (activeController) {
        askAgain = true;
        return;
      }
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      void load();
    };
    // A new pick is shown from its preload, or asked for at once; otherwise the usual wait. The preload never asks to keep
    // a night, so while keeping one a pick of Auto asks itself rather than flash Live Trivia for a poll.
    if (picked) void load(keepingNight() ? null : preloader.take(stateUrl()));
    else {
      // A page opened mid-game took a while to load, and can't tell how long, so its countdown is behind: ask soon.
      const wait = getVenueScreenPollIntervalMs(memory.state);
      schedule(getVenueScreenMsToChange(memory.state) === null ? wait : Math.min(wait, OVERDUE_POLL_MS));
    }
    return () => {
      active = false;
      pollNow.current = () => undefined;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (requestTimeoutId !== null) window.clearTimeout(requestTimeoutId);
      activeController?.abort();
    };
  }, [
    adoptPickedGame,
    clock,
    crowdSourcedConnected,
    debugMode,
    initialState,
    pickCount,
    pickedGameRef,
    poll,
    preloader,
    scheduleJustChanged,
    snatchphraseConnected,
    tvView,
    venueId,
  ]);

  const leavingGen = layers.leaving?.gen ?? null;
  const endPickFade = useCallback(() => {
    setLayers((current) => (current.leaving ? { ...current, leaving: null } : current));
    tvPerfMark("shown");
  }, []);
  useEffect(() => {
    if (leavingGen === null) return;
    const id = window.setTimeout(endPickFade, PICK_FADE_BACKSTOP_MS);
    return () => window.clearTimeout(id);
  }, [endPickFade, leavingGen]);

  // Readout marks (docs/tv-live-game-polish-plan.md Phase 1): each screen change, and the go-live takeover. Both do
  // nothing with the readout off.
  const [perfKey, perfName] = tvPerfScreen(state);
  useEffect(() => tvPerfMark(perfName, { screen: true }), [perfKey, perfName]);
  const takeoverKey = liveTakeover && !introPlaying ? liveTakeover.key : null;
  useEffect(() => {
    if (takeoverKey !== null) tvPerfMark("golive", { screen: true });
  }, [takeoverKey]);

  const theme = useVenueScreenTheme(state);
  // The menu or Change venue covers the screen: the stage drift and the effects canvas hold still under it.
  const coveredByMenu = tvMenu.menuOpen || tvMenu.changeVenueOpen;
  // The bar over groups' games (docs/tv-channels-plan.md Phase 7): a moment for each pick a person makes, once the
  // channel's games are known. A poll, a rematch and a reload make none. Nor does leaving the channel, while the old
  // game is still on screen.
  const barMoment =
    pickCount > 0 && tvView && isTvGroupGameView(tvView) && state.groupGames ? `tv-game-bar:${pickCount}` : null;
  const barContent = tvGameBarContent(state.groupGames, tvMenu.askedGameId, groupGameOnScreen(state));

  return (
    <TvClockContext.Provider value={clock}>
    <FxProvider armed={!introPlaying} paused={coveredByMenu}>
      <ViewportFitCanvas>
        {/* Sizing is relative to the fixed canvas above (h-full/w-full), not the
            raw viewport — ViewportFitCanvas handles fitting the canvas to the
            actual device. The `min-h-0` further down the flex chain is load
            bearing: without it a flex item's default `min-height: auto` lets the
            column grow past the canvas instead of overflowing, which is what
            AutoScaleToFit needs to see. */}
        <main className="h-full w-full overflow-hidden bg-slate-950 text-white">
          <div className="relative flex h-full flex-col" style={{ background: theme.stageGradient }}>
            <BrandStage ambientA={theme.ambientA} ambientB={theme.ambientB} paused={coveredByMenu || stageHolds(state)} />
            {/* The screens shrink together to make room for the bar over groups' games. */}
            <TvGameBarStage moment={barMoment} content={barContent}>
              {/* One keyed list, so the screen on show keeps its instance when a picked one fades in after it. */}
              {[
                ...(layers.leaving ? [{ gen: layers.leaving.gen, state: layers.leaving.state, phase: "out" as const }] : []),
                { gen: layers.gen, state, phase: layers.leaving ? ("in" as const) : ("still" as const) },
              ].map((layer) => (
                <ScreenLayer key={layer.gen} phase={layer.phase} onFadedOut={endPickFade}>
                  <ScreenBody
                    state={layer.state}
                    introPlaying={introPlaying}
                    covered={liveTakeover !== null && !liveTakeover.uncovered}
                    afterTakeover={liveTakeover !== null}
                    previewSlide={previewSlide}
                    thumbnail={thumbnail}
                  />
                </ScreenLayer>
              ))}
            </TvGameBarStage>
            <TvCornerQr state={state} />
            {tvMenu.showHint && !tvMenu.menuOpen ? <TvMenuHint /> : null}
            {tvMenu.menuOpen ? (
              <TvMenu
                venueName={state.venue.displayName ?? state.venue.name}
                view={tvMenu.view}
                focusStore={tvMenu.focusStore}
                onSelect={tvMenu.select}
                onSelectGame={tvMenu.selectGame}
              />
            ) : null}
            {tvMenu.changeVenueOpen ? (
              <TvChangeVenue controlsRef={tvMenu.changeVenueRef} onClose={tvMenu.closeChangeVenue} />
            ) : null}
            {liveTakeover && !introPlaying ? (
              <TvGoLiveTakeover
                key={liveTakeover.key}
                momentKey={liveTakeover.key}
                gameLabel={liveTakeover.gameLabel}
                venueName={state.venue.displayName ?? state.venue.name}
                onComplete={() => setLiveTakeover(null)}
              />
            ) : null}
            {error || debugMode ? (
              <TvOnTheSecond>
                {(nowMs) => (
                  <VenueScreenStatus
                    updatedAt={state.updatedAt}
                    nowMs={nowMs}
                    error={error}
                    failureCount={failureCount}
                    isRefreshing={isRefreshing}
                    debugMode={debugMode}
                  />
                )}
              </TvOnTheSecond>
            ) : null}
            {error ? (
              <div className="fixed bottom-5 right-5 z-30 max-w-[min(42rem,calc(100vw-2.5rem))] rounded-lg border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-lg font-bold text-amber-100">
                {error}
              </div>
            ) : null}
          </div>
        </main>
      </ViewportFitCanvas>
      {/* Outside the scaled canvas: a fixed element inside a transformed parent isn't viewport-fixed. */}
      {introPlaying ? <TvLogoReveal onDone={endIntro} /> : null}
      {awakeDebug ? <KeepAwakeReadout /> : null}
      <TvPerfReadout />
    </FxProvider>
    </TvClockContext.Provider>
  );
}
