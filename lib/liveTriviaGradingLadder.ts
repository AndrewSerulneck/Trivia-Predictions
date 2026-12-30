import { createHash } from "node:crypto";
import {
  LIVE_AI_JUDGE,
  liveJudgeable,
  liveJudgeHoldMicros,
  type LiveJudgeItem,
  type LiveJudgeOutcome,
  type LiveJudgeUsage,
  type LiveJudgeVerdict,
} from "@/lib/liveTriviaAiJudge";
import { isWeakOnlyMatch, normalizeWriteInForVerdict, type WriteInAnswerEvaluation } from "@/lib/liveShowdownGrading";

/**
 * The Live Trivia grading ladder (docs/admin-simplification-plan.md Phase 12). In order:
 *   (a) the rules: a match on the official answer, an accepted answer or a stored variant counts;
 *   (b) a verdict saved before for this question and answer;
 *   (c) the AI judge, when it is switched on, the answer can be judged and today's $1 is not spent; its verdict is saved;
 *   (d) otherwise the rules' own result.
 * A match that came only from a guessing rule (typo distance or part of the answer, `isWeakOnlyMatch`) also goes down
 * to (b) and (c): that is what stops "5 minutes" for "10 minutes" or "Pablo" for Pablo Picasso paying points.
 * The database and the AI come in as `LiveJudgeDeps`, so tests run these same steps without either. The caller checks
 * the answer is on time before calling, so judging can't make an on-time answer late.
 */

export type LiveGradeSource = "rules" | "saved" | "ai" | "rules_fallback";

export interface LiveGrade {
  isCorrect: boolean;
  source: LiveGradeSource;
}

export interface LiveVerdictKey {
  questionSlug: string;
  keyHash: string;
  normalizedAnswer: string;
  promptVersion: number;
}

export interface LiveJudgeSettlement {
  /** The day the money was set aside, as `claim` gave it. */
  day: string;
  holdMicros: number;
  usage: LiveJudgeUsage | null;
  model: string;
  /** Null when the call decided nothing. */
  verdict: (LiveVerdictKey & { verdict: LiveJudgeVerdict }) | null;
}

export interface LiveJudgeMemory {
  find: (key: LiveVerdictKey) => Promise<LiveJudgeVerdict | null>;
  /** Sets money aside for one AI call. Null: today's cap is reached. */
  claim: (micros: number, capMicros: number) => Promise<string | null>;
  settle: (settlement: LiveJudgeSettlement) => Promise<void>;
}

export interface LiveJudgeDeps {
  memory: LiveJudgeMemory;
  /** Null: the judge is switched off or has no key. */
  ask: ((item: LiveJudgeItem, typed: string) => Promise<LiveJudgeOutcome>) | null;
}

export interface LiveGradeInput {
  questionSlug: string;
  question: string;
  /** The key: official answer first, then the accepted ones. */
  answers: readonly string[];
  submitted: string;
  /** The rules' verdict (`explainWriteInAnswerMatchWithVariants`). */
  rules: Pick<WriteInAnswerEvaluation, "matched" | "matchedBy">;
}

/** Longest stored answer: the table refuses more (live_trivia_answer_verdicts_answer_short). */
const MAX_STORED_ANSWER = 200;

const warn = (what: string, error: unknown): void =>
  console.warn(`[live-trivia][judge] ${what}`, { message: error instanceof Error ? error.message : String(error) });

/**
 * Changes with the question text and the official answer, so a verdict given before a rewording or a new official
 * answer (Phase 11.4) is never reused. Accepted answers added later don't change it: the rules catch those first.
 */
export const liveVerdictKeyHash = (question: string, officialAnswer: string): string =>
  createHash("sha256")
    .update(JSON.stringify([String(question ?? "").trim(), normalizeWriteInForVerdict(String(officialAnswer ?? ""))]))
    .digest("hex")
    .slice(0, 32);

/** Whether this answer may go to the AI: judgeable, and short enough that the judge sees all of it. */
const askable = (item: LiveJudgeItem, typed: string): boolean =>
  liveJudgeable(item, typed) && [...typed.trim()].length <= LIVE_AI_JUDGE.typedMaxChars;

const askAi = async (
  item: LiveJudgeItem,
  typed: string,
  key: LiveVerdictKey,
  deps: LiveJudgeDeps,
): Promise<LiveJudgeVerdict | null> => {
  if (!deps.ask) return null;
  const holdMicros = liveJudgeHoldMicros(item, typed);
  // No money set aside, no call: without the database the cap can't be kept.
  const day = await deps.memory.claim(holdMicros, LIVE_AI_JUDGE.dailyCapMicros).catch((error: unknown) => {
    warn("claim-failed", error);
    return null;
  });
  if (!day) return null;
  const outcome = await deps.ask(item, typed);
  if (!outcome.ok) warn("ai-judge-failed", outcome.error);
  // A call that may have been billed with no usage reported keeps its hold: the day's spend stays on the safe side.
  if (outcome.ok || !outcome.keepHold) {
    // The verdict stands even if saving it fails.
    await deps.memory
      .settle({
        day,
        holdMicros,
        usage: outcome.usage,
        model: LIVE_AI_JUDGE.model,
        verdict: outcome.ok ? { ...key, verdict: outcome.verdict } : null,
      })
      .catch((error: unknown) => warn("settle-failed", error));
  }
  return outcome.ok ? outcome.verdict : null;
};

export const gradeLiveAnswer = async (input: LiveGradeInput, deps: LiveJudgeDeps): Promise<LiveGrade> => {
  // (a) A strong match is certain.
  if (input.rules.matched && !isWeakOnlyMatch(input.rules)) return { isCorrect: true, source: "rules" };

  const fallback: LiveGrade = { isCorrect: input.rules.matched, source: "rules_fallback" };
  const item: LiveJudgeItem = { slug: input.questionSlug, question: input.question, answers: input.answers };
  const normalizedAnswer = normalizeWriteInForVerdict(input.submitted);
  const official = input.answers[0] ?? "";
  // Never a forfeit, a blank or a closest-guess question; nothing to look up for an answer that can't be stored.
  if (!liveJudgeable(item, input.submitted) || !normalizedAnswer || normalizedAnswer.length > MAX_STORED_ANSWER) {
    return fallback;
  }

  const key: LiveVerdictKey = {
    questionSlug: input.questionSlug,
    keyHash: liveVerdictKeyHash(input.question, official),
    normalizedAnswer,
    promptVersion: LIVE_AI_JUDGE.promptVersion,
  };

  // (b) A saved verdict.
  const saved = await deps.memory.find(key).catch((error: unknown) => {
    warn("verdict-unread", error);
    return null;
  });
  if (saved) return { isCorrect: saved === "correct", source: "saved" };

  // (c) The AI judge.
  if (askable(item, input.submitted)) {
    const verdict = await askAi(item, input.submitted, key, deps).catch((error: unknown) => {
      warn("ai-judge-failed", error);
      return null;
    });
    if (verdict) return { isCorrect: verdict === "correct", source: "ai" };
  }

  // (d) The rules' own result.
  return fallback;
};
