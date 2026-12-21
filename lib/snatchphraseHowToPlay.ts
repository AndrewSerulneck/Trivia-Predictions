// The one home of Snatchphrase's how-to-play words (tutorial cards and rules list).

import { BASE_POINTS, POINTS_PER_HIDDEN } from "@/lib/snatchphraseScoring";
import { PUZZLES_PER_MATCH, REVEAL_INTERVAL_MS } from "@/lib/snatchphraseShared";

const SECONDS = REVEAL_INTERVAL_MS / 1_000;

export const SNATCHPHRASE_TUTORIAL_CARDS: ReadonlyArray<{ heading: string; body: string }> = [
  { heading: "Guess the phrase first.", body: `A new letter appears every ${SECONDS} seconds.` },
  { heading: "One guess per puzzle.", body: "Type into the tiles. Wrong? You sit out until the next one." },
  {
    heading: "Solve early, score more.",
    body: `${BASE_POINTS} points, plus ${POINTS_PER_HIDDEN} for every hidden letter.`,
  },
];

export const SNATCHPHRASE_RULES: string[] = [
  `-${PUZZLES_PER_MATCH} puzzles per match`,
  `-A new letter every ${SECONDS} seconds`,
  "-One guess per puzzle",
  `-${BASE_POINTS} points, plus ${POINTS_PER_HIDDEN} per hidden letter`,
];

export const SNATCHPHRASE_TAGLINE = "Fill in the phrase before anyone else.";
