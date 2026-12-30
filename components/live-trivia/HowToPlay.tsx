"use client";

import { BottomSheet } from "@/components/crowd-sourced/BottomSheet";

/** Andrew's words, one for one (H23). The second is true since the closest guess wins every number question (H31). */
export const HOW_TO_PLAY = [
  "60 seconds to answer. 10 points each.",
  "If the answer is a number, the player with the closest guess wins.",
  "If you close the game before answering, you forfeit the question.",
];

export const HowToPlay = ({ onClose }: { onClose: () => void }) => (
  <BottomSheet id="live-trivia-rules" title="How to play" onClose={onClose}>
    <div className="flex min-h-0 touch-pan-y flex-col gap-[12px] overflow-y-auto overscroll-contain text-pretty text-[clamp(17px,4.8vw,19px)] font-semibold leading-[1.35]">
      {HOW_TO_PLAY.map((line) => <p key={line}>{line}</p>)}
    </div>
    <button type="button" autoFocus onClick={onClose} className="mt-[6px] h-[56px] w-full shrink-0 !rounded-[14px] !border-0 bg-cyan-400 text-[22px] !font-black text-slate-950">
      Got it
    </button>
    {/* The sponsor banner lies over the bottom of a sheet too. */}
    <div className="hidden h-[100px] shrink-0 [html:has(.tp-mobile-adhesion-ad)_&]:block" />
  </BottomSheet>
);
