"use client";

import { AnimatePresence, motion } from "framer-motion";

type RoundStartCountdownOverlayProps = {
  categoryName: string | null | undefined;
  roundNumber: number | null | undefined;
  secondsRemaining: number;
  isVisible: boolean;
};

/** The last 10 seconds before the game, and of a break. */
export const RoundStartCountdownOverlay = ({ categoryName, roundNumber, secondsRemaining, isVisible }: RoundStartCountdownOverlayProps) => {
  const countdown = Math.max(0, secondsRemaining);
  return (
    <AnimatePresence>
      {isVisible ? (
        <motion.div
          key="round-start-countdown"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-[1400] flex flex-col items-center justify-center gap-[14px] overflow-hidden bg-slate-950 p-[24px] text-center"
        >
          <p className="text-[20px] font-bold leading-tight text-slate-300">{roundNumber ? `Round ${roundNumber}` : "Next round"}</p>
          {categoryName ? <p className="relative z-[1] text-[clamp(34px,11vw,44px)] font-black leading-[1.08] text-cyan-300">{categoryName}</p> : null}
          <motion.p
            key={countdown}
            initial={{ scale: 1.15, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="text-[min(48vw,190px,40dvh)] font-black leading-[0.95] tabular-nums tracking-[-0.03em] text-white"
          >
            {countdown <= 0 ? "Go!" : countdown}
          </motion.p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
};
