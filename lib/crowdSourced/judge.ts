import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import { normalizeAnswer } from "@/lib/crowdSourced/content/normalize";
import { boardAnswers } from "@/lib/crowdSourced/scoring";
import type { Board, Judging, Verdict } from "@/lib/crowdSourced/types";

/**
 * What can be decided without asking anyone: the word list, then an exact match on an answer or an approved spelling.
 * Phase 5 adds the rest (docs/crowd-sourced-plan.md §11) in front of the final "none".
 */
export const localVerdict = (board: Board, text: string): Verdict => {
  if (checkContent(text) === "blocked") return { kind: "unsafe" };
  const key = normalizeAnswer(text);
  const match = key ? boardAnswers(board).find((a) => [a.label, ...a.aliases].some((s) => normalizeAnswer(s) === key)) : undefined;
  return match ? { kind: "match", answerId: match.id } : { kind: "none" };
};

export const localVerdicts = (board: Board, judging: Judging): Record<string, Verdict> =>
  Object.fromEntries(judging.submissions.map((s) => [s.id, localVerdict(board, s.text)]));

/** Runs between the commit that locks the turn and the one that settles it. Must answer for every submission. */
export const judgeSubmissions = async (board: Board, judging: Judging): Promise<Record<string, Verdict>> =>
  localVerdicts(board, judging);
