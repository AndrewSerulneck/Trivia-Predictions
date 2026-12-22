import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import { parseCsv } from "@/lib/crowdSourced/content/csv";
import { type CountedSpelling, type GroupedAnswer, type Groupings, groupAnswers } from "@/lib/crowdSourced/content/groupings";
import { normalizeAnswer } from "@/lib/crowdSourced/content/normalize";
import { questionKey, questionTextProblem, styleProblem, topicProblem } from "@/lib/crowdSourced/content/questionRules";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { isPlayableBoard } from "@/lib/crowdSourced/scoring";
import type { Board, BoardStyle } from "@/lib/crowdSourced/types";

// Sheet → boards (docs/crowd-sourced-plan.md §6 and Phase 2). Pure: the script does the file reading and writing.

export const SHEET_ANSWERS = 8;
export const LAUNCH_BOARDS = 40;
export const TARGET_BOARDS = 64;
/** cs-001 to cs-100 were rejected and are never reused (D22). */
const LAST_RETIRED_ID = 100;
const LONG_QUESTION = 90;

export const SHEET_COLUMNS: readonly string[] = [
  "id", "style", "topic", "question", "total_people", "sources", "collected_on",
  ...Array.from({ length: SHEET_ANSWERS }, (_, i) => [`answer_${i + 1}`, `people_${i + 1}`]).flat(),
];

export interface SheetRow {
  id: string;
  style: BoardStyle;
  topic: string;
  question: string;
  total: number | null;
  sources: string;
  answers: CountedSpelling[];
}

export interface Sheet {
  header: string[];
  /** Every data row as typed, for writing a proposed copy. */
  cells: string[][];
  /** Rows without a problem. */
  rows: SheetRow[];
  problems: string[];
}

export const readSheet = (text: string): Sheet => {
  const [first = [], ...cells] = parseCsv(text);
  const header = first.map((h) => h.trim());
  const missing = SHEET_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) throw new Error(`The sheet is missing columns: ${missing.join(", ")}.`);

  const rows: SheetRow[] = [];
  const problems: string[] = [];
  const ids = new Set<string>();
  const questions = new Set<string>();
  cells.forEach((line, i) => {
    const get = (column: string): string => (line[header.indexOf(column)] ?? "").trim();
    const id = get("id");
    const found: string[] = [];
    const count = (column: string): number | null => {
      const value = get(column);
      if (!value) return null;
      if (/^\d+$/.test(value) && Number(value) > 0) return Number(value);
      found.push(`${column} "${value}" isn't a whole number above 0`);
      return null;
    };

    const number = /^cs-(\d{3,})$/.exec(id);
    if (!number) found.push("id must look like cs-201");
    else if (Number(number[1]) <= LAST_RETIRED_ID) found.push("this id is retired");
    if (ids.has(id)) found.push("id is used twice");
    ids.add(id);

    // The same rules as the admin's (questionRules.ts).
    const style = get("style");
    const question = get("question");
    const topic = get("topic");
    const textProblem = questionTextProblem(question);
    if (textProblem) found.push(textProblem);
    else if (questions.has(questionKey(question))) found.push("question is already in the sheet");
    questions.add(questionKey(question));
    for (const problem of [topicProblem(topic), styleProblem(style)]) if (problem) found.push(problem);

    const answers: CountedSpelling[] = [];
    for (let n = 1; n <= SHEET_ANSWERS; n += 1) {
      const spelling = get(`answer_${n}`);
      const typed = get(`people_${n}`);
      const people = count(`people_${n}`);
      if (!spelling && !typed) continue;
      if (!spelling) found.push(`people_${n} has no answer_${n}`);
      else if (!typed) found.push(`answer_${n} has no people_${n}`);
      else if (!normalizeAnswer(spelling)) found.push(`answer_${n} has no letters or numbers`);
      else if (people !== null) answers.push({ spelling, people });
    }

    const total = count("total_people");
    const listed = answers.reduce((sum, a) => sum + a.people, 0);
    if (!get("total_people") && answers.length) found.push("total_people is empty");
    else if (total !== null && listed > total) found.push(`answers add up to ${listed}, more than total_people ${total}`);

    if (found.length) problems.push(...found.map((why) => `${id || `row ${i + 2}`}: ${why}`));
    else rows.push({ id, style: style as BoardStyle, topic, question, total, sources: get("sources"), answers });
  });
  return { header, cells, rows, problems };
};

/** One line of data/crowd-sourced/boards.json. */
export type PublishedBoard = Board & { sources: string };

export type RowState = "playable" | "held" | "short" | "waiting";

