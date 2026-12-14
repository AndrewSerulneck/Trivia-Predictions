"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useReducedMotionAfterHydration } from "@/components/venue-screen/fx/useReducedMotionAfterHydration";
import { AutoScaleToFit } from "@/components/venue-screen/AutoScaleToFit";
import { OneShotShine } from "@/components/venue-screen/fx/MomentOverlays";
import { pointIn, stageScale, useFxAt, useFxMoment } from "@/components/venue-screen/fx/useFx";
import { TV_APP_DOCK_LOW_REACH_PX } from "@/components/venue-screen/TvAppDock";
import { SCREEN_COLORS, SCREEN_EASE as EASE } from "@/lib/venueScreenBrand";

/* ------------------------------------------------------------------ *
 * <TvBlitzResults />  — Category Blitz, between rounds.
 *
 * Three phases arrive as props, not as internal timers:
 *   scoring  → answers are being tallied, board withheld
 *   results  → board cascades in, ranks settle
 *   next     → countdown takes the stage for the next letter
 *
 * This venue screen's backend only ever emits two of the three
 * (`intermission` and `results` — there's no distinct "tallying" state
 * exposed), so the integration below maps intermission → "next" and never
 * passes "scoring". The component still works unmodified either way; the
 * copy map is the only place phase-specific text lives.
 *
 * Phase 3 of docs/category-blitz-six-categories-tv-plan.md: top 5 only, names and
 * scores at 80 canvas px (the screen is a 2304x1296 canvas scaled to the TV, so
 * ~67 TV px at 1080p), a 220 px countdown, one accent (amber), no small labels.
 *
 * The "Get the app" corner QR sits bottom-right on this screen (docs/fire-tv-app-plan.md D16, R2a), so the board
 * shows the top 4 and ends above it, as the Live Trivia round break caps its list.
 *
 * Authored via Claude Web UI (Prompt E), integrated into the venue screen.
 * Two changes from the original: (1) recolored from emerald to this
 * codebase's actual Category Blitz brand identity — fuchsia → violet — with
 * the author's own suggested tweak applied: 1st place gets an amber
 * "champion marker" accent (matching the Live Trivia round-break podium)
 * since brightness-only hierarchy within one hue doesn't separate well at
 * ten feet; 2nd/3rd stay in the fuchsia/violet family. (2) the countdown is
 * derived PURELY from `nowMs`/`updatedAtMs` props rather than a local
 * `Date.now()` timer, and the late-mount guard uses React's "adjust state
 * during render" pattern rather than a mutated ref — both required by this
 * project's stricter hooks lint (same fix as Prompts A, B, and D).
 * ------------------------------------------------------------------ */

export type BlitzPhase = "scoring" | "results" | "next";

export type BlitzEntry = {
  id: string;
  name: string;
  score: number;
};

export type TvBlitzResultsProps = {
  leaderboard: BlitzEntry[];
  letter: string;
  secondsRemaining: number;
  phase: BlitzPhase;
  /** The parent's ticking clock (VenueScreenClient's `nowMs`). */
  nowMs: number;
  /** Server timestamp the current state (incl. secondsRemaining) was computed at. */
  updatedAtMs: number;
  totalSeconds?: number;
  maxRows?: number;
  /** The round just played; keys the winner-row moment on the results board (plan §4 Phase 5). */
  roundId?: string | number;
};

/** All board geometry, in canvas px (2304x1296 canvas; the panel under the slim header is 2304x1188). */
const RESULTS_PANEL_HEIGHT = 1188;
const RESULTS_PAD_Y = 40;
const RESULTS_ROWS = 4;
const RESULTS_ROW_GAP = 16;
/** Canvas px per 1920×1080 design px (the corner QR is drawn in design px). */
const CANVAS_PER_DESIGN_PX = 2304 / 1920;
/** The rows end this far above the corner QR's top edge. */
const DOCK_MARGIN = 32;
/** The corner QR's top edge, from the panel's top. */
const DOCK_TOP = RESULTS_PANEL_HEIGHT - Math.ceil(TV_APP_DOCK_LOW_REACH_PX * CANVAS_PER_DESIGN_PX);
/** Fixed row height: fewer players keep the full-board size, top-aligned (CR1 F3); the last row ends above the QR. */
const RESULTS_ROW_HEIGHT = Math.floor(
  (DOCK_TOP - DOCK_MARGIN - RESULTS_PAD_Y - (RESULTS_ROWS - 1) * RESULTS_ROW_GAP) / RESULTS_ROWS,
);

