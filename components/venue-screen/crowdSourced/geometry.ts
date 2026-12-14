// Where things are on the TV's round screen, in the 1920×1080 design frame (the Phase 1 mockups). Fixed, so a card or a
// chip can fly to a place without measuring anything.

import { slotX } from "@/components/venue-screen/crowdSourced/tvCrowd";
import type { TeamId } from "@/lib/crowdSourced/types";

export const STAGE_AT = { left: 490, top: 250 } as const;
export const DUGOUT = { top: 250, bottom: 40, side: 40, width: 420 } as const;
export const RAIL_ROW = 52;
/** A dugout has room for this many guesses under five players: the newest stay. */
export const RAIL_SHOWS = 6;

export const POT_AT = { x: 620, y: 975 } as const;
export const SCORE_AT: Record<TeamId, { x: number; y: number }> = { regulars: { x: 150, y: 370 }, walk_ins: { x: 1570, y: 370 } };
export const STAGE_MIDDLE = { x: 960, y: 500 } as const;

/** Room for a label whose answer takes two lines. */
export const LABEL_ROW = 116;

/** With five answers or more the labels stand in two rows, so each has room for its words. */
export const labelBox = (slot: number, slots: number): { left: number; top: number; width: number; compact: boolean } => {
  const compact = slots >= 5;
  // The end labels are pushed in from the edge, so the width also leaves the next label in their row clear of them.
  const width = compact ? Math.min(230, Math.floor(((2.5 * 940) / slots - 8) / 1.5)) : Math.min(210, 940 / Math.max(1, slots) - 10);
  const left = Math.min(940 - width - 4, Math.max(4, slotX(slot, slots) - width / 2));
  return { left, top: compact ? 10 + (slot % 2) * LABEL_ROW : 16, width, compact };
};

export const labelMiddle = (slot: number, slots: number): { x: number; y: number } => {
  const box = labelBox(slot, slots);
  return { x: STAGE_AT.left + box.left + box.width / 2, y: STAGE_AT.top + box.top + 45 };
};

/** The line a missed guess lands on, under a team of `players`. */
export const railSpot = (team: TeamId, players: number, row: number): { x: number; y: number } => ({
  x: team === "regulars" ? DUGOUT.side + DUGOUT.width / 2 : 1920 - DUGOUT.side - DUGOUT.width / 2,
  y: 500 + players * 46 + Math.min(row, RAIL_SHOWS - 1) * RAIL_ROW,
});
