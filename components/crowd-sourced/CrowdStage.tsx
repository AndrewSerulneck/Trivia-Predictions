"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { StageSize } from "@/components/crowd-sourced/fx/layout";
import { createStageEngine, type CrowdStageEngine } from "@/components/crowd-sourced/fx/stage";
import type { TeamId } from "@/lib/crowdSourced/types";
import { stageLabel, type StageGroup } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** Across the stage, in hundredths of its width. */
const SPOTLIGHTS = [20, 50, 80];

const LEAN: Record<TeamId, string> = { regulars: "-rotate-[4deg] scale-[0.94]", walk_ins: "rotate-[4deg] scale-[0.94]" };

/** A tutorial card's stage is as tall as the card leaves it: this much has room for groups. */
const CARD_ROOMY_PX = 120;

/** Where the answers stand on a card: just above the waiting crowd, whose height goes with the card's width; lower on a
 * stage too short for that. On a short card the words would lie over the people, and the line below the stage says the same. */
const GROUPS = "inset-x-1 bottom-[min(22cqw,calc(100%-32px))] top-3 [@container(max-height:240px)]:opacity-0";

/**
 * `strip`: over the question's answers in a game, thin, parted around the clock; the counter and the list beside it say
 * what the lamps and labels would. `card`: on a tutorial card, sized by its box. `full`: only the crowd, with room to move.
 */
export type StageFit = "strip" | "card" | "full";
/** Kept clear on each side of the clock. */
const CLOCK_ROOM = 8;

/** A label's own height that sits inside its box, where the people's feet are (`LABEL_H` in fx/layout.ts). */
const LABEL = "text-[14px] leading-[18px] min-[340px]:text-[16px]";

/** The stage with nobody's game on it: the crowd stands about. */
const WAITING = { id: "none", seed: 100, crowd: "home", groups: [], lean: null } as const;

const gapIn = (box: HTMLElement): number => {
  const clock = box.querySelector<HTMLElement>("[data-clock]")?.offsetWidth ?? 0;
  return clock && clock + 2 * CLOCK_ROOM;
};

const measure = (box: HTMLElement, list: HTMLElement | null, fit: StageFit): StageSize => ({
  w: box.offsetWidth || 1,
  h: box.offsetHeight || 1,
  boxes: [...(list?.children ?? [])].map((el) => {
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = el as HTMLElement;
    return { x: (list?.offsetLeft ?? 0) + offsetLeft, y: (list?.offsetTop ?? 0) + offsetTop, w: offsetWidth, h: offsetHeight };
  }),
  roomy: fit === "card" && box.offsetHeight >= CARD_ROOMY_PX,
  ...(fit === "strip" ? { gap: gapIn(box) } : {}),
});

/** Stretched to the stage, so each beam falls from its own lamp whatever the stage's shape. */
const Beams = ({ lit }: { lit: number }) => (
  <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
    <defs>
      <linearGradient id="cs-beam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFF1C9" stopOpacity="0.3" />
        <stop offset="1" stopColor="#FFF1C9" stopOpacity="0" />
      </linearGradient>
    </defs>
    {SPOTLIGHTS.map((x, i) => (
      <polygon
        key={x}
        points={`${x - 2},3 ${x + 2},3 ${x + 20},100 ${x - 20},100`}
        fill="url(#cs-beam)"
        className={`transition-opacity duration-300 ${i < lit ? "opacity-100" : "opacity-0"}`}
      />
    ))}
  </svg>
);

const Lamps = ({ lit }: { lit: number }) => (
  <div aria-hidden="true" className="absolute inset-x-0 top-1.5 grid grid-cols-3 justify-items-center px-[5%]">
    {SPOTLIGHTS.map((x, i) => (
      <svg key={x} viewBox="0 0 20 10" className="h-2.5 w-5" data-lit={i < lit || undefined}>
        <ellipse cx="10" cy="5" rx="9" ry="4" fill="none" stroke="#B7799B" strokeWidth="1.5" />
        <ellipse cx="10" cy="5" rx="9" ry="4" fill="#FFF1C9" className={`transition-opacity duration-300 ${i < lit ? "opacity-100" : "opacity-0"}`} />
      </svg>
    ))}
  </div>
);

