"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import type { SnatchphraseEvent } from "@/lib/snatchphraseLive";
import { subscribeSnatchphraseChannel } from "@/lib/snatchphraseTransport";

/**
 * The TV listens to its venue's Snatchphrase room while the screen shows Snatchphrase (docs/snatchphrase-plan.md D16).
 * It only listens: it never kicks or drives (the sleep rule). `connected` tells the poll loop how often to poll: a
 * slow safety poll while the channel is up, the 2 s fallback while it isn't (or can't be, e.g. no websocket).
 */
export const useSnatchphraseTvChannel = (
  channelName: string | null,
  onEvent: (event: SnatchphraseEvent, payload: unknown) => void,
): MutableRefObject<boolean> => {
  const connected = useRef(false);
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    connected.current = false;
    if (!channelName) return;
    const stop = subscribeSnatchphraseChannel(
      channelName,
      (event, payload) => handler.current(event, payload),
      (isConnected) => {
        connected.current = isConnected;
      },
    );
    return () => {
      connected.current = false;
      stop();
    };
  }, [channelName]);

  return connected;
};
