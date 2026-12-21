// Everything that teaches Crowd Sourced (docs/crowd-sourced-plan.md Phase 9): the five cards, the practice question they
// share, the rules sheet and the three first-time hints. Every number is read from rules.ts. The venue game card imports
// this, so it stays small and client-safe.
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number): string => WORDS[n] ?? String(n);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const timesWord = (n: number): string => (n === 2 ? "doubled" : n === 3 ? "tripled" : `×${n}`);

const pointsWord = (n: number): string => (n === 2 ? "double" : n === 3 ? "triple" : `×${n}`);

const misses = RULES.missesPerBoard;
const closingTimes = timesWord(RULES.closingMultiplier);

/** Andrew's words (2026-12-20, D126): change them only when he asks. */
export const CROWD_SOURCED_CARDS = [
  {
    heading: "We surveyed people, now you have to guess what the top answers were.",
    body: "The more popular the answer, the more points you earn for your team.",
  },
  { heading: "One player answers at a time.", body: "They can type their own answer, or tap a response from a teammate." },
  {
    heading: `${capital(word(misses))} wrong guesses ends the round for your team.`,
    body: "Running out of time also counts as a wrong guess.",
  },
  {
    heading: "That gives the other team a chance to steal that round’s points.",
    body: "One correct guess is all they need.",
  },
  {
    heading: `After ${word(RULES.boardsPerGame)} rounds, everyone answers ${RULES.closingQuestions} final questions.`,
    body: `The game counts the best answer from each team and awards you ${pointsWord(RULES.closingMultiplier)} points.`,
  },
] as const;

/** Made up for the cards: not in the survey sheet and never a real round (a test keeps it that way). */
export const PRACTICE = {
  question: "Name a pizza topping.",
  /** Most popular first. `points` out of the crowd. Short: three of them share a row on a small phone. */
  answers: [
    { label: "Pepperoni", points: 46 },
    { label: "Sausage", points: 19 },
    { label: "Mushrooms", points: 14 },
    { label: "Olives", points: 6 },
  ],
  /** Nobody said these. Card 1 offers the first. */
  wrong: ["Candy", "Lettuce"],
} as const;

/** The "How to play" sheet: the same cards, heading and words, so it never says more or other than the tutorial. */
export const CROWD_SOURCED_RULES_SHEET: readonly { title: string; lines: readonly string[] }[] = CROWD_SOURCED_CARDS.map(
  (card) => ({ title: card.heading, lines: [card.body] }),
);

export type CrowdSourcedHint = "tip_off" | "swing" | "closing";

/** One line, shown the first time a player meets each. */
export const CROWD_SOURCED_HINTS: Record<CrowdSourcedHint, string> = {
  tip_off: "Answers stay secret until both are in.",
  swing: "One right answer steals all the points.",
  closing: `Only your team’s best answer counts, ${closingTimes}.`,
};

/** The venue game card's short rules. */
export const CROWD_SOURCED_CARD_RULES: string[] = CROWD_SOURCED_CARDS.map((card) => `-${card.heading}: ${card.body}`);
