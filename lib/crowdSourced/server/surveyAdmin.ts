import "server-only";

import { LAUNCH_BOARDS, type SheetRow, buildBoards } from "@/lib/crowdSourced/content/boards";
import { addSurvey, rawFromGroups } from "@/lib/crowdSourced/content/survey";
import { isCrowdSurveyEnabled } from "@/lib/crowdSourced/flags";
import { type AdminResult, countRoundsInGame } from "@/lib/crowdSourced/server/admin";
import { readAllSurveyQuestions } from "@/lib/crowdSourced/server/surveySheet";
import {
  readSurveyAnswerPage, readSurveyArrivals, readSurveyCountsNow, readSurveyGroups, readSurveyQuestionTexts, readSurveyQuestions,
  readSurveyTotals, writeSurveyStatus, writeSurveyWindowStatus,
} from "@/lib/crowdSourced/server/survey";
import type {
  SurveyAnswerPage, SurveyOverview, SurveyQuestionProgress, SurveyRoundsReady, SurveyStatusChange, SurveyTranche,
  SurveyWindowChange, SurveyWindowResult,
} from "@/lib/crowdSourced/survey/adminTypes";
import { roundsAdded, trancheProgress } from "@/lib/crowdSourced/survey/progress";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";
import { CROWD_SOURCED_RULES } from "@/lib/crowdSourced/rules";

// The survey's admin panel (docs/crowd-sourced-plan.md §13, S4). Read when an admin looks, never on a timer. It changes
// one thing: whether a person's answers count. Nothing is ever deleted.

const PAGE_SIZE = 50;

const guarded = async <T>(work: () => Promise<AdminResult<T>>): Promise<AdminResult<T>> => {
  try {
    return await work();
  } catch (error) {
    console.error("[CrowdSurvey] admin-failed", { message: error instanceof Error ? error.message : String(error) });
    return { ok: false, status: 500, error: "Couldn’t reach the database." };
  }
};

const value = <T>(result: T): AdminResult<T> => ({ ok: true, value: result });

const progressNow = async (nowMs: number) => {
  const [questions, counts, totals] = await Promise.all([readSurveyQuestions(nowMs), readSurveyCountsNow(), readSurveyTotals()]);
  const pace = { recent: totals.recent, firstAtMs: totals.firstAt ? Date.parse(totals.firstAt) : null, nowMs };
  return { questions, counts, totals, tranches: trancheProgress(questions, counts, pace) };
};

export const getSurveyOverview = (nowMs = Date.now()): Promise<AdminResult<SurveyOverview>> =>
  guarded(async () => {
    const [{ questions, totals, tranches }, arrivals] = await Promise.all([progressNow(nowMs), readSurveyArrivals(RULES.arrivalsHours)]);
    const idsOf = (tranche: number): string[] => questions.filter((q) => q.tranche === tranche).map((q) => q.id);
    const inGame = await countRoundsInGame(tranches.filter((t) => t.status === "full").flatMap((t) => idsOf(t.tranche)), RULES.peopleTarget);
    return value({
      enabled: isCrowdSurveyEnabled(),
      people: totals.ok,
      dropped: totals.dropped,
      weekAnswers: totals.recent,
      tranches: tranches.map((t): SurveyTranche => ({
        ...t,
        addRounds: t.status === "full" && !roundsAdded(t.questions, idsOf(t.tranche).filter((id) => inGame.has(id)).length),
      })),
      sources: totals.sources,
      generations: totals.generations,
      chains: totals.chains,
      arrivals,
    });
  });

export const getSurveyTranche = (tranche: number, nowMs = Date.now()): Promise<AdminResult<SurveyQuestionProgress[]>> =>
  guarded(async () => {
    const { questions, counts, tranches } = await progressNow(nowMs);
    const found = tranches.find((t) => t.tranche === tranche);
    if (!found) return { ok: false, status: 404, error: "No such tranche." };
    return value(questions.filter((q) => q.tranche === tranche).map((q) => {
      const people = counts[q.id] ?? 0;
      return {
        id: q.id,
        question: q.question,
        spicy: q.style === "spicy",
        people,
        status: people >= RULES.peopleTarget ? "full" : found.status === "waiting" ? "waiting" : "open",
      };
    }));
  });

/**
 * Rounds the survey's answers would make now, by the build's own rules. The survey's counts alone: the sheet's own
 * answers and groupings.json aren't on the server, so a build can differ by a round or two.
 */
