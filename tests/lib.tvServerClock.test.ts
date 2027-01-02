import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTvServerClock, TV_CLOCK_TICK_MS, tvSecondsShown } from "@/lib/tvServerClock";

// docs/tv-live-game-polish-plan.md Phase 4: the TV keeps the server's time and never reads its own date.

describe("the display's clock", () => {
  let counter = 0;
  const clock = (firstMs: number) => createTvServerClock(firstMs, () => counter);
  beforeEach(() => {
    counter = 5_000;
  });

  it("starts at the page's own time and runs on", () => {
    const c = clock(1_000_000);
    expect(c.now()).toBe(1_000_000);
    counter += 250;
    expect(c.now()).toBe(1_000_250);
    // What is drawn moves with a tick only.
    expect(c.shown()).toBe(1_000_000);
  });

  it("a quick answer moves it on; a slow one never turns it back", () => {
    const c = clock(1_000_000);
    counter += 3_000;
    // The page took 2 s to load: the server is further on than the TV thought.
    c.heard(1_005_000, counter - 100);
    expect(c.now()).toBe(1_005_000);
    counter += 10_000;
    // Made at 1,014,000, and 1 s on its way.
    c.heard(1_014_000, counter - 1_200);
    expect(c.now()).toBe(1_015_000);
  });

  it("a shared answer, older than the question, never turns it back either", () => {
    const c = clock(1_000_000);
    counter += 20_000;
    c.heard(995_000);
    expect(c.now()).toBe(1_020_000);
  });

  it("is put right when it got ahead: the answer was made after it was asked for", () => {
    const c = clock(1_000_000);
    counter += 60_000;
    c.heard(1_055_000, counter - 200);
    expect(c.now()).toBe(1_055_200);
  });

  it("ignores an answer with no time on it", () => {
    const c = clock(1_000_000);
    c.heard(Number.NaN);
    expect(c.now()).toBe(1_000_000);
  });
});

describe("ticking", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("runs only while something listens", () => {
    const c = createTvServerClock(0);
    const heard = vi.fn();
    const stop = c.subscribe(heard);
    vi.advanceTimersByTime(TV_CLOCK_TICK_MS * 4);
    expect(heard).toHaveBeenCalledTimes(4);
    expect(c.shown()).toBe(1_000);
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("seconds left", () => {
  it("counts from the server's answer, and reads 0 only when time is up", () => {
    expect(tvSecondsShown(29.4, 1_000, 1_000)).toBe(30);
    expect(tvSecondsShown(29.4, 1_000, 1_400)).toBe(29);
    expect(tvSecondsShown(29.4, 1_000, 30_300)).toBe(1);
    expect(tvSecondsShown(29.4, 1_000, 30_400)).toBe(0);
    expect(tvSecondsShown(29.4, 1_000, 99_000)).toBe(0);
    // An answer from just ahead of the clock hasn't used any time yet.
    expect(tvSecondsShown(30, 1_000, 400)).toBe(30);
  });
});
