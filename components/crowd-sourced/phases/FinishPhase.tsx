"use client";

import { useState } from "react";
import { Scores } from "@/components/crowd-sourced/phases/Scores";
import { Notice, PrimaryButton } from "@/components/crowd-sourced/Screen";
import { PlayerAppOffer } from "@/components/native/AppStorePromotion";
import { ShareWinButton } from "@/components/social-share/ShareWinButton";
import { awardWords, type Award } from "@/lib/crowdSourced/points";
import { bestAnswerWords, finishWords, wonBy, type GameNow } from "@/lib/crowdSourced/words";
import { haptic } from "@/lib/haptics";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const LINE = "flex min-h-[24px] items-baseline justify-between gap-3 whitespace-nowrap text-[15px] font-extrabold min-[380px]:text-[17px]";

/** Who won, what this player earned, and the answer of the game. */
export const FinishPhase = ({
  game,
  award,
  onRematch,
  onLobby,
}: {
  game: GameNow;
  /** Undefined until it's known: the line keeps its place, so nothing moves when it comes. */
  award: Award | null | undefined;
  /** Says why when it can't. Null on a game night. */
  onRematch: (() => Promise<string | null>) | null;
  onLobby: () => void;
}) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { title, sub, tone } = finishWords(game);
  const earned = award ? awardWords(award) : null;
  const best = bestAnswerWords(game);
  const rematch = async () => {
    if (!onRematch) return;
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
      {best || earned || award === undefined ? (
        <div className="flex shrink-0 flex-col gap-1">
          {earned || award === undefined ? (
            <p className={LINE}>
              <span>Your points</span>
              <span role="status" className={`text-right ${award?.points ? THEME.accent : THEME.sub}`}>
                {earned}
              </span>
            </p>
          ) : null}
          {best ? (
            <p className={LINE}>
              <span className="shrink-0">Best answer</span>
              {/* Short of room, the name is cut before the answer is. */}
              <span className={`flex min-w-0 ${THEME.warm}`}>
                <span className="min-w-0 truncate">{best.answer}</span>
                <span className="min-w-0 shrink-[9999] truncate">,&nbsp;{best.who}</span>
              </span>
            </p>
          ) : null}
        </div>
      ) : null}
      {game.me && wonBy(game) ? (
        <ShareWinButton
          gameType="crowd-sourced"
          result={{ finalPoints: game.view.scores[game.me.team], isChampion: true }}
          className="flex shrink-0 justify-center"
        />
      ) : null}
      <Notice>{message}</Notice>
      {onRematch ? (
        <>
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
      ) : (
        <PrimaryButton onClick={onLobby}>Standings</PrimaryButton>
      )}
      {/* The banner stays off during a lobby or a game; this is where the app is offered (TV display plan Phase 7). */}
      <PlayerAppOffer className="flex shrink-0 justify-center" />
    </>
  );
};
