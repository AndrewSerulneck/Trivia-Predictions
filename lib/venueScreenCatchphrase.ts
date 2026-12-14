// Catchphrase on the venue TV (docs/catchphrase-plan.md Phase 4.1). Pure, so the TV keeps its copy of a room by the
// same rules as the phone (lib/catchphraseLive.ts): replies and broadcasts can arrive late, twice or out of order, and
// a letter shown is never taken back.

import { applyCatchphraseEvent, mergeCatchphraseState, type CatchphraseEvent } from "@/lib/catchphraseLive";
import type { VenueScreenState } from "@/lib/venueScreen";

/** A poll's answer taken into what the TV shows. Only a Catchphrase screen following the same room is merged. */
export const mergeVenueScreenPoll = (prev: VenueScreenState, next: VenueScreenState): VenueScreenState => {
  if (prev.mode !== "catchphrase" || next.mode !== "catchphrase") return next;
  if (prev.catchphrase.realtimeChannel !== next.catchphrase.realtimeChannel) return next;
  const catchphrase = mergeCatchphraseState(prev.catchphrase, next.catchphrase);
  return catchphrase === next.catchphrase ? next : { ...next, catchphrase };
};

/** A broadcast on the room's channel taken into what the TV shows. Anything else on screen is left alone. */
export const applyVenueScreenCatchphraseEvent = (
  state: VenueScreenState,
  event: CatchphraseEvent,
  payload: unknown,
): VenueScreenState => {
  if (state.mode !== "catchphrase") return state;
  const catchphrase = applyCatchphraseEvent(state.catchphrase, event, payload);
  return !catchphrase || catchphrase === state.catchphrase ? state : { ...state, catchphrase };
};

/** The channel the TV listens on, or null when it shouldn't listen (not Catchphrase, a `?mode=` fixture, Try demo). */
export const venueScreenCatchphraseChannel = (
  state: VenueScreenState,
  options: { poll: boolean; debug: boolean },
): string | null =>
  state.mode === "catchphrase" && options.poll && !options.debug ? state.catchphrase.realtimeChannel : null;
