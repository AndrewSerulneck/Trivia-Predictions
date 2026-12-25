"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { framesFor } from "@/components/crowd-sourced/fx/dom";
import { crowdSound } from "@/components/crowd-sourced/fx/sound";
import { reducedMotion } from "@/components/crowd-sourced/fx/stage";
import { secondsLeft } from "@/lib/crowdSourced/clock";
import { GAME_THEME } from "@/lib/themeTokens";

const TICK_MS = 100;
const FROM = 3;

/** Three, two, one over the stage, on the server's clock, while everybody gets ready for a Closing Time question. */
export const StageCountdown = ({ deadlineAt, offsetMs }: { deadlineAt: number; offsetMs: number }) => {
  const [left, setLeft] = useState<number | null>(null);
  const number = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const tick = () => setLeft(secondsLeft(deadlineAt, Date.now() + offsetMs));
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [deadlineAt, offsetMs]);
  const shown = left !== null && left >= 1 && left <= FROM ? left : null;
  useLayoutEffect(() => {
    if (shown === null) return;
    crowdSound.play([{ id: "tick", at: 0, level: 0, over: 0 }]);
    const frames = framesFor("pop", reducedMotion());
    if (frames) number.current?.animate?.(frames, { duration: 260 });
  }, [shown]);
  return (
    <div aria-hidden="true" data-countdown={shown ?? undefined} className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {/* The crowd keeps clear of it, as it does of the clock. */}
      <span data-clock className="flex w-[72px] justify-center">
        <span ref={number} className={`inline-block text-[72px] font-black leading-none tabular-nums group-data-[give~=strip]/frame:text-[48px] ${GAME_THEME.crowdSourced.warm}`}>
          {shown}
        </span>
      </span>
    </div>
  );
};
