"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import type { SnatchphraseEvent } from "@/lib/snatchphraseLive";
import { subscribeSnatchphraseChannel } from "@/lib/snatchphraseTransport";

/**
 * The TV listens to its venue's Snatchphrase room while the screen shows Snatchphrase (docs/snatchphrase-plan.md D16).
 * It only listens: it never kicks or drives (the sleep rule). The ref holds the name of the channel that is up, or null
 * (as useCrowdSourcedTvChannel): a slow safety poll while the room on screen has its channel, the 2 s fallback while it
 * hasn't (or can't, e.g. no websocket).
 */
export const useSnatchphraseTvChannel = (
  channelName: string | null,
  onEvent: (event: SnatchphraseEvent, payload: unknown) => void,
): MutableRefObject<string | null> => {
  const connected = useRef<string | null>(null);
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    connected.current = null;
    if (!channelName) return;
    const stop = subscribeSnatchphraseChannel(
      channelName,
      (event, payload) => handler.current(event, payload),
      (isConnected) => {
        connected.current = isConnected ? channelName : null;
      },
    );
    return () => {
      connected.current = null;
      stop();
    };
  }, [channelName]);

  return connected;
};
