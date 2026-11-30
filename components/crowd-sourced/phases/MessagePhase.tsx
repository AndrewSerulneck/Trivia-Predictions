import { Headline } from "@/components/crowd-sourced/Headline";
import type { PhaseProps } from "@/components/crowd-sourced/phases/types";

/** Nothing to do but read: the intros, judging, and how an answer, the Swing or the round came out. */
export const MessagePhase = ({ words }: PhaseProps) => <Headline words={words} />;
