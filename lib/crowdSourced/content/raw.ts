import { SHEET_ANSWERS, type Sheet } from "@/lib/crowdSourced/content/boards";
import { parseCsv } from "@/lib/crowdSourced/content/csv";
import { type Groupings, groupAnswers } from "@/lib/crowdSourced/content/groupings";
import { normalizeAnswer } from "@/lib/crowdSourced/content/normalize";

// Ungrouped answers → the sheet's columns (docs/crowd-sourced-plan.md Phase 2, step 4). One answer is one person.

/** Answers per question id, one entry per person. */
export type RawAnswers = Record<string, string[]>;

export interface RawRead {
  answers: RawAnswers;
  /** Column headings that match no question. Their cells are never read further. */
  ignored: string[];
}

/** A plain list for one question: one answer per line. */
export const readRawList = (text: string, id: string): RawRead => ({
  answers: { [id]: text.replace(/^﻿/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean) },
  ignored: [],
});

/** A form export: a column per question (its id or its exact wording), a row per person. */
export const readRawTable = (text: string, sheet: Sheet): RawRead => {
  const [header = [], ...rows] = parseCsv(text);
  const ids = new Map(
    sheet.rows.flatMap((r): [string, string][] => [[r.id, r.id], [normalizeAnswer(r.question), r.id]]),
  );
  const answers: RawAnswers = {};
  const ignored: string[] = [];
  header.forEach((heading, column) => {
    const id = ids.get(heading.trim()) ?? ids.get(normalizeAnswer(heading));
    if (!id) {
      ignored.push(heading);
      return;
    }
    const cells = rows.map((r) => (r[column] ?? "").trim()).filter(Boolean);
    answers[id] = [...(answers[id] ?? []), ...cells];
  });
  return { answers, ignored };
};

export const mergeRaw = (reads: readonly RawRead[]): RawRead => {
  const answers: RawAnswers = {};
  for (const read of reads) {
    for (const [id, list] of Object.entries(read.answers)) answers[id] = [...(answers[id] ?? []), ...list];
  }
  return { answers, ignored: reads.flatMap((r) => r.ignored) };
};

export interface Proposal {
  cells: string[][];
  filled: string[];
  notes: string[];
}

/**
 * A copy of the sheet with the raw answers counted in. Only empty rows are filled, so nothing typed is lost and running
 * it twice never counts anyone twice. Answers that don't fit the columns, or stay off the board, remain in the total.
 */
export const proposeSheet = (
  sheet: Sheet,
  raw: RawAnswers,
  groupings: Groupings,
  meta: { source: string; collectedOn: string },
): Proposal => {
  const cells = sheet.cells.map((line) => sheet.header.map((_, i) => line[i] ?? ""));
  const filled: string[] = [];
  const notes: string[] = [];
  const at = (column: string): number => sheet.header.indexOf(column);
  const typed = (line: string[]): boolean =>
    line.some((cell, i) => /^(total_people|answer_\d+|people_\d+)$/.test(sheet.header[i]) && cell.trim() !== "");

  for (const [id, list] of Object.entries(raw)) {
    const line = cells.find((c) => c[at("id")].trim() === id);
    if (!line || !sheet.rows.some((r) => r.id === id)) {
      notes.push(`${id}: not a usable row in the sheet, skipped.`);
      continue;
    }
    if (typed(line)) {
      notes.push(`${id}: the row already has answers, skipped. Send all of its raw answers together, with the row empty.`);
      continue;
    }
    if (!list.length) continue;
    // An answer with no letters or numbers ("?", an emoji) is still a person who was asked.
    const counted = list.filter((a) => normalizeAnswer(a)).map((spelling) => ({ spelling, people: 1 }));
    const kept = groupAnswers(counted, groupings[id]).filter((a) => a.leftOff === null);
    line[at("total_people")] = String(list.length);
    if (meta.source) line[at("sources")] = meta.source;
    if (meta.collectedOn) line[at("collected_on")] = meta.collectedOn;
    kept.slice(0, SHEET_ANSWERS).forEach((answer, i) => {
      line[at(`answer_${i + 1}`)] = answer.label;
      line[at(`people_${i + 1}`)] = String(answer.people);
    });
    filled.push(id);
  }
  return { cells: [sheet.header, ...cells], filled, notes };
};
