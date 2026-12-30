import { stateCodeOf, type VenueState } from "@/lib/alcoholRules";

/** States whose law on face scans is unsettled for us (Q2). Take one out only when a lawyer is happy. */
const FACE_LAW_STATES: readonly string[] = ["IL"];

/** A venue whose state isn't known counts as one of those. */
export const isFaceTrackingFineIn = (state: VenueState): boolean => {
  const code = stateCodeOf(state);
  return code !== null && !FACE_LAW_STATES.includes(code);
};
