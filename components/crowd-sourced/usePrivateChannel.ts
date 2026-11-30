"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Listens on one private channel (docs/crowd-sourced-plan.md D29): the only place a phone does, and it never sends.
 * A null name listens to nothing. `onStatus` hears true once messages will arrive, false when they won't.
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
    const open = async () => {
      await client.realtime.setAuth();
      if (cancelled) return;
      channel = client
        .channel(channelName, { config: { private: true } })
        .on("broadcast", { event }, ({ payload }) => {
          if (!cancelled) handlers.current.onMessage(payload);
        })
        .subscribe((status) => {
          if (!cancelled) handlers.current.onStatus?.(status === "SUBSCRIBED");
        });
    };
    // Without the channel the fallback poll carries the game.
    void open().catch(() => undefined);
    return () => {
      cancelled = true;
      handlers.current.onStatus?.(false);
      if (channel) void client.removeChannel(channel);
    };
  }, [channelName, event]);
};
