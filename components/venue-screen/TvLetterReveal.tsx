"use client";

import { memo, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AutoScaleToFit } from "@/components/venue-screen/AutoScaleToFit";
import { enterFrom, move } from "@/components/venue-screen/fx/enter";
import { StillGlow } from "@/components/venue-screen/fx/StillGlow";
import { stageScale, useFxAt, useFxMoment } from "@/components/venue-screen/fx/useFx";
import { TvLastSecondsEdge } from "@/components/venue-screen/TvLastSecondsEdge";
import { TV_APP_DOCK_STAGE } from "@/components/venue-screen/TvAppDock";
import { useTvSecondsLeft, type TvCountdown } from "@/components/venue-screen/useTvClock";
import { SCREEN_COLORS, SCREEN_EASE as EASE } from "@/lib/venueScreenBrand";

/* ------------------------------------------------------------------ *
 * <TvLetterReveal />  — Category Blitz, round start.
 *
 * The called letter slams into the middle of the screen, holds, then
 * travels to its resting slot, top right (the corner QR is under it:
 * docs/tv-live-game-polish-plan.md G2), while the category prompts (six per
 * round since 2026-12-06; a round started with twelve still renders) cascade
 * in on the left, big enough to read from across a bar. Keyed on the letter (plus round), so the slam replays
 * exactly once per round and a cold mount behaves like a prop change.
 *
 * Authored via Claude Web UI (Prompt D), integrated into the venue screen.
 * Two changes from the original: (1) recolored from emerald to this
 * codebase's actual Category Blitz brand identity — fuchsia → violet
 * (see lib/venueScreenBrand.ts; the pre-existing venue screen had the same
 * emerald/brand mismatch, corrected in the Phase 2 rebrand). (2) the
 * countdown runs on the display's clock (`useTvSecondsLeft`) inside the timer
 * ring and the edge glow, so a passing second never draws the board again.
 *
 * Kept light for TV sticks (docs/tv-live-game-polish-plan.md Phase 5): only
 * transform and opacity move, the letter lands from 2.4× and never blurs, and
 * in the last 5 s only the number beats.
 * ------------------------------------------------------------------ */

export type TvLetterRevealProps = {
  letter: string;
  categories: string[];
  secondsRemaining: number;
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

/** The letter's landing: appears large at the panel's centre, holds, then travels home. One easing a step. */
const SLAM = {
  seconds: 1.72,
  times: [0, 0.19, 0.52, 1],
  from: 2.4,
  held: 1.9,
};

/* Board geometry, in the canvas's own pixels (2304 wide; the panel under the compact
   header is ~1188 tall). One place so the slam's travel can't drift from the layout. */
export const BOARD = {
  padTop: 24,
  padX: 64,
  padBottom: 28,
  letterTile: 480,
  letterGlyph: 420,
  gap: 56,
  timer: 340,
  timerDigits: 180,
  /** The letter's and clock's column, on the right: as wide as the corner QR under them. */
  column: 2304 - TV_APP_DOCK_STAGE.left - TV_APP_DOCK_STAGE.right,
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
const REST = { x: PANEL_WIDTH - TV_APP_DOCK_STAGE.right - BOARD.column / 2, y: BOARD.padTop + BOARD.letterTile / 2 };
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

  const list = useMemo(() => categories.slice(0, 12), [categories]);
  const crowded = list.length > BOARD.singleColumnMax;
  const fontPx = categoryFontPx(list);

  const CASCADE_AT = reduceMotion ? 0 : SLAM.seconds - 0.28;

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
                initial={{ transform: move({ scale: 0.12 }), opacity: 0 }}
                animate={{ transform: [move({ scale: 0.12 }), move({ scale: 1.15 + i * 0.22 })], opacity: [0.85, 0] }}
                transition={{ duration: 0.9 + i * 0.16, ease: "easeOut", delay: 0.3 + i * 0.07 }}
              />
            ))
          : null}
      </div>

      {/* Last 5 s: the stage edge lights up in the timer's colour. */}
      <TvLastSecondsEdge secondsRemaining={secondsRemaining} updatedAtMs={updatedAtMs} color={urgency(1).main} />

      <AutoScaleToFit
        contentKey={`${revealKey}:${list.join("|")}`}
        className="flex"
        style={{ padding: `${BOARD.padTop}px ${TV_APP_DOCK_STAGE.right}px ${BOARD.padBottom}px ${BOARD.padX}px`, gap: BOARD.gap }}
      >
        {/* ---- Left: the category prompts, one column of six ---- */}
        <ol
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
              {...enterFrom({ x: 60 }, !!reduceMotion)}
              transition={{ duration: 0.46, ease: EASE, delay: CASCADE_AT + i * 0.055 }}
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
        </ol>

        {/* ---- Right: the letter, then the clock, then room for the corner QR ---- */}
        <div
          className="flex shrink-0 flex-col items-center justify-between"
          style={{ width: BOARD.column, paddingBottom: TV_APP_DOCK_STAGE.reach - BOARD.padBottom + 16 }}
        >
          {/* Hero letter. Lives in its resting slot; the slam is a
              transform sequence that starts it at screen centre. */}
          <motion.div
            className="relative shrink-0"
            style={{ width: BOARD.letterTile, height: BOARD.letterTile, zIndex: 40 }}
            initial={reduceMotion ? false : { opacity: 0, transform: move({ ...TRAVEL, scale: SLAM.from }) }}
            animate={
              reduceMotion
                ? { opacity: 1, transform: move() }
                : {
                    opacity: [0, 1, 1, 1],
                    transform: [
                      move({ ...TRAVEL, scale: SLAM.from }),
                      move({ ...TRAVEL, scale: SLAM.held }),
                      move({ ...TRAVEL, scale: SLAM.held }),
                      move(),
                    ],
                  }
            }
            transition={reduceMotion ? { duration: 0 } : { duration: SLAM.seconds, times: SLAM.times, ease: [EASE, EASE, EASE] }}
          >
            <StillGlow color="rgba(217,70,239,0.35)" inset="-130px" />
            <div
              className="relative flex h-full w-full items-center justify-center"
              style={{
                borderRadius: 56,
                background: `linear-gradient(155deg, rgba(217,70,239,0.20), rgba(2,6,23,0.9))`,
                border: `3px solid ${BRAND.deep}`,
              }}
            >
              <span
                style={{
                  fontSize: BOARD.letterGlyph,
                  fontWeight: 900,
                  lineHeight: 1,
                  letterSpacing: "-0.06em",
                  color: "#fdf4ff",
                }}
              >
                {glyph}
              </span>
            </div>
          </motion.div>

          <TimerRing
            secondsRemaining={secondsRemaining}
            updatedAtMs={updatedAtMs}
            totalSeconds={totalSeconds}
            still={!!reduceMotion}
          />
        </div>
      </AutoScaleToFit>
    </div>
  );
}

