import "server-only";

import { randomInt } from "node:crypto";
import type { SurveyGroups } from "@/lib/crowdSourced/content/survey";
import { StoreUnavailable, rpc } from "@/lib/crowdSourced/server/store";
import type {
  SurveyAdminQuestion, SurveyAnswerPage, SurveyArrivalHour, SurveyChain, SurveySource, SurveyStatusChange, SurveyWindowChange, SurveyWindowResult,
} from "@/lib/crowdSourced/survey/adminTypes";
import type { SurveyCounts } from "@/lib/crowdSourced/survey/pick";
import type { SurveyQuestion } from "@/lib/crowdSourced/survey/questions";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";

// The survey page's only database access (docs/crowd-sourced-plan.md S1, S4). Every call is one function in
// 20261205160000_crowd_survey.sql, 20261205180000_crowd_survey_admin.sql, 20261205200000_crowd_survey_window.sql or
// 20261211163736_crowd_survey_questions.sql; nothing here decides anything. The questions come only from
// crowd_survey_questions (D110), and this is the one file that reads them.

interface QuestionsRead { version: number; questions?: SurveyQuestion[] }
interface LoadedQuestions { version: number; list: readonly SurveyQuestion[]; byId: Map<string, SurveyQuestion>; at: number }

let questions: LoadedQuestions | null = null;
let loadingQuestions: Promise<LoadedQuestions> | null = null;
// Bumped by every forget: a read started before one is never kept (CR1.2, F2).
let generation = 0;

/** One version check against the list this read started with; a version-only reply it can't use reads the list. */
const readQuestions = async (known: LoadedQuestions | null): Promise<LoadedQuestions> => {
  const read = await rpc<QuestionsRead | null>("crowd_survey_questions_read", { p_version: known?.version ?? null });
  const list = read?.questions ?? (read && known?.version === read.version ? known.list : null);
  if (read && list) return { version: read.version, list, byId: new Map(list.map((q) => [q.id, q])), at: Date.now() };
  if (read && known) return readQuestions(null);
  throw new StoreUnavailable("crowd_survey_questions_read");
};

/**
 * The asked questions, in order. The version is checked at most once a minute per server instance, shared by everyone
 * asking meanwhile, and the list is read again only after an edit changed it. If the database can't answer, this
 * throws (the routes' 503).
 */
const loadQuestions = async (now: number): Promise<LoadedQuestions> => {
  if (questions && now - questions.at < RULES.questionsCacheMs) return questions;
  if (loadingQuestions) return loadingQuestions;
  const started = generation;
  const loading: Promise<LoadedQuestions> = readQuestions(questions)
    .then((loaded) => {
      if (generation === started) questions = loaded;
      return loaded;
    })
    .finally(() => {
      if (loadingQuestions === loading) loadingQuestions = null;
    });
  loadingQuestions = loading;
  return loading;
};

export const readSurveyQuestions = async (now = Date.now()): Promise<readonly SurveyQuestion[]> => (await loadQuestions(now)).list;

/** An asked question, or null. */
export const findSurveyQuestion = async (id: string, now = Date.now()): Promise<SurveyQuestion | null> =>
  (await loadQuestions(now)).byId.get(id) ?? null;

/** Forget the questions: after an admin's write, so this instance shows it at once (others within a minute); and tests. */
export const forgetSurveyQuestions = (): void => {
  generation += 1;
  questions = null;
  loadingQuestions = null;
};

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
  | { status: "too_fast" | "limited" | "unknown" | "unknown_question" };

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

// ── Admin and export (S4) ───────────────────────────────────────────────────────────────────────────────────────────

/** People per question, read now: the admin and the export must see a drop at once, not the picker's cached counts. */
export const readSurveyCountsNow = async (): Promise<SurveyCounts> =>
  (await rpc<Record<string, number> | null>("crowd_survey_counts", {})) ?? {};

export interface SurveyTotals {
  ok: number;
  dropped: number;
  firstAt: string | null;
  recent: number;
  sources: SurveySource[];
  generations: { generation: number; people: number }[];
  chains: SurveyChain[];
}

const CHAINS_SHOWN = 10;
const SOURCES_SHOWN = 100;

export const readSurveyTotals = (): Promise<SurveyTotals> =>
  rpc<SurveyTotals>("crowd_survey_overview", { p_chains: CHAINS_SHOWN, p_sources: SOURCES_SHOWN });

/** The database takes at most 100 questions a call; half that keeps each answer small. */
const GROUPED_AT_ONCE = 50;

