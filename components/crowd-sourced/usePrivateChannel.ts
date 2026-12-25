"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";

/** The waits between tries at a channel that didn't open. The last one repeats. */
const REOPEN_AFTER_MS = [1_000, 2_000, 4_000, 8_000, 15_000] as const;
/** How often to look whether the socket has finished closing. The library gives up on a slow close after 100 ms. */
const CLOSING_CHECK_MS = 50;

/**
 * Listens on one private channel (docs/crowd-sourced-plan.md D29): the only place a phone does, and it never sends.
 * A null name listens to nothing. `onStatus` hears true once messages will arrive, false when they won't.
 *
 * Only a channel that couldn't be opened is tried again from here, and only while the page is on screen. Once one is
 * subscribing, the client library rejoins it by itself after CHANNEL_ERROR or TIMED_OUT (checked in
 * @supabase/realtime-js 2.95.3, `RealtimeChannel`'s constructor); another try would join the same channel twice.
 */
export const usePrivateChannel = (
  channelName: string | null,
  event: string,
  onMessage: (payload: unknown) => void,
  onStatus?: (live: boolean) => void,
): void => {
  const handlers = useRef({ onMessage, onStatus });
  useEffect(() => {
    handlers.current = { onMessage, onStatus };
  });
  useEffect(() => {
    const client = supabase;
    if (!client || !channelName) return;
    let cancelled = false;
    let channel: ReturnType<typeof client.channel> | null = null;
    let failures = 0;
    let wait: ReturnType<typeof setTimeout> | null = null;
    /** A try came due while the page was hidden. */
    let owed = false;
    const open = async () => {
      await client.realtime.setAuth();
      // Leaving the last channel closes the socket, and a channel opened during that close never connects and never says
      // so. Nothing may be awaited between here and `subscribe`: that would let a close start in the gap.
      while (client.realtime.isDisconnecting()) await new Promise((done) => setTimeout(done, CLOSING_CHECK_MS));
      if (cancelled) return;
      channel = client
        .channel(channelName, { config: { private: true } })
        .on("broadcast", { event }, ({ payload }) => {
          if (!cancelled) handlers.current.onMessage(payload);
        });
      // Kept before subscribing, which can throw, so a half-made channel can still be removed.
      channel.subscribe((status) => {
        if (!cancelled) handlers.current.onStatus?.(status === "SUBSCRIBED");
      });
    };
    // Until it opens, the fallback poll carries the game.
    const attempt = () => {
      void open().catch(async () => {
        // One channel at a time: the half-made one goes before the next try.
        const broken = channel;
        channel = null;
        if (broken) await client.removeChannel(broken).catch(() => undefined);
        if (cancelled) return;
        wait = setTimeout(retry, REOPEN_AFTER_MS[Math.min(failures, REOPEN_AFTER_MS.length - 1)]);
        failures += 1;
      });
    };
    const retry = () => {
      owed = document.visibilityState === "hidden";
      if (!owed) attempt();
    };
    const onVisible = () => {
      if (owed) retry();
    };
    document.addEventListener("visibilitychange", onVisible);
    attempt();
    return () => {
      cancelled = true;
      if (wait) clearTimeout(wait);
      document.removeEventListener("visibilitychange", onVisible);
      handlers.current.onStatus?.(false);
      if (channel) void client.removeChannel(channel);
    };
  }, [channelName, event]);
};
