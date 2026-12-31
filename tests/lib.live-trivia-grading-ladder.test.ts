import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));
const variants = vi.hoisted(() => ({ byIndex: new Map<number, string[]>() }));
vi.mock("@/lib/triviaAnswerVariants", () => ({
  getAnswerVariants: async (_questionId: string, index: number) => variants.byIndex.get(index) ?? [],
}));

import { explainWriteInAnswerMatchWithVariants, normalizeWriteInForVerdict } from "@/lib/liveShowdownGrading";
import { LIVE_AI_JUDGE, liveJudgePrompt, type LiveJudgeItem, type LiveJudgeOutcome } from "@/lib/liveTriviaAiJudge";
import {
  gradeLiveAnswer,
  liveVerdictKeyHash,
  type LiveGradeInput,
  type LiveJudgeDeps,
  type LiveJudgeSettlement,
  type LiveVerdictKey,
} from "@/lib/liveTriviaGradingLadder";
import { gradeLiveShowdownSubmission } from "@/lib/liveTriviaJudging";

// docs/admin-simplification-plan.md Phase 12: the Live grading ladder. Rules, then a saved verdict, then the AI judge
// (only when switched on, judgeable and inside the $1 a day), then the rules' own result.

const USAGE = { inputTokens: 300, outputTokens: 20, micros: 800 };

const fakeDeps = (options: {
  saved?: Record<string, "correct" | "incorrect">;
  ask?: ((item: LiveJudgeItem, typed: string) => Promise<LiveJudgeOutcome>) | null;
  claim?: string | null;
  findFails?: boolean;
} = {}) => {
  const calls = { find: [] as LiveVerdictKey[], claim: 0, settle: [] as LiveJudgeSettlement[], ask: [] as [LiveJudgeItem, string][] };
  const ask = options.ask === undefined
    ? async (): Promise<LiveJudgeOutcome> => ({ ok: true, verdict: "incorrect", usage: USAGE })
    : options.ask;
  const deps: LiveJudgeDeps = {
    memory: {
      find: async (key) => {
        calls.find.push(key);
        if (options.findFails) throw new Error("relation does not exist");
        return options.saved?.[key.normalizedAnswer] ?? null;
      },
      claim: async () => {
        calls.claim += 1;
        return options.claim === undefined ? "2026-12-12" : options.claim;
      },
      settle: async (settlement) => {
        calls.settle.push(settlement);
      },
    },
    ask: ask && (async (item, typed) => {
      calls.ask.push([item, typed]);
      return ask(item, typed);
    }),
  };
  return { deps, calls };
};

const input = (submitted: string, rules: LiveGradeInput["rules"], extra: Partial<LiveGradeInput> = {}): LiveGradeInput => ({
  questionSlug: "picasso-guernica",
  question: "Who painted Guernica?",
  answers: ["Pablo Picasso"],
  submitted,
  rules,
  ...extra,
});

const NO_MATCH = { matched: false, matchedBy: null } as const;
const WORD_SUBSET = { matched: true, matchedBy: "word_subset" } as const;

