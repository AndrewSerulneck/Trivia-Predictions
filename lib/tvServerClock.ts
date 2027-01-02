// The venue display's clock (docs/tv-live-game-polish-plan.md Phase 4): the server's time, kept by the TV. Pure.
//
// It runs on `performance.now()`, which only counts up. The TV's own date and time are never read, so a TV whose clock is
// minutes wrong, or is corrected mid-game, still counts down right.

/** How often the clock is looked at. Only what changes is drawn again (`useTvClock`), so a second turns over on time. */
export const TV_CLOCK_TICK_MS = 250;

export type TvServerClock = {
  /** The server's time right now, in ms. */
  now: () => number;
  /** The time the screen is drawn at: `now()` as of the last tick. Steady between ticks, as React asks of a store. */
  shown: () => number;
  /** The time the page was built at, for the server's render and the first one on the TV. */
  first: () => number;
  /**
   * An answer arrived, made by the server at `madeAtMs`. `askedAt` (`performance.now()` when it was asked for) only for an
   * answer made for this TV: a shared one can be older than the question.
   */
  heard: (madeAtMs: number, askedAt?: number) => void;
  subscribe: (onTick: () => void) => () => void;
};

export const createTvServerClock = (firstMs: number, monotonicNow: () => number = () => performance.now()): TvServerClock => {
  // Server time minus the TV's counter.
  let offset = firstMs - monotonicNow();
  let shown = firstMs;
  let timer: ReturnType<typeof setInterval> | null = null;
  const listeners = new Set<() => void>();
  const now = () => monotonicNow() + offset;
  const tick = () => {
    shown = now();
    for (const listener of [...listeners]) listener();
  };

  return {
    now,
    shown: () => shown,
    first: () => firstMs,
    heard: (madeAtMs, askedAt) => {
      if (!Number.isFinite(madeAtMs)) return;
      // The server is at least this far on: the answer took some time to get here. So a slow answer never turns the clock
      // back, and the quickest one so far sets it best.
      offset = Math.max(offset, madeAtMs - monotonicNow());
      // And no further than this: the answer was made after it was asked for. Corrects a counter that runs fast.
      if (askedAt !== undefined) offset = Math.min(offset, madeAtMs - askedAt);
      tick();
    },
    subscribe: (onTick) => {
      listeners.add(onTick);
      timer ??= setInterval(tick, TV_CLOCK_TICK_MS);
      return () => {
        listeners.delete(onTick);
        if (listeners.size > 0 || timer === null) return;
        clearInterval(timer);
        timer = null;
      };
    },
  };
};

/** Milliseconds left of `secondsRemaining`, which the server worked out at `updatedAtMs`. Never below zero. */
export const tvMsLeft = (secondsRemaining: number, updatedAtMs: number, nowMs: number): number =>
  Math.max(0, secondsRemaining * 1_000 - Math.max(0, nowMs - updatedAtMs));

/** The same in the whole seconds a screen shows: the last one reads 1, and 0 only when time is up. */
export const tvSecondsShown = (secondsRemaining: number, updatedAtMs: number, nowMs: number): number =>
  Math.max(0, Math.ceil(tvMsLeft(secondsRemaining, updatedAtMs, nowMs) / 1_000 - 0.001));
