"use client";

import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AutoScaleToFit } from "@/components/venue-screen/AutoScaleToFit";
import { EdgeGlow } from "@/components/venue-screen/fx/MomentOverlays";
import { stageScale, useFxAt, useFxMoment } from "@/components/venue-screen/fx/useFx";
import { SCREEN_COLORS, SCREEN_EASE as EASE } from "@/lib/venueScreenBrand";

/* ------------------------------------------------------------------ *
 * <TvLetterReveal />  — Category Blitz, round start.
 *
 * The called letter slams into the middle of the screen, holds, then
 * travels to its resting slot while the category prompts (six per round
 * since 2026-12-06; a round started with twelve still renders) cascade in
 * beside it, big enough to read from across a bar. Keyed on the letter (plus round), so the slam replays
 * exactly once per round and a cold mount behaves like a prop change.
 *
 * Authored via Claude Web UI (Prompt D), integrated into the venue screen.
 * Two changes from the original: (1) recolored from emerald to this
 * codebase's actual Category Blitz brand identity — fuchsia → violet
 * (see lib/venueScreenBrand.ts; the pre-existing venue screen had the same
 * emerald/brand mismatch, corrected in the Phase 2 rebrand). (2) the
 * countdown is derived PURELY from `nowMs`/`updatedAtMs` props rather than
 * a local `Date.now()` timer, and the "first seen total" is tracked via
 * React's "adjust state during render" pattern rather than a mutated ref —
 * both required by this project's stricter hooks lint (same fix as Prompts
 * A and B).
 * ------------------------------------------------------------------ */

export type TvLetterRevealProps = {
  letter: string;
  categories: string[];
  secondsRemaining: number;
  /** The parent's ticking clock (VenueScreenClient's `nowMs`). */
  nowMs: number;
  /** Server timestamp the current state (incl. secondsRemaining) was computed at. */
  updatedAtMs: number;
  /** Distinguishes rounds that reuse the same letter. */
  roundId?: string | number;
  totalSeconds?: number;
};

const BRAND = {
  canvas: SCREEN_COLORS.canvas,
  deep: SCREEN_COLORS.violet600,
  mid: SCREEN_COLORS.fuchsia500,
  light: SCREEN_COLORS.fuchsia400,
  glow: SCREEN_COLORS.fuchsia300,
  amber: SCREEN_COLORS.amber500,
  amberLight: SCREEN_COLORS.amber400,
};

const SEGMENTS = 44;

/* Board geometry, in the canvas's own pixels (2304 wide; the panel under the compact
   header is ~1188 tall). One place so the slam's travel can't drift from the layout. */
export const BOARD = {
  padTop: 24,
  padX: 64,
  padBottom: 28,
  letterTile: 580,
  letterGlyph: 440,
  gap: 56,
  timer: 400,
  timerDigits: 200,
  /** Category text, canvas px. The smallest the plan allows is 80 (≈ 67 TV px at 1080p). */
  categoryPx: { short: 88, long: 80, crowded: 48 },
  /** Up to this many characters a name stays on one line at the larger size. */
  shortNameChars: 28,
  /** A round with more rows than this (one started before 2026-12-06) goes into two columns. */
  singleColumnMax: 6,
};

/* The letter's resting centre and the panel centre, so the slam can be expressed as a transform
   on the element that already lives in its final position — no portals, no measuring, no layout
   thrash on a set-top box. Update PANEL_HEIGHT if the compact header's height changes. */
const PANEL_WIDTH = 2304;
const PANEL_HEIGHT = 1188;
const REST = { x: BOARD.padX + BOARD.letterTile / 2, y: BOARD.padTop + BOARD.letterTile / 2 };
const CENTER = { x: PANEL_WIDTH / 2, y: PANEL_HEIGHT / 2 };
const TRAVEL = { x: CENTER.x - REST.x, y: CENTER.y - REST.y };

