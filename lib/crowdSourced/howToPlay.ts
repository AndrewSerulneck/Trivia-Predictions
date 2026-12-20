// Everything that teaches Crowd Sourced (docs/crowd-sourced-plan.md Phase 9): the five cards, the practice question they
// share, the rules sheet and the three first-time hints. Every number is read from rules.ts. The venue game card imports
// this, so it stays small and client-safe.
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number): string => WORDS[n] ?? String(n);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const seconds = (ms: number): number => ms / 1000;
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

export const CROWD_SOURCED_RULES_SHEET: readonly { title: string; lines: readonly string[] }[] = [
  { title: "The crowd", lines: [`Guess what most people said. An answer is worth its share of ${RULES.crowdSize}.`] },
  {
    title: "Tip-Off",
    lines: [
      "One player from each team answers in secret. The more popular answer plays the round.",
      `No match? The next two try. After ${word(RULES.tipOffPairs)} tries, the team behind plays.`,
    ],
  },
  {
    title: "Turns",
    lines: [
      `${seconds(RULES.ms.turn)} seconds each. Only the player who’s up locks in. Teammates send up to ${RULES.suggestionsPerTurn} ideas.`,
      `Already said? No miss, ${word(RULES.duplicateRetries)} more tries.`,
      `${capital(word(misses))} misses end it. Find every answer to win the pot.`,
    ],
  },
  { title: "The Swing", lines: ["The other team gets one answer. Right: they take the pot. Wrong: it stays."] },
  {
    title: "Rounds",
    lines: [
      `${capital(word(RULES.boardsPerGame))} rounds, worth ${RULES.boardMultipliers.map((n) => `×${n}`).join(", ")}. Halftime after round ${RULES.halftimeAfterBoard}.`,
    ],
  },
  {
    title: "Closing Time",
    lines: [
      `${capital(word(RULES.closingQuestions))} questions, ${seconds(RULES.ms.closing)} seconds each. Everyone answers. Each team’s best answer counts, ${closingTimes}.`,
      "Tied? One more question. Still tied, both teams win.",
    ],
  },
  {
    title: "Leaving",
    lines: [
      `Run out of time ${word(RULES.skipAfterTimeouts)} turns in a row and you’re skipped until you send something.`,
      `A team with nobody here for ${seconds(RULES.forfeitAfterMs)} seconds loses.`,
      "Nobody joins after the first round starts.",
    ],
  },
];

export type CrowdSourcedHint = "tip_off" | "swing" | "closing";

/** One line, shown the first time a player meets each. */
export const CROWD_SOURCED_HINTS: Record<CrowdSourcedHint, string> = {
  tip_off: "Answers stay secret until both are in.",
  swing: "One right answer takes the whole pot.",
  closing: `Only your team’s best answer counts, ${closingTimes}.`,
};

/** The venue game card's short rules. */
export const CROWD_SOURCED_CARD_RULES: string[] = CROWD_SOURCED_CARDS.map((card) => `-${card.heading}: ${card.body}`);
