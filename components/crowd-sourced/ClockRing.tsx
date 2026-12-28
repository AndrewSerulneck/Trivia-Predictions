"use client";

import { useEffect, useState } from "react";
import { clockText, secondsLeft } from "@/lib/crowdSourced/clock";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;
const TICK_MS = 250;
const LOW_SECONDS = 10;
const R = 44;
const CIRCLE = 2 * Math.PI * R;

const SIZES = {
  /** On the strip, which may have to be thinner. */
  strip: { ring: "h-[72px] w-[72px] group-data-[give~=strip]/frame:h-[50px] group-data-[give~=strip]/frame:w-[50px]", text: "text-[21px] group-data-[give~=strip]/frame:text-[15px]" },
  /** Beside the words, on a short screen. */
  short: { ring: "h-14 w-14", text: "text-[15px]" },
  /** Beside Back, with the keyboard up. */
  typing: { ring: "h-12 w-12", text: "text-[15px]" },
} as const;

/** The seconds left as a ring that empties, on the server's clock. */
export const ClockRing = ({
  deadlineAt, offsetMs, totalSeconds, size,
}: {
  deadlineAt: number;
  offsetMs: number;
  totalSeconds: number;
  size: keyof typeof SIZES;
}) => {
  // Right from its first frame: the keyboard opening puts another ring in this one's place.
  const [left, setLeft] = useState(() => secondsLeft(deadlineAt, Date.now() + offsetMs));
  useEffect(() => {
    const tick = () => setLeft(secondsLeft(deadlineAt, Date.now() + offsetMs));
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, TICK_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadlineAt, offsetMs]);
  const low = left < LOW_SECONDS;
  const share = Math.min(1, left / Math.max(1, totalSeconds));
  return (
    <div data-low={low || undefined} className={`relative shrink-0 rounded-full ${low ? "motion-safe:animate-pulse" : ""} ${THEME.pageBg} ${SIZES[size].ring}`}>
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
        className={`absolute inset-0 grid place-items-center font-black tabular-nums ${SIZES[size].text} ${low ? THEME.clockLow : THEME.clock}`}
      >
        {clockText(left)}
      </span>
    </div>
  );
};
