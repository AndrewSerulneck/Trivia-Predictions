import "server-only";

import { isStyle, questionKey, questionProblems, similarQuestions } from "@/lib/crowdSourced/content/questionRules";
import { countRoundsInGame } from "@/lib/crowdSourced/server/admin";
import {
  addSurveyQuestion, deleteSurveyQuestion, editSurveyQuestion, forgetSurveyQuestions, listSurveyQuestions,
  readSurveyCountsNow, readSurveyQuestionTexts, readSurveyQuestions,
} from "@/lib/crowdSourced/server/survey";
import { openTranches } from "@/lib/crowdSourced/survey/pick";
import type {
  SurveyQuestionDeleted, SurveyQuestionFields, SurveyQuestionList, SurveyQuestionSaved,
} from "@/lib/crowdSourced/survey/adminTypes";

// The survey questions' admin (docs/crowd-survey-question-admin-plan.md Phase 3; D110–D115): list, add, edit (rewording
// keeps the answers, D111), switch on or off, and delete with every answer, permanently (D112). Admin-only, through
// app/api/admin/crowd-survey/questions. The rules are the sheet's (content/questionRules.ts); the database checks the
// lengths, style and tranche again and refuses an exact duplicate (the sheet's looser duplicate test runs here first).

export const QUESTIONS_PAGE_SIZE = 50;
const SEARCH_MAX = 120;

/** As AdminResult, and a refusal may say more: the answer count now, or the rules a question breaks. */
export type QuestionResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; error: string; answers?: number; problems?: string[] };

const guarded = async <T>(work: () => Promise<QuestionResult<T>>): Promise<QuestionResult<T>> => {
  try {
    return await work();
  } catch (error) {
    console.error("[CrowdSurvey] questions-admin-failed", { message: error instanceof Error ? error.message : String(error) });
    return { ok: false, status: 500, error: "Couldn’t reach the database." };
  }
};

const refused = (status: number, error: string, more: { answers?: number } = {}): QuestionResult<never> =>
  ({ ok: false, status, error, ...more });

const WRITE_ERRORS: Record<"invalid" | "duplicate" | "not_found", { status: number; error: string }> = {
  invalid: { status: 400, error: "Check the question." },
  duplicate: { status: 409, error: "Already a question." },
  not_found: { status: 404, error: "Question not found." },
};

const writeRefused = (code: keyof typeof WRITE_ERRORS): QuestionResult<never> => ({ ok: false, ...WRITE_ERRORS[code] });

export interface QuestionFilter {
  tranche: number | null;
  search: string | null;
  page: number;
}

/** The query string, made safe: a bad page is page 1, a bad tranche no filter, a long search cut short. */
export const parseQuestionFilter = (query: URLSearchParams): QuestionFilter => {
  const page = Number(query.get("page") ?? 1);
  const tranche = Number(query.get("tranche") ?? Number.NaN);
  const search = (query.get("search") ?? "").trim().slice(0, SEARCH_MAX);
  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    tranche: Number.isInteger(tranche) && tranche > 0 ? tranche : null,
    search: search || null,
  };
};

export const listQuestions = (filter: QuestionFilter): Promise<QuestionResult<SurveyQuestionList>> =>
  guarded(async () => {
    const found = await listSurveyQuestions({
      tranche: filter.tranche,
      search: filter.search,
      offset: (filter.page - 1) * QUESTIONS_PAGE_SIZE,
      limit: QUESTIONS_PAGE_SIZE,
    });
    const inGame = await countRoundsInGame(found.questions.map((q) => q.id), 0);
    return {
      ok: true,
      value: {
        questions: found.questions.map((q) => ({ ...q, inGame: inGame.has(q.id) })),
        total: found.total,
        page: filter.page,
        pageSize: QUESTIONS_PAGE_SIZE,
        topics: found.topics,
        tranches: found.tranches,
      },
    };
  });

/** What a body may carry: the tranche is optional, and the server fills it in (admin simplification D6). */
export type QuestionInput = Omit<SurveyQuestionFields, "tranche"> & { tranche: number | null };

/** Where a new question goes: the highest tranche being asked now, else the highest there is, on or off. */
const defaultTranche = async (): Promise<number> => {
  const [asked, counts] = await Promise.all([readSurveyQuestions(), readSurveyCountsNow()]);
  const open = openTranches(asked, counts);
  if (open.length) return Math.max(1, ...open);
  const every = await listSurveyQuestions({ tranche: null, search: null, offset: 0, limit: 1 });
  return Math.max(1, ...every.tranches);
};

