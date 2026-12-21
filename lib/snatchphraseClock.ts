// Snatchphrase timeline (docs/snatchphrase-plan.md "Timeline"). Pure: every answer is derived from a puzzle's start, its
// letter count and a "now" on the SERVER's clock (the database's, as lib/snatchphrase.ts reads it). A phone's own clock
// never decides anything; phones only use these to know when to look again.
//
// SQL mirrors: snatchphrase_submit_guess (revealed count at a solve) and snatchphrase_drive (lifecycle), both pinned to
// the constants in lib/snatchphraseShared.ts by tests/lib.snatchphrase-engine.test.ts.

import {
  DRIVE_GRACE_MS,
  MATCH_STANDINGS_MS,
  PUZZLES_PER_MATCH,
  REVEAL_INTERVAL_MS,
  SOLVED_HOLD_MS,
  STALE_MATCH_MS,
} from "@/lib/snatchphraseShared";

const whole = (n: number): number => (Number.isFinite(n) ? Math.floor(n) : 0);

/** Letters shown at `nowMs`: one per REVEAL_INTERVAL_MS after the start, none before it, never more than the puzzle has. */
export const revealedCount = (startedAtMs: number, letterCount: number, nowMs: number): number =>
  Math.min(Math.max(0, whole(letterCount)), Math.max(0, Math.floor((nowMs - startedAtMs) / REVEAL_INTERVAL_MS)));

/** Letters still hidden at `nowMs`. */
export const hiddenAt = (startedAtMs: number, letterCount: number, nowMs: number): number =>
  Math.max(0, whole(letterCount)) - revealedCount(startedAtMs, letterCount, nowMs);

/** When an unsolved puzzle ends: the moment its last letter appears. Held to this by a CHECK in SQL. */
export const endsAt = (startedAtMs: number, letterCount: number): number =>
  startedAtMs + Math.max(0, whole(letterCount)) * REVEAL_INTERVAL_MS;

/**
 * The next reveal moment strictly after `nowMs` (the last one is `endsAt`), or null once the puzzle has ended. Phones
 * kick the server at these.
 */
export const nextBoundaryMs = (startedAtMs: number, letterCount: number, nowMs: number): number | null => {
  const end = endsAt(startedAtMs, letterCount);
  if (nowMs >= end) return null;
  if (nowMs < startedAtMs) return startedAtMs + REVEAL_INTERVAL_MS;
  return startedAtMs + (revealedCount(startedAtMs, letterCount, nowMs) + 1) * REVEAL_INTERVAL_MS;
};

export type SnatchphrasePuzzleStatus = "open" | "solved" | "unsolved";

/** What a puzzle row says about itself, in epoch ms. */
export type SnatchphrasePuzzleTiming = {
  index: number;
  letterCount: number;
  startedAtMs: number;
  endsAtMs: number;
  status: SnatchphrasePuzzleStatus;
  solvedAtMs: number | null;
};

/**
 * The status a puzzle really has at `nowMs`. A row still `open` past its end is unsolved: the database marks it lazily
 * (snatchphrase_drive), but every letter is due by then, so showing it as ended reveals nothing early.
 */
export const effectiveStatus = (puzzle: SnatchphrasePuzzleTiming, nowMs: number): SnatchphrasePuzzleStatus => {
  if (puzzle.status === "solved") return "solved";
  if (puzzle.status === "unsolved" || nowMs >= puzzle.endsAtMs) return "unsolved";
  return "open";
};

/** When the puzzle stopped being playable (solve or end), or null while it's open. */
export const closedAtMs = (puzzle: SnatchphrasePuzzleTiming, nowMs: number): number | null => {
  const status = effectiveStatus(puzzle, nowMs);
  if (status === "solved") return puzzle.solvedAtMs ?? puzzle.endsAtMs;
  if (status === "unsolved") return puzzle.endsAtMs;
  return null;
};

/**
 * What a room is showing:
 * - `open`: a puzzle is in play.
 * - `hold`: the winner / answer card between puzzles (and after puzzle 5, before standings).
 * - `standings`: the match is over; its standings show.
 * - `idle`: nothing is showing (no match, an abandoned or stale one, or nobody drove the room on at a boundary).
 */
export type SnatchphrasePhase = "idle" | "open" | "hold" | "standings";

export type SnatchphraseMatchTiming = {
  status: "active" | "complete" | "abandoned";
  lastDrivenAtMs: number;
};

export type SnatchphrasePhaseInfo = {
  phase: SnatchphrasePhase;
  /**
   * When this phase changes next on the clock (a reveal, the card's end, the standings' end), or null when idle. An
   * open game page kicks the server at this moment; the server only acts on it if it is really due.
   */
  phaseEndsAtMs: number | null;
};

const IDLE: SnatchphrasePhaseInfo = { phase: "idle", phaseEndsAtMs: null };

/**
 * The room's phase at `nowMs`, from its latest match and that match's latest puzzle. Mirrors snatchphrase_drive's
 * lifecycle; where the driver would have moved on but nobody drove (only peeks looked), the card stays up for
 * DRIVE_GRACE_MS past its end and then the room reads idle, so a TV doesn't hold a stale answer for ten minutes.
 */
export const derivePhase = (
  match: SnatchphraseMatchTiming | null,
  latest: SnatchphrasePuzzleTiming | null,
  nowMs: number,
): SnatchphrasePhaseInfo => {
  if (!match || !latest || match.status === "abandoned") return IDLE;
  if (match.status === "active" && nowMs - match.lastDrivenAtMs >= STALE_MATCH_MS) return IDLE;

  const closedAt = closedAtMs(latest, nowMs);
  if (closedAt === null) {
    return { phase: "open", phaseEndsAtMs: nextBoundaryMs(latest.startedAtMs, latest.letterCount, nowMs) };
  }

  const cardEnds = closedAt + SOLVED_HOLD_MS;
  if (latest.index < PUZZLES_PER_MATCH) {
    // The next puzzle starts when a game page drives at cardEnds; until then (plus grace) keep the card.
    return nowMs < cardEnds + DRIVE_GRACE_MS ? { phase: "hold", phaseEndsAtMs: cardEnds } : IDLE;
  }
  if (nowMs < cardEnds) return { phase: "hold", phaseEndsAtMs: cardEnds };
  const standingsEnd = cardEnds + MATCH_STANDINGS_MS;
  return nowMs < standingsEnd ? { phase: "standings", phaseEndsAtMs: standingsEnd } : IDLE;
};
