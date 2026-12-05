import { createHash } from "node:crypto";
import { AI_JUDGE, aiHoldMicros, type AiOutcome } from "@/lib/crowdSourced/aiJudge";
import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import { foldAnswer, normalizeAnswer } from "@/lib/crowdSourced/content/normalize";
import { boardAnswers } from "@/lib/crowdSourced/scoring";
import type { Board, Judging, Verdict } from "@/lib/crowdSourced/types";
import { damerauLevenshteinDistance, normalizeSpelledNumbersToDigits } from "@/lib/text/answerMatching";

/**
 * Which answer on a board each typed answer means (docs/crowd-sourced-plan.md Phase 5). In order: the word list, an
 * answer's own words, a verdict given before, a typing slip, the AI judge, and otherwise no. Whether that answer is
 * already on the stage is the engine's business. The database and the AI come in as `JudgeDeps`, so the grading gate
 * runs these same steps without either.
 */

/** A "no" the AI never checked. In a turn or the Swing it earns the free retry. */
const UNCHECKED: Verdict = { kind: "none", degraded: true };

const spellings = (board: Board): { id: string; text: string }[] =>
  boardAnswers(board).flatMap((a) => [a.label, ...a.aliases].map((text) => ({ id: a.id, text })));

/** Certain without asking anyone: the word list, nothing to read, or an answer's own words. */
const certainVerdict = (board: Board, text: string, key: string): Verdict | null => {
  if (checkContent(text) === "blocked") return { kind: "unsafe" };
  if (!key) return { kind: "none" };
  const exact = spellings(board).find((s) => normalizeAnswer(s.text) === key);
  return exact ? { kind: "match", answerId: exact.id } : null;
};

/**
 * How long a word must be before a slip is forgiven without asking: below this one letter too often makes another real
 * word ("dairy" and "diary", "diner" and "dinner"). A changed letter is never forgiven here ("sleeping", "sweeping").
 */
const SLIP = { swapMinLength: 6, lostOrExtraMinLength: 9 } as const;

const sameLetters = (a: string, b: string): boolean => [...a].sort().join("") === [...b].sort().join("");

const isWordSlip = (typed: string, listed: string): boolean => {
  if (/\d/.test(typed + listed) || typed[0] !== listed[0]) return false;
  if (damerauLevenshteinDistance(typed, listed) !== 1) return false;
  // One edit that keeps the length and the letters is two neighbours swapped.
  if (typed.length === listed.length) return listed.length >= SLIP.swapMinLength && sameLetters(typed, listed);
  return listed.length >= SLIP.lostOrExtraMinLength;
};

/** Both folded, never singular: stripping a plural lengthens some words ("diary" → "diarie") and bends others. */
const isSlip = (typedWords: string, listedWords: string): boolean => {
  const typed = normalizeSpelledNumbersToDigits(typedWords);
  const listed = normalizeSpelledNumbersToDigits(listedWords);
  if (typed === listed) return true;
  // "icecream" and "ice cream".
  if (!/\d/.test(typed + listed) && typed.replaceAll(" ", "") === listed.replaceAll(" ", "")) return true;
  const a = typed.split(" ");
  const b = listed.split(" ");
  if (a.length !== b.length) return false;
  const off = a.flatMap((word, i) => (word === b[i] ? [] : [i]));
  return off.length === 1 && isWordSlip(a[off[0]], b[off[0]]);
};

/** The one answer this is a slip away from. Null when there is none, or two are as close. */
const slipMatch = (board: Board, text: string): Verdict | null => {
  const typed = foldAnswer(text);
  const close = spellings(board).filter((s) => {
    const listed = foldAnswer(s.text);
    return listed !== "" && isSlip(typed, listed);
  });
  const ids = [...new Set(close.map((s) => s.id))];
  return ids.length === 1 ? { kind: "match", answerId: ids[0] } : null;
};

/** No database and no AI: what settles a turn whose judge crashed. */
export const localVerdict = (board: Board, text: string): Verdict => {
  const key = normalizeAnswer(text);
  return certainVerdict(board, text, key) ?? slipMatch(board, text) ?? UNCHECKED;
};

export const localVerdicts = (board: Board, judging: Judging): Record<string, Verdict> =>
  Object.fromEntries(judging.submissions.map((s) => [s.id, localVerdict(board, s.text)]));

const sha = (text: string): string => createHash("sha256").update(text).digest("hex").slice(0, 32);

