import "server-only";

import { listSurveyQuestions } from "@/lib/crowdSourced/server/survey";
import type { SurveySheetQuestion } from "@/lib/crowdSourced/survey/questions";

// Every survey question, asked or off, in the admin's order, for scripts/crowd-survey-pull.cjs (docs/crowd-survey-question-admin-plan.md
// Phase 5). Read-only: ~1,000 rows in pages of 100, so about 10 small reads a run, run by hand. Not used by the app.

const PAGE = 100;

export const readAllSurveyQuestions = async (): Promise<SurveySheetQuestion[]> => {
  const all: SurveySheetQuestion[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await listSurveyQuestions({ tranche: null, search: null, offset, limit: PAGE });
    all.push(...page.questions.map(({ id, question, topic, style, tranche, ask }) => ({ id, question, topic, style, tranche, ask })));
    if (offset + PAGE >= page.total || !page.questions.length) return all;
  }
};