/* ------------------------------ ring ------------------------------ */

const SEGMENTS = 44;
/** The ring is drawn on a 400 square and sized to `BOARD.timer`. */
const RING_VIEW = 400;
const RING_INNER = 148;
const RING_OUTER = 186;

/** The first `count` of the ring's ticks, clockwise from the top, as one SVG path. */
const ringTicks = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const angle = (-90 + i * (360 / SEGMENTS)) * (Math.PI / 180);
    const at = (r: number) => `${(RING_VIEW / 2 + r * Math.cos(angle)).toFixed(2)} ${(RING_VIEW / 2 + r * Math.sin(angle)).toFixed(2)}`;
    return `M${at(RING_INNER)}L${at(RING_OUTER)}`;
  }).join("");

const ALL_TICKS = ringTicks(SEGMENTS);

/** Every tick, dim, and the lit ones over it. The glow is the lit path drawn wide and faint, never a filter. */
const RingTicks = memo(function RingTicks({ active, color, glow }: { active: number; color: string; glow: string }) {
  const lit = ringTicks(active);
  return (
    <svg className="absolute inset-0 overflow-visible" width={BOARD.timer} height={BOARD.timer} viewBox={`0 0 ${RING_VIEW} ${RING_VIEW}`} strokeLinecap="round">
      <path d={ALL_TICKS} stroke="rgba(148,163,184,0.15)" strokeWidth={13} />
      <path d={lit} stroke={glow} strokeWidth={38} opacity={0.12} />
      <path d={lit} stroke={glow} strokeWidth={25} opacity={0.2} />
      <path d={lit} stroke={color} strokeWidth={13} />
    </svg>
  );
});

function TimerRing({ secondsRemaining, updatedAtMs, totalSeconds, still }: TvCountdown & { totalSeconds?: number; still: boolean }) {
  const shown = useTvSecondsLeft({ secondsRemaining, updatedAtMs });
  // Timer length: explicit prop, else the first value seen. The panel mounts anew with each round.
  const [firstSeen] = useState(Math.ceil(secondsRemaining));
  const active = Math.ceil(Math.min(1, shown / Math.max(totalSeconds ?? firstSeen, shown, 1)) * SEGMENTS);
  const tone = urgency(shown);
  // Last 5 s: the number beats once a second and nothing else moves. Never on 0: the results are on their way in.
  const beats = shown > 0 && shown <= 5 && !still;

  return (
    <motion.div
      className="relative shrink-0"
      style={{ width: BOARD.timer, height: BOARD.timer }}
      {...enterFrom({ scale: 0.85 }, still)}
      transition={{ duration: 0.6, ease: EASE, delay: 0.05 }}
    >
      <StillGlow color={`${tone.glow}33`} inset="51px" />
      <RingTicks active={active} color={tone.main} glow={tone.glow} />
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          key={beats ? shown : "steady"}
          initial={beats ? { opacity: 0.75, transform: "scale(1.2)" } : false}
          animate={{ opacity: 1, transform: "scale(1)" }}
          transition={{ duration: 0.32, ease: EASE }}
          style={{
            fontSize: BOARD.timerDigits,
            fontWeight: 900,
            lineHeight: 1,
            color: tone.main,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {shown}
        </motion.span>
      </div>
    </motion.div>
  );
}
