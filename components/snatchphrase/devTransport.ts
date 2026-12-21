// Development only (components/snatchphrase/DevSnatchphrase.tsx): a pretend room in the browser that reveals letters on
// this phone's clock. Made-up phrases. Never part of a production build (tests/snatchphrase-phone-contract.test.ts).

import { buildLayout, normalizeGuess } from "@/lib/snatchphraseNormalize";
import type { SnatchphraseEvent } from "@/lib/snatchphraseLive";
import { MATCH_STANDINGS_MS, PUZZLES_PER_MATCH, SOLVED_HOLD_MS } from "@/lib/snatchphraseShared";
import type { SnatchphraseTransport } from "@/lib/snatchphraseTransport";
import type { SnatchphrasePublicState, SnatchphrasePuzzlePublic, SnatchphraseStanding } from "@/types";

const PHRASES: ReadonlyArray<[string, string]> = [
  ["Thing", "A PURPLE TOASTER"],
  ["Place", "THE SLEEPY LIGHTHOUSE"],
  ["Phrase", "DON'T FEED THE ROBOT"],
  ["Food & Drink", "PICKLE-FLAVORED SODA"],
  ["Around the House", "WOBBLY BOOKSHELF"],
];

/** Faster than the real game, so every state can be seen in a minute or two. */
const INTERVAL_MS = 4_000;

type Room = {
  number: number;
  startedAtMs: number;
  solvedAtMs: number | null;
  guessed: boolean;
  points: number[];
};

export const createDevTransport = (): SnatchphraseTransport => {
  const room: Room = { number: 0, startedAtMs: Date.now(), solvedAtMs: null, guessed: false, points: [] };
  let listener: ((event: SnatchphraseEvent, payload: unknown) => void) | null = null;

  const current = () => {
    const [category, phrase] = PHRASES[room.number % PHRASES.length];
    const answer = normalizeGuess(phrase);
    // A fixed, scattered order: every seventh letter, which visits them all unless the length divides by seven.
    const step = answer.length % 7 === 0 ? 5 : 7;
    const order = Array.from({ length: answer.length }, (_, i) => (i * step + 3) % answer.length);
    return { category, phrase, answer, order, endsAtMs: room.startedAtMs + answer.length * INTERVAL_MS };
  };

  const puzzleNow = (now: number): SnatchphrasePuzzlePublic => {
    const { category, phrase, answer, order, endsAtMs } = current();
    const status = room.solvedAtMs !== null ? "solved" : now >= endsAtMs ? "unsolved" : "open";
    const count = status === "open" ? Math.max(0, Math.floor((now - room.startedAtMs) / INTERVAL_MS)) : answer.length;
    const points = room.points[room.number % PUZZLES_PER_MATCH] ?? 0;
    return {
      id: `dev-${room.number}`,
      index: (room.number % PUZZLES_PER_MATCH) + 1,
      category,
      layout: buildLayout(phrase),
      letterCount: answer.length,
      startedAtMs: room.startedAtMs,
      endsAtMs,
      revealIntervalMs: INTERVAL_MS,
      status,
      step: count,
      revealed: order.slice(0, count).map((position) => ({ position, letter: answer[position] })),
      cluesAtClose: status === "open" ? null : count,
      phrase: status === "open" ? null : phrase,
      closedAtMs: status === "open" ? null : (room.solvedAtMs ?? endsAtMs),
      winner: status === "solved" ? { name: "You", isMe: true, points, hiddenAtSolve: Math.max(0, points - 10) } : null,
    };
  };

  const state = (): SnatchphrasePublicState => {
    const now = Date.now();
    let puzzle = puzzleNow(now);
    let phase: SnatchphrasePublicState["phase"] = "open";
    let phaseEndsAtMs = puzzle.startedAtMs + (puzzle.step + 1) * INTERVAL_MS;
    if (puzzle.closedAtMs !== null) {
      const cardEnds = puzzle.closedAtMs + SOLVED_HOLD_MS;
      const last = puzzle.index === PUZZLES_PER_MATCH;
      const standingsEnd = cardEnds + MATCH_STANDINGS_MS;
      if (now < cardEnds) [phase, phaseEndsAtMs] = ["hold", cardEnds];
      else if (last && now < standingsEnd) [phase, phaseEndsAtMs] = ["standings", standingsEnd];
      else {
        if (last) room.points = [];
        room.number += 1;
        room.startedAtMs = now;
        room.solvedAtMs = null;
        room.guessed = false;
        puzzle = puzzleNow(now);
        [phase, phaseEndsAtMs] = ["open", now + INTERVAL_MS];
      }
    }
    const mine = room.points.reduce((sum, value) => sum + (value ?? 0), 0);
    const standings: SnatchphraseStanding[] = mine > 0 ? [{ name: "You", solves: room.points.filter(Boolean).length, points: mine, isMe: true }] : [];
    return {
      phase,
      phaseEndsAtMs,
      live: true,
      matchId: `dev-match-${Math.floor(room.number / PUZZLES_PER_MATCH)}`,
      puzzlesPerMatch: PUZZLES_PER_MATCH,
      puzzle,
      standings,
      viewer: { eliminated: room.guessed && room.solvedAtMs === null, solved: room.solvedAtMs !== null, matchPoints: mine },
      realtimeChannel: "dev",
      serverNowMs: now,
      snapshotAtMs: now,
    };
  };

  return {
    load: async () => ({ ok: true, state: state() }),
    kick: async () => ({ ok: true, state: state() }),
    guess: async (puzzleId, guess) => {
      const now = Date.now();
      const puzzle = puzzleNow(now);
      if (puzzle.id !== puzzleId || puzzle.status !== "open") return { ok: true, outcome: "closed", state: state() };
      if (room.guessed) return { ok: true, outcome: "eliminated", state: state() };
      room.guessed = true;
      if (normalizeGuess(guess) !== current().answer) return { ok: true, outcome: "wrong", state: state() };
      room.solvedAtMs = now;
      const points = 10 + (puzzle.letterCount - puzzle.step);
      room.points[puzzle.index - 1] = points;
      listener?.("puzzle_solved", { puzzle: puzzleNow(now) });
      return { ok: true, outcome: "solved", points, state: state() };
    },
    subscribe: (_channelName, onEvent, onStatus) => {
      listener = onEvent;
      const timer = window.setTimeout(() => onStatus(true), 0);
      return () => {
        window.clearTimeout(timer);
        listener = null;
      };
    },
  };
};
