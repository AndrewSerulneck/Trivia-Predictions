"use client";

import { useVisibleFrame, type FrameSize } from "@/lib/useVisibleFrame";

/** Below this a screen is short whatever the reason: a small phone's keyboard, or a phone on its side. */
export const SHORT_HEIGHT_PX = 430;
/** Below this not even the typing layout fits (a sideways phone with its keyboard up), so it has to scroll. */
export const TIGHT_HEIGHT_PX = 270;

/** `full`: everything. `short`: a short screen with no keyboard on it. `typing`: the keyboard is up. The `tight` ones may scroll. */
export type FrameMode = "full" | "short" | "short-tight" | "typing" | "typing-tight";

const isShort = ({ height }: FrameSize): boolean => height < SHORT_HEIGHT_PX;
const modeFor = (size: FrameSize): FrameMode => {
  const tight = size.height < TIGHT_HEIGHT_PX;
  if (size.keyboard) return tight ? "typing-tight" : "typing";
  return tight ? "short-tight" : isShort(size) ? "short" : "full";
};

/** True when the screen is short. For Snatchphrase and the survey, whose layouts fit at any height above it. */
export const useGameFrame = (): boolean => useVisibleFrame("cs", isShort, false);

/** Which layout Crowd Sourced's game screen needs right now. */
export const useFrameMode = (): FrameMode => useVisibleFrame("cs", modeFor, "full");
