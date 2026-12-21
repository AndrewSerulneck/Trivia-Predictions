import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { endsAt, revealedCount } from "@/lib/snatchphraseClock";
import { buildLayout, normalizeGuess } from "@/lib/snatchphraseNormalize";
import { puzzleListOf, validateSnatchphrasePuzzles } from "@/lib/snatchphrasePuzzleRules";
import { snatchphraseChannelName, REVEAL_INTERVAL_MS, SOLVED_HOLD_MS } from "@/lib/snatchphraseShared";

vi.mock("server-only", () => ({}));

const {
  lettersRevealedPayload,
  matchCompletePayload,
  matchStandings,
  parseSnatchphraseSnapshot,
  puzzleEndedPayload,
  puzzleSolvedPayload,
  puzzleStartedPayload,
  toPublicPuzzle,
  toPublicState,
} = await import("@/lib/snatchphrasePublic");

const ROOT = path.resolve(__dirname, "..");
const FIXTURES = validateSnatchphrasePuzzles(
  puzzleListOf(JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/snatchphrase-puzzles.json"), "utf8"))) ?? [],
).puzzles;

const T0 = Date.parse("2026-12-07T20:00:00Z");
const S = 1000;
const USER_A = "00000000-0000-4000-8000-000000000001";
const USER_B = "00000000-0000-4000-8000-000000000002";

/** A deterministic shuffle of 0..n-1 (the real one is crypto-random; any permutation must be safe). */
const shuffled = (n: number, seed: number): number[] => {
  const order = Array.from({ length: n }, (_, i) => i);
  let x = seed + 1;
  for (let i = n - 1; i > 0; i -= 1) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
};

type RawPuzzle = Record<string, unknown>;

/** A puzzle as snatchphrase_snapshot_at returns it. */
const rawPuzzle = (phrase: string, over: RawPuzzle = {}, seed = 1): RawPuzzle => {
  const answer = normalizeGuess(phrase);
  const startedAt = (over.started_at_ms as number | undefined) ?? T0;
  return {
    id: "11111111-1111-4111-8111-111111111111",
    puzzle_index: 1,
    category: "Phrase",
    layout: buildLayout(phrase),
    letter_count: answer.length,
    started_at_ms: startedAt,
    ends_at_ms: endsAt(startedAt, answer.length),
    broadcast_step: 0,
    status: "open",
    solved_at_ms: null,
    hidden_at_solve: null,
    base_points: null,
    points_awarded: null,
    winner_user_id: null,
    winner_username: null,
    phrase,
    answer_normalized: answer,
    reveal_order: shuffled(answer.length, seed),
    viewer_attempt: null,
    ...over,
  };
};

const rawSnapshot = (nowMs: number, puzzles: RawPuzzle[], match: Record<string, unknown> = {}) => ({
  now_ms: nowMs,
  match: {
    id: "22222222-2222-4222-8222-222222222222",
    status: "active",
    started_at_ms: T0,
    last_driven_at_ms: nowMs,
    completed_at_ms: null,
    ...match,
  },
  puzzles,
});

const SECRET_KEYS = /answer_normalized|reveal_order|revealOrder|winner_user_id|winnerUserId|"secret"|viewer_attempt/;

describe("the leak property: nothing undue ever leaves", () => {
  it("for every fixture puzzle and every second from t0−5 s to endsAt+5 s, emits exactly the due letters", () => {
    expect(FIXTURES.length).toBeGreaterThanOrEqual(30);
    FIXTURES.forEach((fixture, n) => {
      const raw = rawPuzzle(fixture.phrase, {}, n);
      const order = raw.reveal_order as number[];
      const answer = raw.answer_normalized as string;
      const end = raw.ends_at_ms as number;
      for (let now = T0 - 5 * S; now <= end + 5 * S; now += S) {
        const snapshot = parseSnatchphraseSnapshot(rawSnapshot(now, [raw]));
        const due = revealedCount(T0, answer.length, now);
        const state = toPublicState(snapshot, { roomId: "v1", viewerUserId: USER_A, serverNowMs: now });
        const json = JSON.stringify(state);
        expect(json).not.toMatch(SECRET_KEYS);
        const puzzle = state.puzzle;
        if (now < end) {
          // Open: exactly the first `due` positions of the reveal order, each with its own letter; no phrase.
          expect(puzzle?.status).toBe("open");
          expect(puzzle?.phrase).toBeNull();
          expect(puzzle?.revealed).toEqual(order.slice(0, due).map((position) => ({ position, letter: answer[position] })));
          expect(puzzle?.step).toBe(due);
          expect(due).toBeLessThan(answer.length);
          expect(json).not.toContain(fixture.phrase);
          // A broadcast can't run ahead of the clock either, whatever step it's asked for.
          const letters = lettersRevealedPayload(snapshot, raw.id as string, answer.length);
          if (due === 0) expect(letters).toBeNull();
          else expect((letters?.revealed as unknown[]).length).toBe(due);
          expect(puzzleEndedPayload(snapshot, raw.id as string)).toBeNull();
          expect(puzzleSolvedPayload(snapshot, raw.id as string)).toBeNull();
        } else if (now < end + SOLVED_HOLD_MS) {
          // Over: every letter has appeared, so the phrase may go.
          expect(puzzle?.status).toBe("unsolved");
          expect(puzzle?.phrase).toBe(fixture.phrase);
          expect(puzzle?.revealed).toHaveLength(answer.length);
          expect(lettersRevealedPayload(snapshot, raw.id as string, 1)).toBeNull();
        }
      }
    });
  });

  it("a started puzzle's broadcast carries a blank board", () => {
    const snapshot = parseSnatchphraseSnapshot(rawSnapshot(T0, [rawPuzzle("Purple walrus parade")]));
    const payload = puzzleStartedPayload(snapshot, "11111111-1111-4111-8111-111111111111", T0 + 5);
    expect(payload).toMatchObject({ matchId: "22222222-2222-4222-8222-222222222222", serverNowMs: T0 + 5 });
    expect((payload?.puzzle as { revealed: unknown[]; phrase: unknown }).revealed).toEqual([]);
    expect((payload?.puzzle as { phrase: unknown }).phrase).toBeNull();
    expect(JSON.stringify(payload)).not.toMatch(/PURPLE|Purple/);
  });
});

describe("solved puzzles", () => {
  const solved = (viewerAttempt: boolean | null = null) =>
    rawPuzzle("Purple walrus parade", {
      status: "solved",
      solved_at_ms: T0 + 25 * S,
      hidden_at_solve: 16,
      base_points: 26,
      points_awarded: 52,
      winner_user_id: USER_A,
      winner_username: "alice",
      viewer_attempt: viewerAttempt,
    });

  it("shows the phrase, the winner's name (never the id) and the points paid", () => {
    const snapshot = parseSnatchphraseSnapshot(rawSnapshot(T0 + 26 * S, [solved(true)]));
    const state = toPublicState(snapshot, { roomId: "v1", viewerUserId: USER_A, serverNowMs: T0 + 26 * S });
    expect(state.phase).toBe("hold");
    expect(state.puzzle).toMatchObject({
      status: "solved",
      phrase: "Purple walrus parade",
      cluesAtClose: 2,
      closedAtMs: T0 + 25 * S,
      winner: { name: "alice", isMe: true, points: 52, hiddenAtSolve: 16 },
    });
    expect(state.viewer).toEqual({ eliminated: false, solved: true, matchPoints: 52 });
    expect(state.standings).toEqual([{ name: "alice", solves: 1, points: 52, isMe: true }]);
    expect(JSON.stringify(state)).not.toContain(USER_A);

    const other = toPublicState(snapshot, { roomId: "v1", viewerUserId: USER_B, serverNowMs: 0 });
    expect(other.puzzle?.winner?.isMe).toBe(false);
    expect(other.standings[0].isMe).toBe(false);

    const payload = puzzleSolvedPayload(snapshot, "11111111-1111-4111-8111-111111111111");
    expect(payload).toMatchObject({ puzzle: { phrase: "Purple walrus parade", winner: { name: "alice", isMe: false, points: 52 } } });
    expect(JSON.stringify(payload)).not.toContain(USER_A);
  });

  it("uses base points while payment is in flight", () => {
    const raw = { ...solved(), points_awarded: null };
    const snapshot = parseSnatchphraseSnapshot(rawSnapshot(T0 + 26 * S, [raw]));
    expect(toPublicPuzzle(snapshot.puzzles[0], T0 + 26 * S, null).winner?.points).toBe(26);
  });
});

describe("standings", () => {
  it("ranks by points, then solves, then name; drops deleted players; caps at 10", () => {
    const ids = Array.from({ length: 12 }, (_, i) => `00000000-0000-4000-8000-0000000001${String(i).padStart(2, "0")}`);
    const puzzles = ids.map((id, i) =>
      parseSnatchphraseSnapshot(
        rawSnapshot(T0, [
          rawPuzzle("Purple walrus parade", {
            puzzle_index: 1,
            status: "solved",
            solved_at_ms: T0,
            hidden_at_solve: 0,
            base_points: 10 + i,
            winner_user_id: id,
            winner_username: `p${i}`,
          }),
        ]),
      ).puzzles[0],
    );
    const deleted = { ...puzzles[0], winnerUserId: null, winnerUsername: null, basePoints: 999 };
    const rows = matchStandings([...puzzles, deleted], ids[11]);
    expect(rows).toHaveLength(10);
    expect(rows[0]).toEqual({ name: "p11", solves: 1, points: 21, isMe: true });
    expect(rows.map((r) => r.points)).toEqual([21, 20, 19, 18, 17, 16, 15, 14, 13, 12]);
  });

  it("match_complete only for the match the snapshot holds", () => {
    const snapshot = parseSnatchphraseSnapshot(rawSnapshot(T0, []));
    expect(matchCompletePayload(snapshot, "22222222-2222-4222-8222-222222222222")).toEqual({
      matchId: "22222222-2222-4222-8222-222222222222",
      standings: [],
    });
    expect(matchCompletePayload(snapshot, "33333333-3333-4333-8333-333333333333")).toBeNull();
  });
});

describe("state shape", () => {
  it("idle hides everything and still names the room's channel", () => {
    const snapshot = parseSnatchphraseSnapshot({ now_ms: T0, match: null, puzzles: [] });
    expect(toPublicState(snapshot, { roomId: "v1", viewerUserId: null, serverNowMs: T0 })).toEqual({
      phase: "idle",
      phaseEndsAtMs: null,
      live: false,
      matchId: null,
      puzzlesPerMatch: 5,
      puzzle: null,
      standings: [],
      viewer: null,
      realtimeChannel: snatchphraseChannelName("v1"),
      serverNowMs: T0,
      snapshotAtMs: T0,
    });
  });

  it("marks the viewer out after a wrong guess", () => {
    const snapshot = parseSnatchphraseSnapshot(rawSnapshot(T0 + 12 * S, [rawPuzzle("Purple walrus parade", { viewer_attempt: false })]));
    const state = toPublicState(snapshot, { roomId: "v1", viewerUserId: USER_A, serverNowMs: 0 });
    expect(state.viewer).toEqual({ eliminated: true, solved: false, matchPoints: 0 });
    expect(state.phaseEndsAtMs).toBe(T0 + 2 * REVEAL_INTERVAL_MS);
  });
});

describe("parseSnatchphraseSnapshot refuses secrets that don't line up", () => {
  const bad: [string, RawPuzzle][] = [
    ["answer too short", { answer_normalized: "PURPLE" }],
    ["reveal order not a permutation", { reveal_order: [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] }],
    ["reveal order too short", { reveal_order: [0, 1, 2] }],
    ["layout of another phrase", { layout: buildLayout("Short one here") }],
    ["lower-case answer", { answer_normalized: "purplewalrusparade" }],
    ["unknown status", { status: "paused" }],
  ];
  it.each(bad)("%s", (_label, over) => {
    expect(() => parseSnatchphraseSnapshot(rawSnapshot(T0, [rawPuzzle("Purple walrus parade", over)]))).toThrow(/snatchphrase snapshot/);
  });
});
