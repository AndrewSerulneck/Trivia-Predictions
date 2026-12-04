"use client";

import { useEffect, useState } from "react";
import { clockText, secondsLeft } from "@/lib/crowdSourced/clock";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;
const TICK_MS = 250;
const LOW_SECONDS = 10;

/** Counts down to the server's deadline. The only part of the screen that redraws as time passes. */
export const Countdown = ({ deadlineAt, offsetMs, className = "" }: { deadlineAt: number; offsetMs: number; className?: string }) => {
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
  return (
    <span role="timer" aria-label="Time left" className={`tabular-nums ${left !== null && left < LOW_SECONDS ? THEME.clockLow : ""} ${className}`}>
      {left === null ? "" : clockText(left)}
    </span>
  );
};
