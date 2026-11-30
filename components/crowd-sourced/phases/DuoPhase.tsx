import { Duo } from "@/components/crowd-sourced/Duo";
import { Headline } from "@/components/crowd-sourced/Headline";
import type { PhaseProps } from "@/components/crowd-sourced/phases/types";
import { duoCards } from "@/lib/crowdSourced/words";

/** The Tip-Off's two answers, or each team's best in Closing Time. */
export const DuoPhase = ({ game, words }: PhaseProps) => (
  <>
    <Duo cards={duoCards(game)} />
    <Headline words={words} />
  </>
);
