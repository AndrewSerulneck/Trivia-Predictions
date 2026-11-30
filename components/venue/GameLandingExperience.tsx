"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type TouchEvent,
} from "react";
import { AnimatePresence, motion, type Variants, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { getVenueId } from "@/lib/storage";
import { endCurrentGameSession, startGameSession, type GameAnalyticsType } from "@/lib/analytics";
import { type VenueGameKey, VENUE_GAME_CARD_BY_KEY } from "@/lib/venueGameCards";
import { navigateBackToVenue, runVenueGameReturnTransition } from "@/lib/venueGameTransition";
import { hasResumableSession } from "@/lib/gameResume";
import { forceRecoverDocumentScroll } from "@/lib/scrollLock";
import {
  hasSeenTutorialRecently,
  markTutorialSeen,
  TUTORIAL_SKIP_ATTRIBUTE,
  tutorialSkipScript,
} from "@/lib/gameOnboarding";
import { GameOnboardingCard, GAME_CARD_BG_BY_KEY, GAME_STEP_DOT_ACTIVE } from "@/components/venue/GameIdentityPanel";
import { VenuePresenceBoundary } from "@/components/venue/VenuePresenceBoundary";
import { PageShell } from "@/components/ui/PageShell";

function recoverGamePageScrollState() {
  forceRecoverDocumentScroll();
  if (typeof document === "undefined") return;
  const appRoot = document.getElementById("__next") ?? document.getElementById("root");
  appRoot?.classList.remove("tp-modal-open", "tp-popup-open");

  if (appRoot instanceof HTMLElement) {
    appRoot.style.position = "";
    appRoot.style.height = "";
    appRoot.style.maxHeight = "";
    appRoot.style.overflow = "";
  }
}

const SWIPE_MIN_DISTANCE_PX = 48;
const SWIPE_MAX_VERTICAL_DRIFT_PX = 40;
const ONBOARDING_CARD_TRANSITION = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1] as const,
};
const ONBOARDING_CARD_VARIANTS: Variants = {
  enter: (direction: 1 | -1) => ({
    x: direction > 0 ? "104%" : "-104%",
    opacity: 0.72,
    scale: 0.985,
  }),
  center: {
    x: "0%",
    opacity: 1,
    scale: 1,
  },
  exit: (direction: 1 | -1) => ({
    x: direction > 0 ? "-104%" : "104%",
    opacity: 0.72,
    scale: 0.985,
  }),
};

const subscribeNever = () => () => {};

/**
 * `playHref` plus the page's current query string, so a deep link keeps its
 * parameters when Play (or a tutorial skip) moves on — `/bingo?date=&cardId=`
 * must still open that card on `/bingo/home`.
 */
function withCurrentQuery(href: string): string {
  if (typeof window === "undefined" || href.includes("?")) return href;
  return `${href}${window.location.search}`;
}

function getOnboardingInitialStep(_gameKey: VenueGameKey): number {
  return 0;
}

/** Null: no play session is recorded for this game yet. */
function analyticsGameType(gameKey: VenueGameKey): GameAnalyticsType | null {
  // The database rejects a type it doesn't list; docs/crowd-sourced-plan.md Phase 11 adds this one.
  if (gameKey === "crowd-sourced") return null;
  if (gameKey === "live_trivia") return "live-trivia";
  if (gameKey === "bingo") return "bingo";
  if (gameKey === "fantasy") return "fantasy";
  if (gameKey === "pickem") return "pickem";
  if (gameKey === "nfl-pickem") return "pickem";
  if (gameKey === "category-blitz") return "category-blitz";
  if (gameKey === "squares") return "squares";
  if (gameKey === "bracket") return "bracket";
  return "speed-trivia";
}

