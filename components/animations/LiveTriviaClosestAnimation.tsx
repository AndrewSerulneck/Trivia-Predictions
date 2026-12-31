"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { CLOSEST_TITLE } from "@/lib/liveTriviaVerdict";
import type { GameplayAnimationProps } from "@/types/animation";

/** S8: gone while there is time to read the answer under it. */
const DURATION_S = 2;
const RINGS = [0, 0.16, 0.32];
const SPARKS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  const reach = i % 2 ? 190 : 140;
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, color: i % 3 ? "bg-cyan-300" : "bg-white" };
});

/** Winning a question on the closest guess (H16): rings close in on the target, then it bursts. */
export const LiveTriviaClosestAnimation = ({ onComplete, payload }: GameplayAnimationProps) => {
  const complete = useRef(onComplete);
  useEffect(() => {
    const timer = window.setTimeout(() => complete.current(), DURATION_S * 1000 + 100);
    return () => window.clearTimeout(timer);
  }, []);

  const points = payload?.pointsAwarded ?? 0;
  return (
    <div className="flex h-full items-center justify-center">
      <motion.div
        className="absolute inset-0 bg-cyan-400/20"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ duration: DURATION_S, times: [0, 0.12, 0.8, 1] }}
      />
      {RINGS.map((delay) => (
        <motion.div
          key={delay}
          className="absolute h-72 w-72 rounded-full border-4 border-cyan-300"
          initial={{ scale: 1.8, opacity: 0 }}
          animate={{ scale: [1.8, 0.5], opacity: [0, 0.9, 0] }}
          transition={{ duration: 0.55, delay, ease: "easeIn" }}
        />
      ))}
      {SPARKS.map(({ x, y, color }) => (
        <motion.div
          key={`${x}:${y}`}
          className={`absolute h-3 w-3 rounded-full ${color}`}
          initial={{ x: 0, y: 0, opacity: 0 }}
          animate={{ x, y, opacity: [0, 1, 0] }}
          transition={{ duration: 0.9, delay: 0.55, ease: "easeOut" }}
        />
      ))}
      <motion.div
        className="relative max-w-[320px] rounded-3xl border-4 border-cyan-300 bg-cyan-950 px-8 py-6 text-center text-white shadow-2xl"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 1.15, 1, 1, 0.9], opacity: [0, 1, 1, 1, 0] }}
        transition={{ duration: DURATION_S, times: [0.16, 0.26, 0.32, 0.88, 1] }}
      >
        <p className="text-[34px] font-black leading-tight">{CLOSEST_TITLE}</p>
        {points > 0 ? <p className="mt-1 text-3xl font-black tabular-nums text-cyan-300">+{points}</p> : null}
      </motion.div>
    </div>
  );
};
