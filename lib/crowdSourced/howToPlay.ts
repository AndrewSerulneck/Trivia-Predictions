// Everything that teaches Crowd Sourced (docs/crowd-sourced-plan.md Phase 9): the six cards, the practice question they
// share, the rules sheet and the three first-time hints. Every number is read from rules.ts. The venue game card imports
// this, so it stays small and client-safe.
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number): string => WORDS[n] ?? String(n);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const timesWord = (n: number): string => (n === 2 ? "doubled" : n === 3 ? "tripled" : `×${n}`);

const misses = RULES.missesPerBoard;
const closingTimes = timesWord(RULES.closingMultiplier);

export const CROWD_SOURCED_CARDS = [
  { heading: "We asked a crowd of people", body: "Guess their top answers. The more popular the answer, the more it’s worth." },
  { heading: "Who plays the round?", body: "One player from each team answers. The player who gives the more popular answer plays first." },
  { heading: "Take turns", body: "Only the player who’s up can lock in an answer. Teammates send ideas." },
  { heading: `${capital(word(misses))} misses, you’re done`, body: "A wrong answer is a miss. So is running out of time." },
  { heading: "Then they can steal", body: "One right answer steals all your team’s points for their team." },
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

/** The "How to play" sheet: the same six cards, heading and words, so it never says more or other than the tutorial. */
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
