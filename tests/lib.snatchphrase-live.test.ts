import { describe, expect, it } from "vitest";
import { applySnatchphraseEvent, kickDelayMs, mergeSnatchphraseState, secondsUntil } from "@/lib/snatchphraseLive";
import { puzzle, room, solved, T0 } from "./helpers/snatchphrasePhone";

describe("replies", () => {
  it("ignores a reply older than what is shown", () => {
    const now = room({ snapshotAtMs: T0 + 5_000 });
    expect(mergeSnatchphraseState(now, room({ snapshotAtMs: T0 + 4_000 }))).toBe(now);
  });

  // A kick that read first can leave last (it broadcasts before replying), so order is by read time.
  const struck = { eliminated: true, solved: false, matchPoints: 0 };

  it("takes a guess reply read later, even if the one shown left later", () => {
    const kick = room({ snapshotAtMs: T0 + 1_000, serverNowMs: T0 + 1_400 });
    const guess = room({ snapshotAtMs: T0 + 1_200, serverNowMs: T0 + 1_300, viewer: struck });
    expect(mergeSnatchphraseState(kick, guess).viewer?.eliminated).toBe(true);
  });

  it("ignores a reply read earlier, even if it left later", () => {
    const guess = room({ snapshotAtMs: T0 + 1_200, serverNowMs: T0 + 1_300, viewer: struck });
    const kick = room({ snapshotAtMs: T0 + 1_000, serverNowMs: T0 + 1_400 });
    expect(mergeSnatchphraseState(guess, kick)).toBe(guess);
  });

  it("never goes back to an earlier puzzle", () => {
    const second = room({ puzzle: puzzle([], { id: "puzzle-2", index: 2, startedAtMs: T0 + 20_000 }) });
    expect(mergeSnatchphraseState(second, room({ snapshotAtMs: T0 + 1, phase: "hold", puzzle: solved(false) }))).toBe(second);
  });

  it("never takes back a letter, a strike or a close on the same puzzle", () => {
    const shown = room({ puzzle: puzzle([0, 1]), viewer: { eliminated: true, solved: false, matchPoints: 0 } });
    const behind = mergeSnatchphraseState(shown, room({ snapshotAtMs: T0 + 1, puzzle: puzzle([0]) }));
    expect(behind.puzzle?.step).toBe(2);
    expect(behind.viewer?.eliminated).toBe(true);

    const closed = room({ phase: "hold", puzzle: solved(false) });
    const stale = mergeSnatchphraseState(closed, room({ snapshotAtMs: T0 + 1 }));
    expect(stale.puzzle?.status).toBe("solved");
    expect(stale.phase).toBe("hold");
  });

  it("takes a new puzzle whole, strike cleared", () => {
    const shown = room({ viewer: { eliminated: true, solved: false, matchPoints: 0 } });
    const next = room({ snapshotAtMs: T0 + 1, puzzle: puzzle([], { id: "puzzle-2", index: 2, startedAtMs: T0 + 20_000 }) });
    expect(mergeSnatchphraseState(shown, next)).toEqual(next);
  });
});

describe("broadcasts", () => {
  const letters = (step: number, positions: number[], puzzleId = "puzzle-1") => ({
    puzzleId,
    step,
    revealed: positions.map((position) => ({ position, letter: "A" })),
  });

  it("takes the full revealed list and moves the next boundary on", () => {
    const next = applySnatchphraseEvent(room(), "letters_revealed", letters(2, [3, 4]));
    expect(next?.puzzle?.revealed).toHaveLength(2);
    expect(next?.phaseEndsAtMs).toBe(T0 + 30_000);
  });

  it("ignores a lower or equal step, another puzzle, junk, and anything before the first load", () => {
    const state = room({ puzzle: puzzle([0, 1]) });
    expect(applySnatchphraseEvent(state, "letters_revealed", letters(1, [0]))).toBe(state);
    expect(applySnatchphraseEvent(state, "letters_revealed", letters(2, [0, 1]))).toBe(state);
    expect(applySnatchphraseEvent(state, "letters_revealed", letters(3, [0, 1, 2], "other"))).toBe(state);
    expect(applySnatchphraseEvent(state, "puzzle_solved", null)).toBe(state);
    expect(applySnatchphraseEvent(null, "letters_revealed", letters(3, [0, 1, 2]))).toBeNull();
  });

  it("shows a solve, then ignores a late reveal or 'ended' for it", () => {
    const after = applySnatchphraseEvent(room(), "puzzle_solved", { puzzle: solved(false) });
    expect(after?.phase).toBe("hold");
    expect(after?.phaseEndsAtMs).toBe(T0 + 13_000);
    expect(applySnatchphraseEvent(after, "letters_revealed", letters(2, [0, 1]))).toBe(after);
    expect(applySnatchphraseEvent(after, "puzzle_ended", { puzzle: puzzle([], { status: "unsolved" }) })).toBe(after);
  });

  it("starts the next puzzle with the strike cleared and the match points kept, and ignores an old start", () => {
    const out = room({ phase: "hold", viewer: { eliminated: true, solved: false, matchPoints: 18 }, puzzle: solved(false) });
    const second = puzzle([], { id: "puzzle-2", index: 2, startedAtMs: T0 + 20_000, endsAtMs: T0 + 120_000 });
    const next = applySnatchphraseEvent(out, "puzzle_started", { matchId: "match-1", puzzle: second, serverNowMs: T0 + 20_300, snapshotAtMs: T0 + 20_000 });
    expect(next?.snapshotAtMs).toBe(T0 + 20_000);
    expect(next?.viewer).toEqual({ eliminated: false, solved: false, matchPoints: 18 });
    expect(next?.phase).toBe("open");
    expect(next?.phaseEndsAtMs).toBe(T0 + 30_000);
    expect(applySnatchphraseEvent(next, "puzzle_started", { matchId: "match-1", puzzle: puzzle(), serverNowMs: T0 })).toBe(next);

    const fresh = applySnatchphraseEvent(out, "puzzle_started", { matchId: "match-2", puzzle: second, serverNowMs: T0 + 20_000 });
    expect(fresh?.viewer?.matchPoints).toBe(0);
    expect(fresh?.standings).toEqual([]);
  });

  it("shows the standings with the player's own row still marked", () => {
    const state = room({
      phase: "hold",
      puzzle: solved(true, { index: 5 }),
      standings: [{ name: "me", solves: 1, points: 18, isMe: true }],
    });
    const next = applySnatchphraseEvent(state, "match_complete", {
      matchId: "match-1",
      standings: [
        { name: "Robin", solves: 2, points: 30, isMe: false },
        { name: "me", solves: 1, points: 18, isMe: false },
      ],
    });
    expect(next?.phase).toBe("standings");
    expect(next?.standings.map((row) => row.isMe)).toEqual([false, true]);
    expect(next?.phaseEndsAtMs).toBe(T0 + 43_000);
    expect(applySnatchphraseEvent(state, "match_complete", { matchId: "other", standings: [] })).toBe(state);
  });
});

describe("clock helpers", () => {
  it("waits until the boundary on the server's clock, plus up to 1.5s", () => {
    expect(kickDelayMs(10_000, 2_000, 5_000, 0)).toBe(3_000);
    expect(kickDelayMs(10_000, 2_000, 5_000, 1)).toBe(4_500);
    expect(kickDelayMs(10_000, 0, 20_000, 0)).toBe(0);
    expect(secondsUntil(10_000, 0, 500)).toBe(10);
    expect(secondsUntil(10_000, 0, 20_000)).toBe(0);
  });
});
