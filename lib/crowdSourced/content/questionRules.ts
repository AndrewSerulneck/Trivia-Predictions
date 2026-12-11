import { foldText, normalizeAnswer } from "@/lib/crowdSourced/content/normalize";
import { SURVEY_RULES } from "@/lib/crowdSourced/survey/rules";
import type { BoardStyle } from "@/lib/crowdSourced/types";

// What makes a survey question acceptable, for the sheet (boards.ts readSheet, survey/questions.ts) and the admin
// (server/surveyQuestions.ts) alike (docs/crowd-survey-question-admin-plan.md Phase 3). Pure. The database checks the
// same lengths, style and tranche again (crowd_survey_question_invalid, 20261211163736_crowd_survey_questions.sql).

export const QUESTION_RULES = {
  /** Characters in a question, after trimming. */
  questionMax: SURVEY_RULES.questionMax,
  /** Characters in a topic, after trimming. */
  topicMax: SURVEY_RULES.topicMax,
  /** Two questions sharing at least this share of their words are probably the same question (a warning only). */
  similarShare: 0.8,
  /** A question with fewer words than this is never called similar (an exact duplicate is refused anyway). */
  similarMinWords: 4,
  /** Near-duplicates named in one warning. */
  similarShown: 3,
} as const;

/**
 * Another show's words (docs/crowd-sourced-plan.md §4): mechanics are free to use, its expression isn't. The only list;
 * tests/crowd-sourced-originality-contract.test.ts scans the code with it and leaves this one file out.
 */
export const ORIGINALITY_BANNED: readonly RegExp[] = [
  /\bfeud\b/i, /survey says/i, /fast money/i, /face.?off/i, /\bstrikes?\b/i, /\bsteal(s|ing)?\b/i, /good answer/i,
  /(number one|no\. ?1|#1) answer/i, /last call/i, /\bbuzzer/i,
];

export const isStyle = (value: unknown): value is BoardStyle => value === "standard" || value === "spicy";

export const isTranche = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0;

/** What is wrong with a question's text, or null. Callers trim first. */
export const questionTextProblem = (question: string): string | null => {
  if (!question) return "question is empty";
  if (question.length > QUESTION_RULES.questionMax) return `question is over ${QUESTION_RULES.questionMax} characters`;
  if (ORIGINALITY_BANNED.some((banned) => banned.test(question))) return "question uses another show's words";
  return null;
};

/** What is wrong with a topic, or null. Callers trim first. Any topic is allowed: the sheet's own or a new one. */
export const topicProblem = (topic: string): string | null => {
  if (!topic) return "topic is empty";
  if (topic.length > QUESTION_RULES.topicMax) return `topic is over ${QUESTION_RULES.topicMax} characters`;
  if (ORIGINALITY_BANNED.some((banned) => banned.test(topic))) return "topic uses another show's words";
  return null;
};

export const styleProblem = (style: string): string | null =>
  isStyle(style) ? null : `style "${style}" must be standard or spicy`;

export interface QuestionFields {
  question: string;
  topic: string;
  style: string;
  tranche: number;
}

/** Every rule a question breaks; empty when it is fine. Text is trimmed here. */
export const questionProblems = (fields: QuestionFields): string[] =>
  [
    questionTextProblem(fields.question.trim()),
    topicProblem(fields.topic.trim()),
    styleProblem(fields.style),
    isTranche(fields.tranche) ? null : "tranche must be a whole number above 0",
  ].filter((problem): problem is string => problem !== null);

/** The comparison key two questions share when they are the same question (the sheet's "already in the sheet"). */
export const questionKey = (question: string): string => normalizeAnswer(question);

const words = (question: string): Set<string> => new Set(normalizeAnswer(foldText(question)).split(" ").filter(Boolean));

/**
 * Other questions that are probably this one reworded: most of their words are shared. A warning, never a block (exact
 * duplicates are refused elsewhere). At most QUESTION_RULES.similarShown, most alike first.
 */
export const similarQuestions = <T extends { id: string; question: string }>(question: string, others: readonly T[], selfId?: string): T[] => {
  const mine = words(question);
  if (mine.size === 0) return [];
  const scored: { other: T; share: number }[] = [];
  for (const other of others) {
    if (other.id === selfId) continue;
    const theirs = words(other.question);
    const small = Math.min(mine.size, theirs.size);
    if (small < QUESTION_RULES.similarMinWords) continue;
    let shared = 0;
    for (const word of mine) if (theirs.has(word)) shared += 1;
    const share = shared / Math.max(mine.size, theirs.size);
    if (share >= QUESTION_RULES.similarShare) scored.push({ other, share });
  }
  return scored.sort((a, b) => b.share - a.share).slice(0, QUESTION_RULES.similarShown).map((s) => s.other);
};
