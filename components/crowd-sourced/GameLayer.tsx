"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useVenuePresence } from "@/components/venue/VenuePresenceBoundary";

/**
 * Where all of Crowd Sourced is drawn: on the page itself, edge to edge, never inside the venue game wrapper's boxes. An
 * iPhone cuts a fixed layer to a box that clips around it, and with the keyboard up that cut off the answer box
 * (docs/crowd-sourced-typing-plan.md). Check a change here with `npm run crowd-sourced:iphone`; no DOM measurement shows it.
 *
 * Above the wrapper (z 70), below the page's transitions (6500). The wrapper's "away from the bar" cover is under this
 * layer, so while it is up the game steps aside: still running, its typed words kept, but not seen or tapped.
 *
 * Only for the browser: whatever shows it has already read this phone's storage.
 */
export const GameLayer = ({ children }: { children: ReactNode }) => {
  const { isInteractionBlocked } = useVenuePresence();
  return createPortal(
    <div
      data-crowd-sourced-layer
      inert={isInteractionBlocked}
      className={`fixed inset-0 z-[80] overflow-hidden bg-slate-950 text-[1rem] ${isInteractionBlocked ? "invisible" : ""}`}
    >
      {children}
    </div>,
    document.body,
  );
};
