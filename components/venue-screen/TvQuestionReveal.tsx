"use client";

import type { CSSProperties } from "react";
import { memo, useCallback, useState } from "react";
import { motion, PresenceContext, useReducedMotion } from "framer-motion";
import { enterFrom } from "@/components/venue-screen/fx/enter";
import { AutoScaleToFit } from "@/components/venue-screen/AutoScaleToFit";
import { LightStreak } from "@/components/venue-screen/fx/MomentOverlays";
import { StillGlow } from "@/components/venue-screen/fx/StillGlow";
import { useFxMoment } from "@/components/venue-screen/fx/useFx";
import { TvLastSecondsEdge } from "@/components/venue-screen/TvLastSecondsEdge";
import { useTvSecondsLeft, type TvCountdown } from "@/components/venue-screen/useTvClock";
import { SCREEN_COLORS, SCREEN_EASE as ease } from "@/lib/venueScreenBrand";
import { questionType } from "@/lib/tvType";
import { TvQuestionMedia } from "@/components/venue-screen/TvQuestionMedia";
import { TV_APP_DOCK_STAGE } from "@/components/venue-screen/TvAppDock";
import type { QuestionMedia } from "@/lib/questionMedia";

/* ------------------------------------------------------------------ *
 * <TvQuestionReveal />
 * 10-foot "follow-along" display for the Live Trivia question view.
 * Driven entirely by props. The parent (VenueScreenClient/LiveTriviaScreen)
 * re-renders on a 3s poll; the reveal animation replays only when the
 * reveal identity (question + round) changes, never on a same-question poll.
 * Authored via Claude Web UI (Prompt A), integrated into the venue screen.
 *
 * Only the ring and the edge glow read the clock (`useTvSecondsLeft`), so a
 * passing second never draws the question again.
 *
 * Kept light for TV sticks (docs/tv-live-game-polish-plan.md Phase 3): the
 * question arrives as one block, and once it has, only the ring's lit part
 * and the number change, once a second.
 * ------------------------------------------------------------------ */

export type TvQuestionRevealProps = {
  question: string;
  category: string;
  roundNumber: number;
  totalRounds: number;
  secondsRemaining: number;
  /** Server timestamp the current state (incl. secondsRemaining) was computed at. */
  updatedAtMs: number;
  /** Stable id for the question. Falls back to the question text. */
  questionId?: string | number;
  /** Full length of the timer. Falls back to the first value seen. */
  totalSeconds?: number;
  /** The game's stable id; with the round it keys the "question appears" light streak (plan §4 Phase 5). */
  gameId?: string;
  /** The question's picture/video, shown beside the text (docs/live-trivia-display-media-and-standings-plan.md). */
  media?: QuestionMedia | null;
};

const GRADIENT = `linear-gradient(90deg, ${SCREEN_COLORS.cyan500} 0%, ${SCREEN_COLORS.blue600} 52%, ${SCREEN_COLORS.violet600} 100%)`;

const SEGMENTS = 48;

/** Timer color ramp. Amber under 10s, red under 5s. */
function urgency(seconds: number) {
  if (seconds <= 5) return { key: "critical", main: "#ef4444", glow: "#fca5a5" };
  if (seconds <= 10) return { key: "warning", main: SCREEN_COLORS.amber500, glow: SCREEN_COLORS.amber400 };
  return { key: "normal", main: SCREEN_COLORS.cyan400, glow: SCREEN_COLORS.cyan500 };
}

