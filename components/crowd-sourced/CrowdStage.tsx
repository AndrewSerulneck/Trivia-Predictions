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

/** Only a stage on a tall phone has room for groups. The same line as in the classes below. */
const ROOMY = "(min-height: 701px)";
/** A tutorial card's stage is as tall as the card leaves it: this much has room for groups. */
const CARD_ROOMY_PX = 120;

/** Where the answers stand, by what the stage is in. */
const GROUPS = {
  game: "inset-x-1 bottom-[58px] top-5 min-[340px]:bottom-[72px] [@media(min-height:701px)]:bottom-[88px] [@media(min-height:701px)]:top-7",
  // Just above the waiting crowd, whose height goes with the card's width; lower on a stage too short for that.
  card: "inset-x-1 bottom-[min(22cqw,calc(100%-32px))] top-3",
  // The bar's TV (Phase 15): the stage is its own container. Each row leaves room under it for its labels, which hang
  // below the box the people stand in.
  tv: "inset-x-[3%] bottom-[calc(25cqw+44px)] top-[5cqw] gap-y-[44px]",
} as const;

/** A label's own height that sits inside its box, where the people's feet are (`LABEL_H` in fx/layout.ts). */
const LABEL = {
  phone: "text-[14px] leading-[18px] min-[340px]:text-[16px]",
  tv: "translate-y-[calc(100%-20px)] text-[40px] leading-[48px]",
} as const;

/** The stage with nobody's game on it: the crowd stands about. */
const WAITING = { id: "none", seed: 100, crowd: "home", groups: [], lean: null } as const;

const measure = (box: HTMLElement, list: HTMLElement | null, fit: keyof typeof GROUPS): StageSize => ({
  w: box.offsetWidth || 1,
  h: box.offsetHeight || 1,
  boxes: [...(list?.children ?? [])].map((el) => {
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = el as HTMLElement;
    return { x: (list?.offsetLeft ?? 0) + offsetLeft, y: (list?.offsetTop ?? 0) + offsetTop, w: offsetWidth, h: offsetHeight };
  }),
  roomy:
    fit === "tv" ||
    (fit === "card" ? box.offsetHeight >= CARD_ROOMY_PX : typeof window.matchMedia !== "function" || window.matchMedia(ROOMY).matches),
});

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
  leanLater = false,
  dark = false,
  fit = "game",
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
  /** The light goes out first, then the stage gives way. */
  leanLater?: boolean;
  /** The lights are down. */
  dark?: boolean;
  /** `card`: on a tutorial card, sized by its box rather than the phone. `tv`: on the bar's TV, sized by its own width. */
  fit?: keyof typeof GROUPS;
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

  return (
    <div
      ref={box}
      role={slots ? "img" : undefined}
      aria-label={slots ? stageLabel(groups) : undefined}
      aria-hidden={slots ? undefined : true}
      data-lights={lights}
      data-lean={lean ?? undefined}
      data-dark={dark || undefined}
      className={`relative w-full overflow-hidden ${fit === "tv" ? "rounded-[40px] [container-type:inline-size]" : "rounded-[20px]"} ${THEME.stageFill} ${className}`}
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
        className={`absolute inset-0 origin-bottom transition-transform duration-500 motion-reduce:transition-none ${leanLater ? "delay-[1150ms]" : ""} ${lean ? LEAN[lean] : ""}`}
      >
        {/* Stretched to the stage, so each beam falls from its own lamp whatever the stage's shape. */}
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
              className={`transition-opacity duration-300 ${i < lights && !dark ? "opacity-100" : "opacity-0"}`}
            />
          ))}
        </svg>
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
        <div aria-hidden="true" className={`absolute inset-x-0 grid ${fit === "tv" ? "top-4" : "top-1.5"} grid-cols-3 justify-items-center px-[5%]`}>
          {SPOTLIGHTS.map((x, i) => (
            <svg key={x} viewBox="0 0 20 10" className={fit === "tv" ? "h-7 w-14" : "h-2.5 w-5"} data-lit={(i < lights && !dark) || undefined}>
              <ellipse cx="10" cy="5" rx="9" ry="4" fill="none" stroke="#B7799B" strokeWidth="1.5" />
              <ellipse
                cx="10" cy="5" rx="9" ry="4" fill="#FFF1C9"
                className={`transition-opacity duration-300 ${i < lights && !dark ? "opacity-100" : "opacity-0"}`}
              />
            </svg>
          ))}
        </div>
        {slots ? (
          <ul
            ref={list}
            aria-hidden="true"
            className={`absolute grid auto-rows-fr grid-cols-2 gap-x-1 ${GROUPS[fit]}`}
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
                      className={`flex max-w-full items-baseline gap-1 font-extrabold ${LABEL[fit === "tv" ? "tv" : "phone"]} ${group.latest ? THEME.accent : THEME.stageText}`}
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
