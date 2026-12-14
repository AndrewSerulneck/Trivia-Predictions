import "server-only";

import { rawFromGroups, surveyCsv } from "@/lib/crowdSourced/content/survey";
import { readSurveyCountsNow, readSurveyGroups } from "@/lib/crowdSourced/server/survey";

// The survey's answers as a file, for scripts/crowd-sourced-survey-export.cjs (docs/crowd-sourced-plan.md §13, S4). Not
// used by the app. Read-only: always the whole current set of people who count.

export const exportSurvey = async (): Promise<{ csv: string; questions: number; answers: number }> => {
  const counts = await readSurveyCountsNow();
  const ids = Object.keys(counts).filter((id) => counts[id] > 0).sort();
  const raw = rawFromGroups(await readSurveyGroups(ids));
  return {
    csv: surveyCsv(raw),
    questions: Object.keys(raw).length,
    answers: Object.values(raw).reduce((sum, list) => sum + list.length, 0),
  };
};
