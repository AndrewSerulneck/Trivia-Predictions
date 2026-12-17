"use client";

import { useRef, type MutableRefObject } from "react";
import { usePrivateChannel } from "@/components/crowd-sourced/usePrivateChannel";
import { TV_EVENT } from "@/lib/crowdSourced/live";

/**
 * The TV listens to the Crowd Sourced game it shows, on that game's private channel (docs/crowd-sourced-tv-display-plan.md
 * D3). It only listens. `connected` tells the poll loop how often to poll: a 10 s safety poll while the channel is up,
 * the 2 s fallback while it isn't (or can't be).
 */
export const useCrowdSourcedTvChannel = (
  channelName: string | null,
  onMessage: (payload: unknown) => void,
): MutableRefObject<boolean> => {
  const connected = useRef(false);
  usePrivateChannel(channelName, TV_EVENT, onMessage, (live) => {
    connected.current = live;
  });
  return connected;
};
