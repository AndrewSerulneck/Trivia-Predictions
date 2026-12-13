import { appendAcceptableAnswers, auditItems, screenForm, wideningForms, type AuditItem } from "@/lib/liveTriviaAnswerAudit";
import { normalizeWriteInForVerdict } from "@/lib/liveShowdownGrading";
import { liveVerdictKeyHash } from "@/lib/liveTriviaGradingLadder";

// Learn and fold (docs/admin-simplification-plan.md Phase 13 step 2, D14). A "correct" ruling joins the canonical
// key (acceptableAnswers in data/live-trivia/categories/) only when two checks agree: the judge and the nightly second
// check (`second_check = 'agree'`), or Andrew's own call in Question Review → Answers (source 'admin'). Publish adds
// them to the files it already writes, as in-place appends (appendAcceptableAnswers). "Incorrect" rulings stay as the
// cache. Pure: lib/liveTriviaVerdicts.ts reads and marks the rows.

export interface FoldRow {
  questionSlug: string;
  keyHash: string;
  normalizedAnswer: string;
  promptVersion: number;
  verdict: "correct" | "incorrect";
  source: "ai" | "admin" | "fold";
  secondCheck: "agree" | "disagree" | null;
  fold: "folded" | "held" | null;
}

/** Two checks agree it is right, and it isn't settled yet. */
export const isFoldable = (row: FoldRow): boolean =>
  row.verdict === "correct" && row.fold === null && (row.source === "admin" || (row.source === "ai" && row.secondCheck === "agree"));

/**
 * added: appended in this Publish (folded once its PR merges). already: the key holds it (an earlier Publish merged).
 * held: never added: the question is gone or reworded, or the form would let a shorter answer score; the row stays
 * as the cache.
 */
export type FoldOutcome = { row: FoldRow; result: "added" | "already" | "held"; reason?: string };

export interface FoldPlan {
  /** Only the files that change, path -> new text. */
  files: Map<string, string>;
  outcomes: FoldOutcome[];
}

export const planFold = (files: ReadonlyMap<string, string | null>, rows: readonly FoldRow[]): FoldPlan => {
  const sources = [...files].filter((entry): entry is [string, string] => typeof entry[1] === "string");
  const items = new Map<string, AuditItem>();
  for (const item of auditItems(sources.map(([file, text]) => ({ file, json: JSON.parse(text) as { questions?: [] } })))) {
    if (item.slug && !items.has(item.slug)) items.set(item.slug, item);
  }
  const additions = new Map<string, Map<string, string[]>>();
  const outcomes: FoldOutcome[] = [];
  for (const row of rows.filter(isFoldable)) {
    const item = items.get(row.questionSlug);
    if (!item) { outcomes.push({ row, result: "held", reason: "gone" }); continue; }
    if (liveVerdictKeyHash(item.question, item.answers[0] ?? "") !== row.keyHash) {
      outcomes.push({ row, result: "held", reason: "reworded" });
      continue;
    }
    const form = row.normalizedAnswer;
    if (item.answers.some((a) => normalizeWriteInForVerdict(a) === form)) { outcomes.push({ row, result: "already" }); continue; }
    const { screen } = screenForm(item, form);
    const ok = screen === "add" || (screen === "redundant" && wideningForms(item.answers, form).length === 0);
    if (!ok) { outcomes.push({ row, result: "held", reason: screen }); continue; }
    const perFile = additions.get(item.file) ?? new Map<string, string[]>();
    perFile.set(item.slug, [...(perFile.get(item.slug) ?? []), form]);
    additions.set(item.file, perFile);
    // A later form of the same question is screened with this one in the key.
    item.answers = [...item.answers, form];
    outcomes.push({ row, result: "added" });
  }
  const changed = new Map<string, string>();
  for (const [path, forms] of additions) changed.set(path, appendAcceptableAnswers(files.get(path) ?? "", forms, path));
  return { files: changed, outcomes };
};
