"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CrowdSourcedGame } from "@/components/crowd-sourced/CrowdSourcedGame";
import { LeaveSheet } from "@/components/crowd-sourced/LeaveSheet";
import { Lobby } from "@/components/crowd-sourced/Lobby";
import { LobbyQr } from "@/components/crowd-sourced/LobbyQr";
import { NameTeam } from "@/components/crowd-sourced/NameTeam";
import { useReport } from "@/components/crowd-sourced/ReportSheet";
import { Notice, PrimaryButton, Switch } from "@/components/crowd-sourced/Screen";
import { useCrowdSourcedGame, type CrowdSourcedGameInput } from "@/components/crowd-sourced/useCrowdSourcedGame";
import type { LobbyAction } from "@/lib/crowdSourced/client";
import { lobbyMessage, lobbySides, matchup, startButton } from "@/lib/crowdSourced/lobby";
import { teamLabel, type TeamNames } from "@/lib/crowdSourced/teamName";
import type { TeamId } from "@/lib/crowdSourced/types";
import { playMessage, teamNameOf } from "@/lib/crowdSourced/words";
import { haptic } from "@/lib/haptics";
import { extractVenuePresenceFailure } from "@/lib/venuePresenceClient";

interface GameRoomProps extends CrowdSourcedGameInput {
  notice: string | null;
  /** Plays again with the same people. Says why when it can't. Null on a game night, which says who plays next. */
  onRematch: ((team: TeamId, names: ReadonlySet<string>, teamNames: TeamNames) => Promise<string | null>) | null;
  /** What the teams were called in the game this one is a rematch of: the naming box starts with it. */
  lastNames?: TeamNames;
  /** The game has been played to its end. */
  onOver?: () => void;
}

/** A game this player sits in: its lobby, then the game. */
export const GameRoom = ({ notice, onRematch, onOver, lastNames, ...input }: GameRoomProps) => {
  const { game, people, blocked, protect, award, offline, busy, offsetMs, moments, act, submit, suggest } = useCrowdSourcedGame(input);
  const [leaving, setLeaving] = useState(false);
  const [message, setMessage] = useState(notice);
  /** The uneven matchup the host has tapped Start on once. */
  const [armed, setArmed] = useState<string | null>(null);

  const send = useCallback(
    async (action: LobbyAction) => {
      setMessage(null);
      const failure = await act(action);
      if (!failure) return;
      haptic("warning");
      // Being away from the bar has its own overlay.
      if (!extractVenuePresenceFailure(failure.payload)) setMessage(lobbyMessage(failure.code));
    },
    [act],
  );

  const [renaming, setRenaming] = useState(false);
  const saveName = async (name: string): Promise<string | null> => {
    const failure = await act({ type: "name_team", name });
    if (!failure) {
      setRenaming(false);
      return null;
    }
    haptic("warning");
    // Being away from the bar has its own overlay.
    return extractVenuePresenceFailure(failure.payload) ? null : playMessage(failure.code) ?? lobbyMessage(failure.code);
  };

  const askToLeave = useCallback(() => {
    setMessage(null);
    setLeaving(true);
  }, []);
  const { onGone } = input;
  const toLobby = useCallback(() => onGone(null), [onGone]);
  const ended = game.view.phase === "complete";
  const tellOver = useRef(onOver);
  useEffect(() => {
    tellOver.current = onOver;
  });
  useEffect(() => {
    if (ended) tellOver.current?.();
  }, [ended]);
  const stay = useCallback(() => setLeaving(false), []);

  const report = useReport({
    others: game.view.seats
      .filter((seat) => seat.id !== game.me?.seatId)
      .map((seat) => ({ seatId: seat.id, team: seat.team, name: people[seat.id]?.name ?? "Player", blocked: blocked.includes(seat.id) })),
    asked: game.me?.canSubmit ? game.view.phaseKey : null,
    send: protect,
  });

  const status = offline ? "Reconnecting…" : message;
  const sheet = (
    <LeaveSheet open={leaving} busy={busy} message={status} onLeave={() => void send({ type: "leave" })} onStay={stay} />
  );

  if (game.view.phase !== "lobby") {
    const over = ended;
    const team = game.me?.team ?? "regulars";
    return (
      <>
        <CrowdSourcedGame
          game={game}
          award={award}
          offsetMs={offsetMs}
          offline={offline && !over}
          message={leaving ? null : message}
          moments={moments}
          onBack={over ? toLobby : askToLeave}
          onSubmit={submit}
          onSuggest={suggest}
          onRematch={onRematch ? () => onRematch(team, new Set(Object.values(people).map((p) => p.name)), game.view.teamNames) : null}
          onLobby={toLobby}
          onReport={report.show}
        />
        {over ? null : sheet}
        {report.sheet}
      </>
    );
  }

  const sides = lobbySides(game, game.me?.seatId ?? null);
  const start = startButton(game, sides);
  const confirming = start.kind === "ready" && start.uneven && armed === start.label;

  // The first player on a side names it (D144, D145).
  const myTeam = game.me?.team;
  const namer = myTeam !== undefined && game.view.teamNamers[myTeam] === game.me?.seatId;
  const unnamed = namer && game.view.teamNames[myTeam] === null;

  const onStart = () => {
    if (start.kind !== "ready") return;
    haptic("commit");
    if (start.uneven && !confirming) return setArmed(start.label);
    setArmed(null);
    void send({ type: "start" });
  };

  return (
    <>
      <Lobby
        title={matchup(sides)}
        sides={sides}
        busy={busy}
        onBack={askToLeave}
        onReport={report.show}
        onTapSide={(team) => {
          haptic("selection");
          setArmed(null);
          void send({ type: "switch_team", team });
        }}
        onRename={namer && !unnamed && !renaming ? () => setRenaming(true) : undefined}
        header={
          <>
            {myTeam && namer && (unnamed || renaming) ? (
              <NameTeam
                key={myTeam}
                initial={unnamed ? teamLabel(lastNames, myTeam) : teamNameOf(game.view, myTeam)}
                // Only a tap on the name opens the keyboard by itself.
                focus={!unnamed}
                busy={busy}
                onSave={saveName}
              />
            ) : null}
            <LobbyQr code={game.code} />
          </>
        }
        footer={
          <>
            {game.me?.isHost ? (
              <Switch label="Show on TV" on={game.showOnTv} disabled={busy} onChange={(show) => void send({ type: "tv", show })} />
            ) : null}
            <Notice>{status}</Notice>
            <PrimaryButton disabled={start.kind !== "ready" || busy} onClick={onStart}>
              {confirming ? "Tap again to start" : start.label}
            </PrimaryButton>
          </>
        }
      />
      {sheet}
      {report.sheet}
    </>
  );
};
