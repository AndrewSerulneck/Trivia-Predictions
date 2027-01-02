"use client";

import { useCallback, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useReducedMotionAfterHydration } from "@/components/venue-screen/fx/useReducedMotionAfterHydration";
import { AutoScaleToFit } from "@/components/venue-screen/AutoScaleToFit";
import { enterFrom, move } from "@/components/venue-screen/fx/enter";
import { OneShotShine } from "@/components/venue-screen/fx/MomentOverlays";
import { StillGlow } from "@/components/venue-screen/fx/StillGlow";
import { stageScale, useFxAt, useFxMoment } from "@/components/venue-screen/fx/useFx";
import { SCREEN_COLORS, SCREEN_EASE as EASE } from "@/lib/venueScreenBrand";
import { questionType } from "@/lib/tvType";
import { TvQuestionMedia } from "@/components/venue-screen/TvQuestionMedia";
import { TV_APP_DOCK_STAGE } from "@/components/venue-screen/TvAppDock";
import { useTvSecondsLeft, type TvCountdown } from "@/components/venue-screen/useTvClock";
import type { QuestionMedia } from "@/lib/questionMedia";

/* ------------------------------------------------------------------ *
 * <TvAnswerReveal />  — the reveal beat.
 *
 * NOT YET WIRED IN. Built and previewable, but there is nowhere to mount
 * it: `lib/venueScreen.ts` doesn't yet expose a reveal phase, a gated
 * `correctAnswer`, or a hold-duration field for the Live Trivia TV state.
 * Per the scoping note on this prompt, that backend change — and its
 * security-relevant piece (the answer must only ship once answers are
 * locked, or anyone with devtools open on the venue TV sees it early) — is
 * deliberate follow-up work, not a side effect of this UI task.
 *
 * Sits between the question reveal (TvQuestionReveal / Prompt A) and the
 * round-break leaderboard (TvRoundBreak / Prompt B). The question demotes
 * in place, then the answer lands. Keyed on the question, so repeated polls
 * of the same reveal render statically and a new question replays the beat.
 *
 * Continuity note: the demotion is a transform on the question at the SAME
 * type scale <TvQuestionReveal> uses — both now import `questionType` from
 * `lib/tvType.ts` (extracted per the author's own flagged drift risk,
 * rather than kept as a verbatim copy) so the two can't drift apart.
 *
 * Authored via Claude Web UI (Prompt I). Purity fix applied for wiring
 * parity with the rest of this screen: the hold rail counts down on the
 * display's clock (`useTvSecondsLeft`) in its own component, so a passing
 * second draws nothing else; the late-mount guard uses React's "adjust state during render"
 * pattern rather than a mutated ref — same fix as Prompts A, B, D, and E.
 * ------------------------------------------------------------------ */

export type TvAnswerRevealProps = {
  question: string;
  correctAnswer: string;
  roundNumber: number;
  secondsRemaining: number;
  /** Server timestamp the current state (incl. secondsRemaining) was computed at. */
  updatedAtMs: number;
  questionId?: string | number;
  totalRounds?: number;
  category?: string;
  /** Length of the reveal hold, for the depleting rail + late-mount guard. */
  totalSeconds?: number;
  /** The game's stable id; with the round it keys the correct-answer moment (plan §4 Phase 5). */
  gameId?: string;
  /** The question's picture/video, kept up beside the answer (docs/live-trivia-display-media-and-standings-plan.md D2). */
  media?: QuestionMedia | null;
  /** What the rail says comes next (`revealNextLabel`); never promises standings that aren't next (D1). */
  nextLabel?: string;
};

const GRADIENT = `linear-gradient(90deg, ${SCREEN_COLORS.cyan500} 0%, ${SCREEN_COLORS.blue600} 52%, ${SCREEN_COLORS.violet600} 100%)`;
const EMERALD = { base: "#10b981", light: "#34d399", glow: "#6ee7b7" };

/** The picture's frame, the same size as on the question screen. */
const PICTURE = { width: 640, height: 480 } as const;
const STAGE_WIDTH = 2304;
/** Where the rail ends: just short of the corner QR. */
const RAIL_END = TV_APP_DOCK_STAGE.left - 40;
/** The same line, as the right padding of the column left of the picture's. */
const PICTURE_COLUMN_INSET = STAGE_WIDTH - PICTURE.width - TV_APP_DOCK_STAGE.right - RAIL_END;