/** Category text size: bigger when every name fits one line, never below 80 for a six-category round. */
export function categoryFontPx(categories: readonly string[]): number {
  if (categories.length > BOARD.singleColumnMax) return BOARD.categoryPx.crowded;
  const longest = categories.reduce((max, c) => Math.max(max, c.length), 0);
  return longest <= BOARD.shortNameChars ? BOARD.categoryPx.short : BOARD.categoryPx.long;
}

/** One accent: the last 10 s turn amber. */
function urgency(seconds: number) {
  if (seconds <= 10) return { main: BRAND.amber, glow: BRAND.amberLight };
  return { main: BRAND.light, glow: BRAND.mid };
}

export function TvLetterReveal({
  letter,
  categories,
  secondsRemaining,
  nowMs,
  updatedAtMs,
  roundId,
  totalSeconds,
}: TvLetterRevealProps) {
  const reduceMotion = useReducedMotion();

  const revealKey = `${roundId ?? ""}::${letter}`;
  // The slam moment (rings + sparks at the slam frame): once per round, only while the room is watching.
  const slam = useFxMoment(roundId != null ? String(roundId) : null);
  const impactRef = useRef<HTMLDivElement>(null);
  useFxAt(slam, 320, (fx) => {
    fx.burst({ key: `${roundId}:burst`, at: impactRef.current, size: 520 * stageScale(), coins: 0, sparks: 34, sparkColors: ["#f0abfc", "#e879f9", "#c4b5fd", "#fdf4ff"] });
  });
  const glyph = (letter ?? "").trim().slice(0, 1).toUpperCase();

  /* Countdown interpolated purely from props (see file header). */
  const elapsedSinceUpdate = Math.max(0, (nowMs - updatedAtMs) / 1000);
  const live = Math.max(0, secondsRemaining - elapsedSinceUpdate);
  const shown = Math.ceil(live - 0.001);
  const tone = urgency(live);

  /* Timer length: explicit prop, else the first value seen for this reveal.
     Adjusted during render (React's blessed pattern) rather than a mutated
     ref, per this project's hooks lint. */
  const [span, setSpan] = useState(() => ({
    key: revealKey,
    total: totalSeconds ?? Math.max(1, secondsRemaining),
  }));
  if (span.key !== revealKey) {
    setSpan({ key: revealKey, total: totalSeconds ?? Math.max(1, secondsRemaining) });
  }
  const total = Math.max(totalSeconds ?? span.total, live, 1);
  const active = Math.ceil(Math.min(1, live / total) * SEGMENTS);

  const list = useMemo(() => categories.slice(0, 12), [categories]);
  const crowded = list.length > BOARD.singleColumnMax;
  const fontPx = categoryFontPx(list);

  const SLAM = 1.72; // full duration of the hero move
  const CASCADE_AT = reduceMotion ? 0 : SLAM - 0.28;

  return (
    <div key={revealKey} className="relative h-full min-h-0 w-full overflow-hidden" style={{ color: "#f8fafc" }}>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(1100px 700px at 20% 60%, rgba(217,70,239,0.16), transparent 62%)," +
            "radial-gradient(900px 600px at 100% 0%, rgba(124,58,237,0.12), transparent 60%)",
        }}
      />
      <div
        className="absolute inset-x-0 top-0"
        style={{ height: 10, background: `linear-gradient(90deg, ${BRAND.deep}, ${BRAND.mid} 60%, ${BRAND.glow})` }}
      />

      {/* ---- Impact: shockwave rings at screen centre on the slam (sparks come from the fx canvas) ---- */}
      <div ref={impactRef} className="pointer-events-none absolute" style={{ left: CENTER.x, top: CENTER.y, width: 0, height: 0, zIndex: 30 }}>
        {slam && !reduceMotion
          ? [0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="absolute"
                style={{
                  left: -420,
                  top: -420,
                  width: 840,
                  height: 840,
                  borderRadius: 999,
                  border: `${6 - i}px solid ${BRAND.light}`,
                }}
                initial={{ scale: 0.12, opacity: 0 }}
                animate={{ scale: [0.12, 1.15 + i * 0.22], opacity: [0.85, 0] }}
                transition={{ duration: 0.9 + i * 0.16, ease: "easeOut", delay: 0.3 + i * 0.07 }}
              />
            ))
          : null}
      </div>

      {/* Last 5 s: the stage edge breathes in the timer's colour. */}
      {live > 0 && live <= 5 ? <EdgeGlow color={tone.main} /> : null}

      <AutoScaleToFit
        className="relative flex"
        style={{ padding: `${BOARD.padTop}px ${BOARD.padX}px ${BOARD.padBottom}px`, gap: BOARD.gap }}
      >
        {/* ---- Left: the letter, then the clock ---- */}
        <div className="flex shrink-0 flex-col items-center justify-between" style={{ width: BOARD.letterTile }}>
          {/* Hero letter. Lives in its resting slot; the slam is a
              transform sequence that starts it at screen centre. */}
          <motion.div
            className="relative shrink-0"
            style={{ width: BOARD.letterTile, height: BOARD.letterTile, zIndex: 40 }}
            initial={reduceMotion ? false : { x: TRAVEL.x, y: TRAVEL.y, scale: 6.5, opacity: 0, filter: "blur(24px)" }}
            animate={{
              x: [TRAVEL.x, TRAVEL.x, TRAVEL.x, 0],
              y: [TRAVEL.y, TRAVEL.y, TRAVEL.y, 0],
              scale: [6.5, 3.9, 3.9, 1],
              opacity: [0, 1, 1, 1],
              filter: ["blur(24px)", "blur(0px)", "blur(0px)", "blur(0px)"],
            }}
            transition={reduceMotion ? { duration: 0 } : { duration: SLAM, times: [0, 0.19, 0.52, 1], ease: EASE }}
          >
            <div
              className="flex h-full w-full items-center justify-center"
              style={{
                borderRadius: 56,
                background: `linear-gradient(155deg, rgba(217,70,239,0.20), rgba(2,6,23,0.9))`,
                border: `3px solid ${BRAND.deep}`,
                boxShadow: `0 0 120px rgba(217,70,239,0.35), inset 0 0 90px rgba(124,58,237,0.16)`,
              }}
            >
              <span
                style={{
                  fontSize: BOARD.letterGlyph,
                  fontWeight: 900,
                  lineHeight: 1,
                  letterSpacing: "-0.06em",
                  color: "#fdf4ff",
                  textShadow: `0 0 70px ${BRAND.glow}88`,
                }}
              >
                {glyph}
              </span>
            </div>
          </motion.div>

          <TimerRing active={active} shown={shown} tone={tone} reduceMotion={!!reduceMotion} revealKey={revealKey} />
        </div>

        {/* ---- Right: the category prompts, one column of six ---- */}
        <motion.ol
          className="grid min-w-0 flex-1"
          // minmax(0, 1fr) rather than 1fr: a bare `1fr` track floors at the
          // item's MIN-CONTENT width, so one long category name used to push
          // the whole grid past the canvas (the originally reported clipping
          // — see docs/venue-tv-display-content-fit-plan.md Phase 0). With the
          // floor removed the cell can shrink and the name wraps instead.
          // Columns only: ROWS floor at min-content so a wrapped row grows the
          // grid and AutoScaleToFit shrinks the board, not overlaps (CR1 F2).
          style={{
            gridTemplateColumns: crowded ? "minmax(0, 1fr) minmax(0, 1fr)" : "minmax(0, 1fr)",
            gridTemplateRows: `repeat(${crowded ? Math.ceil(list.length / 2) : Math.max(list.length, 1)}, minmax(min-content, 1fr))`,
            gridAutoFlow: crowded ? "column" : "row",
            gap: crowded ? 14 : 12,
            listStyle: "none",
            margin: 0,
            padding: 0,
          }}
          initial={reduceMotion ? false : "hidden"}
          animate={reduceMotion ? undefined : "show"}
          variants={{ hidden: {}, show: { transition: { delayChildren: CASCADE_AT, staggerChildren: 0.055 } } }}
        >
          {list.map((c, i) => (
            <motion.li
              key={`${i}-${c}`}
              className="flex items-center"
              style={{
                gap: 32,
                padding: crowded ? "10px 26px" : "6px 40px",
                borderRadius: 24,
                // Opaque dark card, near-white text: no tinted text on a tinted card.
                background: "rgba(2,6,23,0.88)",
                border: "2px solid rgba(240,171,252,0.22)",
                boxShadow: `inset 8px 0 0 0 ${BRAND.mid}`,
              }}
              variants={
                reduceMotion
                  ? undefined
                  : {
                      hidden: { opacity: 0, x: 60, filter: "blur(8px)" },
                      show: { opacity: 1, x: 0, filter: "blur(0px)", transition: { duration: 0.46, ease: EASE } },
                    }
              }
            >
              <span
                style={{
                  fontSize: Math.round(fontPx * 0.72),
                  fontWeight: 900,
                  color: BRAND.light,
                  fontVariantNumeric: "tabular-nums",
                  minWidth: Math.round(fontPx * 0.72),
                  textAlign: "center",
                }}
              >
                {i + 1}
              </span>
              <span
                style={{
                  fontSize: fontPx,
                  fontWeight: 800,
                  letterSpacing: "-0.015em",
                  lineHeight: 1.05,
                  color: "#ffffff",
                  // Wrap long names (and break a single unbroken monster word)
                  // instead of truncating them — a category the players can't
                  // read is worse than a two-line row, and the extra height is
                  // absorbed by AutoScaleToFit.
                  overflowWrap: "anywhere",
                }}
              >
                {c}
              </span>
            </motion.li>
          ))}
        </motion.ol>
      </AutoScaleToFit>
    </div>
  );
}

