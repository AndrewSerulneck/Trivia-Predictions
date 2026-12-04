// How much the crowd draws (docs/crowd-sourced-plan.md Phase 8: 50 frames a second on a mid-range Android, quality steps
// down by itself). Never off: at the lowest step people still run, and only stand still in between.
import { createFrameWatchdog } from "@/components/venue-screen/fx/fxQuality";

export type Quality = "full" | "lite" | "low";

/** Slower than this over a second (50 frames a second), and it draws less. */
export const FRAME_BUDGET_MS = 20;
/** After a step down frames aren't judged for this long, so one slow spell costs one step. */
export const HOLD_MS = 1_500;

/** Between frames while the crowd only stands about. */
export const idleGapMs = (tier: Quality): number => (tier === "full" ? 40 : tier === "lite" ? 80 : Infinity);

export const backingScale = (dpr: number, tier: Quality): number => Math.min(Math.max(dpr, 1), tier === "full" ? 2 : tier === "lite" ? 1.5 : 1.25);

export interface QualityMeter {
  tier: () => Quality;
  /** One frame of a moment being played. True when it made the quality step down. */
  frame: (frameMs: number, t: number) => boolean;
  /** The loop stopped: the next frame isn't a slow one. */
  rest: () => void;
}

export const createQuality = (): QualityMeter => {
  const watchdog = createFrameWatchdog({ budgetMs: FRAME_BUDGET_MS });
  let tier: Quality = "full";
  let holdUntil = 0;
  return {
    tier: () => tier,
    frame: (frameMs, t) => {
      if (tier === "low" || t < holdUntil || !watchdog.sample(frameMs, t)) return false;
      tier = tier === "full" ? "lite" : "low";
      holdUntil = t + HOLD_MS;
      watchdog.reset();
      return true;
    },
    rest: () => watchdog.reset(),
  };
};
