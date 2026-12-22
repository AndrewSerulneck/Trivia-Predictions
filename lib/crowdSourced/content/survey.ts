import { type PublishedBoard, type SheetRow } from "@/lib/crowdSourced/content/boards";
import { formatCsv } from "@/lib/crowdSourced/content/csv";
import { normalizeAnswer } from "@/lib/crowdSourced/content/normalize";
import type { RawAnswers } from "@/lib/crowdSourced/content/raw";

// Survey page answers → rounds (docs/crowd-sourced-plan.md §13, S4). Pure. The export is always the whole current set,
// and it is added to the sheet's counts in memory, so building twice can't count anyone twice. The sheet is never
// written.

export const SURVEY_SOURCE = "survey page";

/** Stands for a person whose answer failed the word list: counted in the total, never an answer (§6 content line). */
const FLAGGED = "?";

/** One question's answers as the database groups them: `[text, people]`. Flagged text never leaves it. */
export interface GroupedSurvey {
  flagged: number;
  answers: [string, number][];
}

export type SurveyGroups = Readonly<Record<string, GroupedSurvey>>;

/** Public text that a spreadsheet would run as a formula. Dropping the marks changes nothing the build compares. */
const inert = (text: string): string => text.replace(/^[\s=+\-@]+/, "");

/** One entry per person, in a fixed order, so the same answers always give the same file and the same labels. */
export const rawFromGroups = (groups: SurveyGroups): RawAnswers => {
  const raw: RawAnswers = {};
  for (const id of Object.keys(groups).sort()) {
    const { answers, flagged } = groups[id];
    const list = [...answers]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .flatMap(([text, people]) => Array<string>(people).fill(inert(text) || FLAGGED));
    raw[id] = [...list, ...Array<string>(flagged).fill(FLAGGED)];
  }
  return raw;
};

/**
 * The export in readRawTable's format: a column per question, headed by its id. A column's cells are packed from the
 * top, so a row is not a person: the file can't say who answered what together.
 */
export const surveyCsv = (raw: RawAnswers): string => {
  const ids = Object.keys(raw).filter((id) => raw[id].length).sort();
  const rows = Math.max(0, ...ids.map((id) => raw[id].length));
  return formatCsv([ids, ...Array.from({ length: rows }, (_, i) => ids.map((id) => raw[id][i] ?? ""))]);
};

/**
 * The sheet's rows with the survey's people added: `total` is the sheet's plus everyone in the survey list (answers with
 * no letters or digits included), the spellings are counted beside the sheet's own, and `sources` gains the survey.
 */
export const addSurvey = (rows: readonly SheetRow[], raw: RawAnswers): SheetRow[] =>
  rows.map((row) => {
    const list = raw[row.id] ?? [];
    if (!list.length) return row;
    const counted = new Map<string, number>();
    for (const spelling of list) {
      if (normalizeAnswer(spelling)) counted.set(spelling, (counted.get(spelling) ?? 0) + 1);
    }
    return {
      ...row,
      total: (row.total ?? 0) + list.length,
      sources: [row.sources, SURVEY_SOURCE].filter(Boolean).join("; "),
      answers: [...row.answers, ...[...counted].map(([spelling, people]) => ({ spelling, people }))],
    };
  });

/** Was a published board made with survey answers? */
export const fromSurvey = (board: { sources?: string }): boolean => (board.sources ?? "").split("; ").includes(SURVEY_SOURCE);

const idNumber = (id: string): number => Number(id.slice(id.indexOf("-") + 1));

/**
 * A survey round already in the game whose question is gone from the sheet altogether (deleted in the admin, so its
 * answers went with it) stays as it is, until Andrew removes the board himself (D112, CR1.3). A round whose row is still
 * in the sheet is left to the build's usual rules (--allow-removed), unless its question is switched off: that round is
 * kept too, so switching the question back on restores it (D131).
 */
export const keepRounds = (
  published: readonly PublishedBoard[],
  built: readonly PublishedBoard[],
  sheetIds: readonly string[],
  offIds: readonly string[] = [],
): { boards: PublishedBoard[]; kept: string[] } => {
  const off = new Set(offIds);
  const inSheet = new Set(sheetIds.filter((id) => !off.has(id)));
  const made = new Set(built.map((b) => b.id));
  const carried = published.filter((b) => fromSurvey(b) && !inSheet.has(b.id) && !made.has(b.id));
  return {
    boards: [...built, ...carried].sort((a, b) => idNumber(a.id) - idNumber(b.id)),
    kept: carried.map((b) => b.id).sort((a, b) => idNumber(a) - idNumber(b)),
  };
};
