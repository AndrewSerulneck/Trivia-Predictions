// Which game screens carry the corner QR, and where (docs/tv-live-game-polish-plan.md G2–G4): every one that hasn't a
// code of its own, exactly one each. The carousel's slides decide for themselves (`carouselShowsCornerQr`).

import type { VenueScreenState } from "@/lib/venueScreen";
import { tvRunItBack } from "@/lib/venueScreenCrowdSourcedFinale";
import { tvShot } from "@/lib/venueScreenCrowdSourcedRound";

/** `crowd-round`: Crowd Sourced's round, whose right-hand team fills the corner. */
export type TvCornerQrPlace = "corner" | "crowd-round";

/** Null for the idle carousel, the screens with their own QR, and Squares and Bracket (off until fire-tv R2b). */
export const venueScreenCornerQr = (state: VenueScreenState, nowMs: number): TvCornerQrPlace | null => {
  if (state.mode === "live-trivia" || state.mode === "category-blitz" || state.mode === "snatchphrase") return "corner";
  if (state.mode !== "crowd-sourced") return null;
  const tv = state.crowdSourced;
  if (tv.kind === "night") return "corner";
  const { view } = tv;
  // The lobby and "Run it back?" show the code that joins a game.
  if (view.phase === "lobby" || tvRunItBack(view, state.updatedAt, nowMs, tv.serverNowMs)) return null;
  return tvShot(view) ? "crowd-round" : "corner";
};
