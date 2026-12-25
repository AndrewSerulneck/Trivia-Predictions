"use client";

import { useEffect, useState } from "react";
import { clockText, secondsLeft } from "@/lib/crowdSourced/clock";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;
const TICK_MS = 250;
const LOW_SECONDS = 10;
const R = 44;
const CIRCLE = 2 * Math.PI * R;

/** The seconds left as a ring that empties, on the server's clock. `small` (keyboard up) sits beside the words. */
export const ClockRing = ({
  deadlineAt, offsetMs, totalSeconds, small,
}: {
  deadlineAt: number;
  offsetMs: number;
  totalSeconds: number;
  small: boolean;
}) => {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(secondsLeft(deadlineAt, Date.now() + offsetMs));
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, TICK_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadlineAt, offsetMs]);
  const low = left !== null && left < LOW_SECONDS;
  const share = left === null ? 1 : Math.min(1, left / Math.max(1, totalSeconds));
  return (
    <div className={`relative shrink-0 ${small ? "h-14 w-14" : "h-24 w-24 min-[380px]:h-[124px] min-[380px]:w-[124px]"}`}>
      <svg aria-hidden="true" viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="8" className="stroke-slate-50/15" />
        <circle
          cx="50" cy="50" r={R} fill="none" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={CIRCLE} strokeDashoffset={CIRCLE * (1 - share)}
          className={`transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none ${low ? "stroke-amber-400" : "stroke-lime-300"}`}
        />
      </svg>
      <span
        role="timer"
        aria-label="Time left"
        className={`absolute inset-0 grid place-items-center font-black tabular-nums ${small ? "text-[15px]" : "text-[28px] min-[380px]:text-[36px]"} ${low ? THEME.clockLow : THEME.clock}`}
      >
        {left === null ? "" : clockText(left)}
      </span>
    </div>
  );
};
