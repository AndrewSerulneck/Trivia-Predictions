// Crowd Sourced on the venue TV, live (docs/crowd-sourced-tv-display-plan.md Phase 3, D3). Pure. The TV listens to the
// game it shows on that game's private channel; polls and messages can arrive late, twice or out of order, so the TV
// keeps whichever copy of the game is newest by `view.version`, and never follows a message about another game.

import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import type { VenueScreenState } from "@/lib/venueScreen";

type CrowdSourcedScreen = Extract<VenueScreenState, { mode: "crowd-sourced" }>;

export type CrowdSourcedTvMessage = CrowdSourcedTvGame | { kind: "off"; gameId: string };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** A message from a TV channel, or null when it isn't one. */
export const readCrowdSourcedTvMessage = (payload: unknown): CrowdSourcedTvMessage | null => {
  if (!isObject(payload) || typeof payload.gameId !== "string") return null;
  if (payload.kind === "off") return { kind: "off", gameId: payload.gameId };
  if (payload.kind !== "game") return null;
  const { view, people, channel, serverNowMs, joinCode } = payload;
  if (!isObject(view) || typeof view.version !== "number" || typeof view.phase !== "string") return null;
  if (!isObject(people) || typeof channel !== "string" || typeof serverNowMs !== "number") return null;
  if (joinCode !== null && typeof joinCode !== "string") return null;
  return payload as unknown as CrowdSourcedTvGame;
};

const showing = (state: VenueScreenState): (CrowdSourcedScreen & { crowdSourced: CrowdSourcedTvGame }) | null =>
  state.mode === "crowd-sourced" && state.crowdSourced.kind === "game"
    ? (state as CrowdSourcedScreen & { crowdSourced: CrowdSourcedTvGame })
    : null;

/** The channel the TV listens on, or null: nothing to follow, a `?mode=` fixture, or the Try demo (nothing polls). */
export const venueScreenCrowdSourcedChannel = (state: VenueScreenState, options: { poll: boolean; debug: boolean }): string | null => {
  const screen = showing(state);
  return screen && options.poll && !options.debug ? screen.crowdSourced.channel : null;
};

/**
 * A message taken into what the TV shows: a newer copy of the game on screen replaces it, and its clock counts from the
 * message's own server time (as from a poll's). Anything else is left alone.
 */
export const applyVenueScreenCrowdSourcedMessage = (state: VenueScreenState, payload: unknown): VenueScreenState => {
  const screen = showing(state);
  const message = readCrowdSourcedTvMessage(payload);
  if (!screen || message?.kind !== "game" || message.gameId !== screen.crowdSourced.gameId) return state;
  if (message.view.version <= screen.crowdSourced.view.version) return state;
  return { ...screen, crowdSourced: message, updatedAt: message.serverNowMs };
};

/**
 * Whether a message means the screen may be on the wrong thing now: the game left the TV, or a lobby closed without
 * starting. The TV asks again at once instead of waiting for its safety poll. The poll decides what comes next.
 */
export const crowdSourcedTvMessageAsksAgain = (payload: unknown): boolean => {
  const message = readCrowdSourcedTvMessage(payload);
  return message?.kind === "off" || (message?.kind === "game" && message.view.phase === "abandoned");
};

/** A poll taken into what the TV shows: an older copy of the same game never replaces a newer one a message brought. */
export const mergeCrowdSourcedPoll = (prev: VenueScreenState, next: VenueScreenState): VenueScreenState => {
  const before = showing(prev);
  const after = showing(next);
  if (!before || !after || before.crowdSourced.gameId !== after.crowdSourced.gameId) return next;
  if (after.crowdSourced.view.version >= before.crowdSourced.view.version) return next;
  return { ...after, crowdSourced: before.crowdSourced, updatedAt: before.updatedAt };
};
