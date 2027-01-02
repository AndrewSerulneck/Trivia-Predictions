"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { tvSecondsShown, type TvServerClock } from "@/lib/tvServerClock";

// The display's clock in React (docs/tv-live-game-polish-plan.md Phase 4). A tick draws again only the components whose
// own reading of the clock changed: a countdown once a second, the question beside it never.

/** Outside a display (a test, a still) no time passes: every countdown shows what the server said. */
const STILL: Pick<TvServerClock, "shown" | "first" | "subscribe"> = {
  shown: () => Number.NEGATIVE_INFINITY,
  first: () => Number.NEGATIVE_INFINITY,
  subscribe: () => () => undefined,
};

export const TvClockContext = createContext<Pick<TvServerClock, "shown" | "first" | "subscribe">>(STILL);

/** What `read` makes of the server's time. Draws again only when that changes, so return a plain value. */
export const useTvClock = <T extends number | string | boolean>(read: (nowMs: number) => T): T => {
  const clock = useContext(TvClockContext);
  return useSyncExternalStore(
    clock.subscribe,
    () => read(clock.shown()),
    () => read(clock.first()),
  );
};

export type TvCountdown = {
  /** Time left when the server answered. Can be a fraction. */
  secondsRemaining: number;
  /** When the server answered (`state.updatedAt`). */
  updatedAtMs: number;
};

/** The whole seconds left, counting down. Every game screen's countdown uses this. */
export const useTvSecondsLeft = ({ secondsRemaining, updatedAtMs }: TvCountdown): number =>
  useTvClock((nowMs) => tvSecondsShown(secondsRemaining, updatedAtMs, nowMs));

/** The server's time to the second, for a screen that is drawn from the clock as a whole (the idle slides, the pre-game). */
export const TvOnTheSecond = ({ children }: { children: (nowMs: number) => React.ReactNode }) =>
  children(useTvClock((nowMs) => Math.floor(nowMs / 1_000) * 1_000));
