import "server-only";

import { LAUNCH_BOARDS, type SheetRow, buildBoards } from "@/lib/crowdSourced/content/boards";
import { addSurvey, rawFromGroups } from "@/lib/crowdSourced/content/survey";
import { isCrowdSurveyEnabled } from "@/lib/crowdSourced/flags";
import { type AdminResult, countRoundsInGame } from "@/lib/crowdSourced/server/admin";
import { readAllSurveyQuestions } from "@/lib/crowdSourced/server/surveySheet";
import { readSurveyCountsNow, readSurveyGroups, readSurveyQuestions, readSurveyTotals } from "@/lib/crowdSourced/server/survey";
import type { SurveyOverview, SurveyRoundsReady, SurveyTranche } from "@/lib/crowdSourced/survey/adminTypes";
import { roundsAdded, trancheProgress } from "@/lib/crowdSourced/survey/progress";
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";
import { CROWD_SOURCED_RULES } from "@/lib/crowdSourced/rules";

// Tranche fill and rounds ready, for `npm run crowd-sourced:survey-status` (docs/admin-simplification-plan.md Phase 3).
// The admin page no longer shows them (D6). Read-only, run by hand, never on a timer.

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
    const { questions, totals, tranches } = await progressNow(nowMs);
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
    });
  });

/**
 * Rounds the survey's answers would make now, by the build's own rules. The survey's counts alone: the sheet's own
 * answers and groupings.json aren't on the server, so a build can differ by a round or two.
 */
export const getSurveyRoundsReady = (): Promise<AdminResult<SurveyRoundsReady>> =>
  guarded(async () => {
    // Switching a question off keeps its answers (D112) but takes its round out of the game (D131), so only asked ones count.
    const [questions, counts] = await Promise.all([readAllSurveyQuestions(), readSurveyCountsNow()]);
    // Fewer people than a round needs answers can't make one, so those aren't read.
    const asked = questions.filter((q) => q.ask && (counts[q.id] ?? 0) >= CROWD_SOURCED_RULES.answersMin);
    const raw = rawFromGroups(await readSurveyGroups(asked.map((q) => q.id)));
    const rows: SheetRow[] = asked.map((q) => ({
      id: q.id, style: q.style, topic: "survey", question: q.question, total: null, sources: "", answers: [],
    }));
    const { boards } = buildBoards(addSurvey(rows, raw));
    const of = (style: "standard" | "spicy"): number => boards.filter((b) => b.style === style).length;
    return value({ standard: of("standard"), spicy: of("spicy"), needed: LAUNCH_BOARDS });
  });
