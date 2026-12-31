"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { POP_UP } from "@/lib/liveTriviaBreak";

const GlassAndDoor = () => (
  <svg viewBox="0 0 84 64" fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="w-[clamp(56px,20vw,84px)] shrink-0 stroke-slate-950">
    <path d="M6 20h24v32a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z" className="fill-amber-400" />
    <path d="M30 28h5a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-5M14 32v16M22 32v16" />
    <path d="M4 20a7 7 0 0 1 6-10 9 9 0 0 1 16 0 7 7 0 0 1 6 10z" className="fill-white" />
    <path d="M47 58h34" />
    <path d="M52 8h24v50H52z" className="fill-white" />
    <path d="M69 33v3" />
  </svg>
);

/** Slides up over the leaderboard, never over the countdown or the category (H18). A tap closes it. */
export const BreakPopUp = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  const isStill = useReducedMotion();
  const away = isStill ? { opacity: 0 } : { opacity: 0, y: "130%" };
  return (
    <div role="status" className="pointer-events-none relative">
      <AnimatePresence>
        {isOpen ? (
          <motion.button
            type="button"
            onClick={onClose}
            initial={away}
            animate={isStill ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={away}
            transition={{ duration: 0.5, ease: [0.2, 0.9, 0.3, 1] }}
            className="pointer-events-auto flex w-full items-center gap-[14px] !rounded-[20px] !border-0 bg-cyan-400 p-[16px] text-left text-[clamp(17px,5.3vw,21px)] !font-black leading-[1.2] text-slate-950"
          >
            <GlassAndDoor />
            <span>{POP_UP}</span>
          </motion.button>
        ) : null}
      </AnimatePresence>
    </div>
  );
};
