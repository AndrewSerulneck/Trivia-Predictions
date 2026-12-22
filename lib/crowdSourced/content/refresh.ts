import { type PublishedBoard, type SheetRow, buildBoards } from "@/lib/crowdSourced/content/boards";
import { type Grouping, type Groupings, addProposals } from "@/lib/crowdSourced/content/groupings";
import { normalizeAnswer, tidyAnswer } from "@/lib/crowdSourced/content/normalize";
import { addSurvey } from "@/lib/crowdSourced/content/survey";
import type { BoardStyle } from "@/lib/crowdSourced/types";

// New survey answers → the rounds already approved (docs/crowd-sourced-plan.md D152). Pure. A new wording counts for a
// listed answer only when the game's own judge would accept it as that answer. One the judge can't place waits for a
// person: it is counted among the people asked and never shown.

/** What a person approved for one question, saved with each import. */
export interface RoundRule {
  question: string;
  style: BoardStyle;
  topic: string;
  /** Approved merges only. */
  groups: Grouping[];
  rejected: string[];
  /** Comparison keys of every wording read so far. */
  reviewed: string[];
}

/** What the update decided since then. */
export interface FoundWordings {
  matched?: { text: string; label: string }[];
  waiting?: string[];
}

/** A round joins the game once this many answers were each given by this many people (D147). */
export const JOIN = { answers: 3, people: 2 } as const;

/** An answer that is only counted in the total: no letters, so the build never lists it. */
const COUNTED_ONLY = "?";

export const roundRule = (row: SheetRow, own: Groupings[string] = {}): RoundRule => ({
  question: row.question,
  style: row.style,
  topic: row.topic,
  groups: (own.groups ?? []).filter((g) => g.status === "approved"),
  rejected: own.rejected ?? [],
  reviewed: [...new Set(row.answers.map((a) => normalizeAnswer(a.spelling)))].sort(),
});

const foundGroups = (found: FoundWordings): Grouping[] =>
  (found.matched ?? []).map(({ text, label }) => ({ label, aliases: [text], status: "approved" }));

/** Comparison keys that may be listed. */
const knownKeys = (rule: RoundRule, found: FoundWordings): Set<string> =>
  new Set([
    ...rule.reviewed,
    ...rule.rejected.map(normalizeAnswer),
    ...[...rule.groups, ...foundGroups(found)].flatMap((g) => [g.label, ...g.aliases]).map(normalizeAnswer),
  ]);

/** New wordings to put to the judge, each once, most used first. */
export const freshWordings = (rule: RoundRule, found: FoundWordings, answers: readonly string[]): string[] => {
  const known = knownKeys(rule, found);
  const waiting = new Set((found.waiting ?? []).map(normalizeAnswer));
  const fresh = new Map<string, { text: string; people: number }>();
  for (const text of answers) {
    const key = normalizeAnswer(text);
    if (!key || known.has(key) || waiting.has(key)) continue;
    fresh.set(key, { text: fresh.get(key)?.text ?? text, people: (fresh.get(key)?.people ?? 0) + 1 });
  }
  return [...fresh.values()].sort((a, b) => b.people - a.people).map((f) => f.text);
};

/** The round these answers make now, or null when there's nothing to play. */
export const roundNow = (id: string, rule: RoundRule, found: FoundWordings, answers: readonly string[]): PublishedBoard | null => {
  const known = knownKeys(rule, found);
  const listed = answers.map((text) => (known.has(normalizeAnswer(text)) ? text : COUNTED_ONLY));
  const row: SheetRow = { id, question: rule.question, style: rule.style, topic: rule.topic, total: null, sources: "", answers: [] };
  const groupings = { [id]: { groups: [...rule.groups, ...foundGroups(found)], rejected: rule.rejected } };
  return buildBoards(addSurvey([row], { [id]: listed }), groupings).boards[0] ?? null;
};

/** Enough agreement to join the game (D147). A round already in it never leaves for this. */
export const canJoin = (board: PublishedBoard): boolean =>
  board.answers.filter((a) => a.people >= JOIN.people).length >= JOIN.answers;

/** Waiting wordings with their people now, most first: the list a person reviews. */
export const waitingNow = (found: FoundWordings, answers: readonly string[]): { text: string; people: number }[] =>
  (found.waiting ?? [])
    .map((text) => ({ text: tidyAnswer(text), people: answers.filter((a) => normalizeAnswer(a) === normalizeAnswer(text)).length }))
    .filter((w) => w.people > 0)
    .sort((a, b) => b.people - a.people);

/** The matches the update made, added to groupings.json as approved merges a person can still change. */
export const withFound = (groupings: Groupings, found: Readonly<Record<string, FoundWordings>>): { groupings: Groupings; added: number } => {
  const next: Groupings = { ...groupings };
  let added = 0;
  for (const [id, own] of Object.entries(found)) {
    const groups = foundGroups(own);
    if (!groups.length) continue;
    const before = next[id]?.groups?.length ?? 0;
    next[id] = addProposals(next[id] ?? {}, groups);
    added += (next[id].groups?.length ?? 0) - before;
  }
  return { groupings: next, added };
};
