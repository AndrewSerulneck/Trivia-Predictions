"use client";

import { useLayoutEffect, useRef } from "react";
import { BannerMisses } from "@/components/crowd-sourced/MissCount";
import type { Callout as Said } from "@/lib/crowdSourced/callouts";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** Title and body, largest first. The words are never cut: the first of these that fits is used, and the last may break a word. */
const STEPS = 9;
const TITLE =
  "text-[76px] group-data-[fit='1']/callout:text-[64px] group-data-[fit='2']/callout:text-[56px] group-data-[fit='3']/callout:text-[48px] group-data-[fit='4']/callout:text-[42px] group-data-[fit='5']/callout:text-[36px] group-data-[fit='6']/callout:text-[30px] group-data-[fit='7']/callout:text-[25px] group-data-[fit='8']/callout:break-words group-data-[fit='8']/callout:text-[20px]";
const BODY =
  "text-[28px] group-data-[fit='1']/callout:text-[27px] group-data-[fit='2']/callout:text-[24px] group-data-[fit='3']/callout:text-[21px] group-data-[fit='4']/callout:text-[19px] group-data-[fit='5']/callout:text-[17px] group-data-[fit='6']/callout:text-[16px] group-data-[fit='7']/callout:text-[16px] group-data-[fit='8']/callout:text-[15px]";
/** Less room than this and the padding gives way as well. */
const TIGHT_PX = 150;
/** Where a small phone starts, so that its banners don't all differ in size. */
const SMALL_FIT = 2;
const SMALL_PX = 380;

/** The frame's own bottom padding, so that the banner takes that as well. */
const BOTTOM = {
  rows: "-bottom-1",
  edge: "bottom-[calc(max(env(safe-area-inset-bottom),12px)*-1)] group-data-[give~=small]/frame:bottom-[calc(max(env(safe-area-inset-bottom),8px)*-1)]",
  short: "-bottom-2",
} as const;

/** Layout only, so that it is right in the middle of a landing too. */
const fit = (sheet: HTMLElement, optional: boolean): void => {
  const { clientHeight, clientWidth } = sheet;
  sheet.toggleAttribute("data-tight", clientHeight < TIGHT_PX);
  const parts = [...sheet.children] as HTMLElement[];
  const last = parts[parts.length - 1];
  const fits = (): boolean =>
    last.offsetTop + last.offsetHeight - parts[0].offsetTop <= clientHeight - 2 * (parseFloat(getComputedStyle(sheet).paddingTop) || 0) &&
    parts.every((el) => el.scrollWidth <= el.clientWidth + 1);
  sheet.removeAttribute("data-left-out");
  for (let i = clientWidth < SMALL_PX ? SMALL_FIT : 0; i < STEPS; i += 1) {
    sheet.dataset.fit = String(i);
    if (fits()) return;
  }
  sheet.toggleAttribute("data-left-out", optional);
};

/**
 * A big moment, over everything between the question and the answer box (docs/crowd-sourced-phone-clarity-plan.md P13). It
 * goes inside `[data-area]`, which is exactly that room, and is cut to it, so however large it lands it is never over the
 * question, the scores or the box, and it takes no taps. A `full` one goes outside it, covers the whole screen and takes the taps, so that nothing under it is
 * pressed unseen. It moves by `data-fx` cues (fx/plays.ts). At rest a `banner` is
 * there and a `pop` is not, so stopping either at any point leaves the right screen. Read out by `announcement`.
 */
export const Callout = ({
  callout,
  under,
  full = false,
  optional = false,
}: {
  callout: Said;
  /** What is below it. `edge`: nothing, so it runs to the bottom of the screen; `short`: the same on a short one. */
  under: keyof typeof BOTTOM;
  /** Over the whole screen: the caller's choice, since a `full` moment keeps to the middle while there's a message to read. */
  full?: boolean;
  /** Left out where its words don't fit: with the keyboard up, only what is left under the box and the ideas is its. */
  optional?: boolean;
}) => {
  const sheet = useRef<HTMLDivElement>(null);
  const { title, body, tone, form, misses } = callout;
  useLayoutEffect(() => {
    const el = sheet.current;
    if (!el) return;
    fit(el, optional);
    if (typeof ResizeObserver !== "function") return;
    // Its room is only known once the rows have settled, and changes with the keyboard. The words don't change its size.
    const observer = new ResizeObserver(() => fit(el, optional));
    observer.observe(el);
    return () => observer.disconnect();
  }, [title, body, optional]);
  return (
    <div
      aria-hidden="true"
      data-callout={form}
      className={`absolute overflow-hidden ${full ? "inset-0 z-[11]" : `pointer-events-none inset-x-[calc(50%-min(50vw,240px))] -top-1.5 z-[5] ${BOTTOM[under]}`}`}
    >
      <div
        ref={sheet}
        data-fx="callout"
        className={`group/callout flex h-full flex-col items-center justify-center gap-2.5 px-[18px] py-6 text-center data-[tight]:gap-1 data-[tight]:px-3.5 data-[tight]:py-1.5 data-[left-out]:invisible ${THEME.callout[tone]} ${form === "pop" ? "opacity-0" : ""}`}
      >
        {misses ? <BannerMisses misses={misses} /> : null}
        <p data-fx="callout-title" className={`max-w-full shrink-0 text-balance font-black leading-none ${TITLE}`}>{title}</p>
        {body ? <p data-fx="callout-body" className={`max-w-full shrink-0 text-balance font-extrabold leading-[1.18] ${BODY}`}>{body}</p> : null}
      </div>
      {/* Where points set off from: above the words. */}
      <span data-fx="callout-top" className="absolute left-1/2 top-4 h-10 w-0" />
    </div>
  );
};
