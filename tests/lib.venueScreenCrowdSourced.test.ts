import { describe, expect, it } from "vitest";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import type { VenueScreenState } from "@/lib/venueScreen";
import {
  applyVenueScreenCrowdSourcedMessage,
  crowdSourcedTvMessageAsksAgain,
  mergeCrowdSourcedPoll,
  readCrowdSourcedTvMessage,
  venueScreenCrowdSourcedChannel,
} from "@/lib/venueScreenCrowdSourced";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";

// Crowd Sourced on the TV, live (docs/crowd-sourced-tv-display-plan.md Phase 3, D3): messages and polls in any order.

const venue = { id: "venue-1", name: "Hightop Pub", displayName: null, screenBrandImageUrl: null, screenBrandPrimary: null, screenBrandSecondary: null };
const idle = { ok: true, mode: "idle", venue, liveTrivia: null, categoryBlitz: null, idle: null, updatedAt: 1_000 } as unknown as VenueScreenState;

const screen = (): VenueScreenState => {
  const state = applyVenueScreenDebugMode(idle, "crowd-sourced", 1_000);
  if (state.mode !== "crowd-sourced" || state.crowdSourced.kind !== "game") throw new Error("expected the game fixture");
  return { ...state, crowdSourced: { ...state.crowdSourced, channel: "crowd-sourced:tv:AbCdEfGhIjKlMnOpQrSt_-01" } };
};
const gameOf = (state: VenueScreenState): CrowdSourcedTvGame => {
  if (state.mode !== "crowd-sourced" || state.crowdSourced.kind !== "game") throw new Error("expected a game");
  return state.crowdSourced;
};
const newer = (state: VenueScreenState, by = 1, more: Partial<CrowdSourcedTvGame> = {}): CrowdSourcedTvGame => {
  const game = gameOf(state);
  return { ...game, view: { ...game.view, version: game.view.version + by }, serverNowMs: 9_000, ...more };
};

describe("which channel the TV listens on", () => {
  it("the game's own, only while polling for real", () => {
    const state = screen();
    expect(venueScreenCrowdSourcedChannel(state, { poll: true, debug: false })).toBe(gameOf(state).channel);
    expect(venueScreenCrowdSourcedChannel(state, { poll: true, debug: true })).toBeNull();
    expect(venueScreenCrowdSourcedChannel(state, { poll: false, debug: false })).toBeNull();
    expect(venueScreenCrowdSourcedChannel(idle, { poll: true, debug: false })).toBeNull();
    const night = applyVenueScreenDebugMode(idle, "crowd-sourced-night", 1_000);
    expect(venueScreenCrowdSourcedChannel(night, { poll: true, debug: false })).toBeNull();
  });
});

describe("a message", () => {
  it("a newer copy of the game on screen replaces it; its clock counts from the message", () => {
    const state = screen();
    const next = applyVenueScreenCrowdSourcedMessage(state, newer(state));
    expect(gameOf(next).view.version).toBe(gameOf(state).view.version + 1);
    expect(next.updatedAt).toBe(9_000);
  });

  it("never an older or equal copy, another game, a night screen or something that isn't a message", () => {
    const state = screen();
    expect(applyVenueScreenCrowdSourcedMessage(state, newer(state, 0))).toBe(state);
    expect(applyVenueScreenCrowdSourcedMessage(state, newer(state, -1))).toBe(state);
    expect(applyVenueScreenCrowdSourcedMessage(state, newer(state, 1, { gameId: "another" }))).toBe(state);
    expect(applyVenueScreenCrowdSourcedMessage(idle, newer(state))).toBe(idle);
    for (const junk of [null, "x", {}, { kind: "game", gameId: "debug-crowd-sourced" }, { ...newer(state), view: null }]) {
      expect(applyVenueScreenCrowdSourcedMessage(state, junk)).toBe(state);
    }
  });

  it("asks the TV to look again when the game left it or a lobby closed", () => {
    const state = screen();
    expect(crowdSourcedTvMessageAsksAgain({ kind: "off", gameId: "debug-crowd-sourced" })).toBe(true);
    const closed = newer(state);
    expect(crowdSourcedTvMessageAsksAgain({ ...closed, view: { ...closed.view, phase: "abandoned" } })).toBe(true);
    expect(crowdSourcedTvMessageAsksAgain(closed)).toBe(false);
    expect(crowdSourcedTvMessageAsksAgain(null)).toBe(false);
    expect(readCrowdSourcedTvMessage({ kind: "off" })).toBeNull();
  });
});

describe("a poll", () => {
  it("never takes back what a message already showed; anything else it brings wins", () => {
    const state = screen();
    const ahead = applyVenueScreenCrowdSourcedMessage(state, newer(state, 2));
    const poll = { ...state, updatedAt: 20_000 };
    const kept = mergeCrowdSourcedPoll(ahead, poll);
    expect(gameOf(kept).view.version).toBe(gameOf(ahead).view.version);
    expect(kept.updatedAt).toBe(ahead.updatedAt);
    const caughtUp = { ...state, crowdSourced: newer(state, 3), updatedAt: 20_000 } as VenueScreenState;
    expect(mergeCrowdSourcedPoll(ahead, caughtUp)).toBe(caughtUp);
    const other = { ...state, crowdSourced: newer(state, -5, { gameId: "another" }) } as VenueScreenState;
    expect(mergeCrowdSourcedPoll(ahead, other)).toBe(other);
    expect(mergeCrowdSourcedPoll(ahead, idle)).toBe(idle);
  });
});