/* ------------------------------ ring ------------------------------ */

function TimerRing({
  active,
  shown,
  tone,
  reduceMotion,
  revealKey,
}: {
  active: number;
  shown: number;
  tone: { main: string; glow: string };
  reduceMotion: boolean;
  revealKey: string;
}) {
  const size = BOARD.timer;
  const c = size / 2;
  const rInner = 148;
  const rOuter = 186;
  // Last 5 s: the ring beats like a pulse (transform only; reduced motion holds still).
  const critical = shown > 0 && shown <= 5 && !reduceMotion;

  return (
    <motion.div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6, ease: EASE, delay: 0.05 }}
    >
      <motion.div
        className="absolute inset-0"
        animate={critical ? { scale: [1, 1.06, 1, 1.035, 1] } : { scale: 1 }}
        transition={critical ? { duration: 1, repeat: Infinity, ease: "easeOut", times: [0, 0.12, 0.3, 0.42, 1] } : { duration: 0.2 }}
      >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {Array.from({ length: SEGMENTS }).map((_, i) => {
          const a = (-90 + i * (360 / SEGMENTS)) * (Math.PI / 180);
          const on = i < active;
          return (
            <line
              key={i}
              x1={c + rInner * Math.cos(a)}
              y1={c + rInner * Math.sin(a)}
              x2={c + rOuter * Math.cos(a)}
              y2={c + rOuter * Math.sin(a)}
              stroke={on ? tone.main : "rgba(148,163,184,0.15)"}
              strokeWidth={13}
              strokeLinecap="round"
              style={{
                filter: on ? `drop-shadow(0 0 12px ${tone.glow})` : "none",
                transition: reduceMotion ? "none" : "stroke 320ms linear",
              }}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          key={reduceMotion ? "static" : `${revealKey}-${shown}`}
          initial={reduceMotion ? false : { scale: 1.12, opacity: 0.75 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, ease: EASE }}
          style={{
            fontSize: BOARD.timerDigits,
            fontWeight: 900,
            lineHeight: 1,
            color: tone.main,
            fontVariantNumeric: "tabular-nums",
            textShadow: `0 0 40px ${tone.glow}55`,
          }}
        >
          {shown}
        </motion.span>
      </div>
      </motion.div>
    </motion.div>
  );
}
