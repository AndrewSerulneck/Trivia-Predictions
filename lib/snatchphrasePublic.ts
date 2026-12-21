import "server-only";

// Snatchphrase: THE ONLY CODE THAT TURNS PUZZLE DATA INTO ANYTHING A PHONE OR TV SEES (docs/snatchphrase-plan.md
// "What never leaves the server"; standing rule, pinned by tests/snatchphrase-contract.test.ts).
//
// The database hands the server a snapshot that holds every puzzle's answer and reveal order
// (snatchphrase_snapshot_at). This module parses it and builds:
//   * the state a GET / kick / guess returns (toPublicState), and
//   * every Realtime broadcast payload (the *Payload builders).
// Rules, checked by tests/lib.snatchphrase-public.test.ts for every second of every fixture puzzle:
//   * a letter leaves only once the server clock has made it due (revealedCount at the snapshot's own "now");
//   * the phrase leaves only once the puzzle is over (solved, or its last letter's moment has passed);
//   * a player id never leaves; names only, plus an `isMe` flag for the viewer's own rows.

import {
  closedAtMs,
  derivePhase,
  effectiveStatus,
  revealedCount,
  type SnatchphraseMatchTiming,
  type SnatchphrasePuzzleStatus,
  type SnatchphrasePuzzleTiming,
} from "@/lib/snatchphraseClock";
import { layoutLetterCount, type SnatchphraseLayout } from "@/lib/snatchphraseNormalize";
import {
  snatchphraseChannelName,
  PUZZLES_PER_MATCH,
  REVEAL_INTERVAL_MS,
  STANDINGS_LIMIT,
} from "@/lib/snatchphraseShared";
import type {
  SnatchphrasePublicState,
  SnatchphrasePuzzlePublic,
  SnatchphraseRevealedLetter,
  SnatchphraseStanding,
} from "@/types";

// ── The snapshot (server only) ───────────────────────────────────────────────────────────────────────────────────

/** A puzzle's answer and reveal order. Never sent anywhere as is. */
type SnatchphraseSecret = { phrase: string; answer: string; revealOrder: number[] };

export type SnatchphraseSnapshotPuzzle = SnatchphrasePuzzleTiming & {
  id: string;
  category: string;
  layout: SnatchphraseLayout;
  broadcastStep: number;
  hiddenAtSolve: number | null;
  basePoints: number | null;
  pointsAwarded: number | null;
  /** Server only: used for `isMe` and to group standings, never emitted. */
  winnerUserId: string | null;
  winnerUsername: string | null;
  /** The viewer's own attempt on this puzzle: true right, false wrong, null none (or no viewer). */
  viewerAttempt: boolean | null;
  secret: SnatchphraseSecret;
};

export type SnatchphraseSnapshotMatch = SnatchphraseMatchTiming & {
  id: string;
  startedAtMs: number;
  completedAtMs: number | null;
};

export type SnatchphraseSnapshot = {
  /** The database's clock when the snapshot was taken (ms epoch). Every clock decision here uses it. */
  nowMs: number;
  match: SnatchphraseSnapshotMatch | null;
  /** The match's puzzles, by index. */
  puzzles: SnatchphraseSnapshotPuzzle[];
};

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);

const num = (value: unknown, field: string): number => {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) throw new Error(`snatchphrase snapshot: ${field} is not a number`);
  return n;
};
const numOrNull = (value: unknown, field: string): number | null => (value === null || value === undefined ? null : num(value, field));
const str = (value: unknown, field: string): string => {
  if (typeof value !== "string") throw new Error(`snatchphrase snapshot: ${field} is not a string`);
  return value;
};
const strOrNull = (value: unknown): string | null => (typeof value === "string" ? value : null);

const PUZZLE_STATUSES: readonly SnatchphrasePuzzleStatus[] = ["open", "solved", "unsolved"];
const MATCH_STATUSES: readonly SnatchphraseMatchTiming["status"][] = ["active", "complete", "abandoned"];

