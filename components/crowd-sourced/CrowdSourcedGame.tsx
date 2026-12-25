"use client";

import { Takeover } from "@/components/crowd-sourced/fx/Takeover";
import { useStageFx } from "@/components/crowd-sourced/fx/useStageFx";
import { GameFrame } from "@/components/crowd-sourced/GameFrame";
import { DuoPhase } from "@/components/crowd-sourced/phases/DuoPhase";
import { FinishPhase } from "@/components/crowd-sourced/phases/FinishPhase";
import { HalftimePhase } from "@/components/crowd-sourced/phases/HalftimePhase";
import { MessagePhase } from "@/components/crowd-sourced/phases/MessagePhase";
import { SecretPhase } from "@/components/crowd-sourced/phases/SecretPhase";
import { TurnPhase } from "@/components/crowd-sourced/phases/TurnPhase";
import type { PhaseProps } from "@/components/crowd-sourced/phases/types";
import { Notice } from "@/components/crowd-sourced/Screen";
import { Hint } from "@/components/crowd-sourced/tutorial/Hint";
import type { Sent } from "@/components/crowd-sourced/useCrowdSourcedGame";
import { useFrameMode } from "@/components/crowd-sourced/useGameFrame";
import type { CrowdSourcedHint } from "@/lib/crowdSourced/howToPlay";
import type { Award } from "@/lib/crowdSourced/points";
import type { Phase } from "@/lib/crowdSourced/types";
import { announcement, wordsFor, type GameNow } from "@/lib/crowdSourced/words";

const PHASES: Partial<Record<Phase, (props: PhaseProps) => React.JSX.Element>> = {
  board_intro: MessagePhase,
  tip_off: SecretPhase,
  tip_off_reveal: DuoPhase,
  turn: TurnPhase,
  swing: TurnPhase,
  judging: MessagePhase,
  turn_result: MessagePhase,
  swing_result: MessagePhase,
  board_reveal: MessagePhase,
  closing_intro: MessagePhase,
  closing: SecretPhase,
  closing_reveal: DuoPhase,
};

/** The phases a first-time player is told one thing about. */
const HINTS: Partial<Record<Phase, CrowdSourcedHint>> = { tip_off: "tip_off", swing: "swing", closing: "closing" };

/** A game that has started: picks the screen for the phase, and nothing else. */
export const CrowdSourcedGame = ({
  game,
  award,
  offsetMs,
  offline,
  message,
  moments,
  onBack,
  onSubmit,
  onSuggest,
  onRematch,
  onLobby,
  onReport,
}: {
  game: GameNow;
  /** What this player earned, once it's known. */
  award?: Award | null;
  offsetMs: number;
  offline: boolean;
  message: string | null;
  /** What just happened, to play once. */
  moments: readonly string[];
  onBack: () => void;
  onSubmit: (text: string) => Promise<Sent>;
  onSuggest: (text: string) => Promise<Sent>;
  onRematch: (() => Promise<string | null>) | null;
  onLobby: () => void;
  onReport?: () => void;
}) => {
  const mode = useFrameMode();
  const compact = mode !== "full";
  const { root, stage, takeover, skip } = useStageFx(game, moments, offsetMs);
  const { phase } = game.view;
  const words = wordsFor(game);
  const Asking = PHASES[phase];
  const hint = HINTS[phase];
  return (
    <div ref={root} data-moments={moments.join(" ") || undefined} onPointerDownCapture={skip}>
      <p aria-live="polite" className="sr-only">
        {announcement(game)}
      </p>
      <GameFrame game={game} words={words} stage={stage} offsetMs={offsetMs} mode={mode} offline={offline} onBack={onBack} onReport={onReport}>
        {hint ? <Hint key={hint} hint={hint} hidden={compact} /> : null}
        {words && Asking ? <Asking game={game} words={words} compact={compact} onSubmit={onSubmit} onSuggest={onSuggest} /> : null}
        {phase === "halftime" ? <HalftimePhase game={game} offsetMs={offsetMs} /> : null}
        {phase === "complete" ? <FinishPhase game={game} award={award} onRematch={onRematch} onLobby={onLobby} /> : null}
        <Notice>{message}</Notice>
      </GameFrame>
      {takeover ? <Takeover game={game} offsetMs={offsetMs} onDone={takeover.onDone} /> : null}
    </div>
  );
};
