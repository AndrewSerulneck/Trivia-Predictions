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
  /** The same on a short screen. `found`: no found answers. */
  short: ["found", "question", "ideas"],
  /** The keyboard is up, and there's a box: the question, the clock, the box and ideas are all there is. */
  typing: ["ideas", "question"],
  /** Halftime and the finish. */
  still: ["stage", "title"],
} as const;

export type Layout = keyof typeof STEPS;

/** A phone narrower or shorter than this starts from the smaller sizes (`small`), so a screen doesn't change size with every phase. */
const SMALL = { width: 380, height: 700 };

/** Where the last row ends, to the pixel. Layout only: a row that is being animated counts where it belongs. */
const bottomOf = (rows: HTMLElement): number =>
  Math.max(0, ...[...rows.children].map((row) => (row as HTMLElement).offsetTop + (row as HTMLElement).offsetHeight));

/** The area (`[data-area]`) can be made shorter than its rows (`list`), which then lie over the box. A banner in it sticks out on purpose. */
const areaHolds = (rows: HTMLElement): boolean => {
  const area = rows.querySelector<HTMLElement>("[data-area]");
  const inside = [...(area?.children ?? [])].filter((row): row is HTMLElement => row instanceof HTMLElement && !row.hasAttribute("data-callout"));
  return !area || inside.every((row) => row.offsetTop + row.offsetHeight <= area.clientHeight + 1);
};

/** Nothing left to give (very large text): the frame scrolls after all, so that every word can be reached. */
const SCROLL = "scroll";

const squeeze = (frame: HTMLElement, layout: Layout): void => {
  const rows = frame.firstElementChild as HTMLElement;
  const { clientWidth, clientHeight } = frame;
  const small = clientWidth < SMALL.width || (layout !== "typing" && layout !== "short" && clientHeight < SMALL.height);
  const give: string[] = small ? ["small"] : [];
  const fits = (): boolean => bottomOf(rows) <= clientHeight - (parseFloat(getComputedStyle(rows).paddingBottom) || 0) + 1 && areaHolds(rows);
  // Measured as if it didn't scroll, then put back where the player had scrolled it to.
  const { scrollTop } = frame;
  const scrolled = frame.hasAttribute("data-scroll");
  frame.removeAttribute("data-scroll");
  rows.dataset.give = give.join(" ");
  for (const step of STEPS[layout]) {
    if (fits()) return;
    give.push(step);
    rows.dataset.give = give.join(" ");
  }
  // Halftime and the finish may scroll as they are.
  if (layout === "still" || fits()) return;
  rows.dataset.give = [...give, SCROLL].join(" ");
  frame.toggleAttribute("data-scroll", true);
  // The browser brought the box into view before there was anything to scroll.
  const box = document.activeElement;
  if (scrolled || !(layout === "typing" || layout === "short") || !box || !rows.contains(box)) {
    frame.scrollTop = scrollTop;
    return;
  }
  // Not `scrollIntoView`: that would also move the page behind.
  frame.scrollTop = 0;
  frame.scrollTop = Math.max(0, box.getBoundingClientRect().bottom - frame.getBoundingClientRect().bottom);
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
