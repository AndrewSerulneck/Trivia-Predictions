import type { Sent } from "@/components/crowd-sourced/useCrowdSourcedGame";
import type { GameNow } from "@/lib/crowdSourced/words";

/** What a phase that somebody answers in is given. The frame says what is happening; these are the rows under it. */
export interface PhaseProps {
  game: GameNow;
  /** The keyboard is up: only what's needed to answer. */
  compact: boolean;
  onSubmit: (text: string) => Promise<Sent>;
  onSuggest: (text: string) => Promise<Sent>;
}
