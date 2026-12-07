// Made-up Catchphrase states as a phone receives them, for the phone-side tests.

import type { CatchphraseEvent } from "@/lib/catchphraseLive";
import { buildLayout, normalizeGuess } from "@/lib/catchphraseNormalize";
import type { CatchphraseTransport } from "@/lib/catchphraseTransport";
import type { CatchphrasePublicState, CatchphrasePuzzlePublic } from "@/types";

export const PHRASE = "PLAID KAZOO"; // made up; 10 letters
export const ANSWER = normalizeGuess(PHRASE);
export const T0 = 1_800_000_000_000;

export const puzzle = (shown: number[] = [], extra: Partial<CatchphrasePuzzlePublic> = {}): CatchphrasePuzzlePublic => ({
  id: "puzzle-1",
  index: 1,
  category: "Thing",
  layout: buildLayout(PHRASE),
  letterCount: ANSWER.length,
  startedAtMs: T0,
  endsAtMs: T0 + ANSWER.length * 10_000,
  revealIntervalMs: 10_000,
  status: "open",
  step: shown.length,
  revealed: shown.map((position) => ({ position, letter: ANSWER[position] })),
  cluesAtClose: null,
  phrase: null,
  closedAtMs: null,
  winner: null,
  ...extra,
});

export const solved = (isMe: boolean, extra: Partial<CatchphrasePuzzlePublic> = {}): CatchphrasePuzzlePublic =>
  puzzle(
    Array.from(ANSWER, (_, i) => i),
    {
      status: "solved",
      phrase: PHRASE,
      closedAtMs: T0 + 5_000,
      winner: { name: isMe ? "me" : "Robin", isMe, points: 18, hiddenAtSolve: 8 },
      ...extra,
    },
  );

export const room = (extra: Partial<CatchphrasePublicState> = {}): CatchphrasePublicState => ({
  phase: "open",
  phaseEndsAtMs: T0 + 10_000,
  live: true,
  matchId: "match-1",
  puzzlesPerMatch: 5,
  puzzle: puzzle(),
  standings: [],
  viewer: { eliminated: false, solved: false, matchPoints: 0 },
  realtimeChannel: "catchphrase:test",
  serverNowMs: T0,
  snapshotAtMs: T0,
  ...extra,
});

/** A transport whose replies the test sets, recording what the phone asked. */
export const fakeTransport = (initial: CatchphrasePublicState) => {
  const calls = { load: 0, kick: 0, guesses: [] as Array<[string, string]>, subscriptions: 0, stopped: 0 };
  const box = {
    state: initial,
    emit: (_event: CatchphraseEvent, _payload: unknown): void => {},
    status: (_connected: boolean): void => {},
    guessReply: null as null | Awaited<ReturnType<CatchphraseTransport["guess"]>>,
  };
  const transport: CatchphraseTransport = {
    load: async () => {
      calls.load += 1;
      return { ok: true, state: box.state };
    },
    kick: async () => {
      calls.kick += 1;
      return { ok: true, state: box.state };
    },
    guess: async (puzzleId, guess) => {
      calls.guesses.push([puzzleId, guess]);
      return box.guessReply ?? { ok: false, status: 0, payload: null };
    },
    subscribe: (_channel, onEvent, onStatus) => {
      calls.subscriptions += 1;
      box.emit = onEvent;
      box.status = onStatus;
      return () => {
        calls.stopped += 1;
      };
    },
  };
  return { transport, calls, box };
};
