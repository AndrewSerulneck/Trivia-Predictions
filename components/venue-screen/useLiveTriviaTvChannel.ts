"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { useScheduleUpdatedBroadcast } from "@/lib/hooks/useScheduleUpdatedBroadcast";

/** The channel is public, so anyone could flood it: messages never make a TV ask more often than this. */
export const TV_SCHEDULE_ASK_GAP_MS = 5_000;
/** How long the TV skips the shared answer after a message. That answer can be 30 s old, and still have the old schedule. */
export const TV_SCHEDULE_FRESH_MS = 45_000;

/**
 * The TV hears at once that a Live Trivia game was scheduled, changed or deleted (docs/tv-live-game-polish-plan.md G10). A
 * message only ever means "ask the server again": nothing in it is read. A connection that comes back counts as one, since
 * something may have been missed; while it is down the usual poll carries on.
 *
 * `askNow` asks the server. Returns whether requests should skip the shared answer right now.
 */
export const useLiveTriviaTvChannel = (channelName: string | null, askNow: RefObject<() => void>): (() => boolean) => {
  // On `performance.now()`, like the display's clock: the TV's own date can jump.
  const freshUntilMs = useRef(Number.NEGATIVE_INFINITY);
  const askedAtMs = useRef(Number.NEGATIVE_INFINITY);
  const timer = useRef<number | null>(null);
  const lost = useRef(false);

  const onUpdate = useCallback(() => {
    const nowMs = performance.now();
    freshUntilMs.current = nowMs + TV_SCHEDULE_FRESH_MS;
    if (timer.current !== null) return;
    const ask = () => {
      timer.current = null;
      askedAtMs.current = performance.now();
      askNow.current();
    };
    // Too soon after the last one: kept for when it isn't, so the last of several changes is never missed.
    const waitMs = askedAtMs.current + TV_SCHEDULE_ASK_GAP_MS - nowMs;
    if (waitMs > 0) timer.current = window.setTimeout(ask, waitMs);
    else ask();
  }, [askNow]);

  const onStatus = useCallback(
    (connected: boolean) => {
      if (connected && lost.current) onUpdate();
      lost.current = !connected;
    },
    [onUpdate],
  );

  useScheduleUpdatedBroadcast(channelName, onUpdate, onStatus);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
      lost.current = false;
    },
    [channelName],
  );

  return useCallback(() => performance.now() < freshUntilMs.current, []);
};
