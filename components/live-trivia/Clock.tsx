"use client";

import { motion } from "framer-motion";

/** The same moments as on the TV. */
const SHORT = 10;
const LAST = 5;
const tone = (seconds: number): string => (seconds <= LAST ? "text-rose-400" : seconds <= SHORT ? "text-amber-300" : "text-white");
const barTone = (seconds: number): string => (seconds <= LAST ? "text-rose-400" : seconds <= SHORT ? "text-amber-300" : "text-cyan-400");

/** Seconds left to answer. It jumps a little on each of the last ones. */
export const ClockNumber = ({ seconds, className }: { seconds: number; className: string }) => (
  <motion.span
    key={seconds <= LAST ? seconds : "calm"}
    initial={seconds <= LAST ? { scale: 1.18 } : false}
    animate={{ scale: 1 }}
    transition={{ duration: 0.3, ease: "easeOut" }}
    className={`shrink-0 font-black leading-none tabular-nums tracking-[-0.03em] ${tone(seconds)} ${className}`}
  >
    {seconds}
  </motion.span>
);

/** How much of the question's time is left, `share` from 0 to 100. */
export const ClockBar = ({ seconds, share, className }: { seconds: number; share: number; className: string }) => (
  <svg aria-hidden="true" viewBox="0 0 100 1" preserveAspectRatio="none" className={`block overflow-hidden rounded-full bg-slate-800 ${barTone(seconds)} ${className}`}>
    <rect width={share} height="1" fill="currentColor" className="transition-all duration-700" />
  </svg>
);