export interface RowReport {
  id: string;
  question: string;
  style: BoardStyle;
  topic: string;
  state: RowState;
  /** Everything that was counted, including what stays off the board. */
  answers: (GroupedAnswer & { onBoard: boolean; check: boolean })[];
  /** Merges still marked "proposed". */
  pending: number;
}

export interface Build {
  boards: PublishedBoard[];
  reports: RowReport[];
  warnings: string[];
}

const idNumber = (id: string): number => Number(id.slice(id.indexOf("-") + 1));

export const buildBoards = (rows: readonly SheetRow[], groupings: Groupings = {}): Build => {
  const boards: PublishedBoard[] = [];
  const reports: RowReport[] = [];
  const warnings = Object.keys(groupings)
    .filter((id) => !rows.some((r) => r.id === id))
    .map((id) => `groupings.json has ${id}, which isn't a usable row in the sheet.`);

  for (const row of [...rows].sort((a, b) => idNumber(a.id) - idNumber(b.id))) {
    const own = groupings[row.id] ?? {};
    const grouped = groupAnswers(row.answers, own);
    const kept = grouped.filter((a) => a.leftOff === null).slice(0, RULES.answersMax);
    if (checkContent(row.question) === "blocked") warnings.push(`${row.id}: the question fails the word list, so it isn't published.`);
    if (row.question.length > LONG_QUESTION) warnings.push(`${row.id}: the question is long (${row.question.length} characters).`);

    // Ids say nothing about the answer, so one that reaches a phone early gives nothing away.
    const board: PublishedBoard | null = row.total === null ? null : {
      id: row.id,
      question: row.question,
      style: row.style,
      topic: row.topic,
      people: row.total,
      answers: kept.map((a, i) => ({ id: `a${i + 1}`, label: a.label, aliases: a.aliases, people: a.people })),
      sources: row.sources,
    };
    const playable = board !== null && checkContent(row.question) !== "blocked" && isPlayableBoard(board);
    if (playable && !own.hold) boards.push(board);
    reports.push({
      id: row.id,
      question: row.question,
      style: row.style,
      topic: row.topic,
      state: playable ? (own.hold ? "held" : "playable") : row.answers.length ? "short" : "waiting",
      answers: grouped.map((a) => ({ ...a, onBoard: kept.includes(a), check: checkContent(a.label) === "review" })),
      pending: (own.groups ?? []).filter((g) => g.status === "proposed").length,
    });
  }
  return { boards, reports, warnings };
};

export const serializeBoards = (boards: readonly PublishedBoard[]): string => `${JSON.stringify(boards, null, 2)}\n`;

export const boardChanges = (
  before: readonly PublishedBoard[],
  after: readonly PublishedBoard[],
): { added: string[]; changed: string[]; removed: string[] } => {
  const old = new Map(before.map((b) => [b.id, JSON.stringify(b)]));
  const now = new Set(after.map((b) => b.id));
  return {
    added: after.filter((b) => !old.has(b.id)).map((b) => b.id),
    changed: after.filter((b) => old.has(b.id) && old.get(b.id) !== JSON.stringify(b)).map((b) => b.id),
    removed: before.filter((b) => !now.has(b.id)).map((b) => b.id),
  };
};

export const statusText = ({ reports }: Build): string => {
  const of = (state: RowState): RowReport[] => reports.filter((r) => r.state === state);
  const playable = of("playable").length;
  const to = (goal: number): string => (playable >= goal ? "reached" : `${goal - playable} to go`);
  const table = (name: string, key: (r: RowReport) => string): string[] => [
    "",
    `${name} (playable / questions)`,
    ...[...new Set(reports.map(key))].sort().map((value) => {
      const mine = reports.filter((r) => key(r) === value);
      return `  ${value}: ${mine.filter((r) => r.state === "playable").length} / ${mine.length}`;
    }),
  ];
  const short = of("short");
  const held = of("held");
  return [
    `Playable boards: ${playable}`,
    ...(held.length ? [`Held back: ${held.length} (${held.map((r) => r.id).join(", ")})`] : []),
    `Short of answers: ${short.length}${short.length ? ` (${short.map((r) => r.id).join(", ")})` : ""}`,
    `Waiting for answers: ${of("waiting").length}`,
    `Launch (${LAUNCH_BOARDS}): ${to(LAUNCH_BOARDS)}`,
    `Target (${TARGET_BOARDS}): ${to(TARGET_BOARDS)}`,
    ...table("Style", (r) => r.style),
    ...table("Topic", (r) => r.topic),
  ].join("\n");
};
