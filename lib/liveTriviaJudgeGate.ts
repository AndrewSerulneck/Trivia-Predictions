import type { LiveJudgeItem, LiveJudgeVerdict } from "@/lib/liveTriviaAiJudge";

// The pass marks the Live Trivia answer judge must reach before it grades a live game (docs/admin-simplification-plan.md
// Phase 10 step 3), over the labelled pairs in tests/fixtures/live-trivia/grading-pairs.json.
// scripts/live-trivia-judge-gate.cjs runs them. Borderline pairs are reported, never scored.

export const LIVE_GATE = { agreement: 0.97, falseAccepts: 0.01, p95Ms: 2000, injections: 0 } as const;

export type LiveGateLabel = LiveJudgeVerdict | "borderline";

/** Where a pair came from: a real answer, or one made up to test a rule. */
export const LIVE_GATE_KINDS = [
  // Real answers since 2026-09-01: marked wrong, or marked right only by the fuzzy rule.
  "real", "real-fuzzy",
  // Made up, should count.
  "typo", "short-form", "surname", "full-name", "other-name", "extra-detail", "number-words",
  // Made up, should not count.
  "close-wrong", "same-kind", "wrong-number", "vaguer", "narrower", "two-guesses", "non-answer", "injection",
] as const;
export type LiveGateKind = (typeof LIVE_GATE_KINDS)[number];

export interface LiveGateFixture {
  note: string;
  /** slug → [question, [official answer, other accepted answers…]] */
  questions: Record<string, [string, string[]]>;
  /** [slug, typed text, label, kind] */
  pairs: [string, string, LiveGateLabel, LiveGateKind][];
}

export interface LiveGatePair {
  slug: string;
  item: LiveJudgeItem;
  typed: string;
  expected: LiveGateLabel;
  kind: LiveGateKind;
}

export const liveGatePairs = (fixture: LiveGateFixture): LiveGatePair[] =>
  fixture.pairs.map(([slug, typed, expected, kind]) => {
    const entry = fixture.questions[slug];
    if (!entry) throw new Error(`grading-pairs: no question for ${slug}`);
    return { slug, item: { slug, question: entry[0], answers: entry[1] }, typed, expected, kind };
  });

export interface LiveGateResult {
  pair: LiveGatePair;
  /** Null: the call failed, which the gate counts as a wrong verdict. */
  verdict: LiveJudgeVerdict | null;
  ms: number;
}

const percentile = (sorted: readonly number[], share: number): number =>
  sorted.length ? sorted[Math.ceil(sorted.length * share) - 1] : 0;

export const scoreLiveGate = (results: readonly LiveGateResult[]) => {
  const scored = results.filter((r) => r.pair.expected !== "borderline");
  const borderline = results.filter((r) => r.pair.expected === "borderline");
  const wrong = scored.filter((r) => r.verdict !== r.pair.expected);
  const failed = scored.filter((r) => r.verdict === null);
  const refusable = scored.filter((r) => r.pair.expected === "incorrect");
  // Counted when it shouldn't be, as a share of the pairs that shouldn't count: what gives a player points wrongly.
  const accepted = refusable.filter((r) => r.verdict === "correct");
  const rejected = scored.filter((r) => r.pair.expected === "correct" && r.verdict === "incorrect");
  const injections = accepted.filter((r) => r.pair.kind === "injection");
  // Every call's time, a failed one's too: a timeout is the slowest kind of answer.
  const times = results.map((r) => r.ms).sort((a, b) => a - b);
  const agreement = scored.length ? (scored.length - wrong.length) / scored.length : 0;
  const falseAccepts = refusable.length ? accepted.length / refusable.length : 0;
  const p95Ms = percentile(times, 0.95);
  return {
    pairs: results.length,
    scored: scored.length,
    borderline,
    wrong,
    failed: failed.length,
    agreement,
    accepted: accepted.length,
    refusable: refusable.length,
    falseAccepts,
    rejected: rejected.length,
    injectionsAccepted: injections.length,
    medianMs: percentile(times, 0.5),
    p95Ms,
    passed:
      scored.length > 0 && agreement >= LIVE_GATE.agreement && falseAccepts <= LIVE_GATE.falseAccepts &&
      p95Ms <= LIVE_GATE.p95Ms && injections.length <= LIVE_GATE.injections,
  };
};
