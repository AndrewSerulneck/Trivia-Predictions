"use client";

import { animate, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from "framer-motion";
import { memo, useEffect, useRef } from "react";
import { wallClockElapsedS } from "@/components/venue-screen/fx/fxClock";
import { useFxTier } from "@/components/venue-screen/fx/useFx";

// Drifting colour behind every venue-display screen (docs/venue-display-hype-and-intro-stinger-plan.md §4 Phase 0).
// Two big radial washes in the theme's ambient colours move slowly by transform only (no blur, no box-shadow),
// on different periods so the pattern never visibly repeats. Each loop ends where it starts, so it never jumps,
// and is phased from the wall clock (a negative start delay), so TVs drift together and a reload doesn't jump.
// Reduced motion: still washes. Tier `off` (the frame watchdog found the device too slow, e.g. 4K on a weak stick):
// the washes glide home and stop, because drifting two 1100 px layers is most of a static screen's per-frame cost there.
// `paused` (the TV's menu is up, docs/tv-app-smoothness-plan.md Phase 6): the washes hold where they are and carry on
// from there when it closes, so nothing jumps.

const BLOB_PX = 1100; // smaller = cheaper on weak TVs: 1500 px cost ~10 ms/frame at x6 CPU throttle, 1100 px ~6 ms
const PERIOD_A_MS = 47_000;
const PERIOD_B_MS = 61_000;

const SETTLE = { duration: 1.2, ease: "easeOut" } as const;

const wash = (color: string) => `radial-gradient(circle at center, ${color} 0%, transparent 68%)`;

type WashProps = {
  color: string;
  corner: "top-left" | "bottom-right";
  xs: number[];
  ys: number[];
  periodMs: number;
  still: boolean;
  paused: boolean;
};

const Wash = ({ color, corner, xs, ys, periodMs, still, paused }: WashProps) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const runs = useRef<AnimationPlaybackControls[]>([]);

  // Effects only: the markup is the same on the server and on every device.
  useEffect(() => {
    const drift = {
      duration: periodMs / 1000,
      repeat: Infinity,
      ease: "easeInOut",
      delay: -wallClockElapsedS(periodMs, Date.now()),
    } as const;
    const started = still
      ? [animate(x, 0, SETTLE), animate(y, 0, SETTLE)]
      : [animate(x, xs, drift), animate(y, ys, drift)];
    runs.current = started;
    return () => {
      for (const run of started) run.stop();
    };
  }, [periodMs, still, x, xs, y, ys]);

  useEffect(() => {
    for (const run of runs.current) {
      if (paused) run.pause();
      else run.play();
    }
  }, [paused, still]);

  const place = corner === "top-left" ? { left: -420, top: -520 } : { right: -420, bottom: -520 };
  return (
    <motion.div
      className="absolute will-change-transform"
      style={{ ...place, width: BLOB_PX, height: BLOB_PX, background: wash(color), opacity: 0.85, x, y }}
    />
  );
};

const PATH_A = { xs: [0, 560, 180, 0], ys: [0, 260, 560, 0] };
const PATH_B = { xs: [0, -520, -140, 0], ys: [0, -300, -540, 0] };

type BrandStageProps = {
  ambientA: string;
  ambientB: string;
  /** Hold the drift where it is (the TV's menu is up). */
  paused?: boolean;
};

// Memoized: the display re-renders with every answer from the server; the stage only when its colours or `paused` change.
export const BrandStage = memo(function BrandStage({ ambientA, ambientB, paused = false }: BrandStageProps) {
  const reduceMotion = useReducedMotion();
  const tier = useFxTier();
  const still = Boolean(reduceMotion) || tier === "off";
  return (
    <div aria-hidden data-testid="brand-stage" className="pointer-events-none absolute inset-0 overflow-hidden">
      <Wash color={ambientA} corner="top-left" {...PATH_A} periodMs={PERIOD_A_MS} still={still} paused={paused} />
      <Wash color={ambientB} corner="bottom-right" {...PATH_B} periodMs={PERIOD_B_MS} still={still} paused={paused} />
    </div>
  );
});
