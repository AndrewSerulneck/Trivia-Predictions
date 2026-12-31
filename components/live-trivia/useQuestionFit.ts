"use client";

import { useLayoutEffect, type RefObject } from "react";

/** px. Below the smallest the question scrolls inside its own space: it is never cut. */
const LARGEST = { open: 34, compact: 30, picture: 20 };
const SMALLEST = 14;
/** The words stop here for a larger picture; for all of the question to fit beside the smallest one, they go on shrinking. */
const ENOUGH = { open: 18, compact: 15 };
/** The part of the space the picture should get, before the words stop shrinking for it. */
const PICTURE_SHARE = { open: 0.5, compact: 0.65 };
/** The smallest picture, with its credit when the keyboard is down, and the space under it, as QuestionScreen draws them. */
const LEAST_PICTURE = { open: 64, compact: 40 };
const GAP = 8;

/** The biggest size, in whole px, at which `fits` holds; `smallest` when none does. */
export const biggestThatFits = (largest: number, smallest: number, fits: (size: number) => boolean): number => {
  for (let size = largest; size > smallest; size -= 1) if (fits(size)) return size;
  return smallest;
};

/**
 * Makes the question as large as its space allows (docs/live-trivia-phone-hierarchy-plan.md, Phase 4). `space` is what the bar, the
 * clock and the answer box leave, whatever is in it; `words` is the question in it. Sets the variable --lt-question on `space`.
 */
export const useQuestionFit = (
  space: RefObject<HTMLElement | null>,
  words: RefObject<HTMLElement | null>,
  { text, compact, picture }: { text: string; compact: boolean; picture: boolean }
): void => {
  useLayoutEffect(() => {
    const box = space.current;
    const block = words.current;
    if (!box || !block) return;
    const mode = compact ? "compact" : "open";
    const fit = () => {
      const height = box.clientHeight;
      const room = picture ? height * (1 - PICTURE_SHARE[mode]) - GAP : height;
      const leastRoom = picture ? height - LEAST_PICTURE[mode] - GAP : height;
      const set = (size: number) => box.style.setProperty("--lt-question", `${size}px`);
      // offsetHeight, not the scroll height: the words slide in from below, and that isn't part of their size.
      set(
        biggestThatFits(picture && compact ? LARGEST.picture : LARGEST[mode], SMALLEST, (size) => {
          set(size);
          return block.offsetHeight <= (picture && size <= ENOUGH[mode] ? leastRoom : room) && block.scrollWidth <= block.clientWidth;
        })
      );
    };
    fit();
    // The keyboard, a line under the box, or a new font.
    const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    watcher?.observe(box);
    document.fonts?.addEventListener?.("loadingdone", fit);
    return () => {
      watcher?.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", fit);
    };
  }, [space, words, text, compact, picture]);
};