/** Counting people's answers to these questions, a batch at a time, never the whole table at once. */
export const readSurveyGroups = async (questionIds: readonly string[]): Promise<SurveyGroups> => {
  let groups: SurveyGroups = {};
  for (let i = 0; i < questionIds.length; i += GROUPED_AT_ONCE) {
    const batch = await rpc<SurveyGroups>("crowd_survey_grouped", { p_question_ids: questionIds.slice(i, i + GROUPED_AT_ONCE) });
    groups = { ...groups, ...batch };
  }
  return groups;
};

export const readSurveyAnswerPage = async (questionId: string, page: number, pageSize: number): Promise<SurveyAnswerPage> => {
  const found = await rpc<Omit<SurveyAnswerPage, "pageSize">>("crowd_survey_question_answers", {
    p_question_id: questionId,
    p_offset: (page - 1) * pageSize,
    p_limit: pageSize,
  });
  return { ...found, pageSize };
};

export const writeSurveyStatus = (change: SurveyStatusChange): Promise<{ matched: boolean; changed: number }> =>
  rpc<{ matched: boolean; changed: number }>("crowd_survey_set_status", {
    p_status: change.status,
    p_code: "code" in change ? change.code : null,
    p_source: "source" in change ? change.source : null,
    p_by_source: !("code" in change),
  });

/** Everyone who arrived in a time window (CR3.2). One call, however many people. */
export const writeSurveyWindowStatus = (change: SurveyWindowChange): Promise<SurveyWindowResult> =>
  rpc<SurveyWindowResult>("crowd_survey_set_status_window", {
    p_status: change.status,
    p_from: change.from,
    p_to: change.to,
    p_source: change.anySource ? null : change.source,
    p_any_source: change.anySource,
    p_dry_run: change.preview,
  });

/** Arrivals per hour, for the last `hours`: only the people who arrived then are read. */
export const readSurveyArrivals = async (hours: number): Promise<SurveyArrivalHour[]> =>
  (await rpc<SurveyArrivalHour[] | null>("crowd_survey_arrivals", { p_hours: hours })) ?? [];

// ── The questions' admin (docs/crowd-survey-question-admin-plan.md Phase 3; 20261211163736_crowd_survey_questions.sql and
// 20261211164943_crowd_survey_questions_list.sql). Every write is one function that checks the rules again.

export interface SurveyQuestionListPage {
  total: number;
  questions: Omit<SurveyAdminQuestion, "inGame">[];
  topics: string[];
  tranches: number[];
}

export const listSurveyQuestions = (filter: { tranche: number | null; search: string | null; offset: number; limit: number }) =>
  rpc<SurveyQuestionListPage>("crowd_survey_questions_list", {
    p_tranche: filter.tranche,
    p_search: filter.search,
    p_offset: filter.offset,
    p_limit: filter.limit,
  });

/** Every question's id and text, asked or off. */
export const readSurveyQuestionTexts = async (): Promise<{ id: string; question: string }[]> =>
  (await rpc<{ id: string; question: string }[] | null>("crowd_survey_question_texts", {})) ?? [];

export type SurveyQuestionWrite = { ok: true; id?: string } | { ok: false; code: "invalid" | "duplicate" | "not_found" };

export const addSurveyQuestion = (fields: { question: string; topic: string; style: string; tranche: number; by: string }) =>
  rpc<SurveyQuestionWrite>("crowd_survey_question_add", {
    p_question: fields.question,
    p_topic: fields.topic,
    p_style: fields.style,
    p_tranche: fields.tranche,
    p_by: fields.by,
  });

export const editSurveyQuestion = (fields: {
  id: string; question: string; topic: string; style: string; tranche: number; ask: boolean; by: string;
}) =>
  rpc<SurveyQuestionWrite>("crowd_survey_question_edit", {
    p_id: fields.id,
    p_question: fields.question,
    p_topic: fields.topic,
    p_style: fields.style,
    p_tranche: fields.tranche,
    p_ask: fields.ask,
    p_by: fields.by,
  });

export type SurveyQuestionDelete =
  | { ok: true; answers: number; people: number }
  | { ok: false; code: "answers_changed"; answers: number }
  | { ok: false; code: "not_found" };

/** Permanent, with every answer to it (D112). `expectedAnswers` is the count the admin was shown; never null here. */
export const deleteSurveyQuestion = (id: string, expectedAnswers: number) =>
  rpc<SurveyQuestionDelete>("crowd_survey_question_delete", { p_id: id, p_expected_answers: expectedAnswers });
