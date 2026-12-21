// Snatchphrase scoring (docs/snatchphrase-plan.md D5). The solve RPC `snatchphrase_submit_guess` computes the same
// numbers on the database's clock; tests/lib.snatchphrase-shared.test.ts pins the SQL constants to these.

/** Points for solving, before hidden letters. */
export const BASE_POINTS = 10;

/** Extra points for each letter still hidden at the moment of the solve. */
export const POINTS_PER_HIDDEN = 1;

/** Base points for a solve with `hidden` letters still hidden (before any Prize campaign multiplier). */
export const basePointsFor = (hidden: number): number =>
  BASE_POINTS + POINTS_PER_HIDDEN * Math.max(0, Math.floor(Number.isFinite(hidden) ? hidden : 0));
