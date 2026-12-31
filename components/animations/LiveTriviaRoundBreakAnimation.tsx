"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ROUND_OVER_MS, UP_NEXT_MS } from "@/lib/liveTriviaBreak";
import type { GameplayAnimationProps } from "@/types/animation";

/** How a break begins (H28): "Round 1 over", then "Up next: Round 2" and its category. After the last round, only the first. */
export const LiveTriviaRoundBreakAnimation = ({ onComplete, payload }: GameplayAnimationProps) => {
  const [isNext, setIsNext] = useState(false);
  const nextRound = payload?.nextRoundNumber;
  const done = useRef(onComplete);
  useEffect(() => { done.current = onComplete; });
  useEffect(() => {
    const timers = [window.setTimeout(() => done.current(), ROUND_OVER_MS + (nextRound ? UP_NEXT_MS : 0))];
    if (nextRound) timers.push(window.setTimeout(() => setIsNext(true), ROUND_OVER_MS));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [nextRound]);

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-slate-950 p-[24px] text-center">
      <motion.div key={isNext ? "next" : "over"} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25, ease: "easeOut" }}>
        {isNext ? (
          <>
            <p className="text-[28px] font-bold leading-tight text-white">Up next: Round {nextRound}</p>
            {payload?.categoryName ? (
              <p className="mt-[14px] text-[clamp(38px,13vw,52px)] font-black leading-[1.05] text-cyan-300">{payload.categoryName}</p>
            ) : null}
          </>
        ) : (
          <p className="text-[clamp(46px,15.5vw,62px)] font-black leading-none tracking-[-0.03em] text-white">
            {payload?.roundNumber ? `Round ${payload.roundNumber} over` : "Round over"}
          </p>
        )}
      </motion.div>
    </div>
  );
};
