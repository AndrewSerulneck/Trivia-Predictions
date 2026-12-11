import "server-only";

import { listSurveyQuestions } from "@/lib/crowdSourced/server/survey";
import type { SurveySheetQuestion } from "@/lib/crowdSourced/survey/questions";

// Every question, asked or off, in the admin's order, for scripts/crowd-survey-pull.cjs (docs/crowd-survey-question-admin-plan.md
// Phase 5). Read-only: ~1,000 rows in pages of 100, so about 10 small reads a run, run by hand. Not used by the app.

const PAGE = 100;
const CHANGED = "Questions changed while reading. Run again.";

/**
 * Pages overlap by one row. Positions never change and adds go to the end, so only a delete shifts rows; one before the
 * page boundary moves the overlap row, and the pull would otherwise drop the question it skipped (CR1.3, F6). A changed
 * total or overlap refuses the whole read, so the pull writes nothing.
 */
export const readAllSurveyQuestions = async (): Promise<SurveySheetQuestion[]> => {
  const all: SurveySheetQuestion[] = [];
  let total: number | null = null;
  for (let offset = 0; ; offset += PAGE - 1) {
    const page = await listSurveyQuestions({ tranche: null, search: null, offset, limit: PAGE });
    total ??= page.total;
    const rows = page.questions.map(({ id, question, topic, style, tranche, ask }) => ({ id, question, topic, style, tranche, ask }));
    if (page.total !== total) throw new Error(CHANGED);
    if (offset > 0) {
      if (rows[0]?.id !== all[all.length - 1].id) throw new Error(CHANGED);
      rows.shift();
    }
    all.push(...rows);
    if (offset + PAGE >= total || !rows.length) break;
  }
  if (all.length !== total || new Set(all.map((q) => q.id)).size !== all.length) throw new Error(CHANGED);
  return all;
};