const parsePuzzle = (raw: unknown): SnatchphraseSnapshotPuzzle => {
  if (!isObject(raw)) throw new Error("snatchphrase snapshot: puzzle is not an object");
  const status = raw.status as SnatchphrasePuzzleStatus;
  if (!PUZZLE_STATUSES.includes(status)) throw new Error("snatchphrase snapshot: bad puzzle status");
  const letterCount = num(raw.letter_count, "letter_count");
  const layout = raw.layout as SnatchphraseLayout;
  if (!Array.isArray(layout) || layoutLetterCount(layout) !== letterCount) {
    throw new Error("snatchphrase snapshot: layout doesn't match the letter count");
  }
  const answer = str(raw.answer_normalized, "answer_normalized");
  const revealOrder = Array.isArray(raw.reveal_order) ? raw.reveal_order.map((v) => num(v, "reveal_order")) : [];
  const sorted = [...revealOrder].sort((a, b) => a - b);
  if (answer.length !== letterCount || !/^[A-Z]+$/.test(answer) || sorted.some((v, i) => v !== i) || sorted.length !== letterCount) {
    // Never build a board from secrets that don't line up: a wrong index could show the wrong letter.
    throw new Error("snatchphrase snapshot: secrets don't match the puzzle");
  }
  return {
    id: str(raw.id, "id"),
    index: num(raw.puzzle_index, "puzzle_index"),
    category: str(raw.category, "category"),
    layout,
    letterCount,
    startedAtMs: num(raw.started_at_ms, "started_at_ms"),
    endsAtMs: num(raw.ends_at_ms, "ends_at_ms"),
    status,
    solvedAtMs: numOrNull(raw.solved_at_ms, "solved_at_ms"),
    broadcastStep: num(raw.broadcast_step, "broadcast_step"),
    hiddenAtSolve: numOrNull(raw.hidden_at_solve, "hidden_at_solve"),
    basePoints: numOrNull(raw.base_points, "base_points"),
    pointsAwarded: numOrNull(raw.points_awarded, "points_awarded"),
    winnerUserId: strOrNull(raw.winner_user_id),
    winnerUsername: strOrNull(raw.winner_username),
    viewerAttempt: typeof raw.viewer_attempt === "boolean" ? raw.viewer_attempt : null,
    secret: { phrase: str(raw.phrase, "phrase"), answer, revealOrder },
  };
};

/** Parses snatchphrase_snapshot_at's JSON (as returned by snatchphrase_peek / snatchphrase_drive). Throws if malformed. */
export const parseSnatchphraseSnapshot = (raw: unknown): SnatchphraseSnapshot => {
  if (!isObject(raw)) throw new Error("snatchphrase snapshot: not an object");
  const m = raw.match;
  let match: SnatchphraseSnapshotMatch | null = null;
  if (isObject(m)) {
    const status = m.status as SnatchphraseMatchTiming["status"];
    if (!MATCH_STATUSES.includes(status)) throw new Error("snatchphrase snapshot: bad match status");
    match = {
      id: str(m.id, "match.id"),
      status,
      startedAtMs: num(m.started_at_ms, "match.started_at_ms"),
      lastDrivenAtMs: num(m.last_driven_at_ms, "match.last_driven_at_ms"),
      completedAtMs: numOrNull(m.completed_at_ms, "match.completed_at_ms"),
    };
  }
  const puzzles = (Array.isArray(raw.puzzles) ? raw.puzzles : []).map(parsePuzzle).sort((a, b) => a.index - b.index);
  return { nowMs: num(raw.now_ms, "now_ms"), match, puzzles };
};

// ── Public builders ──────────────────────────────────────────────────────────────────────────────────────────────

/** The first `count` letters of the reveal order, with their letters. */
const lettersFor = (puzzle: SnatchphraseSnapshotPuzzle, count: number): SnatchphraseRevealedLetter[] =>
  puzzle.secret.revealOrder
    .slice(0, Math.max(0, Math.min(count, puzzle.letterCount)))
    .map((position) => ({ position, letter: puzzle.secret.answer[position] }));

/** Letters the clock has made due at `nowMs` while the puzzle is open (always fewer than all of them). */
const dueWhileOpen = (puzzle: SnatchphraseSnapshotPuzzle, nowMs: number): number =>
  Math.min(revealedCount(puzzle.startedAtMs, puzzle.letterCount, nowMs), puzzle.letterCount - 1);

const pointsOf = (puzzle: SnatchphraseSnapshotPuzzle): number => puzzle.pointsAwarded ?? puzzle.basePoints ?? 0;

