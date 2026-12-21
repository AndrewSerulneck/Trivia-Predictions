import { describe, expect, it } from "vitest";
import {
  closedAtMs,
  derivePhase,
  effectiveStatus,
  endsAt,
  hiddenAt,
  nextBoundaryMs,
  revealedCount,
  type SnatchphrasePuzzleTiming,
} from "@/lib/snatchphraseClock";
import {
  DRIVE_GRACE_MS,
  MATCH_STANDINGS_MS,
  REVEAL_INTERVAL_MS,
  SOLVED_HOLD_MS,
  STALE_MATCH_MS,
} from "@/lib/snatchphraseShared";

const T0 = Date.parse("2026-12-07T20:00:00Z");
const S = 1000;

const puzzle = (over: Partial<SnatchphrasePuzzleTiming> = {}): SnatchphrasePuzzleTiming => {
  const letterCount = over.letterCount ?? 10;
  const startedAtMs = over.startedAtMs ?? T0;
  return {
    index: 1,
    letterCount,
    startedAtMs,
    endsAtMs: endsAt(startedAtMs, letterCount),
    status: "open",
    solvedAtMs: null,
    ...over,
  };
};
const active = (lastDrivenAtMs = T0) => ({ status: "active" as const, lastDrivenAtMs });

describe("revealedCount / hiddenAt / endsAt", () => {
  it("starts blank, adds one letter every interval, and stops at the letter count", () => {
    expect(revealedCount(T0, 10, T0 - 5 * S)).toBe(0);
    expect(revealedCount(T0, 10, T0)).toBe(0);
    expect(revealedCount(T0, 10, T0 + 9_999)).toBe(0);
    expect(revealedCount(T0, 10, T0 + 10_000)).toBe(1);
    expect(revealedCount(T0, 10, T0 + 25 * S)).toBe(2);
    expect(revealedCount(T0, 10, T0 + 99_999)).toBe(9);
    expect(revealedCount(T0, 10, T0 + 100 * S)).toBe(10);
    expect(revealedCount(T0, 10, T0 + 1_000 * S)).toBe(10);
    expect(hiddenAt(T0, 10, T0 + 25 * S)).toBe(8);
    expect(endsAt(T0, 10)).toBe(T0 + 10 * REVEAL_INTERVAL_MS);
  });

  it("matches the SQL's 25 s → 8 hidden → 18 points case from Phase 1", () => {
    expect(10 + hiddenAt(T0, 10, T0 + 25 * S)).toBe(18);
  });
});

describe("nextBoundaryMs", () => {
  it("is the next reveal, the end last, then nothing", () => {
    expect(nextBoundaryMs(T0, 3, T0 - S)).toBe(T0 + 10 * S);
    expect(nextBoundaryMs(T0, 3, T0)).toBe(T0 + 10 * S);
    expect(nextBoundaryMs(T0, 3, T0 + 10 * S)).toBe(T0 + 20 * S);
    expect(nextBoundaryMs(T0, 3, T0 + 29_999)).toBe(T0 + 30 * S);
    expect(nextBoundaryMs(T0, 3, T0 + 30 * S)).toBeNull();
  });
});

describe("effectiveStatus / closedAtMs", () => {
  it("treats an open row past its end as unsolved, closed at the end", () => {
    const p = puzzle();
    expect(effectiveStatus(p, p.endsAtMs - 1)).toBe("open");
    expect(closedAtMs(p, p.endsAtMs - 1)).toBeNull();
    expect(effectiveStatus(p, p.endsAtMs)).toBe("unsolved");
    expect(closedAtMs(p, p.endsAtMs)).toBe(p.endsAtMs);
  });

  it("closes a solve at the solve", () => {
    const p = puzzle({ status: "solved", solvedAtMs: T0 + 25 * S });
    expect(effectiveStatus(p, T0 + 26 * S)).toBe("solved");
    expect(closedAtMs(p, T0 + 26 * S)).toBe(T0 + 25 * S);
  });
});

describe("derivePhase", () => {
  it("is idle with no match, an abandoned one, or one nobody drove for 10 minutes", () => {
    expect(derivePhase(null, null, T0).phase).toBe("idle");
    expect(derivePhase({ status: "abandoned", lastDrivenAtMs: T0 }, puzzle(), T0 + S).phase).toBe("idle");
    const late = puzzle({ startedAtMs: T0 + STALE_MATCH_MS - 5 * S });
    expect(derivePhase(active(T0), late, T0 + STALE_MATCH_MS).phase).toBe("idle");
    expect(derivePhase(active(T0), late, T0 + STALE_MATCH_MS - 1).phase).toBe("open");
  });

  it("is open with the next reveal as the boundary", () => {
    expect(derivePhase(active(), puzzle(), T0 + 12 * S)).toEqual({ phase: "open", phaseEndsAtMs: T0 + 20 * S });
  });

  it("holds the card for SOLVED_HOLD_MS, then (unless driven) DRIVE_GRACE_MS more, then idles", () => {
    const solved = puzzle({ status: "solved", solvedAtMs: T0 + 25 * S });
    const cardEnd = T0 + 25 * S + SOLVED_HOLD_MS;
    expect(derivePhase(active(), solved, T0 + 26 * S)).toEqual({ phase: "hold", phaseEndsAtMs: cardEnd });
    expect(derivePhase(active(), solved, cardEnd + DRIVE_GRACE_MS - 1)).toEqual({ phase: "hold", phaseEndsAtMs: cardEnd });
    expect(derivePhase(active(), solved, cardEnd + DRIVE_GRACE_MS).phase).toBe("idle");
  });

  it("after puzzle 5: card, then standings, then idle", () => {
    const last = puzzle({ index: 5 });
    const cardEnd = last.endsAtMs + SOLVED_HOLD_MS;
    expect(derivePhase(active(), last, last.endsAtMs)).toEqual({ phase: "hold", phaseEndsAtMs: cardEnd });
    expect(derivePhase(active(), last, cardEnd)).toEqual({ phase: "standings", phaseEndsAtMs: cardEnd + MATCH_STANDINGS_MS });
    expect(derivePhase({ status: "complete", lastDrivenAtMs: T0 }, last, cardEnd + 1).phase).toBe("standings");
    expect(derivePhase({ status: "complete", lastDrivenAtMs: T0 }, last, cardEnd + MATCH_STANDINGS_MS).phase).toBe("idle");
  });
});