/** Changes with anything a verdict depends on, so an edited board never reuses an old one. */
export const boardHash = (board: Board): string =>
  sha(JSON.stringify([
    AI_JUDGE.model, AI_JUDGE.promptVersion, board.question, boardAnswers(board).map((a) => [a.id, a.label, a.aliases]),
  ]));

export interface Settlement {
  /** The day the money was set aside, as `claim` gave it. */
  day: string;
  holdMicros: number;
  usage: { inputTokens: number; outputTokens: number; micros: number } | null;
  model: string;
  /** Null when the call decided nothing. `text` is null for an unsafe answer: it isn't kept. */
  verdict: { boardId: string; boardHash: string; textHash: string; text: string | null; verdict: Verdict } | null;
}

export interface JudgeMemory {
  /** Verdicts already given on this exact board, by text hash. */
  find: (boardId: string, boardHash: string, textHashes: string[]) => Promise<Record<string, Verdict>>;
  /** Sets money aside for one AI call. Null: today's cap is reached. */
  claim: (micros: number, capMicros: number) => Promise<string | null>;
  settle: (settlement: Settlement) => Promise<void>;
}

export interface JudgeDeps {
  memory: JudgeMemory;
  /** Null: the AI judge is switched off or has no key. */
  ask: ((board: Board, text: string) => Promise<AiOutcome>) | null;
}

const warn = (what: string, error: unknown): void =>
  console.warn(`[CrowdSourced] ${what}`, { message: error instanceof Error ? error.message : String(error) });

const askAi = async (board: Board, key: string, text: string, deps: JudgeDeps): Promise<Verdict> => {
  if (!deps.ask) return UNCHECKED;
  const holdMicros = aiHoldMicros(board, text);
  // No money set aside, no call: without the database the cap can't be kept.
  const day = await deps.memory.claim(holdMicros, AI_JUDGE.dailyCapMicros);
  if (!day) return UNCHECKED;
  const outcome = await deps.ask(board, text);
  if (!outcome.ok) warn("ai-judge-failed", outcome.error);
  if (outcome.ok || !outcome.keepHold) {
    const verdict = outcome.ok
      ? {
          boardId: board.id,
          boardHash: boardHash(board),
          textHash: sha(key),
          // Kept as typed, for a person reviewing verdicts ("pony", not the comparison key "ponie").
          text: outcome.verdict.kind === "unsafe" ? null : foldAnswer(text),
          verdict: outcome.verdict,
        }
      : null;
    // The verdict stands even if saving it fails.
    await deps.memory
      .settle({ day, holdMicros, usage: outcome.usage, model: AI_JUDGE.model, verdict })
      .catch((error: unknown) => warn("ai-settle-failed", error));
  }
  return outcome.ok ? outcome.verdict : UNCHECKED;
};

/**
 * Runs between the commit that locks the turn and the one that settles it, and answers for every submission. Teammates
 * who typed the same thing are judged once.
 */
export const judgeSubmissions = async (board: Board, judging: Judging, deps: JudgeDeps): Promise<Record<string, Verdict>> => {
  // A Map, not an object: an id such as "__proto__" would set the object's prototype instead of a verdict (CR1.3, F7).
  const verdicts = new Map<string, Verdict>();
  const open = new Map<string, { text: string; ids: string[] }>();
  for (const { id, text } of judging.submissions) {
    const key = normalizeAnswer(text);
    const certain = certainVerdict(board, text, key);
    if (certain) verdicts.set(id, certain);
    else open.set(key, { text: open.get(key)?.text ?? text, ids: [...(open.get(key)?.ids ?? []), id] });
  }
  if (!open.size) return Object.fromEntries(verdicts);

  const stored = await deps.memory
    .find(board.id, boardHash(board), [...open.keys()].map(sha))
    .catch((error: unknown): Record<string, Verdict> => (warn("verdicts-unread", error), {}));
  await Promise.all(
    [...open].map(async ([key, { text, ids }]) => {
      // A stored verdict comes first, so a corrected one beats the slip rule.
      const verdict =
        stored[sha(key)] ??
        slipMatch(board, text) ??
        (await askAi(board, key, text, deps).catch((error: unknown) => (warn("ai-judge-failed", error), UNCHECKED)));
      for (const id of ids) verdicts.set(id, verdict);
    }),
  );
  // `fromEntries` makes own properties, "__proto__" included.
  return Object.fromEntries(verdicts);
};
