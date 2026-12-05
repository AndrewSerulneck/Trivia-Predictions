import "server-only";

import { randomInt } from "node:crypto";
import publishedQuestions from "@/data/crowd-sourced/survey-questions.json";
import { rpc } from "@/lib/crowdSourced/server/store";
import type { SurveyCounts } from "@/lib/crowdSourced/survey/pick";
import type { SurveyQuestion } from "@/lib/crowdSourced/survey/questions";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";

// The survey page's only database access (docs/crowd-sourced-plan.md S1). Every call is one function in
// 20261205160000_crowd_survey.sql; nothing here decides anything. The questions come only from the sheet, through
// survey-questions.json (`npm run crowd-sourced:survey-questions`); this is the one file that reads it.

export const SURVEY_QUESTIONS: readonly SurveyQuestion[] = publishedQuestions as SurveyQuestion[];

const BY_ID = new Map(SURVEY_QUESTIONS.map((q) => [q.id, q]));
export const surveyQuestion = (id: string): SurveyQuestion | null => BY_ID.get(id) ?? null;

let cached: { at: number; counts: SurveyCounts } | null = null;
let reading: Promise<SurveyCounts> | null = null;

/** People per question. One read per server instance a minute at most, shared by everyone asking meanwhile (§8). */
export const readSurveyCounts = async (now = Date.now()): Promise<SurveyCounts> => {
  if (cached && now - cached.at < RULES.countsCacheMs) return cached.counts;
  reading ??= rpc<Record<string, number> | null>("crowd_survey_counts", {})
    .then((counts) => {
      cached = { at: Date.now(), counts: counts ?? {} };
      return cached.counts;
    })
    .finally(() => {
      reading = null;
    });
  return reading;
};

/** Tests only: forget the counts. */
export const forgetSurveyCounts = (): void => {
  cached = null;
  reading = null;
};

export const newShareCode = (): string =>
  Array.from({ length: RULES.codeLength }, () => RULES.codeAlphabet[randomInt(RULES.codeAlphabet.length)]).join("");

export type Respondent = { found: false } | { found: true; code: string; created: boolean; done: string[]; answered: number };

interface StartRow { ok: boolean; code: string; created?: boolean; done?: string[]; answered?: number }

/**
 * The person behind a cookie. With `create`, makes them if they're new, with a fresh share code and where they came
 * from; without, never makes anyone.
 */
export const findRespondent = async (
  hash: string,
  create: { source: string | null; refCode: string | null } | null,
): Promise<Respondent> => {
  const row = await rpc<StartRow>("crowd_survey_start", {
    p_respondent_hash: hash,
    p_codes: create ? Array.from({ length: 5 }, newShareCode) : [],
    p_source: create?.source ?? null,
    p_ref_code: create?.refCode ?? null,
  });
  if (!row?.ok) {
    // Five fresh codes all taken: about one in 10^40 while there are fewer than a million people.
    if (row?.code === "code_taken") throw new Error("crowd survey: no free share code");
    return { found: false };
  }
  return { found: true, code: row.code, created: row.created === true, done: row.done ?? [], answered: row.answered ?? 0 };
};

export type SavedAnswer =
  | { status: "saved" | "repeat"; skipped: true }
  | { status: "saved" | "repeat"; skipped?: false; same: number; total: number }
  | { status: "too_fast" | "limited" | "unknown" };

export const saveAnswer = async (input: {
  hash: string;
  questionId: string;
  answer: string | null;
  normalized: string | null;
  flagged: boolean;
}): Promise<SavedAnswer> =>
  rpc<SavedAnswer>("crowd_survey_answer", {
    p_respondent_hash: input.hash,
    p_question_id: input.questionId,
    p_answer: input.answer,
    p_normalized: input.normalized,
    p_flagged: input.flagged,
    p_skipped: input.answer === null,
    p_min_gap_ms: RULES.minAnswerMs,
    p_minute_max: RULES.respondentPerMinute,
    p_day_max: RULES.respondentPerDay,
  });