/**
 * One puzzle as phones and TVs see it at `nowMs`. While open: layout, category, timing and only the letters due by
 * now. Once over: the phrase, every letter, and the winner (name, not id).
 */
export const toPublicPuzzle = (
  puzzle: SnatchphraseSnapshotPuzzle,
  nowMs: number,
  viewerUserId: string | null,
): SnatchphrasePuzzlePublic => {
  const status = effectiveStatus(puzzle, nowMs);
  const closedAt = closedAtMs(puzzle, nowMs);
  const open = status === "open";
  const revealed = open ? lettersFor(puzzle, dueWhileOpen(puzzle, nowMs)) : lettersFor(puzzle, puzzle.letterCount);
  const cluesAtClose =
    status === "solved"
      ? puzzle.letterCount - (puzzle.hiddenAtSolve ?? 0)
      : status === "unsolved"
        ? puzzle.letterCount
        : null;
  return {
    id: puzzle.id,
    index: puzzle.index,
    category: puzzle.category,
    layout: puzzle.layout,
    letterCount: puzzle.letterCount,
    startedAtMs: puzzle.startedAtMs,
    endsAtMs: puzzle.endsAtMs,
    revealIntervalMs: REVEAL_INTERVAL_MS,
    status,
    step: revealed.length,
    revealed,
    cluesAtClose,
    phrase: open ? null : puzzle.secret.phrase,
    closedAtMs: closedAt,
    winner:
      status === "solved"
        ? {
            name: puzzle.winnerUsername,
            isMe: viewerUserId !== null && puzzle.winnerUserId === viewerUserId,
            points: pointsOf(puzzle),
            hiddenAtSolve: puzzle.hiddenAtSolve ?? 0,
          }
        : null,
  };
};

/** The match so far, best first: points, then solves, then name. Players who deleted their account drop out. */
export const matchStandings = (
  puzzles: SnatchphraseSnapshotPuzzle[],
  viewerUserId: string | null,
): SnatchphraseStanding[] => {
  const byWinner = new Map<string, SnatchphraseStanding>();
  for (const puzzle of puzzles) {
    if (puzzle.status !== "solved" || !puzzle.winnerUserId) continue;
    const row = byWinner.get(puzzle.winnerUserId) ?? {
      name: puzzle.winnerUsername,
      solves: 0,
      points: 0,
      isMe: viewerUserId !== null && puzzle.winnerUserId === viewerUserId,
    };
    row.solves += 1;
    row.points += pointsOf(puzzle);
    byWinner.set(puzzle.winnerUserId, row);
  }
  return [...byWinner.values()]
    .sort((a, b) => b.points - a.points || b.solves - a.solves || (a.name ?? "").localeCompare(b.name ?? ""))
    .slice(0, STANDINGS_LIMIT);
};

const latestPuzzle = (snapshot: SnatchphraseSnapshot): SnatchphraseSnapshotPuzzle | null =>
  snapshot.puzzles.length > 0 ? snapshot.puzzles[snapshot.puzzles.length - 1] : null;

/**
 * The room's state for one reader. `viewerUserId` null = the TV or a peek without a player. `serverNowMs` is the
 * server clock as the reply leaves (lib/snatchphrase.ts serverNowMs).
 */
export const toPublicState = (
  snapshot: SnatchphraseSnapshot,
  options: { roomId: string; viewerUserId: string | null; serverNowMs: number },
): SnatchphrasePublicState => {
  const { roomId, viewerUserId, serverNowMs } = options;
  const latest = latestPuzzle(snapshot);
  const { phase, phaseEndsAtMs } = derivePhase(snapshot.match, latest, snapshot.nowMs);
  const base = {
    puzzlesPerMatch: PUZZLES_PER_MATCH,
    realtimeChannel: snatchphraseChannelName(roomId),
    serverNowMs,
    snapshotAtMs: snapshot.nowMs,
  };
  if (phase === "idle" || !latest || !snapshot.match) {
    return {
      ...base,
      phase: "idle",
      phaseEndsAtMs: null,
      live: false,
      matchId: null,
      puzzle: null,
      standings: [],
      viewer: viewerUserId ? { eliminated: false, solved: false, matchPoints: 0 } : null,
    };
  }
  return {
    ...base,
    phase,
    phaseEndsAtMs,
    live: true,
    matchId: snapshot.match.id,
    puzzle: toPublicPuzzle(latest, snapshot.nowMs, viewerUserId),
    standings: matchStandings(snapshot.puzzles, viewerUserId),
    viewer: viewerUserId
      ? {
          eliminated: latest.viewerAttempt === false,
          solved: latest.viewerAttempt === true,
          matchPoints: snapshot.puzzles
            .filter((p) => p.status === "solved" && p.winnerUserId === viewerUserId)
            .reduce((sum, p) => sum + pointsOf(p), 0),
        }
      : null,
  };
};

