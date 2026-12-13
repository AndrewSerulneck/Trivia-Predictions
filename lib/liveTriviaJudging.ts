import "server-only";

import { explainWriteInAnswerMatchWithVariants } from "@/lib/liveShowdownGrading";
import { askLiveAiJudge, type LiveJudgeVerdict } from "@/lib/liveTriviaAiJudge";
import {
  gradeLiveAnswer,
  type LiveGrade,
  type LiveJudgeDeps,
  type LiveJudgeMemory,
} from "@/lib/liveTriviaGradingLadder";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// The Live Trivia grading ladder as the game runs it (docs/admin-simplification-plan.md Phase 12). The database
// remembers verdicts and keeps the $1/day cap (migration 20261212153607_live_trivia_answer_verdicts.sql); OpenAI is
// asked only when LIVE_TRIVIA_AI_JUDGE_ENABLED is on and a key is set. This file is the switch's only reader.

const truthy = (value: string | undefined): boolean => /^(1|true|yes|on)$/i.test(String(value ?? "").trim());

/** Server only, off unless set. Read per call, so tests and a redeploy see the current value. */
export const isLiveTriviaAiJudgeEnabled = (): boolean => truthy(process.env.LIVE_TRIVIA_AI_JUDGE_ENABLED);

const rpc = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
  if (!supabaseAdmin) throw new Error("supabase-not-configured");
  const { data, error } = await supabaseAdmin.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.code ?? "error"}`);
  return data as T;
};

export const liveJudgeMemory: LiveJudgeMemory = {
  find: async ({ questionSlug, keyHash, normalizedAnswer, promptVersion }) => {
    if (!supabaseAdmin) return null;
    const { data, error } = await supabaseAdmin
      .from("live_trivia_answer_verdicts")
      .select("verdict")
      .eq("question_slug", questionSlug)
      .eq("key_hash", keyHash)
      .eq("normalized_answer", normalizedAnswer)
      .eq("prompt_version", promptVersion)
      .limit(1)
      .maybeSingle<{ verdict: LiveJudgeVerdict }>();
    if (error) throw new Error(`live_trivia_answer_verdicts: ${error.code ?? "error"}`);
    return data?.verdict === "correct" || data?.verdict === "incorrect" ? data.verdict : null;
  },
  claim: (micros, capMicros) => rpc<string | null>("live_trivia_judge_claim", { p_micros: micros, p_cap_micros: capMicros }),
  settle: async ({ day, holdMicros, usage, model, verdict }) => {
    await rpc<null>("live_trivia_judge_settle", {
      p_day: day,
      p_hold_micros: holdMicros,
      p_usage: usage && { micros: usage.micros, input_tokens: usage.inputTokens, output_tokens: usage.outputTokens },
      p_model: model,
      p_verdict: verdict && {
        question_slug: verdict.questionSlug,
        key_hash: verdict.keyHash,
        normalized_answer: verdict.normalizedAnswer,
        prompt_version: verdict.promptVersion,
        verdict: verdict.verdict,
      },
    });
  },
};

export const liveJudgeDeps = (): LiveJudgeDeps => {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  return {
    memory: liveJudgeMemory,
    ask: apiKey && isLiveTriviaAiJudgeEnabled() ? (item, typed) => askLiveAiJudge(item, typed, { apiKey }) : null,
  };
};

export interface LiveSubmissionGradeInput {
  submitted: string;
  questionSlug: string;
  questionDbId: string;
  question: string;
  correctTarget: string;
  correctAnswerIndex: number;
  acceptableTargets: string[];
  acceptableAnswerIndexes: number[];
}

/** The rules, then the ladder. Closest-guess questions never come here (the caller scores them later). */
export const gradeLiveShowdownSubmission = async (
  input: LiveSubmissionGradeInput,
  deps: LiveJudgeDeps = liveJudgeDeps(),
): Promise<LiveGrade> => {
  const rules = await explainWriteInAnswerMatchWithVariants(
    input.submitted,
    input.correctTarget,
    input.questionDbId,
    input.correctAnswerIndex,
    input.acceptableTargets,
    input.acceptableAnswerIndexes,
  );
  return gradeLiveAnswer(
    {
      questionSlug: input.questionSlug,
      question: input.question,
      answers: [input.correctTarget, ...input.acceptableTargets],
      submitted: input.submitted,
      rules,
    },
    deps,
  );
};
