"use client";

import { useSecondsUntil } from "@/components/snatchphrase/useSecondsUntil";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.snatchphrase;

const RADIUS = 15;
const LENGTH = 2 * Math.PI * RADIUS;

/** Seconds to the next letter, as a small ring that empties. Steps once a second: no motion to turn off. */
export const NextLetterRing = ({ dueAtMs, offsetMs, intervalMs }: { dueAtMs: number; offsetMs: number; intervalMs: number }) => {
  const seconds = useSecondsUntil(dueAtMs, offsetMs);
  const total = Math.max(1, Math.round(intervalMs / 1_000));
  const left = Math.min(seconds, total);
  return (
    <span role="timer" aria-label={`Next letter in ${left} seconds`} className="relative flex h-9 w-9 shrink-0 items-center justify-center">
      <svg aria-hidden="true" viewBox="0 0 36 36" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="18" cy="18" r={RADIUS} fill="none" strokeWidth="3" className={THEME.ringTrack} />
        <circle
          cx="18"
          cy="18"
          r={RADIUS}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - left / total)}
          className={THEME.ringFill}
        />
      </svg>
      <span className="text-caption font-black tabular-nums text-slate-50">{left}</span>
    </span>
  );
};
