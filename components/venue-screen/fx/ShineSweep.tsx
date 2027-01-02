"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { wallClockDelayS } from "@/components/venue-screen/fx/fxClock";

// A diagonal highlight that crosses its parent once every `periodMs`. The parent must be `relative overflow-hidden`.
// One whole `transform` string and opacity, so the browser runs it. A timer starts each sweep: a looping animation with a
// wait in it keeps the TV working between two sweeps, 45 seconds of it for one second of shine.
// Reduced motion: same markup, never animates (stays invisible), so server and client HTML match on hydration.
// Sweeps land on wall-clock slots (`delayMs` into each period), so every TV in a bar shines together and a reload
// doesn't add an extra sweep. Stagger siblings with different `delayMs`.

type ShineSweepProps = {
  periodMs?: number;
  /** Offset of the sweep within each wall-clock period. */
  delayMs?: number;
  durationMs?: number;
  tint?: string;
};

const sweep = (percent: number): string => `translateX(${percent}%) skewX(-18deg)`;

export const ShineSweep = ({
  periodMs = 45_000,
  delayMs = 4_000,
  durationMs = 1_100,
  tint = "rgba(255,255,255,0.5)",
}: ShineSweepProps) => {
  const reduceMotion = useReducedMotion();
  const [sweeps, setSweeps] = useState(0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    const waitMs = wallClockDelayS(periodMs, delayMs, Date.now()) * 1000;
    // Just swept: a timer that fires a moment early must not sweep twice.
    const id = window.setTimeout(() => setSweeps((n) => n + 1), sweeps > 0 && waitMs < durationMs ? waitMs + periodMs : waitMs);
    return () => window.clearTimeout(id);
  }, [reduceMotion, periodMs, delayMs, durationMs, sweeps]);
  return (
    <motion.span
      key={sweeps}
      aria-hidden
      data-testid="shine-sweep"
      className="pointer-events-none absolute inset-y-0 left-0 w-1/3"
      style={{ background: `linear-gradient(100deg, transparent, ${tint}, transparent)`, opacity: 0, transform: sweep(-120) }}
      animate={reduceMotion || sweeps === 0 ? undefined : { transform: [sweep(-120), sweep(420)], opacity: [0, 1, 1, 0] }}
      transition={{ duration: durationMs / 1000, ease: "easeInOut" }}
    />
  );
};
