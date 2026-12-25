"use client";

import { useEffect, useLayoutEffect, type RefObject } from "react";

/**
 * What gives way when the screen is too short for its words, first to last (docs/crowd-sourced-phone-clarity-plan.md,
 * "Layout"). Each step is a word in `data-give` on the rows, and the rows' own classes say what it means:
 * `group-data-[give~=strip]/frame:h-[56px]`. Never the question's words, the clock, the status or the box.
 */
const STEPS = {
  /** A question on screen. `chips`: found answers on one line (at the reveal, two columns). `list`: they scroll. */
  play: ["chips", "strip", "name", "question", "status", "list"],
  /** The same with the keyboard up. `found`: no found answers. */
  typing: ["found", "question", "ideas"],
  /** Halftime and the finish. */
  still: ["stage", "title"],
} as const;

export type Layout = keyof typeof STEPS;

/** A phone narrower or shorter than this starts from the smaller sizes (`small`), so a screen doesn't change size with every phase. */
const SMALL = { width: 380, height: 700 };

/** Where the last row ends. Layout only: a row that is being animated counts where it belongs. */
const bottomOf = (rows: HTMLElement): number =>
  Math.max(0, ...[...rows.children].map((row) => (row as HTMLElement).offsetTop + (row as HTMLElement).offsetHeight));

const squeeze = (frame: HTMLElement, layout: Layout): void => {
  const rows = frame.firstElementChild as HTMLElement;
  const { clientWidth, clientHeight } = frame;
  const small = clientWidth < SMALL.width || (layout !== "typing" && clientHeight < SMALL.height);
  const give: string[] = small ? ["small"] : [];
  const fits = (): boolean => bottomOf(rows) <= clientHeight - (parseFloat(getComputedStyle(rows).paddingBottom) || 0) + 0.5;
  rows.dataset.give = give.join(" ");
  for (const step of STEPS[layout]) {
    if (fits()) return;
    give.push(step);
    rows.dataset.give = give.join(" ");
  }
};

/** Makes the rows (the frame's first child) fit the frame, before each change is painted. `key` names the rows there are. */
export const useSqueeze = (frame: RefObject<HTMLElement | null>, layout: Layout, key: string): void => {
  useLayoutEffect(() => {
    if (frame.current) squeeze(frame.current, layout);
  });
  // What changes without the frame being drawn again: the phone's size, a message under the box, the font arriving.
  useEffect(() => {
    const el = frame.current;
    if (!el || typeof ResizeObserver !== "function") return;
    let raf = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => squeeze(el, layout));
    });
    observer.observe(el);
    for (const row of el.firstElementChild?.children ?? []) observer.observe(row);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [frame, layout, key]);
};
