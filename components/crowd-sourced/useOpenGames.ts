"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiFailure, CrowdSourcedApi } from "@/lib/crowdSourced/client";
import type { LobbiesPayload } from "@/lib/crowdSourced/live";

/**
 * The open games at this bar. There is no channel for the list, so it is read while someone is looking: on arrival, on
 * returning to the page, and every 15 s until the screen has been left alone for 5 minutes. One read per request.
 */
export const OPEN_GAMES_POLL_MS = 15_000;
export const OPEN_GAMES_IDLE_MS = 5 * 60_000;

export const useOpenGames = (
  api: CrowdSourcedApi,
  active: boolean,
  /** A later read says this player has a seat: the first one may have been lost to a weak signal. */
  onSeat: (gameId: string) => void,
) => {
  const [lobbies, setLobbies] = useState<LobbiesPayload["lobbies"]>([]);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const reading = useRef(false);
  const touchedAt = useRef(0);
  const seat = useRef(onSeat);
  useEffect(() => {
    seat.current = onSeat;
  });

  const take = useCallback((body: LobbiesPayload) => {
    setLobbies(body.lobbies);
    setFailure(null);
  }, []);

  const refresh = useCallback(async () => {
    if (reading.current) return;
    reading.current = true;
    const result = await api.lobbies();
    reading.current = false;
    if (!result.ok) return setFailure(result);
    take(result.body);
    if (result.body.mine) seat.current(result.body.mine.gameId);
  }, [api, take]);

  useEffect(() => {
    if (!active) return;
    touchedAt.current = Date.now();
    const awake = () => {
      touchedAt.current = Date.now();
    };
    const onReturn = () => {
      if (document.visibilityState === "hidden") return;
      awake();
      void refresh();
    };
    const poll = setInterval(() => {
      if (document.visibilityState !== "hidden" && Date.now() - touchedAt.current < OPEN_GAMES_IDLE_MS) void refresh();
    }, OPEN_GAMES_POLL_MS);
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("pointerdown", awake);
    return () => {
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("pointerdown", awake);
    };
  }, [active, refresh]);

  return { lobbies, failure, take, refresh };
};
