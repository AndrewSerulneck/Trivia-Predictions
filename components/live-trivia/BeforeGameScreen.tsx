"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ABOVE_BANNER } from "@/components/live-trivia/aboveBanner";
import { formatCountdown } from "@/components/live-trivia/formatCountdown";
import { HowToPlay } from "@/components/live-trivia/HowToPlay";
import ScheduleUpdatedToast from "@/components/ui/ScheduleUpdatedToast";

/** Longer than this, a category needs smaller letters. */
const LONG_CATEGORY = 18;
/** Longer than this, the day and the time each get a line. */
const LONG_DAY = 18;

const When = ({ line }: { line: string }) => {
  const [day, time] = line.split(" · ");
  return (
    <p className="text-[clamp(28px,9.4vw,37px)] font-black leading-[1.1] tracking-[-0.02em]">
      {line.length > LONG_DAY ? <><span className="block text-balance">{day}</span> <span className="block">{time}</span></> : line}
    </p>
  );
};

/**
 * No game is on: when the next one is and what it starts with, and Join on its own day. One component for every such moment, so
 * that "How to play" stays open when one becomes the other.
 */
export const BeforeGameScreen = ({ moment, day, secondsLeft, category, playerName, scheduleJustUpdated, onJoin }: {
  /** `later`: another day. `joined`: they have tapped Join. */
  moment: "none" | "later" | "join" | "joined";
  /** "Friday · 8:00 PM". */
  day: string;
  secondsLeft: number;
  /** Of the first round, or "". */
  category: string;
  playerName: string;
  scheduleJustUpdated: boolean;
  onJoin: () => void;
}) => {
  const [isReading, setIsReading] = useState(false);
  const countdown = formatCountdown(secondsLeft);
  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className={`relative flex h-full touch-pan-y flex-col overflow-y-auto px-[16px] pb-[14px] text-center ${ABOVE_BANNER}`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] flex justify-center"><ScheduleUpdatedToast show={scheduleJustUpdated} /></div>
      {moment === "none" ? (
        <div className="my-auto">
          <p className="text-[clamp(44px,13.2vw,52px)] font-black leading-[1.02] tracking-[-0.03em]">No game scheduled</p>
          <p className="mt-[12px] text-[24px] font-bold text-slate-300">Check back regularly.</p>
        </div>
      ) : (
        <>
          <div className="my-auto flex shrink-0 flex-col py-[8px]">
            {/* `relative`: the digits' own box is taller than they are, and would lie over it. */}
            <p className="relative text-[20px] font-bold leading-tight text-slate-300">{moment === "later" ? "Next game" : "Starts in"}</p>
            {moment === "later" ? <When line={day} /> : (
              <p role="timer" className={`font-black leading-[0.98] tabular-nums tracking-[-0.03em] ${countdown.length > 5 ? "text-[min(20vw,84px)]" : "text-[min(28vw,112px)]"}`}>{countdown}</p>
            )}
            {category ? (
              <div className="mt-[clamp(10px,3.2vh,26px)]">
                <p className="text-[20px] font-bold leading-tight text-slate-300">Round 1</p>
                <p className={`mt-[4px] font-black leading-[1.08] text-cyan-300 ${category.length > LONG_CATEGORY ? "text-[clamp(24px,7.4vw,29px)]" : "text-[clamp(26px,9vw,36px)]"}`}>{category}</p>
              </div>
            ) : null}
            {moment === "joined" ? (
              <div className="mt-[clamp(10px,3.2vh,26px)]">
                <p className="text-[20px] font-bold leading-tight [overflow-wrap:anywhere]">You&apos;re in{playerName ? `, ${playerName}` : ""}</p>
                <p className="mt-[6px] text-[17px] font-semibold text-slate-400">Stay on this screen.</p>
              </div>
            ) : null}
          </div>
          {moment === "join" ? (
            <button type="button" onClick={onJoin} className="h-[60px] w-full shrink-0 !rounded-[14px] !border-0 bg-cyan-400 text-[22px] !font-black text-slate-950">
              Join
            </button>
          ) : null}
          {moment === "later" ? <p className="shrink-0 text-[clamp(22px,7vw,28px)] font-black leading-tight">See you then!</p> : null}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setIsReading(true)}
            className="mt-[6px] min-h-[44px] shrink-0 self-center !border-0 bg-transparent px-[12px] text-[17px] !font-bold text-slate-300 underline underline-offset-4"
          >
            How to play
          </button>
        </>
      )}
      {isReading ? <div className="text-left"><HowToPlay onClose={() => setIsReading(false)} /></div> : null}
    </motion.section>
  );
};
