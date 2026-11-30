"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiFailure, CrowdSourcedApi, LobbyAction } from "@/lib/crowdSourced/client";
import { GAME_EVENT, HEARTBEAT_MS, type GameBroadcast, type GamePayload } from "@/lib/crowdSourced/live";
import type { SeatView } from "@/lib/crowdSourced/view";
import { supabase } from "@/lib/supabase";
import { extractVenuePresenceFailure } from "@/lib/venuePresenceClient";

/**
 * One game, kept current (docs/crowd-sourced-plan.md §7). Changes arrive on the game's private channel. This phone sends
 * a heartbeat when it has been quiet, reads again on returning to the page, and polls only while the channel is down. A
 * hidden page sends nothing, so a locked phone is rightly seen as away. Deadlines are Phase 7's.
 */

/** Only while the channel is down and the page is on screen. */
export const FALLBACK_POLL_MS = 10_000;

const GONE = new Set(["no_game", "gone", "not_in_game", "not_available"]);

const visible = (): boolean => document.visibilityState !== "hidden";

/** A message carries no `me`: what changed about this player is in the seats. */
const seatFrom = (me: SeatView | null, message: GameBroadcast): SeatView | null => {
  const seat = me ? message.view.seats.find((s) => s.id === me.seatId) : undefined;
  return me && seat ? { ...me, team: seat.team, isHost: message.view.hostSeatId === me.seatId } : null;
};

export interface CrowdSourcedGameInput {
  api: CrowdSourcedApi;
  initial: GamePayload;
  /** The game ended for this player. `code` says why, when there is something to say. */
  onGone: (code: string | null) => void;
  onPresenceFailure: (payload: unknown) => void;
}

export const useCrowdSourcedGame = ({ api, initial, onGone, onPresenceFailure }: CrowdSourcedGameInput) => {
  const [game, setGame] = useState(initial);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const current = useRef(initial);
  /** Set once this player is out, so nothing late brings the game back. */
  const done = useRef(false);
  const live = useRef(false);
  const reading = useRef(false);
  const acting = useRef(false);
  const heartbeat = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beatNow = useRef<() => void>(() => {});
  const callbacks = useRef({ onGone, onPresenceFailure });
  useEffect(() => {
    callbacks.current = { onGone, onPresenceFailure };
  });
  const gameId = initial.gameId;

  const gone = useCallback((code: string | null) => {
    if (done.current) return;
    done.current = true;
    callbacks.current.onGone(code);
  }, []);

  /**
   * Starts the quiet period again. Called for a move or a heartbeat, which make the server look at who is present; a
   * plain read doesn't, so polling never puts a heartbeat off.
   */
  const rest = useCallback(() => {
    if (heartbeat.current) clearTimeout(heartbeat.current);
    heartbeat.current = setTimeout(() => beatNow.current(), HEARTBEAT_MS);
  }, []);

  const take = useCallback(
    (next: GamePayload) => {
      if (done.current || next.view.version < current.current.view.version) return;
      current.current = next;
      setGame(next);
      if (next.view.phase === "abandoned") gone("gone");
    },
    [gone],
  );

  const failed = useCallback(
    (failure: ApiFailure) => {
      if (extractVenuePresenceFailure(failure.payload)) callbacks.current.onPresenceFailure(failure.payload);
      if (failure.game) take(failure.game);
      if (GONE.has(failure.code)) gone(failure.code);
      setOffline(failure.status === 0 || failure.status >= 500);
    },
    [gone, take],
  );

  /** Marks this phone present. In a lobby it also saves who has gone and come back, and passes the host on. */
  const beat = useCallback(async () => {
    if (done.current || !visible()) return rest();
    rest();
    const result = await api.advance(gameId);
    if (done.current) return;
    if (!result.ok) return failed(result);
    setOffline(false);
    if ("view" in result.body) take(result.body);
    else if (result.body.version > current.current.view.version) {
      const fresh = await api.view(gameId);
      if (fresh.ok) take(fresh.body);
    }
  }, [api, failed, gameId, rest, take]);

  const resync = useCallback(async () => {
    if (done.current || reading.current) return;
    reading.current = true;
    const result = await api.view(gameId);
    reading.current = false;
    if (done.current) return;
    if (!result.ok) return failed(result);
    setOffline(false);
    take(result.body);
    // Taken for gone while this phone was away: say so now, not in twenty seconds.
    const mine = result.body.view.seats.find((s) => s.id === result.body.me?.seatId);
    if (mine && !mine.here && !mine.left && visible()) await beat();
  }, [api, beat, failed, gameId, take]);

  useEffect(() => {
    beatNow.current = () => void beat();
  }, [beat]);

  useEffect(() => {
    done.current = false;
    rest();
    const onReturn = () => {
      if (visible()) void resync();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("online", onReturn);
    const poll = setInterval(() => {
      if (!live.current && visible()) void resync();
    }, FALLBACK_POLL_MS);
    return () => {
      done.current = true;
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("online", onReturn);
      clearInterval(poll);
      if (heartbeat.current) clearTimeout(heartbeat.current);
    };
  }, [rest, resync]);

  const channelName = game.channels.game;
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let cancelled = false;
    let channel: ReturnType<typeof client.channel> | null = null;
    const onMessage = (message: GameBroadcast) => {
      const before = current.current;
      if (done.current || !(message?.view?.version > before.view.version)) return;
      const me = seatFrom(before.me, message);
      take({ ...before, ...message, me });
      // A message says nothing about channels, and a seat that vanished needs the server's word.
      if (!me || (before.view.phase === "lobby" && message.view.phase !== "lobby")) void resync();
    };
    const open = async () => {
      await client.realtime.setAuth();
      if (cancelled) return;
      channel = client
        .channel(channelName, { config: { private: true } })
        .on("broadcast", { event: GAME_EVENT }, ({ payload }) => onMessage(payload as GameBroadcast))
        .subscribe((status) => {
          live.current = status === "SUBSCRIBED";
          // Whatever changed between the last read and now.
          if (live.current) void resync();
        });
    };
    // Without the channel the poll above carries the game.
    void open().catch(() => undefined);
    return () => {
      cancelled = true;
      live.current = false;
      if (channel) void client.removeChannel(channel);
    };
  }, [channelName, resync, take]);

  /** Null when it worked (or one is already on its way). */
  const act = useCallback(
    async (action: LobbyAction): Promise<ApiFailure | null> => {
      if (acting.current || done.current) return null;
      acting.current = true;
      setBusy(true);
      // Leaving is final: this player's own seat vanishing must not look like a surprise.
      if (action.type === "leave") done.current = true;
      else rest();
      const result = await api.act(gameId, action);
      acting.current = false;
      setBusy(false);
      if (action.type === "leave") {
        // Already out counts as left.
        if (result.ok || GONE.has(result.code)) {
          callbacks.current.onGone(null);
          return null;
        }
        done.current = false;
      }
      if (result.ok) {
        setOffline(false);
        take(result.body);
        return null;
      }
      failed(result);
      return result;
    },
    [api, failed, gameId, rest, take],
  );

  return { game, offline, busy, act };
};
