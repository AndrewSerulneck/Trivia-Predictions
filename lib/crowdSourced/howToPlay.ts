// Everything that teaches Crowd Sourced (docs/crowd-sourced-plan.md Phase 9): the six cards, the practice question they
// share, the rules sheet and the three first-time hints. Every number is read from rules.ts. The venue game card imports
// this, so it stays small and client-safe.
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number): string => WORDS[n] ?? String(n);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const seconds = (ms: number): number => ms / 1000;
const timesWord = (n: number): string => (n === 2 ? "doubled" : n === 3 ? "tripled" : `×${n}`);

const misses = RULES.missesPerBoard;
const closingTimes = timesWord(RULES.closingMultiplier);

export const CROWD_SOURCED_CARDS = [
  { heading: "We asked a crowd of people", body: "Guess their top answers. The more popular the answer, the more it’s worth." },
  { heading: "Who plays the round?", body: "One player from each team answers. The more popular answer wins it for their team." },
  { heading: "Take turns", body: "Only the player who’s up can lock in an answer. Teammates send ideas." },
  { heading: `${capital(word(misses))} misses, you’re done`, body: "A wrong answer is a miss. So is running out of time." },
  { heading: "Then it’s the Swing", body: "The other team gets one guess at everything your team found." },
  {
    heading: "Closing Time",
    body: `After ${word(RULES.boardsPerGame)} rounds, everyone answers ${word(RULES.closingQuestions)} last questions. Only your team’s best answer counts, ${closingTimes}.`,
  },
] as const;

/** Made up for the cards: not in the survey sheet and never a real round (a test keeps it that way). */
export const PRACTICE = {
  question: "Your karaoke was awful. What do you blame?",
  /** Most popular first. `points` out of the crowd. */
  answers: [
    { label: "The mic", points: 29 },
    { label: "Drinks", points: 24 },
    { label: "A cold", points: 17 },
    { label: "The song", points: 12 },
  ],
  /** On card 1, the one that isn't there. */
  wrong: "Math",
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
