"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import type { CatchphraseEvent } from "@/lib/catchphraseLive";
import { subscribeCatchphraseChannel } from "@/lib/catchphraseTransport";

/**
 * The TV listens to its venue's Catchphrase room while the screen shows Catchphrase (docs/catchphrase-plan.md D16).
 * It only listens: it never kicks or drives (the sleep rule). `connected` tells the poll loop how often to poll: a
 * slow safety poll while the channel is up, the 2 s fallback while it isn't (or can't be, e.g. no websocket).
 */
export const useCatchphraseTvChannel = (
  channelName: string | null,
  onEvent: (event: CatchphraseEvent, payload: unknown) => void,
): MutableRefObject<boolean> => {
  const connected = useRef(false);
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    connected.current = false;
    if (!channelName) return;
    const stop = subscribeCatchphraseChannel(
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
