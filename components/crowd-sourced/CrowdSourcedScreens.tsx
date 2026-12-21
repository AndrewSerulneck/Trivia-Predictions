"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GameRoom } from "@/components/crowd-sourced/GameRoom";
import { Lobby } from "@/components/crowd-sourced/Lobby";
import { Notice, Screen } from "@/components/crowd-sourced/Screen";
import { StartScreen } from "@/components/crowd-sourced/StartScreen";
import { useOpenGames } from "@/components/crowd-sourced/useOpenGames";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { useVenuePresence } from "@/components/venue/VenuePresenceBoundary";
import type { ApiFailure, CrowdSourcedApi } from "@/lib/crowdSourced/client";
import { cleanCode, type GamePayload } from "@/lib/crowdSourced/live";
import { CROWD_SOURCED_PATH, lobbyMessage, pickSides } from "@/lib/crowdSourced/lobby";
import { rematch } from "@/lib/crowdSourced/rematch";
import type { TeamNames } from "@/lib/crowdSourced/teamName";
import type { TeamId } from "@/lib/crowdSourced/types";
import { haptic } from "@/lib/haptics";
import { extractVenuePresenceFailure } from "@/lib/venuePresenceClient";

type Where =
  | { name: "loading" }
  | { name: "start" }
  /** Picking a side. With no code, the pick opens a new game. */
  | { name: "pick"; code: string | null }
  | { name: "game"; game: GamePayload };

/** Which screen a player is on: the open games, picking a side, or their game. */
export const CrowdSourcedScreens = ({ api, initialCode, offer }: { api: CrowdSourcedApi; initialCode: string | null; offer?: ReactNode }) => {
  const [where, setWhere] = useState<Where>({ name: "loading" });
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { capturePresenceFailure } = useVenuePresence();
  /** The team names of the game just finished, for the rematch's naming box (D145). */
  const [last, setLast] = useState<{ gameId: string; names: TeamNames } | null>(null);
  const started = useRef(false);
  const choosing = useRef(false);
  /** The screen as it is now, for answers that arrive late. */
  const screen = useRef<Where["name"]>("loading");

  const go = useCallback((next: Where, message: string | null = null) => {
    screen.current = next.name;
    setNotice(message);
    setWhere(next);
  }, []);

  /** Back to a seat found while looking at the open games. Never pulls a player off a side they're picking. */
  const resume = useCallback(
    async (gameId: string) => {
      if (screen.current !== "start") return;
      const seat = await api.view(gameId);
      if (seat.ok && screen.current === "start") go({ name: "game", game: seat.body });
    },
    [api, go],
  );

  const open = useOpenGames(api, where.name !== "loading" && where.name !== "game", resume);
  const { take, refresh } = open;

  const explain = useCallback(
    (failure: ApiFailure): string | null => {
      // Being away from the bar has its own overlay.
      if (extractVenuePresenceFailure(failure.payload)) {
        capturePresenceFailure(failure.payload);
        return null;
      }
      return lobbyMessage(failure.code);
    },
    [capturePresenceFailure],
  );

  /** On arrival: a player who has a seat goes straight back to it (a refresh keeps the seat). */
  const arrive = useCallback(async () => {
    const code = initialCode ? cleanCode(initialCode) : null;
    // The code is used once: a refresh later must not act on it again.
    if (initialCode) window.history.replaceState(window.history.state, "", CROWD_SOURCED_PATH);
    const list = await api.lobbies();
    if (!list.ok) return go({ name: "start" }, explain(list));
    take(list.body);
    const { mine } = list.body;
    if (mine) {
      const seat = await api.view(mine.gameId);
      if (seat.ok) {
        return go({ name: "game", game: seat.body }, code && code !== mine.code ? lobbyMessage("in_another_game") : null);
      }
    }
    go(code ? { name: "pick", code } : { name: "start" });
  }, [api, explain, go, initialCode, take]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void Promise.resolve().then(arrive);
  }, [arrive]);

  const choose = async (code: string | null, team: TeamId) => {
    if (choosing.current) return;
    choosing.current = true;
    setBusy(true);
    setNotice(null);
    haptic("commit");
    const result = code ? await api.join(code, team) : await api.create(team);
    if (result.ok) {
      go({ name: "game", game: result.body });
    } else {
      haptic("warning");
      const other = result.other ? await api.view(result.other.gameId) : null;
      if (other?.ok) go({ name: "game", game: other.body }, lobbyMessage("in_another_game"));
      else {
        setNotice(explain(result));
        void refresh();
      }
    }
    choosing.current = false;
    setBusy(false);
  };

  const backToStart = useCallback(() => {
    go({ name: "start" });
    void refresh();
  }, [go, refresh]);

  /** Names on each side are current the moment the pick screen opens (D133); the 15 s read keeps them so after. */
  const openGame = useCallback(
    (code: string) => {
      go({ name: "pick", code });
      void refresh();
    },
    [go, refresh],
  );

  const gameOver = useCallback(
    (code: string | null) => {
      go({ name: "start" }, code ? lobbyMessage(code) : null);
      void refresh();
    },
    [go, refresh],
  );

  const playAgain = useCallback(
    async (team: TeamId, names: ReadonlySet<string>, teamNames: TeamNames): Promise<string | null> => {
      const result = await rematch(api, team, names);
      if (!result.ok) return explain(result);
      setLast({ gameId: result.body.gameId, names: teamNames });
      go({ name: "game", game: result.body });
      return null;
    },
    [api, explain, go],
  );

  switch (where.name) {
    case "loading":
      return (
        <Screen>
          <div className="flex flex-1 items-center justify-center">
            <HightopLoader />
          </div>
        </Screen>
      );
    case "start": {
      const listProblem = open.failure ? lobbyMessage(open.failure.code) : null;
      return (
        <StartScreen
          lobbies={open.lobbies}
          notice={notice ?? listProblem}
          offer={offer}
          onStart={() => go({ name: "pick", code: null })}
          onOpen={openGame}
          onScanned={openGame}
        />
      );
    }
    case "pick": {
      const lobby = open.lobbies.find((l) => l.code === where.code);
      return (
        <Lobby
          title="Pick your side"
          sides={pickSides(lobby)}
          busy={busy}
          onBack={backToStart}
          onTapSide={(team) => void choose(where.code, team)}
          footer={<Notice>{notice}</Notice>}
        />
      );
    }
    case "game":
      return (
        <GameRoom
          key={where.game.gameId}
          api={api}
          initial={where.game}
          notice={notice}
          onGone={gameOver}
          onPresenceFailure={capturePresenceFailure}
          onRematch={playAgain}
          lastNames={last?.gameId === where.game.gameId ? last.names : undefined}
        />
      );
  }
};