export const getSurveyRoundsReady = (): Promise<AdminResult<SurveyRoundsReady>> =>
  guarded(async () => {
    // Every question, asked or Off: switching one off keeps its answers (D111, D112).
    const [questions, counts] = await Promise.all([readAllSurveyQuestions(), readSurveyCountsNow()]);
    // Fewer people than a round needs answers can't make one, so those aren't read.
    const asked = questions.filter((q) => (counts[q.id] ?? 0) >= CROWD_SOURCED_RULES.answersMin);
    const raw = rawFromGroups(await readSurveyGroups(asked.map((q) => q.id)));
    const rows: SheetRow[] = asked.map((q) => ({
      id: q.id, style: q.style, topic: "survey", question: q.question, total: null, sources: "", answers: [],
    }));
    const { boards } = buildBoards(addSurvey(rows, raw));
    const of = (style: "standard" | "spicy"): number => boards.filter((b) => b.style === style).length;
    return value({ standard: of("standard"), spicy: of("spicy"), needed: LAUNCH_BOARDS });
  });

export const getSurveyAnswers = (questionId: string, page: number): Promise<AdminResult<SurveyAnswerPage>> =>
  guarded(async () => {
    if (!(await readSurveyQuestionTexts()).some((q) => q.id === questionId)) return { ok: false, status: 404, error: "No such question." };
    return value(await readSurveyAnswerPage(questionId, Number.isInteger(page) && page > 0 ? page : 1, PAGE_SIZE));
  });

const fields = (body: unknown): Record<string, unknown> =>
  body !== null && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};

const statusOf = (raw: Record<string, unknown>): "ok" | "dropped" | null =>
  raw.status === "ok" || raw.status === "dropped" ? raw.status : null;

/** One person or one whole link tag. A body naming a time window or a preview is never this: it would act on too many. */
export const parseStatusChange = (body: unknown): SurveyStatusChange | null => {
  const raw = fields(body);
  const status = statusOf(raw);
  if (!status || "from" in raw || "to" in raw || "preview" in raw) return null;
  if (typeof raw.code === "string") {
    const code = raw.code.trim().toUpperCase();
    return new RegExp(`^[${RULES.codeAlphabet}]{${RULES.codeLength}}$`).test(code) ? { status, code } : null;
  }
  // `source: null` is "everyone with no tag"; a body with neither must never mean that.
  if (!("source" in raw)) return null;
  if (raw.source === null) return { status, source: null };
  return typeof raw.source === "string" && raw.source.length <= RULES.sourceMax ? { status, source: raw.source } : null;
};

const DAY_MS = 86_400_000;

/**
 * Everyone who arrived in [from, to) (CR3.2, F29): `from` and `to` as ISO times, at most 7 days apart; `source` a tag,
 * null for no tag, left out for any; `preview: true` only counts. Null unless the body is exactly that.
 */
export const parseWindowChange = (body: unknown): SurveyWindowChange | null => {
  const raw = fields(body);
  const status = statusOf(raw);
  if (!status || "code" in raw || typeof raw.from !== "string" || typeof raw.to !== "string") return null;
  const from = Date.parse(raw.from);
  const to = Date.parse(raw.to);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to || to - from > RULES.windowMaxDays * DAY_MS) return null;
  if ("preview" in raw && typeof raw.preview !== "boolean") return null;
  const window = { status, from: new Date(from).toISOString(), to: new Date(to).toISOString(), preview: raw.preview === true };
  if (!("source" in raw)) return { ...window, anySource: true, source: null };
  if (raw.source === null) return { ...window, anySource: false, source: null };
  return typeof raw.source === "string" && raw.source.length <= RULES.sourceMax ? { ...window, anySource: false, source: raw.source } : null;
};

export const changeSurveyWindow = (change: SurveyWindowChange, actor: string): Promise<AdminResult<SurveyWindowResult>> =>
  guarded(async () => {
    const result = await writeSurveyWindowStatus(change);
    if (!change.preview) console.info("[CrowdSurvey] window-status-changed", { actor, ...change, ...result });
    return value(result);
  });

export const changeSurveyStatus = (change: SurveyStatusChange, actor: string): Promise<AdminResult<number>> =>
  guarded(async () => {
    const { matched, changed } = await writeSurveyStatus(change);
    if (!matched) return { ok: false, status: 404, error: "No one found." };
    console.info("[CrowdSurvey] status-changed", { actor, ...change, changed });
    return value(changed);
  });
