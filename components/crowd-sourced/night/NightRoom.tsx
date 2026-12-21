"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GameRoom } from "@/components/crowd-sourced/GameRoom";
import { LeaveSheet } from "@/components/crowd-sourced/LeaveSheet";
import { NightLobby } from "@/components/crowd-sourced/night/NightLobby";
import { useNight } from "@/components/crowd-sourced/night/useNight";
import { Screen } from "@/components/crowd-sourced/Screen";
import { useVenuePresence } from "@/components/venue/VenuePresenceBoundary";
import type { ApiFailure, CrowdSourcedApi } from "@/lib/crowdSourced/client";
import type { GamePayload } from "@/lib/crowdSourced/live";
import type { NightApi } from "@/lib/crowdSourced/nights/client";
import type { NightPayload, NightTeamView } from "@/lib/crowdSourced/nights/live";
import { nightMessage, teamIn } from "@/lib/crowdSourced/nights/words";
import { haptic } from "@/lib/haptics";
import { GAME_THEME } from "@/lib/themeTokens";
import { extractVenuePresenceFailure } from "@/lib/venuePresenceClient";

const THEME = GAME_THEME.crowdSourced;

/** Who this game is against, before it is on screen. The opening lasts four seconds, so this is over in time. */
export const VERSUS_MS = 1_500;
/** Being read or on its way still: asked again. */
const VIEW_TRIES_MS = [0, 1_000, 3_000] as const;

const Versus = ({ round, team }: { round: number; team: NightTeamView }) => (
  <Screen>
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
      <p className={`text-[18px] font-extrabold ${THEME.sub}`}>Game {round}</p>
      <p className="text-balance text-[32px] font-black leading-tight">You play {team.against}</p>
      {team.extra ? <p className={`text-balance text-[16px] font-bold ${THEME.warm}`}>An extra game for you. Only theirs counts.</p> : null}
    </div>
  </Screen>
);

/** A player's whole night: the teams, then their game, then the teams again. */
export const NightRoom = ({ api, nights, initial, onExit }: { api: CrowdSourcedApi; nights: NightApi; initial: NightPayload; onExit: (message: string | null) => void }) => {
  const { capturePresenceFailure } = useVenuePresence();
  const [notice, setNotice] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  /** The game on screen. `over`: it has ended, and the finish is up until they tap or the next one starts. */
  const [game, setGame] = useState<{ initial: GamePayload; over: boolean } | null>(null);
  /** Games not to walk into by themselves: left, finished, or never theirs. */
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [left, setLeft] = useState<string | null>(null);
  const [versus, setVersus] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);

  const explain = useCallback(
    (failure: ApiFailure) => {
      if (extractVenuePresenceFailure(failure.payload)) return capturePresenceFailure(failure.payload);
      if (failure.code === "no_night" || failure.code === "not_available" || failure.code === "not_in_night") return onExit(nightMessage(failure.code));
      setNotice(nightMessage(failure.code));
    },
    [capturePresenceFailure, onExit],
  );
  const { payload, offline, offsetMs, take, tick } = useNight(nights, initial, game !== null && !game.over, explain);
  const { night, me } = payload;

  const mine = night ? teamIn(night, me?.team) : null;
  const gameId = mine?.gameId ?? null;
  const due = gameId && !done.has(gameId) && game?.initial.gameId !== gameId ? gameId : null;

  const forget = useCallback((id: string) => setDone((before) => new Set([...before, id])), []);

  // Our game has started: say who it's against, and go to it.
  const opening = useRef<string | null>(null);
  useEffect(() => {
    if (!due || opening.current === due) return;
    opening.current = due;
    const open = async () => {
      setVersus(due);
      const shown = new Promise((resolve) => setTimeout(resolve, VERSUS_MS));
      for (const waitMs of VIEW_TRIES_MS) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        const result = await api.view(due);
        if (opening.current !== due) return;
        if (result.ok) {
          await shown;
          if (opening.current !== due) return;
          setNotice(null);
          setLeft(null);
          setGame({ initial: result.body, over: false });
          break;
        }
        // Couldn't be read: the button tries again.
        if (waitMs === VIEW_TRIES_MS[VIEW_TRIES_MS.length - 1]) setLeft(due);
        // Not given a seat (away or in another game when it started): in from the next one.
        if (result.status === 403 || result.status === 404) {
          setNotice("You’re in from the next game.");
          forget(due);
          setLeft(null);
          break;
        }
      }
      opening.current = null;
      setVersus(null);
    };
    void open();
  }, [api, due, forget]);
  useEffect(() => () => { opening.current = "gone"; }, []);

  const sit = async (team: string | null) => {
    setBusy(true);
    setNotice(null);
    haptic("commit");
    const failure = take(await nights.sit(team));
    if (failure) haptic("warning");
    setBusy(false);
  };

  const saveName = async (name: string): Promise<string | null> => {
    if (!night) return null;
    setBusy(true);
    const result = await nights.name(night.id, name);
    setBusy(false);
    if (result.ok) {
      take(result);
      setRenaming(false);
      return null;
    }
    haptic("warning");
    // Away from the bar, or out of the night: said where it always is.
    if (extractVenuePresenceFailure(result.payload) || ["no_night", "not_available", "not_in_night"].includes(result.code)) {
      explain(result);
      return null;
    }
    return nightMessage(result.code);
  };

  const leave = async () => {
    if (!night) return;
    setBusy(true);
    const result = await nights.leave(night.id);
    setBusy(false);
    setLeaving(false);
    // Already out counts as left.
    if (result.ok || result.code === "not_in_night" || result.code === "no_night" || result.code === "over") onExit(null);
    else explain(result);
  };

  const back = async () => {
    if (!left) return;
    setBusy(true);
    const result = await api.act(left, { type: "return" });
    setBusy(false);
    if (result.ok) {
      setGame({ initial: result.body, over: false });
      setLeft(null);
    } else {
      setLeft(null);
      explain(result);
    }
  };

  const outOfGame = (code: string | null) => {
    if (!game) return;
    const { gameId: id } = game.initial;
    forget(id);
    // They tapped Leave, and it is still being played.
    setLeft(!game.over && code === null ? id : null);
    setGame(null);
    void tick();
  };

  // Called off, or over, while they were looking at it.
  useEffect(() => {
    if (!night) onExit(nightMessage("no_night"));
  }, [night, onExit]);

  // Their finished game stays up until the next one is theirs to play.
  if (versus && mine && night) return <Versus round={night.round} team={mine} />;
  if (game) {
    return (
      <GameRoom
        key={game.initial.gameId}
        api={api}
        initial={game.initial}
        notice={null}
        onGone={outOfGame}
        onPresenceFailure={capturePresenceFailure}
        onRematch={null}
        onOver={() => setGame((g) => (g && !g.over ? { ...g, over: true } : g))}
      />
    );
  }
  if (!night) return null;
  return (
    <>
      <NightLobby
        night={night}
        team={me?.team ?? null}
        myId={me?.memberId ?? null}
        offsetMs={offsetMs}
        notice={offline ? "Reconnecting…" : notice}
        busy={busy}
        onBack={() => (me && night.phase !== "over" ? setLeaving(true) : onExit(null))}
        onSit={(team) => void sit(team)}
        onReturn={left && left === gameId ? () => void back() : null}
        onDone={() => onExit(null)}
        renaming={renaming}
        onRename={() => setRenaming(true)}
        onName={saveName}
      />
      <LeaveSheet title="Leave game night?" open={leaving} busy={busy} message={null} onLeave={() => void leave()} onStay={() => setLeaving(false)} />
    </>
  );
};
