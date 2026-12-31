"use client";

import { motion } from "framer-motion";
import { ABOVE_BANNER } from "@/components/live-trivia/aboveBanner";
import { formatCountdown } from "@/components/live-trivia/formatCountdown";
import { useSecondsUntil } from "@/components/live-trivia/useRoundBreak";

/** Someone new, too late for the question that is on (H17). It shows neither the question nor a box: both look like something to do. */
export const LateScreen = ({ endsAt, words }: {
  /** When the question ends, by the phone's clock. */
  endsAt: number;
  words: string;
}) => (
  <motion.section
    initial={{ opacity: 0, x: 28 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -28 }}
    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    className={`flex h-full touch-pan-y flex-col overflow-y-auto px-[16px] pb-[20px] text-center ${ABOVE_BANNER}`}
  >
    <div className="my-auto shrink-0">
      <p className="text-[20px] font-bold leading-tight text-slate-300">Game in progress</p>
      <p role="timer" className="my-[18px] text-[clamp(50px,16.8vw,66px)] font-black leading-none tabular-nums tracking-[-0.03em]">You join in {formatCountdown(useSecondsUntil(endsAt))}</p>
      <p className="text-balance text-[clamp(19px,5.6vw,22px)] font-bold leading-[1.35] text-slate-300">{words}</p>
    </div>
  </motion.section>
);
