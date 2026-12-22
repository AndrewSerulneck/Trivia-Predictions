"use client";

// Where Venue Home's pop-up ad stands, for the player survey that waits its turn behind it
// (docs/player-survey-invite-plan.md "Right after an ad"). PopupAds reports here; it never asks, so nothing here can change
// when, whether or how often an ad shows. The one exception is `isSurveyInviteOpen`: no ad opens over the survey.
import { isPopupBlocking, isPopupVisible, subscribePopupBlockingChange } from "@/components/ui/popupBlocking";

/** `waiting`: an ad may still come. `open`: one is on screen, sliding away included. `clear`: none is, and none is on its way. */
export type VenueHomeAdPhase = "waiting" | "open" | "clear";

let settledPath: string | null = null;
let inviteOpen = false;
const listeners = new Set<() => void>();

const setSettledPath = (path: string | null): void => {
  if (settledPath === path) return;
  settledPath = path;
  listeners.forEach((listener) => listener());
};

/** PopupAds: this landing's arrival ad has opened, or won't. */
export const settleVenueHomeAd = (path: string): void => setSettledPath(path);

/** PopupAds: leaving the page. On leaving, never on arriving, so a landing can't read the last one's result. */
export const resetVenueHomeAd = (): void => setSettledPath(null);

export const venueHomeAdPhase = (path: string): VenueHomeAdPhase => {
  if (isPopupVisible()) return "open";
  return settledPath === path && !isPopupBlocking() ? "clear" : "waiting";
};

export const subscribeVenueHomeAd = (listener: () => void): (() => void) => {
  listeners.add(listener);
  const unsubscribe = subscribePopupBlockingChange(listener);
  return () => {
    listeners.delete(listener);
    unsubscribe();
  };
};

export const setSurveyInviteOpen = (open: boolean): void => {
  inviteOpen = open;
};

/** PopupAds: while this is true no ad opens, whatever its trigger. */
export const isSurveyInviteOpen = (): boolean => inviteOpen;