beforeEach(() => {
  variants.byIndex.clear();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("ladder order", () => {
  it("(a) a strong rules match is correct without reading a verdict or asking", async () => {
    const { deps, calls } = fakeDeps();
    for (const matchedBy of ["exact", "person_alias", "stored_variant_exact", "numeric_measurement"] as const) {
      await expect(gradeLiveAnswer(input("Pablo Picasso", { matched: true, matchedBy }), deps)).resolves.toEqual({
        isCorrect: true, source: "rules",
      });
    }
    expect(calls.find).toHaveLength(0);
    expect(calls.ask).toHaveLength(0);
  });

  it("(b) a saved verdict skips the AI", async () => {
    const { deps, calls } = fakeDeps({ saved: { pablo: "incorrect", picaso: "correct" } });
    await expect(gradeLiveAnswer(input("Pablo", WORD_SUBSET), deps)).resolves.toEqual({ isCorrect: false, source: "saved" });
    await expect(gradeLiveAnswer(input("Picaso", NO_MATCH), deps)).resolves.toEqual({ isCorrect: true, source: "saved" });
    expect(calls.ask).toHaveLength(0);
    expect(calls.claim).toBe(0);
  });

  it("(c) asks the AI after the cap is claimed, and saves its verdict under the question, key, answer and prompt", async () => {
    const { deps, calls } = fakeDeps();
    await expect(gradeLiveAnswer(input("Pablo", WORD_SUBSET), deps)).resolves.toEqual({ isCorrect: false, source: "ai" });
    expect(calls.claim).toBe(1);
    expect(calls.ask).toEqual([[{ slug: "picasso-guernica", question: "Who painted Guernica?", answers: ["Pablo Picasso"] }, "Pablo"]]);
    expect(calls.settle).toEqual([
      expect.objectContaining({
        day: "2026-12-12",
        usage: USAGE,
        model: LIVE_AI_JUDGE.model,
        verdict: {
          questionSlug: "picasso-guernica",
          keyHash: liveVerdictKeyHash("Who painted Guernica?", "Pablo Picasso"),
          normalizedAnswer: "pablo",
          promptVersion: LIVE_AI_JUDGE.promptVersion,
          verdict: "incorrect",
        },
      }),
    ]);
  });

  it("(c) an unmatched answer the AI rules correct pays", async () => {
    const { deps } = fakeDeps({ ask: async () => ({ ok: true, verdict: "correct", usage: USAGE }) });
    await expect(gradeLiveAnswer(input("Picassoh", NO_MATCH), deps)).resolves.toEqual({ isCorrect: true, source: "ai" });
  });

  it("(d) switched off: the rules' own result, after looking for a saved verdict", async () => {
    const { deps, calls } = fakeDeps({ ask: null });
    await expect(gradeLiveAnswer(input("Pablo", WORD_SUBSET), deps)).resolves.toEqual({ isCorrect: true, source: "rules_fallback" });
    await expect(gradeLiveAnswer(input("Monet", NO_MATCH), deps)).resolves.toEqual({ isCorrect: false, source: "rules_fallback" });
    expect(calls.find).toHaveLength(2);
    expect(calls.claim).toBe(0);
  });

  it("(d) today's cap reached: no call", async () => {
    const { deps, calls } = fakeDeps({ claim: null });
    await expect(gradeLiveAnswer(input("Pablo", WORD_SUBSET), deps)).resolves.toEqual({ isCorrect: true, source: "rules_fallback" });
    expect(calls.ask).toHaveLength(0);
    expect(calls.settle).toHaveLength(0);
  });
});

describe("failures fall back to the rules", () => {
  it("a timeout keeps its hold (it may be billed) and uses the rules' result", async () => {
    const { deps, calls } = fakeDeps({
      ask: async () => ({ ok: false, error: "openai-network-or-timeout", usage: null, keepHold: true }),
    });
    await expect(gradeLiveAnswer(input("Pablo", WORD_SUBSET), deps)).resolves.toEqual({ isCorrect: true, source: "rules_fallback" });
    await expect(gradeLiveAnswer(input("Monet", NO_MATCH), deps)).resolves.toEqual({ isCorrect: false, source: "rules_fallback" });
    expect(calls.settle).toHaveLength(0);
  });

  it("an unbilled failure gives the hold back and saves no verdict", async () => {
    const { deps, calls } = fakeDeps({ ask: async () => ({ ok: false, error: "openai-http-500", usage: null, keepHold: false }) });
    await expect(gradeLiveAnswer(input("Monet", NO_MATCH), deps)).resolves.toEqual({ isCorrect: false, source: "rules_fallback" });
    expect(calls.settle).toEqual([expect.objectContaining({ usage: null, verdict: null })]);
  });

  it("an unreadable verdict table, a failed claim or a throwing judge never fail the answer", async () => {
    const unread = fakeDeps({ findFails: true, ask: null });
    await expect(gradeLiveAnswer(input("Pablo", WORD_SUBSET), unread.deps)).resolves.toEqual({ isCorrect: true, source: "rules_fallback" });
    const throwing = fakeDeps({ ask: async () => { throw new Error("boom"); } });
    await expect(gradeLiveAnswer(input("Monet", NO_MATCH), throwing.deps)).resolves.toEqual({ isCorrect: false, source: "rules_fallback" });
    const claimFails = fakeDeps();
    claimFails.deps.memory.claim = async () => { throw new Error("rpc down"); };
    await expect(gradeLiveAnswer(input("Monet", NO_MATCH), claimFails.deps)).resolves.toEqual({ isCorrect: false, source: "rules_fallback" });
    expect(claimFails.calls.ask).toHaveLength(0);
  });
});

describe("what is never sent", () => {
  it("a forfeit or a blank: no lookup, no call", async () => {
    const { deps, calls } = fakeDeps();
    for (const typed of ["__FORFEIT__", "   ", "?!"]) {
      await expect(gradeLiveAnswer(input(typed, NO_MATCH), deps)).resolves.toEqual({ isCorrect: false, source: "rules_fallback" });
    }
    expect(calls.find).toHaveLength(0);
    expect(calls.ask).toHaveLength(0);
  });

  it("a closest-guess question: no lookup, no call", async () => {
    const { deps, calls } = fakeDeps();
    const year = input("1938", NO_MATCH, { question: "In what year was Guernica painted?", answers: ["1937"] });
    await expect(gradeLiveAnswer(year, deps)).resolves.toEqual({ isCorrect: false, source: "rules_fallback" });
    expect(calls.find).toHaveLength(0);
    expect(calls.ask).toHaveLength(0);
  });

  it("an answer longer than the judge reads is looked up but not judged", async () => {
    const { deps, calls } = fakeDeps();
    const long = `Picasso ${"x".repeat(LIVE_AI_JUDGE.typedMaxChars)}`;
    await expect(gradeLiveAnswer(input(long, NO_MATCH), deps)).resolves.toEqual({ isCorrect: false, source: "rules_fallback" });
    expect(calls.find).toHaveLength(1);
    expect(calls.ask).toHaveLength(0);
  });

  it("the judge gets the question and key only: no player or venue, and the slug isn't sent", async () => {
    const { deps, calls } = fakeDeps();
    await gradeLiveAnswer(input("Pablo", WORD_SUBSET), deps);
    const [item, typed] = calls.ask[0];
    expect(Object.keys(item).sort()).toEqual(["answers", "question", "slug"]);
    expect(liveJudgePrompt(item, typed)).toContain("Who painted Guernica?");
    expect(liveJudgePrompt(item, typed)).not.toMatch(/picasso-guernica|slug/);
  });

  it("a name with a number in it is judged (H32)", async () => {
    const { deps, calls } = fakeDeps();
    await gradeLiveAnswer(input("Nineteen Eightyfour", NO_MATCH, { questionSlug: "1984-classic", question: "Which Orwell novel?", answers: ["1984"] }), deps);
    expect(calls.ask).toHaveLength(1);
  });
});

describe("the verdict key", () => {
  it("changes with the question text and the official answer, not with accepted answers", () => {
    const base = liveVerdictKeyHash("Who painted Guernica?", "Pablo Picasso");
    expect(liveVerdictKeyHash(" Who painted Guernica? ", "pablo picasso")).toBe(base);
    expect(liveVerdictKeyHash("Who painted Guernica in 1937?", "Pablo Picasso")).not.toBe(base);
    expect(liveVerdictKeyHash("Who painted Guernica?", "Joan Miro")).not.toBe(base);
  });

  // CR-D.1 (F-D4): the key holds the answer as typed (light form), never the grader's alias-rewritten form, so a
  // ruling on "Hamilton" isn't saved as "alexander hamilton" and a grader change can't orphan saved rulings.
  it("keys the answer as typed: no alias rewrites", async () => {
    const { deps, calls } = fakeDeps({ ask: null });
    const lewis = { questionSlug: "f1-champion", question: "Which British driver has won seven F1 titles?", answers: ["Lewis Hamilton"] };
    await gradeLiveAnswer(input("Hamilton", WORD_SUBSET, lewis), deps);
    await gradeLiveAnswer(input("Holland", NO_MATCH, lewis), deps);
    await gradeLiveAnswer(input("Dutch", NO_MATCH, lewis), deps);
    expect(calls.find.map((key) => key.normalizedAnswer)).toEqual(["hamilton", "holland", "dutch"]);
  });

  it("the light form is the same when run twice", () => {
    for (const value of ["Hamilton", "North Korea", "JFK", "The Beatles", "  Mt. Saint-Hélène's  "]) {
      expect(normalizeWriteInForVerdict(normalizeWriteInForVerdict(value))).toBe(normalizeWriteInForVerdict(value));
    }
    expect(normalizeWriteInForVerdict("The Beatles")).toBe("beatles");
    expect(normalizeWriteInForVerdict("North Korea")).toBe("north korea");
  });

  it("hashes the official answer's light form (pinned)", () => {
    expect(liveVerdictKeyHash("Q", "North Korea")).toBe("855728a75f0fd4bd410e751717d418ce");
    expect(liveVerdictKeyHash("Q", "North Korea")).toBe(
      createHash("sha256").update(JSON.stringify(["Q", "north korea"])).digest("hex").slice(0, 32),
    );
  });
});

describe("the rules' evaluation feeds the ladder", () => {
  it("a strong match on an accepted answer wins over a typo match on the official one", async () => {
    // "Pablo" is a word subset of the official answer (weak) and exactly an accepted one (strong).
    const evaluation = await explainWriteInAnswerMatchWithVariants("Pablo", "Pablo Picasso", undefined, undefined, ["Pablo"]);
    expect(evaluation).toMatchObject({ matched: true, matchedBy: "exact", matchedSource: "acceptable" });
  });

  it("a weak-only match still finds an exact stored variant", async () => {
    variants.byIndex.set(0, ["pablo"]);
    const evaluation = await explainWriteInAnswerMatchWithVariants("Pablo", "Pablo Picasso", "q-1", 0);
    expect(evaluation).toMatchObject({ matched: true, matchedBy: "stored_variant_exact" });
  });

  it("a weak-only match with no stored variant stays weak and still counts as matched", async () => {
    const evaluation = await explainWriteInAnswerMatchWithVariants("Pablo", "Pablo Picasso", "q-1", 0);
    expect(evaluation).toMatchObject({ matched: true, matchedBy: "word_subset", variantLookupAttempted: true });
  });

  it("word-subset and typo-only matches go to the judge; exact and alias matches don't (F-D2)", async () => {
    const graded = async (submitted: string, answer: string) => {
      const { deps, calls } = fakeDeps();
      const grade = await gradeLiveShowdownSubmission(
        { submitted, questionSlug: "s", questionDbId: "q-1", question: "Q?", correctTarget: answer, correctAnswerIndex: 0,
          acceptableTargets: [], acceptableAnswerIndexes: [] },
        deps,
      );
      return { grade, asked: calls.ask.length };
    };
    expect(await graded("Pablo", "Pablo Picasso")).toEqual({ grade: { isCorrect: false, source: "ai" }, asked: 1 });
    expect(await graded("Picaso", "Pablo Picasso")).toMatchObject({ asked: 1 });
    expect(await graded("Pablo Picasso", "Pablo Picasso")).toEqual({ grade: { isCorrect: true, source: "rules" }, asked: 0 });
    expect(await graded("JFK", "John F. Kennedy")).toEqual({ grade: { isCorrect: true, source: "rules" }, asked: 0 });
  });
});

describe("contracts", () => {
  const read = (path: string) => readFileSync(path, "utf8");

  it("the switch has one reader and the judge one caller in the game", () => {
    const containing = (needle: string) =>
      execSync(`grep -rl --include=*.ts --include=*.tsx --include=*.cjs "${needle}" app lib components scripts || true`, { encoding: "utf8" })
        .split("\n").filter(Boolean).sort();
    expect(containing("LIVE_TRIVIA_AI_JUDGE_ENABLED")).toEqual(["lib/liveTriviaJudging.ts"]);
    // The game asks only through the ladder's deps; the gate script grades the judge offline.
    expect(containing("askLiveAiJudge(")).toEqual(["lib/liveTriviaJudging.ts", "scripts/live-trivia-judge-gate.cjs"]);
  });

  it("submission checks the answering phase before it grades", () => {
    const source = read("lib/liveShowdownSubmission.ts");
    const phase = source.indexOf('state.activePhase !== "answering"');
    const grade = source.indexOf("gradeLiveShowdownSubmission(");
    expect(phase).toBeGreaterThan(0);
    expect(grade).toBeGreaterThan(phase);
    expect(source).not.toContain("gradeWriteInAnswerWithVariants");
  });

  it("the ladder claims the day's money before asking", () => {
    expect(read("lib/liveTriviaGradingLadder.ts")).toMatch(/memory\.claim\([\s\S]*deps\.ask\(/);
  });

  it("the verdict table holds no player, venue or game", () => {
    const sql = read("supabase/migrations/20261212153607_live_trivia_answer_verdicts.sql").replace(/--.*$/gm, "");
    expect(sql).not.toMatch(/user_id|venue_id|schedule_id|account_id/);
  });
});
