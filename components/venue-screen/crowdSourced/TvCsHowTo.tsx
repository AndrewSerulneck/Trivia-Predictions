"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CROWD_SOURCED_TV_COLORS as C } from "@/lib/venueScreenBrand";

const STEP_MS = 2_800;

/** One little person (lib/crowdFigure.ts's shape), arms up when `cheer`. */
const Person = ({ x, y, fill, cheer = false }: { x: number; y: number; fill: string; cheer?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(2.2)`} fill={fill} stroke={fill}>
    <circle cx="0" cy="-9" r="2.7" />
    <path d="M-3.4 0V-3Q-3.4 -6 0 -6Q3.4 -6 3.4 -3V0Z" />
    {cheer ? <path d="M-2.5 -4.2L-5.4 -12M2.5 -4.2L5.4 -12" fill="none" strokeWidth="1.5" strokeLinecap="round" /> : null}
  </g>
);

const Crowd = ({ on }: { on: boolean }) => (
  <>
    {Array.from({ length: 11 }, (_, i) => (
      <motion.g key={`${i}:${on}`} animate={{ y: on ? [0, -8, 0, -8, 0] : 0 }} transition={{ duration: 1.4, delay: i * 0.06 }}>
        <Person x={20 + i * 26} y={84} fill={C.crowd[i % 3]} />
      </motion.g>
    ))}
  </>
);

const Popular = ({ on }: { on: boolean }) => (
  <>
    <path d="M70 0h16l44 86H26z" fill="rgba(255,241,201,.18)" />
    <path d="M222 0h16l30 86H192z" fill="rgba(255,241,201,.18)" />
    {[...Array.from({ length: 7 }, (_, i) => ({ x: 48 + (i % 4) * 20 + (i > 3 ? 10 : 0), y: i > 3 ? 74 : 90 })), { x: 216, y: 90 }, { x: 238, y: 90 }].map((p, i) => (
      <motion.g key={`${i}:${on}`} initial={on ? { y: 16, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.08 }}>
        <Person x={p.x} y={p.y} fill={C.lime} cheer />
      </motion.g>
    ))}
  </>
);

const lamp = (i: number): string => `M${30 + i * 66} 10h14l22 62h-58z`;

const Misses = ({ on }: { on: boolean }) => (
  <>
    {[0, 1, 2].map((i) => (
      <g key={`${i}:${on}`}>
        <path d={lamp(i)} fill="#3b2a36" />
        <motion.path
          d={lamp(i)}
          fill={C.cream}
          initial={{ opacity: 1 }}
          animate={{ opacity: on ? 0 : 1 }}
          transition={{ delay: 0.3 + i * 0.45, duration: 0.15 }}
        />
      </g>
    ))}
    <motion.path
      key={`team:${on}`}
      d="M252 30L274 52L252 74L230 52z"
      fill={C.team.walk_ins}
      initial={on ? { y: 16, opacity: 0 } : false}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 1.7 }}
    />
  </>
);

const STEPS = [
  { words: "Guess what most people said", Art: Crowd },
  { words: "Popular answers score more", Art: Popular },
  { words: "Three misses, the other team can steal the points", Art: Misses },
];

/** The game in three pictures, for whoever is watching (TV plan D9). Each step has its turn; `still`: all shown. */
export const TvCsHowTo = ({ still }: { still: boolean }) => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (still) return undefined;
    const id = window.setInterval(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS);
    return () => window.clearInterval(id);
  }, [still]);
  return (
    <div className="absolute grid grid-cols-3 gap-7" style={{ left: 70, top: 820, width: 1120 }}>
      {STEPS.map(({ words, Art }, i) => {
        const on = !still && i === step;
        return (
          <div
            key={words}
            className="flex flex-col items-center gap-2 rounded-3xl border-[3px] px-[18px] py-[14px] transition-opacity duration-300"
            style={{ height: 242, background: C.panel, borderColor: on ? "rgba(190,242,100,0.6)" : "rgba(255,248,231,0.1)", opacity: on || still ? 1 : 0.5 }}
          >
            <svg aria-hidden="true" viewBox="0 0 300 96" className="overflow-visible" style={{ width: 300, height: 96 }}>
              <Art on={on} />
            </svg>
            <p className="text-center font-extrabold" style={{ fontSize: 30, lineHeight: 1.15 }}>{words}</p>
          </div>
        );
      })}
    </div>
  );
};