function answerType(len: number) {
  if (len <= 24) return 156;
  if (len <= 44) return 124;
  if (len <= 80) return 96;
  return 74;
}

export function TvAnswerReveal({
  question,
  correctAnswer,
  roundNumber,
  secondsRemaining,
  updatedAtMs,
  questionId,
  totalRounds,
  category,
  totalSeconds,
  gameId,
  media = null,
  nextLabel = "Next question",
}: TvAnswerRevealProps) {
  const reduceMotion = useReducedMotion();
  const revealKey = `${questionId ?? question}`;
  // Shockwave + sparks from the check badge and one shine across the answer, once per reveal, only while the room
  // is watching (a reload mid-reveal settles without them).
  const moment = useFxMoment(gameId ? `${gameId}:${roundNumber}:reveal` : null);
  const badgeRef = useRef<HTMLDivElement>(null);
  useFxAt(moment, 560, (fx) => {
    fx.burst({ key: `${gameId}:${roundNumber}:reveal:burst`, at: badgeRef.current, size: 460 * stageScale(), coins: 10, sparks: 26, shockwave: true, sparkColors: ["#6ee7b7", "#34d399", "#67e8f9", "#fde68a"] });
  });

  /* Hold length + late-mount guard, both adjusted during render (React's
     blessed pattern) rather than mutated refs, per this project's hooks lint. */
  const [span, setSpan] = useState(() => ({
    key: revealKey,
    total: totalSeconds ?? Math.max(1, secondsRemaining),
    late: secondsRemaining < (totalSeconds ?? Math.max(1, secondsRemaining)) - 2.5,
  }));
  if (span.key !== revealKey) {
    const total = totalSeconds ?? Math.max(1, secondsRemaining);
    setSpan({ key: revealKey, total, late: secondsRemaining < total - 2.5 });
  }
  const settled = reduceMotion || span.late;
  // Whether the one-shot bloom exists: hydration-safe (see useReducedMotionAfterHydration).
  const hideMotionOnly = useReducedMotionAfterHydration();
  const showBloom = !hideMotionOnly && !span.late;

  const aSize = answerType(correctAnswer.length);
  // A picture that fails to load gives its room back to the text.
  const [failedMedia, setFailedMedia] = useState<string | null>(null);
  const onMediaFailed = useCallback(() => setFailedMedia(media?.url ?? null), [media?.url]);
  const picture = media && failedMedia !== media.url ? media : null;
  const qType = questionType(question.length, Boolean(picture));

  const T = { eyebrow: 0.32, answer: 0.46, underline: 0.78 };

  return (
    <div key={revealKey} className="relative h-full min-h-0 w-full overflow-hidden" style={{ color: "#f8fafc" }}>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(1000px 620px at 12% -10%, rgba(6,182,212,0.12), transparent 60%)," +
            "radial-gradient(900px 640px at 94% 108%, rgba(124,58,237,0.14), transparent 62%)",
        }}
      />
      <div className="absolute inset-x-0 top-0" style={{ height: 10, background: GRADIENT }} />

      {/* One-shot bloom behind the answer that settles rather than pulsing.
          Lives at the panel root, OUTSIDE AutoScaleToFit's measured content:
          it is 700px tall and deliberately overhangs the answer row, so
          measuring it would drag the auto-fit scale around for the ~1s it is
          on screen. Here it is simply clipped by the root's overflow-hidden,
          which is what it always looked like anyway. */}
      {showBloom && (
        <motion.div
          className="pointer-events-none absolute"
          style={{
            left: -70,
            top: "50%",
            width: 1200,
            height: 700,
            marginTop: -350,
            borderRadius: 999,
            background: "radial-gradient(closest-side, rgba(52,211,153,0.30), rgba(52,211,153,0) 72%)",
          }}
          initial={{ transform: "scale(0.55)", opacity: 0 }}
          animate={{ transform: ["scale(0.55)", "scale(1.06)", "scale(1)"], opacity: [0, 0.9, 0.42] }}
          transition={{ duration: 1.15, times: [0, 0.45, 1], ease: [EASE, EASE], delay: T.answer }}
        />
      )}

      {/* The bottom-right corner is the QR's (docs/tv-live-game-polish-plan.md G2): the words and the rail keep left of
          it or above it, and the question's picture (if any) sits over it in a column of its own. */}
      <div className="flex h-full w-full">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
      <AutoScaleToFit contentKey={`${revealKey}:${correctAnswer}:${category}:${picture?.url ?? ""}`} className="flex flex-col" style={{ padding: picture ? `64px ${PICTURE_COLUMN_INSET}px 0 110px` : "64px 110px 0" }}>
        {/* ---- Header ---- */}
        <motion.div
          className="flex items-center justify-between"
          {...enterFrom({ y: -18 }, settled)}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <div className="flex items-center" style={{ gap: 18 }}>
            <span style={{ width: 12, height: 12, borderRadius: 999, background: GRADIENT }} />
            <span
              style={{ fontSize: 26, fontWeight: 800, letterSpacing: "0.32em", textTransform: "uppercase", color: SCREEN_COLORS.cyan300 }}
            >
              {category ? `${category} · ` : ""}Round {roundNumber}
              {totalRounds ? ` of ${totalRounds}` : ""}
            </span>
          </div>
          <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: "0.3em", textTransform: "uppercase", color: "#94a3b8" }}>
            Answers locked
          </span>
        </motion.div>

        {/* Question, then the answer. */}
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            {/* ---- Question, demoting ----
                Transform-only (scale + y) so it stays compositor work and the
                wrap points never change mid-animation. */}
            <motion.div
              // The same width as on the question screen, so the lines don't break differently as it shrinks.
              style={{ transformOrigin: "left top", marginTop: 40, maxWidth: picture ? 1412 : 1992 }}
              initial={settled ? { opacity: 0.5, transform: move({ scale: 0.72 }) } : { opacity: 1, transform: move({ y: 46 }) }}
              animate={{ opacity: 0.5, transform: move({ scale: 0.72 }) }}
              transition={{ duration: settled ? 0 : 0.62, ease: EASE }}
            >
              <p style={{ fontSize: qType.size, lineHeight: qType.leading, fontWeight: 900, letterSpacing: "-0.02em", margin: 0 }}>
                {question}
              </p>
            </motion.div>

            {/* ---- Answer ---- */}
            <div className="relative flex flex-1 flex-col justify-center" style={{ marginTop: -20 }}>
              <motion.div
                className="relative flex items-center"
                style={{ gap: 20 }}
                {...enterFrom({ x: -34 }, settled)}
                transition={{ duration: 0.45, ease: EASE, delay: T.eyebrow }}
              >
                <CheckBadge settled={settled} delay={T.eyebrow + 0.08} badgeRef={badgeRef} />
                <span style={{ fontSize: 34, fontWeight: 900, letterSpacing: "0.36em", textTransform: "uppercase", color: EMERALD.light }}>
                  Correct answer
                </span>
              </motion.div>

              <motion.div
                className="relative"
                style={{
                  fontSize: aSize,
                  fontWeight: 900,
                  lineHeight: 1.04,
                  letterSpacing: "-0.03em",
                  marginTop: 22,
                  maxWidth: 1560,
                  transformOrigin: "left center",
                }}
                {...enterFrom({ y: 26, scale: 1.16 }, settled)}
                transition={{ duration: 0.6, ease: EASE, delay: T.answer }}
              >
                {correctAnswer}
                {moment ? (
                  <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
                    <OneShotShine delayS={T.answer + 0.6} tint="rgba(209,250,229,0.5)" />
                  </span>
                ) : null}
              </motion.div>

              <motion.div
                style={{
                  height: 8,
                  borderRadius: 999,
                  marginTop: 30,
                  maxWidth: 1560,
                  background: `linear-gradient(90deg, ${EMERALD.light}, ${SCREEN_COLORS.cyan400} 70%, rgba(34,211,238,0))`,
                  transformOrigin: "left center",
                }}
                initial={settled ? false : { transform: "scaleX(0)", opacity: 0 }}
                animate={{ transform: "scaleX(1)", opacity: 1 }}
                transition={{ duration: 0.7, ease: EASE, delay: T.underline }}
              />
            </div>
          </div>
        </div>
      </AutoScaleToFit>
          </div>

          {/* ---- Depleting rail: deliberately not another ring (Prompt A
              already owns the segmented ring; Prompt B owns cascading rows) ---- */}
          <div
            className="flex shrink-0 flex-col justify-end"
            style={{
              minHeight: picture ? undefined : TV_APP_DOCK_STAGE.reach,
              padding: `24px ${picture ? PICTURE_COLUMN_INSET : STAGE_WIDTH - RAIL_END}px 92px 110px`,
            }}
          >
            <motion.div
              {...enterFrom({ y: 22 }, settled)}
              transition={{ duration: 0.5, ease: EASE, delay: 0.95 }}
            >
              <HoldRail
                key={revealKey}
                nextLabel={nextLabel}
                secondsRemaining={secondsRemaining}
                updatedAtMs={updatedAtMs}
                totalSeconds={totalSeconds ?? span.total}
                still={Boolean(reduceMotion)}
              />
            </motion.div>
          </div>
        </div>
        {picture ? (
          <div
            className="flex shrink-0 flex-col justify-center"
            style={{ width: PICTURE.width + TV_APP_DOCK_STAGE.right, paddingRight: TV_APP_DOCK_STAGE.right, paddingBottom: TV_APP_DOCK_STAGE.reach }}
          >
            <motion.div
              {...enterFrom({ scale: 0.94 }, settled)}
              transition={{ duration: 0.5, ease: EASE, delay: 0.2 }}
            >
              <TvQuestionMedia media={picture} width={PICTURE.width} height={PICTURE.height} gap={0} onFailed={onMediaFailed} />
            </motion.div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------------------- rail ---------------------------- */

function HoldRail({
  nextLabel,
  secondsRemaining,
  updatedAtMs,
  totalSeconds,
  still,
}: TvCountdown & { nextLabel: string; totalSeconds: number; still: boolean }) {
  const shown = useTvSecondsLeft({ secondsRemaining, updatedAtMs });
  const fraction = Math.min(1, shown / Math.max(totalSeconds, 1));
  const color = shown <= 3 ? SCREEN_COLORS.amber500 : EMERALD.light;
  return (
    <>
      <div className="flex items-baseline justify-between" style={{ marginBottom: 14 }}>
        <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: "0.3em", textTransform: "uppercase", color: "#94a3b8" }}>
          {nextLabel}
        </span>
        <span style={{ fontSize: 46, fontWeight: 900, color, fontVariantNumeric: "tabular-nums" }}>{shown}s</span>
      </div>
      <div className="relative overflow-hidden" style={{ height: 10, borderRadius: 999, background: "rgba(148,163,184,0.16)" }}>
        <div
          // Its own transform transition: measuring must not set it off (AutoScaleToFit).
          data-fit-keep=""
          className="absolute inset-0 origin-left"
          style={{
            transform: `scaleX(${fraction})`,
            borderRadius: 999,
            background: `linear-gradient(90deg, ${color}, ${SCREEN_COLORS.cyan400})`,
            transition: still ? "none" : "transform 120ms linear",
          }}
        />
      </div>
    </>
  );
}

/* ---------------------------- badge ---------------------------- */

function CheckBadge({ settled, delay, badgeRef }: { settled: boolean; delay: number; badgeRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <motion.div
      ref={badgeRef}
      className="relative flex shrink-0 items-center justify-center"
      style={{
        width: 58,
        height: 58,
        borderRadius: 999,
        background: "rgba(16,185,129,0.16)",
        border: `2px solid ${EMERALD.base}`,
      }}
      {...enterFrom({ scale: 0.5 }, settled)}
      transition={{ duration: 0.45, ease: EASE, delay }}
    >
      <StillGlow color="rgba(16,185,129,0.45)" inset="-30px" />
      <svg className="relative" width={32} height={32} viewBox="0 0 32 32" fill="none">
        <path
          d="M8 17 L13.5 22.5 L24 10"
          stroke={EMERALD.glow}
          strokeWidth={4.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </motion.div>
  );
}
