"use client";

import { useRef, type MutableRefObject } from "react";
import { usePrivateChannel } from "@/components/crowd-sourced/usePrivateChannel";
import { TV_EVENT } from "@/lib/crowdSourced/live";

/**
 * The TV listens to the Crowd Sourced game it shows, on that game's private channel (docs/crowd-sourced-tv-display-plan.md
 * D3). It only listens. The ref holds the name of the channel that is up, or null: a 10 s safety poll while the game on
 * screen has its channel, the 2 s fallback while it hasn't (or can't). The name, because the poll loop reads this before a
 * switch has reached this hook, when it still speaks for the game that left.
 */
export const useCrowdSourcedTvChannel = (
  channelName: string | null,
  onMessage: (payload: unknown) => void,
): MutableRefObject<string | null> => {
  const connected = useRef<string | null>(null);
  usePrivateChannel(channelName, TV_EVENT, onMessage, (live) => {
    connected.current = live ? channelName : null;
  });
  return connected;
};
