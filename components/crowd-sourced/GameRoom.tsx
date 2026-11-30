"use client";

import { useCallback, useState } from "react";
import { CrowdStage } from "@/components/crowd-sourced/CrowdStage";
import { LeaveSheet } from "@/components/crowd-sourced/LeaveSheet";
import { Lobby } from "@/components/crowd-sourced/Lobby";
import { LobbyCode } from "@/components/crowd-sourced/LobbyCode";
import { Notice, PrimaryButton, Screen } from "@/components/crowd-sourced/Screen";
import { useCrowdSourcedGame, type CrowdSourcedGameInput } from "@/components/crowd-sourced/useCrowdSourcedGame";
import type { LobbyAction } from "@/lib/crowdSourced/client";
import { lobbyMessage, lobbySides, matchup, startButton } from "@/lib/crowdSourced/lobby";
import { haptic } from "@/lib/haptics";
import { extractVenuePresenceFailure } from "@/lib/venuePresenceClient";

/** A game this player sits in. Phase 7 puts the game screens where the placeholder is. */
export const GameRoom = ({ notice, ...input }: CrowdSourcedGameInput & { notice: string | null }) => {
  const { game, offline, busy, act } = useCrowdSourcedGame(input);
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

  const askToLeave = useCallback(() => {
    setMessage(null);
    setLeaving(true);
  }, []);
  const stay = useCallback(() => setLeaving(false), []);

  const status = offline ? "Reconnecting…" : message;
  const sheet = (
    <LeaveSheet open={leaving} busy={busy} message={status} onLeave={() => void send({ type: "leave" })} onStay={stay} />
  );

  if (game.view.phase !== "lobby") {
    return (
      <>
        <Screen onBack={askToLeave}>
          <CrowdStage className="min-h-0 flex-1" />
          <h1 className="shrink-0 pb-6 text-center text-[28px] font-black">Game on</h1>
          <Notice>{status}</Notice>
        </Screen>
        {sheet}
      </>
    );
  }

  const sides = lobbySides(game, game.me?.seatId ?? null);
  const start = startButton(game, sides);
  const confirming = start.kind === "ready" && start.uneven && armed === start.label;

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
        onTapSide={(team) => {
          haptic("selection");
          setArmed(null);
          void send({ type: "switch_team", team });
        }}
        header={<LobbyCode code={game.code} alone={game.view.seats.length === 1} />}
        footer={
          <>
            <Notice>{status}</Notice>
            <PrimaryButton disabled={start.kind !== "ready" || busy} onClick={onStart}>
              {confirming ? "Tap again to start" : start.label}
            </PrimaryButton>
          </>
        }
      />
      {sheet}
    </>
  );
};
