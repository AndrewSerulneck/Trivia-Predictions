import "server-only";

import type { FoldOutcome, FoldRow } from "@/lib/liveTriviaVerdictFold";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { AnswerDisagreement } from "@/types/liveTriviaReview";

export type { AnswerDisagreement };

// The saved Live answer rulings after Phase 12 (docs/admin-simplification-plan.md Phase 13): rows to fold into the
// key at Publish, and the short list where the two checks disagreed (Question Review → Answers). Server only; the
// table holds no player, venue or game. Migration 20261212191436_live_trivia_verdict_fold.sql.

const TABLE = "live_trivia_answer_verdicts";
/** Rows folded per Publish; the rest wait for the next. Expected: a few a week. */
export const FOLD_LIMIT = 200;
/** Disagreements shown at once. Expected: usually none. */
export const ANSWERS_LIMIT = 100;
const SLUG_READ_CHUNK = 50;

export interface VerdictKey {
  questionSlug: string;
  keyHash: string;
  normalizedAnswer: string;
  promptVersion: number;
}

type Row = {
  question_slug: string;
  key_hash: string;
  normalized_answer: string;
  prompt_version: number;
  verdict: FoldRow["verdict"];
  source: FoldRow["source"];
  second_check: FoldRow["secondCheck"];
  fold: FoldRow["fold"];
  created_at: string;
};

const admin = () => {
  if (!supabaseAdmin) throw new Error("supabase-not-configured");
  return supabaseAdmin;
};

const COLUMNS = "question_slug, key_hash, normalized_answer, prompt_version, verdict, source, second_check, fold, created_at";

const toFoldRow = (row: Row): FoldRow => ({
  questionSlug: row.question_slug,
  keyHash: row.key_hash,
  normalizedAnswer: row.normalized_answer,
  promptVersion: row.prompt_version,
  verdict: row.verdict,
  source: row.source,
  secondCheck: row.second_check,
  fold: row.fold,
});

const byKey = <T extends { eq: (column: string, value: unknown) => T }>(query: T, key: VerdictKey): T =>
  query.eq("question_slug", key.questionSlug).eq("key_hash", key.keyHash)
    .eq("normalized_answer", key.normalizedAnswer).eq("prompt_version", key.promptVersion);

export const isVerdictKey = (value: unknown): value is VerdictKey => {
  const v = value as Partial<VerdictKey> | null;
  return Boolean(v) && typeof v?.questionSlug === "string" && v.questionSlug.length > 0 && v.questionSlug.length <= 200
    && typeof v.keyHash === "string" && /^[0-9a-f]{32}$/.test(v.keyHash)
    && typeof v.normalizedAnswer === "string" && v.normalizedAnswer.length > 0 && v.normalizedAnswer.length <= 200
    && Number.isInteger(v.promptVersion) && (v.promptVersion ?? 0) > 0;
};

/** Rulings two checks agree are right, not yet folded or held: one bounded read per Publish. */
export const readFoldableVerdicts = async (): Promise<FoldRow[]> => {
  const { data, error } = await admin()
    .from(TABLE)
    .select(COLUMNS)
    .eq("verdict", "correct")
    .is("fold", null)
    .or("source.eq.admin,and(source.eq.ai,second_check.eq.agree)")
    .order("created_at", { ascending: true })
    .limit(FOLD_LIMIT);
  if (error) throw new Error(`${TABLE}: ${error.code ?? "error"}`);
  return ((data ?? []) as Row[]).map(toFoldRow);
};

/**
 * Settle what a Publish did: held and already-in-the-key rows at once; rows added in its PR only when the PR merged
 * (otherwise the next Publish finds them in the key, or adds them again if the PR was closed). Never throws.
 */
export const markFoldOutcomes = async (outcomes: readonly FoldOutcome[], merged: boolean): Promise<number> => {
  let marked = 0;
  const at = new Date().toISOString();
  for (const { row, result } of outcomes) {
    if (result === "added" && !merged) continue;
    const { error } = await byKey(admin().from(TABLE).update({ fold: result === "held" ? "held" : "folded", folded_at: at }), row)
      .is("fold", null);
    if (error) console.warn("[live-trivia][fold] mark-failed", { code: error.code });
    else marked++;
  }
  return marked;
};

const officialAnswer = (options: unknown, index: unknown): string => {
  const list = Array.isArray(options) ? options : [];
  const i = Number.isInteger(index) ? Number(index) : -1;
  return i >= 0 && i < list.length ? String(list[i] ?? "").trim() : "";
};

/** Question Review → Answers: the judge said right and the second check said no, and Andrew hasn't decided. */
export const readAnswerDisagreements = async (): Promise<AnswerDisagreement[]> => {
  const { data, error } = await admin()
    .from(TABLE)
    .select(COLUMNS)
    .eq("source", "ai")
    .eq("second_check", "disagree")
    .is("fold", null)
    .order("created_at", { ascending: true })
    .limit(ANSWERS_LIMIT);
  if (error) throw new Error(`${TABLE}: ${error.code ?? "error"}`);
  const rows = (data ?? []) as Row[];
  const slugs = [...new Set(rows.map((r) => r.question_slug))];
  const questions = new Map<string, { question: string; answer: string }>();
  for (let i = 0; i < slugs.length; i += SLUG_READ_CHUNK) {
    const read = await admin().from("trivia_questions").select("slug, question, options, correct_answer")
      .in("slug", slugs.slice(i, i + SLUG_READ_CHUNK));
    if (read.error) throw new Error(`trivia_questions: ${read.error.code ?? "error"}`);
    for (const q of (read.data ?? []) as { slug: string; question: string | null; options: unknown; correct_answer: unknown }[]) {
      questions.set(q.slug, { question: String(q.question ?? "").trim(), answer: officialAnswer(q.options, q.correct_answer) });
    }
  }
  return rows.map((r) => ({
    questionSlug: r.question_slug,
    keyHash: r.key_hash,
    normalizedAnswer: r.normalized_answer,
    promptVersion: r.prompt_version,
    question: questions.get(r.question_slug)?.question ?? "",
    answer: questions.get(r.question_slug)?.answer ?? "",
    createdAt: r.created_at,
  }));
};

/** Andrew's call on a disagreement: saved as 'admin'. Accept folds at the next Publish; Reject stays as the cache. */
export const decideAnswer = async (key: VerdictKey, accept: boolean): Promise<boolean> => {
  const { data, error } = await byKey(
    admin().from(TABLE).update({ verdict: accept ? "correct" : "incorrect", source: "admin", decided_at: new Date().toISOString() }),
    key,
  )
    .eq("source", "ai")
    .eq("second_check", "disagree")
    .select("question_slug");
  if (error) throw new Error(`${TABLE}: ${error.code ?? "error"}`);
  return (data ?? []).length === 1;
};