export function GameLandingExperience({
  gameKey,
  playLabel = "Play",
  initialPlaying = false,
  autoResume = true,
  playHref,
  showPlayingBackButton = true,
  showShellUserStatus = true,
  showShellAlerts = true,
  playingHidesShellNav = false,
  playingBackgroundClassName,
  playingContainerClassName,
  landingStatus,
  playDisabled = false,
  playDisabledLabel,
  skipLabel,
  renderCardArt,
  children,
}: {
  gameKey: VenueGameKey;
  playLabel?: string;
  initialPlaying?: boolean;
  autoResume?: boolean;
  playHref?: string;
  showPlayingBackButton?: boolean;
  showShellUserStatus?: boolean;
  showShellAlerts?: boolean;
  playingHidesShellNav?: boolean;
  playingBackgroundClassName?: string;
  playingContainerClassName?: string;
  landingStatus?: React.ReactNode;
  playDisabled?: boolean;
  playDisabledLabel?: string;
  /** Shows a button that leaves the cards for the game from any of them but the last, and counts as having seen them. */
  skipLabel?: string;
  /** A card's picture, for a game that keeps its pictures in its own route's code (statement layout). */
  renderCardArt?: (stepIndex: number) => React.ReactNode;
  children: React.ReactNode;
}) {
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  // False on the server and while hydrating, true for a client-side mount
  // (venue home → game). Only a client-side mount can read localStorage in its
  // first render; the server-rendered path relies on `tutorialSkipScript`.
  const isClientMount = useSyncExternalStore(subscribeNever, () => true, () => false);
  // Tutorial cards show at most once every 24 hours (lib/gameOnboarding.ts).
  // Decided in the first render on a client-side mount, so the cards never flash.
  const [skipOnMount] = useState(
    () => isClientMount && !initialPlaying && !playDisabled && hasSeenTutorialRecently(gameKey)
  );
  const [isPlaying, setIsPlaying] = useState(initialPlaying || (skipOnMount && !playHref));
  const [rulesExiting, setRulesExiting] = useState(false);
  // Pending while a game resume is being checked (or a skip is navigating to
  // `playHref`). `autoResume={false}` hosts render the cards straight away.
  const [isResumeCheckPending, setIsResumeCheckPending] = useState(
    !initialPlaying && (autoResume || (skipOnMount && Boolean(playHref)))
  );
  const tutorialWrapperRef = useRef<HTMLDivElement | null>(null);
  const [currentStep, setCurrentStep] = useState(() => getOnboardingInitialStep(gameKey));
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const steps = VENUE_GAME_CARD_BY_KEY[gameKey].steps;
  const totalSteps = steps.length;
  const isLastStep = currentStep === totalSteps - 1;
  const playTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Play and the "seen recently" skip enter the game the same way: both obey
  // `playDisabled` and `playHref`. Only a tap records a showing — a skip never
  // does, or a player who plays every day would never see the cards again.
  const enterGame = useCallback((source: "tap" | "skip") => {
    if (playDisabled) {
      return;
    }
    if (source === "tap") {
      markTutorialSeen(gameKey);
    }
    if (playHref) {
      const target = withCurrentQuery(playHref);
      // A skip replaces, so Back doesn't land on this page and get pushed forward again.
      if (source === "skip") router.replace(target);
      else router.push(target);
      return;
    }
    if (source === "skip") {
      setIsPlaying(true);
      setIsResumeCheckPending(false);
      return;
    }
    forceRecoverDocumentScroll();
    setRulesExiting(true);
    playTimerRef.current = setTimeout(() => {
      playTimerRef.current = null;
      setRulesExiting(false);
      setIsPlaying(true);
    }, 300);
  }, [gameKey, playDisabled, playHref, router]);

  useEffect(() => {
    if (initialPlaying) {
      // Defer to avoid calling setState synchronously inside an effect
      Promise.resolve().then(() => setIsResumeCheckPending(false));
      return;
    }
    if (!playDisabled && hasSeenTutorialRecently(gameKey)) {
      Promise.resolve().then(() => enterGame("skip"));
      return;
    }
    // Showing the cards after all (e.g. Play is locked): undo the pre-paint hide.
    tutorialWrapperRef.current?.removeAttribute(TUTORIAL_SKIP_ATTRIBUTE);
    if (!autoResume) {
      Promise.resolve().then(() => setIsResumeCheckPending(false));
      return;
    }
    let canceled = false;
    void (async () => {
      const canResume = await hasResumableSession(gameKey);
      if (canceled) {
        return;
      }
      if (canResume) {
        // Defer state updates to avoid cascading synchronous renders
        Promise.resolve().then(() => setIsPlaying(true));
      }
      Promise.resolve().then(() => setIsResumeCheckPending(false));
    })();
    return () => {
      canceled = true;
    };
  }, [autoResume, enterGame, gameKey, initialPlaying, playDisabled]);

  useEffect(() => {
    return () => {
      if (playTimerRef.current !== null) {
        clearTimeout(playTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (gameKey !== "pickem" && gameKey !== "nfl-pickem") {
      return;
    }

    const body = document.body;
    const root = document.documentElement;
    body.classList.add("tp-pickem-force-scroll");
    root.classList.add("tp-pickem-force-scroll");

    recoverGamePageScrollState();
    const frame = window.requestAnimationFrame(() => {
      recoverGamePageScrollState();
    });
    const timer = window.setTimeout(() => {
      recoverGamePageScrollState();
    }, 220);
    // Guard against stale popup/modal lock classes that can linger across transitions on mobile.
    const interval = window.setInterval(() => {
      recoverGamePageScrollState();
    }, 1200);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.clearInterval(interval);
      body.classList.remove("tp-pickem-force-scroll");
      root.classList.remove("tp-pickem-force-scroll");
    };
  }, [gameKey]);

  useEffect(() => {
    const type = analyticsGameType(gameKey);
    if (!isPlaying || !type) return;
    startGameSession(type);
    return () => {
      endCurrentGameSession("abandoned");
    };
  }, [gameKey, isPlaying]);

  useEffect(() => {
    if (isPlaying) {
      forceRecoverDocumentScroll();
    }
  }, [isPlaying]);

  const handlePlayClick = useCallback(() => {
    enterGame("tap");
  }, [enterGame]);

  const transitionToStep = useCallback((targetStep: number) => {
    if (targetStep === currentStep) {
      return;
    }
    setSlideDirection(targetStep > currentStep ? 1 : -1);
    setCurrentStep(targetStep);
  }, [currentStep]);

  const goToNextStep = useCallback(() => {
    transitionToStep(Math.min(currentStep + 1, totalSteps - 1));
  }, [currentStep, totalSteps, transitionToStep]);

  const goToPreviousStep = useCallback(() => {
    transitionToStep(Math.max(currentStep - 1, 0));
  }, [currentStep, transitionToStep]);

  const handleTutorialTouchStart = useCallback((event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }, []);

  const handleTutorialTouchEnd = useCallback((event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) {
      return;
    }

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    const absDeltaX = Math.abs(deltaX);
    const absDeltaY = Math.abs(deltaY);

    if (absDeltaX < SWIPE_MIN_DISTANCE_PX || absDeltaY > SWIPE_MAX_VERTICAL_DRIFT_PX || absDeltaY >= absDeltaX) {
      return;
    }

    if (deltaX < 0) {
      goToNextStep();
      return;
    }

    goToPreviousStep();
  }, [goToNextStep, goToPreviousStep]);

  const backToVenue = useCallback(() => {
    endCurrentGameSession("abandoned");
    const venueId = getVenueId()?.trim() ?? "";
    if (venueId) {
      const targetPath = `/venue/${encodeURIComponent(venueId)}`;
      void runVenueGameReturnTransition({
        gameKey,
        navigate: () =>
          navigateBackToVenue({
            venuePath: targetPath,
            gameKey,
            fallbackNavigate: () => {
              router.push(targetPath);
            },
          }),
      });
      return;
    }
    router.push("/");
  }, [gameKey, router]);

  const playingChild =
    showPlayingBackButton && Children.count(children) === 1 && isValidElement(children) && typeof children.type !== "string"
      ? cloneElement(children as ReactElement<{ onBack?: () => void }>, { onBack: backToVenue })
      : children;

  return (
    <div
      data-venue-game-surface
      className="tp-game-page relative z-[70] min-h-[100dvh] w-full overflow-x-hidden"
    >
      <div
        aria-hidden
        className={`pointer-events-none fixed inset-0 z-0 ${playingBackgroundClassName ?? GAME_CARD_BG_BY_KEY[gameKey]}`}
      />
      <div className="relative z-10">
        <PageShell
          title=""
          showPageTitle={false}
          showUserStatus={isPlaying && playingHidesShellNav ? false : showShellUserStatus}
          showAlerts={isPlaying && playingHidesShellNav ? false : showShellAlerts}
          noContainer
          shellClassName={isPlaying ? "!gap-0" : undefined}
          mainClassName={isPlaying ? "pt-0!" : undefined}
        >
          {isPlaying ? (
            <div
              data-venue-game-scroll
              className={`animate-tp-surface-enter relative z-10 flex min-h-[100dvh] flex-col overflow-y-auto touch-pan-y ${playingContainerClassName ?? "px-2 py-2 sm:px-3 sm:py-3"}`}
              style={{ WebkitOverflowScrolling: "touch" }}
            >
            {playingHidesShellNav ? (
              <VenuePresenceBoundary enabled={isPlaying}>{playingChild}</VenuePresenceBoundary>
            ) : (
              <VenuePresenceBoundary enabled={isPlaying}>
                <div className="min-h-0 flex-1 overflow-hidden">{playingChild}</div>
              </VenuePresenceBoundary>
            )}
            </div>
          ) : isResumeCheckPending ? (
            <div className="flex h-full min-h-[60dvh] items-center justify-center px-4">
              {autoResume ? (
                <div className="rounded-ht-lg border border-ht-border-soft bg-ht-elevated px-4 py-3 text-sm font-semibold text-ht-fg-muted">
                  Restoring your active game...
                </div>
              ) : null}
            </div>
          ) : (
            <div
              ref={tutorialWrapperRef}
              suppressHydrationWarning
              className={`mx-auto flex h-full min-h-0 w-full max-w-[28rem] flex-col px-1.5 pb-[max(env(safe-area-inset-bottom,0px),6px)] pt-1.5 data-[tutorial-skip]:invisible sm:px-2 sm:pt-2 ${rulesExiting ? "animate-tp-surface-exit" : ""}`}
            >
              {isClientMount ? null : (
                // Server render only: hides these cards before the first paint when they'll be skipped.
                <script dangerouslySetInnerHTML={{ __html: tutorialSkipScript(gameKey) }} />
              )}
              <div className="flex min-h-0 flex-1 items-center justify-center">
                <div
                  className={`relative overflow-hidden ${gameKey === "pickem" ? "aspect-[3/5.4]" : "aspect-[3/4.9]"}`}
                  style={{
                    width: gameKey === "pickem"
                      ? "min(95vw, 22.5rem, calc((100dvh - 5.75rem) * 0.5556))"
                      : "min(95vw, 22.5rem, calc((100dvh - 5.75rem) * 0.6122449))",
                    touchAction: "pan-y",
                  }}
                  onTouchStart={handleTutorialTouchStart}
                  onTouchEnd={handleTutorialTouchEnd}
                >
                  <AnimatePresence initial={false} custom={slideDirection}>
                    <motion.div
                      key={`${gameKey}-${currentStep}`}
                      custom={slideDirection}
                      variants={ONBOARDING_CARD_VARIANTS}
                      initial={reducedMotion ? false : "enter"}
                      animate={reducedMotion ? { opacity: 1, x: 0, y: 0, scale: 1 } : "center"}
                      exit={reducedMotion ? { opacity: 0 } : "exit"}
                      transition={reducedMotion ? { duration: 0 } : ONBOARDING_CARD_TRANSITION}
                      className="absolute inset-0 h-full w-full"
                    >
                      <GameOnboardingCard
                        gameKey={gameKey}
                        step={steps[currentStep]}
                        stepIndex={currentStep}
                        className="h-full w-full"
                        art={renderCardArt?.(currentStep)}
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
              <div className="flex shrink-0 items-center justify-center gap-2 pt-3">
                {steps.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => transitionToStep(index)}
                    className={`tp-clean-button h-2 rounded-full transition-all duration-200 ${
                      index === currentStep
                        ? `w-6 ${GAME_STEP_DOT_ACTIVE[gameKey]}`
                        : "w-2 bg-white/30"
                    }`}
                    aria-label={`Go to step ${index + 1}`}
                  />
                ))}
              </div>
              {landingStatus ? <div className="shrink-0 pt-3 sm:pt-4">{landingStatus}</div> : null}
              <div className={`grid shrink-0 gap-2 pt-3 sm:pt-4 ${skipLabel && !isLastStep ? "grid-cols-3" : "grid-cols-2"}`}>
                <button
                  type="button"
                  onClick={currentStep > 0 ? goToPreviousStep : backToVenue}
                  className="tp-clean-button inline-flex min-h-[52px] items-center justify-center rounded-full bg-gradient-to-r from-orange-500 to-amber-400 px-3 py-2 text-base font-black text-slate-900"
                >
                  Back
                </button>
                {skipLabel && !isLastStep ? (
                  <button
                    type="button"
                    onClick={handlePlayClick}
                    disabled={rulesExiting || playDisabled}
                    className="tp-clean-button inline-flex min-h-[52px] items-center justify-center rounded-full border border-white/40 bg-slate-950/40 px-3 py-2 text-base font-black text-white disabled:opacity-60"
                  >
                    {skipLabel}
                  </button>
                ) : null}
                {isLastStep ? (
                  <button
                    type="button"
                    onClick={handlePlayClick}
                    disabled={rulesExiting || playDisabled}
                    className="tp-clean-button inline-flex min-h-[52px] items-center justify-center rounded-full bg-blue-700 px-3 py-2 text-base font-black text-white disabled:opacity-60"
                  >
                    {playDisabled && playDisabledLabel ? playDisabledLabel : playLabel}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={goToNextStep}
                    className="tp-clean-button inline-flex min-h-[52px] items-center justify-center rounded-full bg-blue-700 px-3 py-2 text-base font-black text-white"
                  >
                    Next
                  </button>
                )}
              </div>
            </div>
          )}
        </PageShell>
      </div>
    </div>
  );
}
