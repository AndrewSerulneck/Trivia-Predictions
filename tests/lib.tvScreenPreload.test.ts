// docs/tv-app-smoothness-plan.md Phase 7: the menu's focus resting on a screen tile asks for that screen ahead of the
// press. The rules of the preloader on their own: when it asks, when it abandons, what a pick gets.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  TV_PRELOAD_FRESH_MS,
  TV_PRELOAD_PEEK_MS,
  TV_PRELOAD_REST_MS,
  createTvScreenPreloader,
  venueScreenStateUrl,
} from "@/lib/tvScreenPreload";
import type { VenueScreenState } from "@/lib/venueScreen";

const stateFor = (url: string) => ({ ok: true, mode: "idle", url }) as unknown as VenueScreenState;

const A = venueScreenStateUrl({ venueId: "v1", debugMode: null, view: "pickem" });
const B = venueScreenStateUrl({ venueId: "v1", debugMode: null, view: "prizes" });

type Call = { url: string; signal: AbortSignal; resolve: (state: VenueScreenState) => void; reject: (e: Error) => void };

let calls: Call[] = [];
const setup = () =>
  createTvScreenPreloader({
    fetchState: (url, signal) =>
      new Promise((resolve, reject) => {
        calls.push({ url, signal, resolve, reject });
      }),
  });

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe("venueScreenStateUrl", () => {
  it("builds the poll's request: venue, debug mode, view", () => {
    expect(venueScreenStateUrl({ venueId: "v1", debugMode: null, view: null })).toBe("/api/venue-screen/state?venueId=v1");
    expect(venueScreenStateUrl({ venueId: "v1", debugMode: "live-trivia", view: "auto" })).toBe(
      "/api/venue-screen/state?venueId=v1&mode=live-trivia&view=auto",
    );
  });

  it("says when a game night in play is on the screen, so the server reads it under Live Trivia (D140)", () => {
    expect(venueScreenStateUrl({ venueId: "v1", debugMode: null, view: "auto", keepNight: true })).toBe(
      "/api/venue-screen/state?venueId=v1&view=auto&keep=night",
    );
    expect(venueScreenStateUrl({ venueId: "v1", debugMode: null, view: "crowd-sourced", game: "g1" })).toBe(
      "/api/venue-screen/state?venueId=v1&view=crowd-sourced&game=g1",
    );
    expect(venueScreenStateUrl({ venueId: "v1", debugMode: null, view: "auto", keepNight: false })).toBe(
      "/api/venue-screen/state?venueId=v1&view=auto",
    );
  });

  it("skips the shared answer just after the schedule changed (docs/tv-live-game-polish-plan.md Phase 8)", () => {
    expect(venueScreenStateUrl({ venueId: "v1", debugMode: null, view: "auto", fresh: true })).toBe(
      "/api/venue-screen/state?venueId=v1&view=auto&fresh=1",
    );
  });
});

describe("createTvScreenPreloader", () => {
  it("asks only once the focus has rested for 250 ms", async () => {
    const preloader = setup();
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS - 1);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls.map((c) => c.url)).toEqual([A]);
  });

  it("a move before the rest ends asks for nothing", async () => {
    const preloader = setup();
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(100);
    preloader.rest(B);
    await vi.advanceTimersByTimeAsync(100);
    preloader.rest(null);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(calls).toHaveLength(0);
  });

  it("a move aborts the request on its way", async () => {
    const preloader = setup();
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS);
    expect(calls[0].signal.aborted).toBe(false);
    preloader.rest(B);
    expect(calls[0].signal.aborted).toBe(true);
    expect(preloader.take(A)).toBeNull();
  });

  it("a pick takes the request on its way, and the answer isn't kept for a second pick", async () => {
    const preloader = setup();
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS);
    // The pick closes the menu first; that must not throw the request away.
    preloader.close();
    expect(calls[0].signal.aborted).toBe(false);
    const taken = preloader.take(A);
    expect(taken).not.toBeNull();
    calls[0].resolve(stateFor(A));
    await expect(taken).resolves.toEqual(stateFor(A));
    expect(preloader.take(A)).toBeNull();
  });

  it("an answer is good for 3 s, then dropped", async () => {
    const preloader = setup();
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS);
    calls[0].resolve(stateFor(A));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_FRESH_MS);
    await expect(preloader.take(A)).resolves.toEqual(stateFor(A));

    preloader.rest(B);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS);
    calls[1].resolve(stateFor(B));
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_FRESH_MS + 1);
    expect(preloader.take(B)).toBeNull();
  });

  it("returning to a tile with a fresh answer asks again for nothing", async () => {
    const preloader = setup();
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS);
    calls[0].resolve(stateFor(A));
    await vi.advanceTimersByTimeAsync(0);
    preloader.rest(B);
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS);
    expect(calls.map((c) => c.url)).toEqual([A]);
  });

  it("an answer too old to show can still be looked at for 20 s, without asking or using it up", async () => {
    const preloader = setup();
    expect(preloader.peek(A)).toBeNull();
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS);
    expect(preloader.peek(A)).toBeNull();
    calls[0].resolve(stateFor(A));
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_FRESH_MS + 1);
    expect(preloader.take(A)).toBeNull();
    expect(preloader.peek(A)).toEqual(stateFor(A));
    expect(preloader.peek(A)).toEqual(stateFor(A));
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_PEEK_MS - TV_PRELOAD_FRESH_MS);
    expect(preloader.peek(A)).toBeNull();
    expect(calls).toHaveLength(1);
  });

  it("a failed preload gives the pick null, so it asks for itself", async () => {
    const preloader = setup();
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS);
    const taken = preloader.take(A);
    calls[0].reject(new Error("offline"));
    await expect(taken).resolves.toBeNull();
  });

  it("nothing to preload (the tile on show, or a button) asks for nothing", async () => {
    const preloader = setup();
    preloader.rest(null);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(calls).toHaveLength(0);
    expect(preloader.take(A)).toBeNull();
  });

  it("dispose aborts and forgets", async () => {
    const preloader = setup();
    preloader.rest(A);
    await vi.advanceTimersByTimeAsync(TV_PRELOAD_REST_MS);
    preloader.dispose();
    expect(calls[0].signal.aborted).toBe(true);
    expect(preloader.take(A)).toBeNull();
  });
});
