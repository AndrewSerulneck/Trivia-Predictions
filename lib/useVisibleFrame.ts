"use client";

import { useEffect, useState } from "react";

/** With a box focused, a screen this much shorter than it was has its keyboard up. Browser bars take far less. */
const KEYBOARD_SHARE = 0.8;
/** This long with no box focused and no change of height, and there is no keyboard. iPhones keep it up for about 300 ms. */
const KEYBOARD_GONE_MS = 700;

export interface FrameSize {
  height: number;
  /** The keyboard is over the page. */
  keyboard: boolean;
}

const typingInABox = (): boolean => document.activeElement?.matches("input, textarea") ?? false;

/**
 * Keeps a full-screen game inside what the player can see. iPhones open the keyboard over the page instead of shrinking it, and
 * scroll the page behind it, so the game's frame follows the visual viewport: a fixed layer that takes its top and height from the
 * two variables set here, `--NAME-top` and `--NAME-height`. (No example class: Tailwind would build it from this comment.) Returns
 * what `pick` makes of the size, so a screen only redraws when that changes. `pick` must be the same function on every render.
 *
 * Whether an iPhone paints what is in the frame only shows in a picture: `npm run crowd-sourced:iphone`, `live-trivia:iphone`.
 */
export const useVisibleFrame = <T extends string | boolean>(name: string, pick: (size: FrameSize) => T, first: T): T => {
  const [picked, setPicked] = useState<T>(first);
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    // The tallest this screen has been at this width: turning the phone starts again.
    let width = 0;
    let tallest = 0;
    let keyboard = false;
    let gone: ReturnType<typeof setTimeout> | undefined;
    const heightNow = () => Math.round(viewport?.height ?? window.innerHeight);
    const apply = () => {
      clearTimeout(gone);
      const height = heightNow();
      root.style.setProperty(`--${name}-top`, `${Math.round(viewport?.offsetTop ?? 0)}px`);
      root.style.setProperty(`--${name}-height`, `${height}px`);
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        tallest = 0;
      }
      tallest = Math.max(tallest, height, window.innerHeight);
      // Focus says it opened. The height coming back says it closed: a box that goes away once an answer is in leaves the
      // keyboard up for a moment. A height that never comes back is the screen's own (split screen): start again from it.
      keyboard = height < tallest * KEYBOARD_SHARE && (keyboard || typingInABox());
      setPicked(pick({ height, keyboard }));
      if (!keyboard || typingInABox()) return;
      gone = setTimeout(() => {
        if (typingInABox() || heightNow() !== height) return;
        tallest = height;
        keyboard = false;
        setPicked(pick({ height, keyboard }));
      }, KEYBOARD_GONE_MS);
    };
    apply();
    window.addEventListener("resize", apply, { passive: true });
    viewport?.addEventListener("resize", apply, { passive: true });
    viewport?.addEventListener("scroll", apply, { passive: true });
    // Some browsers shrink the page before the box has focus.
    document.addEventListener("focusin", apply);
    document.addEventListener("focusout", apply);
    return () => {
      clearTimeout(gone);
      window.removeEventListener("resize", apply);
      viewport?.removeEventListener("resize", apply);
      viewport?.removeEventListener("scroll", apply);
      document.removeEventListener("focusin", apply);
      document.removeEventListener("focusout", apply);
      root.style.removeProperty(`--${name}-top`);
      root.style.removeProperty(`--${name}-height`);
    };
  }, [name, pick]);
  return picked;
};
