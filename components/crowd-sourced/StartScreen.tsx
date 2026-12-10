"use client";

import type { ReactNode } from "react";
import { CrowdStage } from "@/components/crowd-sourced/CrowdStage";
import { Notice, PrimaryButton, Screen } from "@/components/crowd-sourced/Screen";
import type { LobbiesPayload } from "@/lib/crowdSourced/live";
import { matchup, openGameName, pickSides } from "@/lib/crowdSourced/lobby";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;
const ROW = `tp-player-hit-target tp-player-pressable flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-2 text-left ${THEME.card}`;

export const StartScreen = ({
  lobbies,
  notice,
  offer,
  onStart,
  onOpen,
  onCode,
}: {
  lobbies: LobbiesPayload["lobbies"];
  notice: string | null;
  /** Tonight's game night, where there is one. */
  offer?: ReactNode;
  onStart: () => void;
  onOpen: (code: string) => void;
  onCode: () => void;
}) => (
  <Screen>
    <CrowdStage className="h-[34dvh] shrink-0" />
    {offer}
    <PrimaryButton onClick={onStart}>Start a game</PrimaryButton>
    <Notice>{notice}</Notice>
    {lobbies.length ? <h1 className="mt-1 shrink-0 text-[22px] font-black">Open games here</h1> : null}
    <ul className="flex shrink-0 flex-col gap-2.5">
      {lobbies.map((lobby) => (
        <li key={lobby.code}>
          <button type="button" onClick={() => onOpen(lobby.code)} className={ROW}>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[18px] font-black">{openGameName(lobby)}</span>
              <span className="text-[15px] font-bold text-slate-400">{matchup(pickSides(lobby))}</span>
            </span>
            <span className={`shrink-0 text-[17px] font-black ${THEME.accent}`}>Join</span>
          </button>
        </li>
      ))}
      <li>
        <button type="button" onClick={onCode} className={ROW}>
          <span className="text-[18px] font-black">Have a code?</span>
          <span className={`shrink-0 text-[17px] font-black ${THEME.accent}`}>Enter it</span>
        </button>
      </li>
    </ul>
  </Screen>
);