// ── Broadcast payloads (channel snatchphrase:<hash>; nobody's `isMe`) ─────────────────────────────────────────────
// Each returns null when the snapshot doesn't support sending it (wrong puzzle, not in that state), so a caller can't
// broadcast something the clock hasn't allowed yet.

export type SnatchphraseBroadcastEvent =
  | "puzzle_started"
  | "letters_revealed"
  | "puzzle_solved"
  | "puzzle_ended"
  | "match_complete";

const findPuzzle = (snapshot: SnatchphraseSnapshot, puzzleId: string): SnatchphraseSnapshotPuzzle | null =>
  snapshot.puzzles.find((p) => p.id === puzzleId) ?? null;

/** `puzzle_started`: { matchId, puzzle (blank board), serverNowMs, snapshotAtMs }. */
export const puzzleStartedPayload = (
  snapshot: SnatchphraseSnapshot,
  puzzleId: string,
  serverNowMs: number,
): Record<string, unknown> | null => {
  const puzzle = findPuzzle(snapshot, puzzleId);
  if (!puzzle || !snapshot.match || effectiveStatus(puzzle, snapshot.nowMs) !== "open") return null;
  return { matchId: snapshot.match.id, puzzle: toPublicPuzzle(puzzle, snapshot.nowMs, null), serverNowMs, snapshotAtMs: snapshot.nowMs };
};

/**
 * `letters_revealed`: { puzzleId, step, revealed } — the FULL list up to `step`, never a delta, so a missed or
 * out-of-order message can't corrupt a board. `step` is capped at what the clock has made due.
 */
export const lettersRevealedPayload = (
  snapshot: SnatchphraseSnapshot,
  puzzleId: string,
  step: number,
): Record<string, unknown> | null => {
  const puzzle = findPuzzle(snapshot, puzzleId);
  if (!puzzle || effectiveStatus(puzzle, snapshot.nowMs) !== "open") return null;
  const count = Math.min(Math.max(0, Math.floor(step)), dueWhileOpen(puzzle, snapshot.nowMs));
  if (count <= 0) return null;
  return { puzzleId, step: count, revealed: lettersFor(puzzle, count) };
};

/** `puzzle_solved`: { puzzle } with the phrase, every letter and the winner's name and points. */
export const puzzleSolvedPayload = (snapshot: SnatchphraseSnapshot, puzzleId: string): Record<string, unknown> | null => {
  const puzzle = findPuzzle(snapshot, puzzleId);
  if (!puzzle || effectiveStatus(puzzle, snapshot.nowMs) !== "solved") return null;
  return { puzzle: toPublicPuzzle(puzzle, snapshot.nowMs, null) };
};

/** `puzzle_ended`: { puzzle } with the phrase, unsolved. */
export const puzzleEndedPayload = (snapshot: SnatchphraseSnapshot, puzzleId: string): Record<string, unknown> | null => {
  const puzzle = findPuzzle(snapshot, puzzleId);
  if (!puzzle || effectiveStatus(puzzle, snapshot.nowMs) !== "unsolved") return null;
  return { puzzle: toPublicPuzzle(puzzle, snapshot.nowMs, null) };
};

/** `match_complete`: { matchId, standings } (top 10; names, solves, points). */
export const matchCompletePayload = (snapshot: SnatchphraseSnapshot, matchId: string): Record<string, unknown> | null => {
  if (!snapshot.match || snapshot.match.id !== matchId) return null;
  return { matchId, standings: matchStandings(snapshot.puzzles, null) };
};
