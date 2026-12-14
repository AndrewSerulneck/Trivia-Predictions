import { readSheet } from "@/lib/crowdSourced/content/boards";
import { parseCsv } from "@/lib/crowdSourced/content/csv";
import { normalizeAnswer } from "@/lib/crowdSourced/content/normalize";
import { PRACTICE } from "@/lib/crowdSourced/howToPlay";
import type { BoardStyle } from "@/lib/crowdSourced/types";

// The sheet's survey questions (docs/crowd-sourced-plan.md S1 step 3, D95, D100). Pure. Since D110 the live survey reads
// crowd_survey_questions (lib/crowdSourced/server/survey.ts); this seeded it (scripts/crowd-survey-seed-sql.cjs) and
// still tells the game builder which rows are asked.

export interface SurveyQuestion {
  id: string;
  question: string;
  style: BoardStyle;
  tranche: number;
}

/** A sheet row as the database keeps it: asked or switched off (`ask = no`), with its topic. */
export interface SurveySheetQuestion extends SurveyQuestion {
  topic: string;
  ask: boolean;
}

export interface SurveyQuestionsBuild {
  questions: SurveyQuestion[];
  /** Every survey row, asked or not, in sheet order (the practice question and rejected rows left out). */
  all: SurveySheetQuestion[];
  /** A row the survey can't use, or a typo in `ask` or `tranche`. Nothing is published while there are any. */
  problems: string[];
}

const ASK_NO = "no";

/**
 * Every question to ask, in sheet order. Left out: `ask = no`, the retired cs-001–cs-100 and any row the sheet itself
 * rejects (readSheet), and the practice question (D52). A blank `tranche` is the highest number used, or 1 if none is.
 * The `ask` and `tranche` columns are read by name and may be missing (S0 adds `tranche`, S1 `ask`).
 */
export const surveyQuestionsFromSheet = (text: string): SurveyQuestionsBuild => {
  const sheet = readSheet(text);
  const [header = []] = parseCsv(text);
  const column = (name: string): number => header.map((h) => h.trim()).indexOf(name);
  const askAt = column("ask");
  const trancheAt = column("tranche");
  const idAt = column("id");
  const problems = [...sheet.problems];

  const typed = new Map<string, { ask: string; tranche: string }>();
  sheet.cells.forEach((line, i) => {
    const id = (line[idAt] ?? "").trim();
    const ask = askAt < 0 ? "" : (line[askAt] ?? "").trim().toLowerCase();
    const tranche = trancheAt < 0 ? "" : (line[trancheAt] ?? "").trim();
    if (ask && ask !== ASK_NO) problems.push(`${id || `row ${i + 2}`}: ask "${ask}" must be blank or no`);
    if (tranche && !(/^\d+$/.test(tranche) && Number(tranche) > 0)) {
      problems.push(`${id || `row ${i + 2}`}: tranche "${tranche}" must be a whole number above 0, or blank`);
    }
    typed.set(id, { ask, tranche });
  });

  const practice = normalizeAnswer(PRACTICE.question);
  const rows = sheet.rows.filter((row) => normalizeAnswer(row.question) !== practice);
  const isAsked = (id: string): boolean => typed.get(id)?.ask !== ASK_NO;
  const numbers = rows.filter((row) => isAsked(row.id))
    .map((row) => Number(typed.get(row.id)?.tranche || 0)).filter((n) => Number.isInteger(n) && n > 0);
  const last = numbers.length ? Math.max(...numbers) : 1;

  const all = rows.map((row): SurveySheetQuestion => {
    const tranche = Number(typed.get(row.id)?.tranche || 0);
    return {
      id: row.id, question: row.question, style: row.style, tranche: Number.isInteger(tranche) && tranche > 0 ? tranche : last,
      topic: row.topic, ask: isAsked(row.id),
    };
  });
  const questions = all.filter((q) => q.ask).map(({ id, question, style, tranche }) => ({ id, question, style, tranche }));
  return { questions, all, problems };
};
