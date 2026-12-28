"use client";

import { useEffect, useState } from "react";

/** Below this a screen is short whatever the reason: a small phone's keyboard, or a phone on its side. */
export const SHORT_HEIGHT_PX = 430;
/** With a box focused, a screen this much shorter than it was has its keyboard up. Browser bars take far less. */
export const KEYBOARD_SHARE = 0.8;
/** Below this not even the typing layout fits (a sideways phone with its keyboard up), so it has to scroll. */
export const TIGHT_HEIGHT_PX = 270;
/** This long with no box focused and no change of height, and there is no keyboard. iPhones keep it up for about 300 ms. */
const KEYBOARD_GONE_MS = 700;

export interface FrameSize {
  height: number;
  /** The keyboard is over the page. */
  keyboard: boolean;
}

/** `full`: everything. `short`: a short screen with no keyboard on it. `typing`: the keyboard is up. The `tight` ones may scroll. */
export type FrameMode = "full" | "short" | "short-tight" | "typing" | "typing-tight";

const isShort = ({ height }: FrameSize): boolean => height < SHORT_HEIGHT_PX;
const modeFor = (size: FrameSize): FrameMode => {
  const tight = size.height < TIGHT_HEIGHT_PX;
  if (size.keyboard) return tight ? "typing-tight" : "typing";
  return tight ? "short-tight" : isShort(size) ? "short" : "full";
};

const typingInABox = (): boolean => document.activeElement?.matches("input, textarea") ?? false;

/**
 * Keeps the game inside what the player can see. iPhones open the keyboard over the page instead of shrinking it, and
 * scroll the page behind it, so the frame follows the visual viewport (as Category Blitz does). Returns what `pick`
 * makes of the size, so a screen only redraws when that changes.
 */
const useFrame = <T extends string | boolean>(pick: (size: FrameSize) => T, first: T): T => {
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
      root.style.setProperty("--cs-top", `${Math.round(viewport?.offsetTop ?? 0)}px`);
      root.style.setProperty("--cs-height", `${height}px`);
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
      root.style.removeProperty("--cs-top");
      root.style.removeProperty("--cs-height");
    };
  }, [pick]);
  return picked;
};

/** True when the screen is short. For Snatchphrase and the survey, whose layouts fit at any height above it. */
export const useGameFrame = (): boolean => useFrame(isShort, false);

/** Which layout Crowd Sourced's game screen needs right now. */
export const useFrameMode = (): FrameMode => useFrame(modeFor, "full");
