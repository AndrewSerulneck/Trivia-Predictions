"use client";

import { Takeover } from "@/components/crowd-sourced/fx/Takeover";
import { useStageFx } from "@/components/crowd-sourced/fx/useStageFx";
import { GameFrame } from "@/components/crowd-sourced/GameFrame";
import { FinishPhase } from "@/components/crowd-sourced/phases/FinishPhase";
import { HalftimePhase } from "@/components/crowd-sourced/phases/HalftimePhase";
import { SecretPhase } from "@/components/crowd-sourced/phases/SecretPhase";
import { TurnPhase } from "@/components/crowd-sourced/phases/TurnPhase";
import type { PhaseProps } from "@/components/crowd-sourced/phases/types";
import { Notice } from "@/components/crowd-sourced/Screen";
import { Hint } from "@/components/crowd-sourced/tutorial/Hint";
import type { Sent } from "@/components/crowd-sourced/useCrowdSourcedGame";
import { useFrameMode } from "@/components/crowd-sourced/useGameFrame";
import type { CrowdSourcedHint } from "@/lib/crowdSourced/howToPlay";
import type { Award } from "@/lib/crowdSourced/points";
import { teamOf } from "@/lib/crowdSourced/seat";
import type { Phase } from "@/lib/crowdSourced/types";
import { announcement, wordsFor, type GameNow } from "@/lib/crowdSourced/words";

/** The phases somebody answers in. In the others there's only something to read, and the frame says it. */
const PHASES: Partial<Record<Phase, (props: PhaseProps) => React.JSX.Element | null>> = {
  tip_off: SecretPhase,
  turn: TurnPhase,
  swing: TurnPhase,
  closing: SecretPhase,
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
  // The Steal's says what the stealing team can do. It isn't for the team waiting.
  const waiting = phase === "swing" && teamOf(game.view, game.view.board?.activeSeatId ?? null) !== game.me?.team;
  const hint = waiting ? undefined : HINTS[phase];
  return (
    <div ref={root} data-moments={moments.join(" ") || undefined} onPointerDownCapture={skip}>
      <p aria-live="polite" className="sr-only">
        {announcement(game)}
      </p>
      <GameFrame game={game} words={words} stage={stage} offsetMs={offsetMs} mode={mode} offline={offline} notice={Boolean(message)} onBack={onBack} onReport={onReport}>
        {hint ? <Hint key={hint} hint={hint} hidden={compact} /> : null}
        {words && Asking ? <Asking game={game} compact={compact} onSubmit={onSubmit} onSuggest={onSuggest} /> : null}
        {phase === "halftime" ? <HalftimePhase game={game} offsetMs={offsetMs} /> : null}
        {phase === "complete" ? <FinishPhase game={game} award={award} onRematch={onRematch} onLobby={onLobby} /> : null}
        <Notice>{message}</Notice>
      </GameFrame>
      {takeover ? <Takeover game={game} offsetMs={offsetMs} onDone={takeover.onDone} /> : null}
    </div>
  );
};
