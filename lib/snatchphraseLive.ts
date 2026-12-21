// How a screen keeps its copy of a Snatchphrase room (docs/snatchphrase-plan.md "Kick → broadcast protocol"). Pure, so the
// phone (and later the TV) share one set of rules: replies and broadcasts can arrive late, twice or out of order, and
// what has been shown is never taken back.

import { SOLVED_HOLD_MS, MATCH_STANDINGS_MS } from "@/lib/snatchphraseShared";
import type { SnatchphrasePublicState, SnatchphrasePuzzlePublic, SnatchphraseRevealedLetter, SnatchphraseStanding } from "@/types";

export const SNATCHPHRASE_EVENTS = ["puzzle_started", "letters_revealed", "puzzle_solved", "puzzle_ended", "match_complete"] as const;
export type SnatchphraseEvent = (typeof SNATCHPHRASE_EVENTS)[number];

/** Phones spread their kicks over this long, so a room doesn't ask all at once. */
export const KICK_JITTER_MS = 1_500;
/** Waits between tries when a kick didn't move the room on. After these the safety poll takes over. */
export const KICK_RETRY_MS = [1_000, 3_000] as const;
export const SAFETY_POLL_MS = 20_000;
export const DISCONNECTED_POLL_MS = 3_000;

/** How long to wait before kicking for the change due at `dueAtMs` (server clock). */
export const kickDelayMs = (dueAtMs: number, offsetMs: number, phoneNowMs: number, random: number): number =>
  Math.max(0, dueAtMs - (phoneNowMs + offsetMs)) + Math.round(random * KICK_JITTER_MS);

/** Whole seconds until `dueAtMs` (server clock), never negative. */
export const secondsUntil = (dueAtMs: number, offsetMs: number, phoneNowMs: number): number =>
  Math.max(0, Math.ceil((dueAtMs - (phoneNowMs + offsetMs)) / 1_000));

/** A reply to a GET, kick or guess, taken into what the screen already shows. */
export const mergeSnatchphraseState = (
  prev: SnatchphrasePublicState | null,
  next: SnatchphrasePublicState,
): SnatchphrasePublicState => {
  if (!prev) return next;
  // An older reply overtaken on the way here. By when each was read, not when it left: a kick broadcasts before replying.
  if ((next.snapshotAtMs ?? 0) < (prev.snapshotAtMs ?? 0)) return prev;
  const was = prev.puzzle;
  const is = next.puzzle;
  if (!was || !is) return next;
  // Read while the next puzzle was still being saved.
  if (was.id !== is.id) return is.startedAtMs < was.startedAtMs ? prev : next;

  // Same puzzle: out stays out, solved stays solved, a letter shown stays shown, a closed puzzle stays closed.
  const viewer = next.viewer
    ? {
        ...next.viewer,
        eliminated: next.viewer.eliminated || Boolean(prev.viewer?.eliminated),
        solved: next.viewer.solved || Boolean(prev.viewer?.solved),
      }
    : prev.viewer;
  if (was.status !== "open" && is.status === "open") {
    return { ...next, viewer, phase: prev.phase, phaseEndsAtMs: prev.phaseEndsAtMs, puzzle: was };
  }
  if (is.status === "open" && was.step > is.step) {
    return { ...next, viewer, phaseEndsAtMs: prev.phaseEndsAtMs, puzzle: { ...is, step: was.step, revealed: was.revealed } };
  }
  return { ...next, viewer };
};

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;

const puzzleIn = (value: unknown): SnatchphrasePuzzlePublic | null => {
  const puzzle = record(value);
  return puzzle && typeof puzzle.id === "string" && Array.isArray(puzzle.layout) && Array.isArray(puzzle.revealed)
    ? (puzzle as unknown as SnatchphrasePuzzlePublic)
    : null;
};

const viewerForNewPuzzle = (state: SnatchphrasePublicState, sameMatch: boolean): SnatchphrasePublicState["viewer"] =>
  state.viewer ? { eliminated: false, solved: false, matchPoints: sameMatch ? state.viewer.matchPoints : 0 } : null;

/**
 * A broadcast taken into what the screen shows. Returns `state` itself when the message is old, for another puzzle or
 * malformed. With nothing loaded yet there is nothing to change: the first GET brings it all.
 */
export const applySnatchphraseEvent = (
  state: SnatchphrasePublicState | null,
  event: SnatchphraseEvent,
  payload: unknown,
): SnatchphrasePublicState | null => {
  const body = record(payload);
  if (!state || !body) return state;
  const current = state.puzzle;

  if (event === "letters_revealed") {
    const step = Number(body.step);
    if (!current || current.id !== body.puzzleId || current.status !== "open" || !(step > current.step)) return state;
    if (!Array.isArray(body.revealed)) return state;
    return {
      ...state,
      phaseEndsAtMs: Math.min(current.endsAtMs, current.startedAtMs + (step + 1) * current.revealIntervalMs),
      puzzle: { ...current, step, revealed: body.revealed as SnatchphraseRevealedLetter[] },
    };
  }

  if (event === "match_complete") {
    if (state.matchId !== body.matchId || !Array.isArray(body.standings) || current?.closedAtMs == null) return state;
    // Broadcasts name nobody as "me"; usernames are unique, so the rows already marked carry over.
    const mine = new Set(state.standings.filter((row) => row.isMe).map((row) => row.name));
    return {
      ...state,
      phase: "standings",
      phaseEndsAtMs: current.closedAtMs + SOLVED_HOLD_MS + MATCH_STANDINGS_MS,
      standings: (body.standings as SnatchphraseStanding[]).map((row) => ({ ...row, isMe: mine.has(row.name) })),
    };
  }

  const puzzle = puzzleIn(body.puzzle);
  if (!puzzle) return state;
  const same = current?.id === puzzle.id;
  if (!same && current && puzzle.startedAtMs <= current.startedAtMs) return state;

  if (event === "puzzle_started") {
    if (same || typeof body.matchId !== "string") return state;
    const sameMatch = body.matchId === state.matchId;
    return {
      ...state,
      phase: "open",
      phaseEndsAtMs: puzzle.startedAtMs + puzzle.revealIntervalMs,
      live: true,
      matchId: body.matchId,
      puzzle,
      standings: sameMatch ? state.standings : [],
      viewer: viewerForNewPuzzle(state, sameMatch),
      serverNowMs: Math.max(state.serverNowMs, Number(body.serverNowMs) || 0),
      snapshotAtMs: Math.max(state.snapshotAtMs ?? 0, Number(body.snapshotAtMs) || 0),
    };
  }

  // puzzle_solved / puzzle_ended. A solve may correct "ended"; nothing corrects a solve.
  if (same && current.status === "solved") return state;
  if (same && event === "puzzle_ended" && current.status === "unsolved") return state;
  return {
    ...state,
    phase: "hold",
    phaseEndsAtMs: puzzle.closedAtMs === null ? null : puzzle.closedAtMs + SOLVED_HOLD_MS,
    live: true,
    puzzle,
    viewer: same ? state.viewer : viewerForNewPuzzle(state, true),
  };
};