/** An edit with no tranche keeps the question's own. */
const currentTranche = async (id: string): Promise<number | null> => {
  const found = await listSurveyQuestions({ tranche: null, search: id, offset: 0, limit: 5 });
  return found.questions.find((q) => q.id === id)?.tranche ?? null;
};

/** A body's question fields, trimmed, or the rules they break. */
export const parseQuestionFields = (body: unknown): { ok: true; fields: QuestionInput } | { ok: false; problems: string[] } => {
  const record = (body ?? {}) as Record<string, unknown>;
  const text = (value: unknown): string => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
  const fields = {
    question: text(record.question),
    topic: text(record.topic),
    style: typeof record.style === "string" ? record.style : "",
    // Left out is fine (the server picks); a wrong kind of value is refused.
    tranche: record.tranche === undefined || record.tranche === null ? null : typeof record.tranche === "number" ? record.tranche : Number.NaN,
  };
  // Checked with a stand-in when none is given: the server picks the real one.
  const problems = questionProblems({ ...fields, tranche: fields.tranche ?? 1 });
  if (problems.length || !isStyle(fields.style)) return { ok: false, problems };
  return { ok: true, fields: { ...fields, style: fields.style } };
};

type QuestionText = { id: string; question: string };

const similarTo = (question: string, texts: readonly QuestionText[], selfId?: string) =>
  similarQuestions(question, texts, selfId).map(({ id, question: text }) => ({ id, question: text }));

/** The sheet's own duplicate test (questionKey), so the admin can't save what the board build refuses (CR1.1, F1). */
const sameAsAnother = (question: string, texts: readonly QuestionText[], selfId?: string): boolean => {
  const key = questionKey(question);
  return texts.some((other) => other.id !== selfId && questionKey(other.question) === key);
};

export const addQuestion = (fields: QuestionInput, by: string): Promise<QuestionResult<SurveyQuestionSaved>> =>
  guarded(async () => {
    const texts = await readSurveyQuestionTexts();
    if (sameAsAnother(fields.question, texts)) return writeRefused("duplicate");
    const tranche = fields.tranche ?? (await defaultTranche());
    const saved = await addSurveyQuestion({ ...fields, tranche, by });
    if (!saved.ok) return writeRefused(saved.code);
    forgetSurveyQuestions();
    const id = saved.id ?? "";
    console.info("[CrowdSurvey] question-added", { id, by });
    return { ok: true, value: { id, similar: similarTo(fields.question, texts, id) } };
  });

export const editQuestion = (
  id: string,
  fields: QuestionInput & { ask: boolean },
  by: string,
): Promise<QuestionResult<SurveyQuestionSaved>> =>
  guarded(async () => {
    const texts = await readSurveyQuestionTexts();
    if (sameAsAnother(fields.question, texts, id)) return writeRefused("duplicate");
    const tranche = fields.tranche ?? (await currentTranche(id));
    if (tranche === null) return writeRefused("not_found");
    const saved = await editSurveyQuestion({ id, ...fields, tranche, by });
    if (!saved.ok) return writeRefused(saved.code);
    forgetSurveyQuestions();
    console.info("[CrowdSurvey] question-edited", { id, ask: fields.ask, by });
    return { ok: true, value: { id, similar: similarTo(fields.question, texts, id) } };
  });

/**
 * Permanent: the question, its answers, skips and count (D112). Refused unless `expectedAnswers` is the count now, so a
 * stale screen can't delete more than it said. A round already in the game is left alone.
 */
export const deleteQuestion = (id: string, expectedAnswers: number, by: string): Promise<QuestionResult<SurveyQuestionDeleted>> =>
  guarded(async () => {
    const done = await deleteSurveyQuestion(id, expectedAnswers);
    if (!done.ok) {
      return done.code === "answers_changed"
        ? refused(409, "Answers changed. Check again.", { answers: done.answers })
        : writeRefused("not_found");
    }
    forgetSurveyQuestions();
    // The database doesn't record who deleted; this line does.
    console.info("[CrowdSurvey] question-deleted", { id, answers: done.answers, people: done.people, by });
    return { ok: true, value: { id, answers: done.answers, people: done.people } };
  });

export const QUESTION_ID = /^cs-\d{3,}$/;