export const RESULTS_BOARD = {
  rows: RESULTS_ROWS,
  padding: `${RESULTS_PAD_Y}px 72px`,
  gap: 64,
  rowGap: RESULTS_ROW_GAP,
  rowHeight: RESULTS_ROW_HEIGHT,
  /** Where the last row ends and the corner QR starts, from the panel's top (a test checks the gap). */
  boardBottom: RESULTS_PAD_Y + RESULTS_ROWS * RESULTS_ROW_HEIGHT + (RESULTS_ROWS - 1) * RESULTS_ROW_GAP,
  dockTop: DOCK_TOP,
  leftWidth: 620,
  titlePx: 76,
  digitsPx: 220,
  unitPx: 80,
  rankPx: 88,
  namePx: 80,
  scorePx: 80,
  scoreMinWidth: 260,
} as const;

const BRAND = {
  deep: SCREEN_COLORS.violet600,
  mid: SCREEN_COLORS.fuchsia500,
  light: SCREEN_COLORS.fuchsia400,
  glow: SCREEN_COLORS.fuchsia300,
  amber: SCREEN_COLORS.amber500,
  amberLight: SCREEN_COLORS.amber400,
};

const TEXT = "#f8fafc";

/* Podium accents: 1st gets the amber "champion marker" (matches the Live
   Trivia round-break podium); 2nd/3rd stay within the Blitz fuchsia/violet
   family, which separates better at ten feet than brightness steps of one hue. */
const PODIUM = [
  { accent: BRAND.amberLight, bar: BRAND.amberLight },
  { accent: BRAND.light, bar: BRAND.light },
  { accent: SCREEN_COLORS.violet500, bar: SCREEN_COLORS.violet500 },
];

const PHASE_TITLE: Record<BlitzPhase, string> = {
  scoring: "Tallying answers",
  results: "Round results",
  next: "Next round",
};

