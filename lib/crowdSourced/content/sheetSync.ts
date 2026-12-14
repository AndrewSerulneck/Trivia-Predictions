import { formatCsv, parseCsv } from "@/lib/crowdSourced/content/csv";
import { normalizeAnswer } from "@/lib/crowdSourced/content/normalize";
import { PRACTICE } from "@/lib/crowdSourced/howToPlay";
import type { SurveySheetQuestion } from "@/lib/crowdSourced/survey/questions";

// The game builder's sheet follows the admin (docs/crowd-survey-question-admin-plan.md Phase 5, D110). Pure:
// scripts/crowd-survey-pull.cjs reads the table and the files. Only the five question columns are ever written for a
// kept row; no answer column (total_people, sources, collected_on, answer_n, people_n) is touched.

/** cs-001 to cs-100 were rejected (D22); the sheet may still hold them. */
const LAST_RETIRED_ID = 100;
const QUESTION_COLUMNS = ["question", "topic", "style", "tranche", "ask"] as const;
/** Built from parts: this file is a script's helper, not an app reader of the data folder (crowd-sourced-content-contract). */
const SHEET_LINK = ["..", "data", "crowd-sourced", "starter-questions.csv"].join("/");
const REQUIRED = ["id", ...QUESTION_COLUMNS];

export interface SheetSync {
  /** The whole file: `text` itself when nothing changed. */
  text: string;
  added: string[];
  changed: string[];
  removed: string[];
}

const isSurveyId = (id: string): boolean => {
  const match = /^cs-(\d{3,})$/.exec(id);
  return !!match && Number(match[1]) > LAST_RETIRED_ID;
};

/** The sheet's text for a question's columns: `ask` is blank, or `no`. */
const cellsFor = (q: SurveySheetQuestion): Record<(typeof QUESTION_COLUMNS)[number], string> => ({
  question: q.question, topic: q.topic, style: q.style, tranche: String(q.tranche), ask: q.ask ? "" : "no",
});

/**
 * `text` with its survey rows made to match `questions`: changed columns written, new ids added at the bottom (in the
 * table's order), ids no longer in the table removed (D112). Left alone: the retired rows, the practice question, any
 * row that isn't a survey id, and every answer column. Running it again changes nothing.
 */
export const syncSheet = (text: string, questions: readonly SurveySheetQuestion[]): SheetSync => {
  const [first = [], ...rows] = parseCsv(text);
  const header = first.map((h) => h.trim());
  const missing = REQUIRED.filter((c) => !header.includes(c));
  if (missing.length) throw new Error(`The sheet is missing columns: ${missing.join(", ")}.`);
  const at = (name: string): number => header.indexOf(name);
  const idAt = at("id");
  const practice = normalizeAnswer(PRACTICE.question);
  const isPractice = (line: readonly string[]): boolean => normalizeAnswer(line[at("question")] ?? "") === practice;
  const idOf = (line: readonly string[]): string => (line[idAt] ?? "").trim();

  const wanted = new Map(questions.map((q) => [q.id, q]));
  const present = new Set<string>();
  const added: string[] = [];
  const changed: string[] = [];
  const removed: string[] = [];

  const kept: string[][] = [];
  for (const line of rows) {
    const id = idOf(line);
    if (!isSurveyId(id) || isPractice(line)) {
      kept.push(line);
      continue;
    }
    const q = wanted.get(id);
    if (!q) {
      removed.push(id);
      continue;
    }
    present.add(id);
    const next = [...line];
    const want = cellsFor(q);
    let differs = false;
    for (const column of QUESTION_COLUMNS) {
      const column_at = at(column);
      const now = next[column_at] ?? "";
      // `ask` is read case-insensitively by the build; a typed "No" is already off.
      const same = column === "ask" ? now.trim().toLowerCase() === want.ask : now.trim() === want[column];
      if (same) continue;
      while (next.length <= column_at) next.push("");
      next[column_at] = want[column];
      differs = true;
    }
    if (differs) changed.push(id);
    kept.push(differs ? next : line);
  }

  for (const q of questions) {
    if (present.has(q.id)) continue;
    const row = header.map(() => "");
    row[idAt] = q.id;
    const want = cellsFor(q);
    for (const column of QUESTION_COLUMNS) row[at(column)] = want[column];
    kept.push(row);
    added.push(q.id);
  }

  if (!added.length && !changed.length && !removed.length) return { text, added, changed, removed };
  return { text: formatCsv([first, ...kept]), added, changed, removed };
};

const count = (list: readonly SurveySheetQuestion[]): string =>
  `${list.length} questions (${list.filter((q) => q.style === "standard").length} standard, ${list.filter((q) => q.style === "spicy").length} spicy)`;

/** Questions by topic, in the order each topic first appears; `*(spicy)*` after a spicy one. */
const byTopic = (list: readonly SurveySheetQuestion[]): string[] => {
  const topics = new Map<string, SurveySheetQuestion[]>();
  for (const q of list) topics.set(q.topic, [...(topics.get(q.topic) ?? []), q]);
  return [...topics].flatMap(([topic, items]) => [
    `**${topic}**`, "",
    ...items.map((q) => `- ${q.id}: ${q.question}${q.style === "spicy" ? " *(spicy)*" : ""}`), "",
  ]);
};

/** docs/crowd-sourced-questions.md: asked questions by tranche, then topic; switched-off ones last. For reading only. */
export const questionsMarkdown = (questions: readonly SurveySheetQuestion[]): string => {
  const asked = questions.filter((q) => q.ask);
  const off = questions.filter((q) => !q.ask);
  const tranches = [...new Set(asked.map((q) => q.tranche))].sort((a, b) => a - b);
  const spicy = asked.filter((q) => q.style === "spicy").length;
  const lines = [
    "# Crowd Sourced: survey questions", "",
    `${asked.length} questions (${asked.length - spicy} standard, ${spicy} spicy) asked; ${off.length} switched off (listed last). This page is for reading and is`,
    "rewritten by `npm run crowd-sourced:survey-pull`. **Edit questions in `/admin` → Crowd Survey → Questions**, not here or in",
    `[starter-questions.csv](${SHEET_LINK}), which is the game builder's copy (plan D110).`, "",
    "The survey page asks the questions in tranches (plan D100): tranche 1 first, enough for the game to go live, then the",
    "next. Inside a tranche each person gets a random order. To move a question, change its tranche in the admin.", "",
    ...tranches.flatMap((n) => {
      const list = asked.filter((q) => q.tranche === n);
      return [`## Tranche ${n}: ${count(list)}`, "", ...byTopic(list)];
    }),
    ...(off.length ? [`## Switched off: ${count(off)}`, "", ...byTopic(off)] : []),
  ];
  return `${lines.join("\n").replace(/\n+$/, "")}\n`;
};
