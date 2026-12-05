"use client";

import { useEffect, useState } from "react";
import { NightTeams } from "@/components/crowd-sourced/night/NightTeams";
import { Notice, PrimaryButton, Screen } from "@/components/crowd-sourced/Screen";
import type { NightView } from "@/lib/crowdSourced/nights/live";
import { canMakeTeam, clockTime, nightHeadline, teamIn } from "@/lib/crowdSourced/nights/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** Between games, and before the first: the teams, what comes next, and the points so far. */
export const NightLobby = ({
  night,
  team,
  myId,
  offsetMs,
  notice,
  busy,
  onBack,
  onSit,
  onReturn,
  onDone,
}: {
  night: NightView;
  team: string | null;
  myId: string | null;
  offsetMs: number;
  notice: string | null;
  busy: boolean;
  onBack: () => void;
  onSit: (team: string | null) => void;
  /** Back into the game they left. */
  onReturn: (() => void) | null;
  onDone: () => void;
}) => {
  const [now, setNow] = useState(() => Date.now());
  const counting = night.deadlineAt !== null;
  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [counting]);

  const mine = teamIn(night, team);
  const leftMs = night.deadlineAt === null ? null : night.deadlineAt - (now + offsetMs);
  const { title, sub } = nightHeadline(night, mine, leftMs);
  return (
    <Screen onBack={onBack}>
      <div className="flex shrink-0 flex-col gap-0.5">
        <p className={`text-[15px] font-extrabold ${THEME.sub}`}>{night.round ? "Game night" : `Game night, ${clockTime(night.startsAt)}`}</p>
        {/* The seconds aren't read out. */}
        <h1 aria-live={counting ? "off" : "polite"} className="text-balance text-[26px] font-black leading-tight tabular-nums">
          {title}
        </h1>
        {sub ? <p className={`text-[16px] font-bold ${THEME.sub}`}>{sub}</p> : null}
      </div>
      <NightTeams night={night} mine={mine} myId={myId} busy={busy} onJoin={onSit} />
      <Notice>{notice}</Notice>
      {onReturn ? <PrimaryButton disabled={busy} onClick={onReturn}>Back to your game</PrimaryButton> : null}
      {canMakeTeam(night, mine) ? (
        mine ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onSit(null)}
            className={`tp-player-hit-target tp-player-pressable min-h-[48px] w-full shrink-0 text-[17px] !font-black ${THEME.secondary}`}
          >
            New team
          </button>
        ) : (
          <PrimaryButton disabled={busy} onClick={() => onSit(null)}>New team</PrimaryButton>
        )
      ) : null}
      {night.phase === "over" ? <PrimaryButton onClick={onDone}>Done</PrimaryButton> : null}
    </Screen>
  );
};
