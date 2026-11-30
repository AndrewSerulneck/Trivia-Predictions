import type { Sent } from "@/components/crowd-sourced/useCrowdSourcedGame";
import type { GameNow, Words } from "@/lib/crowdSourced/words";

/** What every phase with a question on screen is given. */
export interface PhaseProps {
  game: GameNow;
  words: Words;
  /** The keyboard is up: only what's needed to answer. */
  compact: boolean;
  onSubmit: (text: string) => Promise<Sent>;
  onSuggest: (text: string) => Promise<Sent>;
}