export function TvQuestionReveal({
  question,
  category,
  roundNumber,
  totalRounds,
  secondsRemaining,
  updatedAtMs,
  questionId,
  totalSeconds,
  gameId,
  media = null,
}: TvQuestionRevealProps) {
  const reduceMotion = useReducedMotion();
  const still = Boolean(reduceMotion);
  const streak = useFxMoment(gameId ? `${gameId}:${roundNumber}` : null);

  /* Reveal identity. Changing this remounts the animated subtree, so the
     entrance plays exactly once per question and a cold mount behaves
     identically to a prop change. No lifecycle assumptions anywhere. */
  const revealKey = `${questionId ?? question}::${roundNumber}::${media?.url ?? ""}`;

  // A picture that fails to load gives its room back to the text.
  const [failedMedia, setFailedMedia] = useState<string | null>(null);
  const onMediaFailed = useCallback(() => setFailedMedia(media?.url ?? null), [media?.url]);
  const picture = media && failedMedia !== media.url ? media : null;

  // Timer length: explicit prop, else the first value seen for this question. Kept here, not in the ring, which moves
  // if the picture fails.
  const [span, setSpan] = useState(() => ({ key: revealKey, total: Math.ceil(secondsRemaining) }));
  if (span.key !== revealKey) setSpan({ key: revealKey, total: Math.ceil(secondsRemaining) });

  const type = questionType(question.length, Boolean(picture));

  const ring = (size: number) => (
    <CountdownRing
      size={size}
      secondsRemaining={secondsRemaining}
      updatedAtMs={updatedAtMs}
      totalSeconds={totalSeconds ?? span.total}
      still={still}
    />
  );

  const pips = (
    <motion.div
      className="flex items-center"
      style={{ gap: 14 }}
      {...enterFrom({ y: 24 }, still)}
      transition={{ duration: 0.6, ease, delay: 0.5 }}
    >
      {Array.from({ length: totalRounds }).map((_, i) => (
        <span
          key={i}
          style={{
            height: 8,
            width: i + 1 === roundNumber ? 96 : 44,
            borderRadius: 999,
            background:
              i + 1 === roundNumber
                ? GRADIENT
                : i + 1 < roundNumber
                ? "rgba(34,211,238,0.42)"
                : "rgba(148,163,184,0.18)",
          }}
        />
      ))}
    </motion.div>
  );

  return (
    <div
      className="relative h-full min-h-0 w-full overflow-hidden"
      style={{ color: "#f8fafc" }}
    >
      {/* Ambient depth. Static — never animated, so it survives remounts cheaply. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(1100px 620px at 14% -12%, rgba(6,182,212,0.16), transparent 62%)," +
            "radial-gradient(900px 620px at 92% 112%, rgba(124,58,237,0.18), transparent 60%)",
        }}
      />

      {/* Moments: a light streak when the question appears; the stage edge lights up for the last 5 s. */}
      {streak ? <LightStreak color="rgba(103,232,249,0.55)" /> : null}
      <TvLastSecondsEdge secondsRemaining={secondsRemaining} updatedAtMs={updatedAtMs} color={urgency(1).main} />

      {/* Top accent bar */}
      <div className="absolute inset-x-0 top-0" style={{ height: 10, background: GRADIENT }} />

      {/* Two columns with a picture: the words on the left; the ring, the picture and the corner QR on the right. The
          bottom-right corner is the QR's (docs/tv-live-game-polish-plan.md G2), so nothing measured or scaled reaches it. */}
      <div key={revealKey} className="flex h-full w-full">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <AutoScaleToFit
              contentKey={`${category}:${totalRounds}:${picture?.url ?? ""}`}
              className="flex flex-col"
              style={{ padding: picture ? `78px ${MEDIA_GAP}px 64px 96px` : "78px 96px 0" }}
            >
              {/* ---- Header: category chip, round counter, countdown ring ---- */}
              <div className="flex items-start justify-between" style={{ gap: 64 }}>
              <div className="flex flex-col" style={{ gap: 28 }}>
                <motion.div
                  className="inline-flex items-center self-start"
                  style={{
                    gap: 20,
                    padding: "18px 40px 18px 30px",
                    borderRadius: 999,
                    background: "rgba(15,23,42,0.72)",
                    border: "1px solid rgba(34,211,238,0.35)",
                  }}
                  {...enterFrom({ x: -70 }, still)}
                  transition={{ duration: 0.62, ease }}
                >
                  <span style={{ width: 14, height: 14, borderRadius: 999, background: GRADIENT }} />
                  <span
                    style={{
                      fontSize: 34,
                      fontWeight: 800,
                      letterSpacing: "0.22em",
                      textTransform: "uppercase",
                      color: SCREEN_COLORS.cyan300,
                    }}
                  >
                    {category}
                  </span>
                </motion.div>

                <motion.div
                  className="flex items-baseline"
                  style={{ gap: 18 }}
                  {...enterFrom({ x: -50 }, still)}
                  transition={{ duration: 0.62, ease, delay: 0.1 }}
                >
                  <span
                    style={{
                      fontSize: 30,
                      fontWeight: 700,
                      letterSpacing: "0.3em",
                      textTransform: "uppercase",
                      color: "#94a3b8",
                    }}
                  >
                    Round
                  </span>
                  <span style={{ fontSize: 48, fontWeight: 900, lineHeight: 1 }}>{roundNumber}</span>
                  <span style={{ fontSize: 30, fontWeight: 700, color: "#94a3b8" }}>of {totalRounds}</span>
                </motion.div>
              </div>

                {picture ? null : ring(RING_SIZE)}
              </div>

              {/* ---- Question ---- */}
              <div className="mt-6 flex min-h-0 flex-1 items-center">
                <motion.h1
                  className="min-w-0 flex-1"
                  style={{
                    fontSize: type.size,
                    lineHeight: type.leading,
                    fontWeight: 900,
                    letterSpacing: "-0.02em",
                    textWrap: "balance" as CSSProperties["textWrap"],
                  }}
                  {...enterFrom({ y: 34 }, still)}
                  transition={{ duration: 0.6, ease, delay: 0.3 }}
                >
                  {question}
                </motion.h1>
              </div>

              {picture ? pips : null}
            </AutoScaleToFit>
          </div>
          {picture ? null : (
            <div className="flex shrink-0 items-end" style={{ height: TV_APP_DOCK_STAGE.reach, padding: "0 96px 64px" }}>
              {pips}
            </div>
          )}
        </div>
        {picture ? (
          <div
            className="flex shrink-0 flex-col items-center"
            style={{ width: PICTURE.width + TV_APP_DOCK_STAGE.right, paddingTop: 40, paddingRight: TV_APP_DOCK_STAGE.right, gap: 24 }}
          >
            {ring(RING_SIZE_BESIDE_PICTURE)}
            <motion.div
              {...enterFrom({ x: 48 }, still)}
              transition={{ duration: 0.6, ease, delay: 0.22 }}
            >
              <TvQuestionMedia media={picture} width={PICTURE.width} height={PICTURE.height} gap={0} onFailed={onMediaFailed} />
            </motion.div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------ ring ------------------------------ */

const RING_SIZE = 300;
const RING_SIZE_BESIDE_PICTURE = 200;
/** The picture's frame, sized to sit between the ring and the corner QR. */
const PICTURE = { width: 640, height: 480 } as const;
/** Between the words and the picture. */
const MEDIA_GAP = 72;
const RING_OUTER = 132;
const RING_INNER = 108;

/** The first `count` of the ring's ticks, clockwise from the top, as one SVG path. */
const ringTicks = (count: number): string =>
  Array.from({ length: count }, (_, i) => {
    const angle = (-90 + i * (360 / SEGMENTS)) * (Math.PI / 180);
    const at = (r: number) =>
      `${(RING_SIZE / 2 + r * Math.cos(angle)).toFixed(2)} ${(RING_SIZE / 2 + r * Math.sin(angle)).toFixed(2)}`;
    return `M${at(RING_INNER)}L${at(RING_OUTER)}`;
  }).join("");

const ALL_TICKS = ringTicks(SEGMENTS);

/** Two layers: every tick, dim, and the lit ones over it. The glow is the lit path drawn wide and faint, never a filter. */
const RingTicks = memo(function RingTicks({ size, active, color, glow }: { size: number; active: number; color: string; glow: string }) {
  const lit = ringTicks(active);
  return (
    <svg className="absolute inset-0 overflow-visible" width={size} height={size} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} strokeLinecap="round">
      <path d={ALL_TICKS} stroke="rgba(148,163,184,0.15)" strokeWidth={9} />
      <path d={lit} stroke={glow} strokeWidth={30} opacity={0.12} />
      <path d={lit} stroke={glow} strokeWidth={19} opacity={0.2} />
      <path d={lit} stroke={color} strokeWidth={9} />
    </svg>
  );
});

function CountdownRing({
  size,
  secondsRemaining,
  updatedAtMs,
  totalSeconds,
  still,
}: TvCountdown & { size: number; totalSeconds: number; still: boolean }) {
  const shown = useTvSecondsLeft({ secondsRemaining, updatedAtMs });
  const active = Math.ceil(Math.min(1, shown / Math.max(totalSeconds, shown, 1)) * SEGMENTS);
  const scale = size / RING_SIZE;
  const tone = urgency(shown);
  // Last 5 s: the number beats once a second, and nothing else in the ring moves. Reduced motion holds still.
  const beats = tone.key === "critical" && !still && shown > 0;

  return (
    <motion.div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      {...enterFrom({ scale: 0.86 }, still)}
      transition={{ duration: 0.66, ease, delay: 0.06 }}
    >
      <StillGlow color={`${tone.glow}2e`} inset={`${Math.round(44 * scale)}px`} />
      <RingTicks size={size} active={active} color={tone.main} glow={tone.glow} />
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {/* So the seconds beat on a TV opened in the middle of a question too (ScreenTransition's `initial={false}`). */}
        <PresenceContext.Provider value={null}>
          <motion.span
            key={beats ? shown : "steady"}
            initial={beats ? { opacity: 0.75, transform: "scale(1.24)" } : false}
            animate={{ opacity: 1, transform: "scale(1)" }}
            transition={{ duration: 0.32, ease }}
            style={{
              fontSize: Math.round(132 * scale),
              fontWeight: 900,
              lineHeight: 1,
              color: tone.main,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {shown}
          </motion.span>
        </PresenceContext.Provider>
        {/* The small ring has no room for the word inside its ticks. */}
        {size === RING_SIZE ? (
          <span
            style={{
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: "0.34em",
              textTransform: "uppercase",
              color: "#94a3b8",
              marginTop: 6,
            }}
          >
            Seconds
          </span>
        ) : null}
      </div>
    </motion.div>
  );
}
