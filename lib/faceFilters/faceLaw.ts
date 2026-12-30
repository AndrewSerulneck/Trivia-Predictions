import { stateCodeOf, type VenueState } from "@/lib/alcoholRules";

/**
 * States where the filters that find a face are off. Empty: Andrew kept them on everywhere, Illinois included (Q2,
 * 2026-12-30). To turn a state off, add its code, such as "IL"; a venue whose state isn't known is then off too.
 */
export const FACE_LAW_STATES: readonly string[] = [];

export const isFaceTrackingFineIn = (state: VenueState, off: readonly string[] = FACE_LAW_STATES): boolean => {
  if (off.length === 0) return true;
  const code = stateCodeOf(state);
  return code !== null && !off.includes(code);
};
