"use client";

import { useState } from "react";
import { Scores } from "@/components/crowd-sourced/phases/Scores";
import { Notice, PrimaryButton } from "@/components/crowd-sourced/Screen";
import { finishWords, type GameNow } from "@/lib/crowdSourced/words";
import { haptic } from "@/lib/haptics";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** Who won. Phase 10 adds the player's points and best answer. */
export const FinishPhase = ({
  game,
  onRematch,
  onLobby,
}: {
  game: GameNow;
  /** Says why when it can't. */
  onRematch: () => Promise<string | null>;
  onLobby: () => void;
}) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { title, sub, tone } = finishWords(game);
  const rematch = async () => {
    setBusy(true);
    haptic("commit");
    const problem = await onRematch();
    setBusy(false);
    setMessage(problem);
  };
  return (
    <>
      <div data-fx="title" className="flex shrink-0 flex-col items-center gap-0.5 text-center">
        <h1 className={`text-[34px] font-black leading-[1.1] min-[380px]:text-[40px] ${THEME.tone[tone]}`}>{title}</h1>
        <p className={`text-[16px] font-bold min-[380px]:text-[18px] ${THEME.sub}`}>{sub}</p>
      </div>
      <Scores game={game} />
      <Notice>{message}</Notice>
      <PrimaryButton disabled={busy} onClick={() => void rematch()}>
        Rematch
      </PrimaryButton>
      <button
        type="button"
        onClick={onLobby}
        className={`tp-player-hit-target tp-player-pressable min-h-[48px] w-full shrink-0 text-[17px] !font-black ${THEME.secondary}`}
      >
        Back to lobby
      </button>
    </>
  );
};