export function TvBlitzResults({
  leaderboard,
  letter,
  secondsRemaining,
  phase,
  nowMs,
  updatedAtMs,
  totalSeconds,
  maxRows = RESULTS_BOARD.rows,
  roundId,
}: TvBlitzResultsProps) {
  const reduceMotion = useReducedMotion();
  const hideMotionOnly = useReducedMotionAfterHydration();
  // Winner row shine + a small burst when the results board lands: once per round, only while the room is watching.
  const winMoment = useFxMoment(phase === "results" && roundId != null ? `${roundId}:results` : null);
  const winnerRowRef = useRef<HTMLDivElement>(null);
  useFxAt(winMoment, 800, (fx) => {
    fx.burst({ key: `${roundId}:results:burst`, at: pointIn(winnerRowRef.current, 0.16), size: 320 * stageScale(), coins: 8, sparks: 18, gravity: false, sparkColors: ["#fde68a", "#f0abfc", "#e879f9"] });
  });
  const glyph = (letter ?? "").trim().slice(0, 1).toUpperCase();

  /* Countdown interpolated purely from props (see file header). */
  const elapsedSinceUpdate = Math.max(0, (nowMs - updatedAtMs) / 1000);
  const live = Math.max(0, secondsRemaining - elapsedSinceUpdate);
  const shown = Math.ceil(live - 0.001);
  const clockColor = live <= 10 ? BRAND.amber : TEXT;

  /* Late-mount guard: if we come up partway through the results phase,
     land the board settled instead of re-cascading in front of the room.
     Adjusted during render (React's blessed pattern) rather than a mutated
     ref, per this project's hooks lint. */
  const span = totalSeconds ?? Math.max(1, secondsRemaining);
  const [lateGuard, setLateGuard] = useState(() => ({ phase, late: secondsRemaining < span - 3 }));
  if (lateGuard.phase !== phase) {
    setLateGuard({ phase, late: secondsRemaining < span - 3 });
  }
  const settleImmediately = reduceMotion || lateGuard.late;

  const ranked = useMemo(
    () => [...leaderboard].sort((a, b) => b.score - a.score).slice(0, maxRows),
    [leaderboard, maxRows],
  );

  const showBoard = phase !== "scoring";
  const B = RESULTS_BOARD;

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden" style={{ color: TEXT }}>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(1000px 660px at 10% -8%, rgba(217,70,239,0.15), transparent 60%)," +
            "radial-gradient(900px 640px at 98% 110%, rgba(124,58,237,0.14), transparent 62%)",
        }}
      />
      <div
        className="absolute inset-x-0 top-0"
        style={{ height: 10, background: `linear-gradient(90deg, ${BRAND.deep}, ${BRAND.mid} 60%, ${BRAND.glow})` }}
      />

      <AutoScaleToFit className="relative flex flex-row" style={{ padding: B.padding, gap: B.gap }}>
        {/* ---- Left: phase title and the countdown ---- */}
        <div className="flex shrink-0 flex-col justify-between" style={{ width: B.leftWidth }}>
          <motion.h1
            key={`title-${phase}`}
            style={{ fontSize: B.titlePx, fontWeight: 900, lineHeight: 1.02, letterSpacing: "-0.03em" }}
            initial={reduceMotion ? false : { opacity: 0, y: 26, filter: "blur(12px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.55, ease: EASE }}
          >
            {PHASE_TITLE[phase]}
          </motion.h1>
          <motion.div
            key={`clock-${phase}`}
            className="flex items-baseline"
            style={{ gap: 12 }}
            initial={reduceMotion ? false : { opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0, scale: reduceMotion || phase !== "next" ? 1 : [1, 1.04, 1] }}
            transition={{
              duration: 0.5,
              ease: EASE,
              delay: 0.1,
              scale: reduceMotion || phase !== "next" ? undefined : { duration: 1, repeat: Infinity, ease: "easeInOut" },
            }}
          >
            <span
              style={{
                fontSize: B.digitsPx,
                fontWeight: 900,
                lineHeight: 1.15,
                color: clockColor,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {shown}
            </span>
            <span style={{ fontSize: B.unitPx, fontWeight: 800, lineHeight: 1, color: clockColor }}>s</span>
          </motion.div>
        </div>

        {/* ---- Right: top five ---- */}
        <div className="min-h-0 min-w-0 flex-1">
          <AnimatePresence mode="wait" initial={false}>
            {!showBoard ? (
              <motion.div
                key="scoring"
                className="flex h-full flex-col items-center justify-center"
                style={{ gap: 34 }}
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -20 }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                <div style={{ fontSize: B.namePx, fontWeight: 800, color: TEXT, letterSpacing: "-0.01em" }}>
                  Checking every {glyph} answer
                </div>
                {/* Transient shimmer — only alive during the scoring phase. */}
                <div
                  className="relative overflow-hidden"
                  style={{ width: 900, height: 14, borderRadius: 999, background: "rgba(148,163,184,0.14)" }}
                >
                  {!hideMotionOnly && (
                    <motion.div
                      className="absolute inset-y-0"
                      style={{
                        width: "38%",
                        borderRadius: 999,
                        background: `linear-gradient(90deg, transparent, ${BRAND.light}, transparent)`,
                      }}
                      animate={{ x: ["-40%", "300%"] }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                    />
                  )}
                </div>
              </motion.div>
            ) : (
              /* Keyed on the letter, not the phase: results → next must not
                 re-cascade, but a new round must. */
              <motion.div key={`board-${letter}`} className="flex h-full flex-col overflow-hidden" style={{ gap: B.rowGap }} initial={false}>
                <AnimatePresence initial={false}>
                  {ranked.map((entry, i) => {
                    const podium = i < 3 ? PODIUM[i] : null;

                    return (
                      <motion.div
                        key={entry.id}
                        ref={i === 0 ? winnerRowRef : undefined}
                        layout={!reduceMotion}
                        className={i === 0 ? "relative flex shrink-0 items-center overflow-hidden" : "flex shrink-0 items-center"}
                        style={{
                          height: B.rowHeight,
                          gap: 28,
                          padding: "0 40px",
                          borderRadius: 24,
                          background: "rgba(15,23,42,0.92)",
                          border: `2px solid ${podium ? podium.accent + "66" : "rgba(148,163,184,0.22)"}`,
                          boxShadow: podium ? `inset 8px 0 0 0 ${podium.bar}` : "none",
                        }}
                        initial={settleImmediately ? false : { opacity: 0, x: -70, filter: "blur(8px)" }}
                        animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                        exit={reduceMotion ? undefined : { opacity: 0, x: 50 }}
                        transition={{
                          duration: 0.48,
                          ease: EASE,
                          delay: settleImmediately ? 0 : 0.26 + i * 0.08,
                          layout: { duration: 0.62, ease: EASE },
                        }}
                      >
                        {i === 0 && winMoment ? <OneShotShine delayS={0.7} tint="rgba(253,230,138,0.4)" /> : null}
                        <span
                          style={{
                            width: 80,
                            fontSize: B.rankPx,
                            fontWeight: 900,
                            lineHeight: 1,
                            color: podium ? podium.accent : TEXT,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {i + 1}
                        </span>

                        <span className="min-w-0 flex-1 truncate" style={{ fontSize: B.namePx, fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.01em" }}>
                          {entry.name}
                        </span>

                        <span
                          style={{
                            minWidth: B.scoreMinWidth,
                            textAlign: "right",
                            fontSize: B.scorePx,
                            fontWeight: 900,
                            lineHeight: 1.1,
                            color: podium ? podium.accent : TEXT,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {entry.score.toLocaleString()}
                        </span>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </AutoScaleToFit>
    </div>
  );
}