/**
 * The crowd of 100 on its stage (docs/crowd-sourced-plan.md D20, Phase 8): who has joined, the three spotlights, and the
 * lean of the Swing. The people are drawn by `fx/`; everything that has to be read is ordinary text above them, so a phone
 * that can't draw loses only the picture.
 */
export const CrowdStage = ({
  className = "",
  stage,
  groups = [],
  slots = 0,
  lights = SPOTLIGHTS.length,
  lean = null,
  dark = false,
  fit = "full",
  children,
}: {
  className?: string;
  /** Whoever plays the moments. Without one, the crowd stands about. */
  stage?: CrowdStageEngine;
  groups?: StageGroup[];
  /** Answers in all, so each group keeps its place as others join. */
  slots?: number;
  lights?: number;
  lean?: TeamId | null;
  /** The lights are down. */
  dark?: boolean;
  fit?: StageFit;
  children?: ReactNode;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [own] = useState(createStageEngine);
  const engine = stage ?? own;
  const alone = !stage;
  useLayoutEffect(() => {
    const [stageBox, paper] = [box.current, canvas.current];
    if (!stageBox || !paper) return;
    if (alone) engine.show(WAITING, null);
    const detach = engine.attach(paper, () => measure(stageBox, list.current, fit));
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => engine.resize()) : null;
    observer?.observe(stageBox);
    return () => {
      observer?.disconnect();
      detach();
    };
  }, [alone, engine, fit]);
  // The same question in another shape: the phone was turned, or its answers now take more room.
  useEffect(() => engine.resize(), [engine, slots]);
  const strip = fit === "strip";

  return (
    <div
      ref={box}
      role={slots ? "img" : undefined}
      aria-label={slots ? stageLabel(groups) : undefined}
      // The strip carries the clock, the misses and the pot, which are read out. The picture itself never is.
      aria-hidden={slots || strip ? undefined : true}
      data-stage={fit}
      data-lights={strip ? undefined : lights}
      data-lean={lean ?? undefined}
      data-dark={dark || undefined}
      className={`relative w-full overflow-hidden rounded-[20px] ${THEME.stageFill} ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${dark ? "opacity-0" : "opacity-100"}`}
      >
        <defs>
          <radialGradient id="cs-stage" cx="0.5" cy="0.35" r="0.8">
            <stop offset="0" stopColor="#5C1440" />
            <stop offset="1" stopColor="#22081A" />
          </radialGradient>
        </defs>
        <rect width="100" height="100" fill="url(#cs-stage)" />
      </svg>
      <div
        className={`absolute inset-0 origin-bottom transition-transform duration-500 motion-reduce:transition-none ${lean && !strip ? LEAN[lean] : ""}`}
      >
        {strip ? null : <Beams lit={dark ? 0 : lights} />}
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
        {strip ? null : <Lamps lit={dark ? 0 : lights} />}
        {slots ? (
          <ul
            ref={list}
            aria-hidden="true"
            className={`absolute grid auto-rows-fr grid-cols-2 gap-x-1 ${GROUPS}`}
          >
            {Array.from({ length: slots }, (_, i) => {
              const group = groups[i];
              const wide = i === slots - 1 && slots % 2 === 1;
              return (
                <li key={i} className={`flex min-h-0 min-w-0 flex-col items-center justify-end ${wide ? "col-span-2" : ""}`}>
                  {group ? (
                    <span
                      key={group.key}
                      data-fx={`label-${group.key}`}
                      className={`flex max-w-full items-baseline gap-1 font-extrabold ${LABEL} ${group.latest ? THEME.accent : THEME.stageText}`}
                    >
                      <span className="truncate">{group.label}</span>
                      <span data-fx={`count-${group.key}`} className={`font-black tabular-nums ${THEME.accent}`}>
                        {group.points}
                      </span>
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      {children}
    </div>
  );
};
