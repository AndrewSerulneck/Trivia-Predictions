import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { Board, BoardAnswer } from "@/lib/crowdSourced/types";

/** The answers that play: most popular first, then by id so equal counts never reorder. */
export const boardAnswers = (board: Board): BoardAnswer[] =>
  [...board.answers]
    .filter((answer) => answer.people > 0)
    .sort((a, b) => b.people - a.people || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, RULES.answersMax);

export const isPlayableBoard = (board: Board): boolean => {
  const answers = boardAnswers(board);
  return (
    answers.length >= RULES.answersMin &&
    new Set(board.answers.map((a) => a.id)).size === board.answers.length &&
    board.answers.every((a) => Number.isInteger(a.people) && a.people >= 0) &&
    Number.isInteger(board.people) &&
    board.people >= board.answers.reduce((sum, a) => sum + a.people, 0)
  );
};

/**
 * Each answer's points: its share of a crowd of 100, rounded. Two guards keep the stage honest: an answer somebody gave
 * is worth at least 1, and the answers together never exceed 100 (40.5 + 59.5 would round to 101). To get under 100 the
 * answers rounded up the furthest go back down, always as a group, so equal counts always get equal points.
 */
export const boardPoints = (board: Board): Record<string, number> => {
  const answers = boardAnswers(board);
  const shares = answers.map((a) => ({ id: a.id, exact: (a.people * RULES.crowdSize) / board.people }));
  const points: Record<string, number> = {};
  for (const s of shares) points[s.id] = Math.max(1, Math.round(s.exact));
  const total = (): number => shares.reduce((sum, s) => sum + points[s.id], 0);
  const roundedUp = [...new Set(shares.filter((s) => s.exact >= 1 && points[s.id] > s.exact).map((s) => s.exact % 1))].sort(
    (a, b) => a - b,
  );
  for (const fraction of roundedUp) {
    if (total() <= RULES.crowdSize) break;
    for (const s of shares) if (s.exact >= 1 && s.exact % 1 === fraction) points[s.id] = Math.floor(s.exact);
  }
  // Only a board full of one-person answers gets here: the "at least 1" guard alone pushed it over.
  while (total() > RULES.crowdSize) {
    const top = Math.max(...Object.values(points));
    for (const s of shares) if (points[s.id] === top) points[s.id] -= 1;
  }
  return points;
};

export const answerPeople = (board: Board, answerId: string): number =>
  board.answers.find((a) => a.id === answerId)?.people ?? 0;

export const potPoints = (board: Board, answerIds: readonly string[]): number => {
  const points = boardPoints(board);
  return answerIds.reduce((sum, id) => sum + (points[id] ?? 0), 0);
};
