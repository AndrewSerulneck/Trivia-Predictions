// Snatchphrase on the venue TV (docs/snatchphrase-plan.md Phase 4.1). Pure, so the TV keeps its copy of a room by the
// same rules as the phone (lib/snatchphraseLive.ts): replies and broadcasts can arrive late, twice or out of order, and
// a letter shown is never taken back.

import { applySnatchphraseEvent, mergeSnatchphraseState, type SnatchphraseEvent } from "@/lib/snatchphraseLive";
import type { VenueScreenState } from "@/lib/venueScreen";

/** A poll's answer taken into what the TV shows. Only a Snatchphrase screen following the same room is merged. */
export const mergeVenueScreenPoll = (prev: VenueScreenState, next: VenueScreenState): VenueScreenState => {
  if (prev.mode !== "snatchphrase" || next.mode !== "snatchphrase") return next;
  if (prev.snatchphrase.realtimeChannel !== next.snatchphrase.realtimeChannel) return next;
  const snatchphrase = mergeSnatchphraseState(prev.snatchphrase, next.snatchphrase);
  return snatchphrase === next.snatchphrase ? next : { ...next, snatchphrase };
};

/** A broadcast on the room's channel taken into what the TV shows. Anything else on screen is left alone. */
export const applyVenueScreenSnatchphraseEvent = (
  state: VenueScreenState,
  event: SnatchphraseEvent,
  payload: unknown,
): VenueScreenState => {
  if (state.mode !== "snatchphrase") return state;
  const snatchphrase = applySnatchphraseEvent(state.snatchphrase, event, payload);
  return !snatchphrase || snatchphrase === state.snatchphrase ? state : { ...state, snatchphrase };
};

/** The channel the TV listens on, or null when it shouldn't listen (not Snatchphrase, a `?mode=` fixture, Try demo). */
export const venueScreenSnatchphraseChannel = (
  state: VenueScreenState,
  options: { poll: boolean; debug: boolean },
): string | null =>
  state.mode === "snatchphrase" && options.poll && !options.debug ? state.snatchphrase.realtimeChannel : null;
