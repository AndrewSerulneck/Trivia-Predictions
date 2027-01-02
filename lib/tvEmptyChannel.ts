// A channel with nothing on says so and stays itself (docs/tv-live-game-polish-plan.md Phase 7, G6–G8). Pure: which
// channel, and its one line. `selectVenueScreenState` decides when; `TvCarousel` draws it.

import type { TvView } from "@/lib/tvView";

/**
 * On the idle state, never a mode of its own: a TV runs the same page for days, and an older page that meets an unknown
 * mode goes blank, where an extra field leaves it on its idle screen.
 */
export type TvEmptyChannel = {
  view: Exclude<TvView, "auto">;
  /** Leaderboard only: one or two players have points, and it takes three. */
  fewPlayers?: true;
};

/**
 * The slides whose reads worked and found nothing. Only these may say so: a slide left out is unknown (a failed read,
 * or one that didn't happen), and its channel falls back to Auto. Never part of an answer to a TV.
 */
export type TvNothingFound = {
  pickEm?: true;
  allTimeLeaderboard?: "none" | "few-players";
  prizes?: true;
};

const LINES: Record<TvEmptyChannel["view"], string> = {
  "live-trivia": "No Live Trivia game scheduled.",
  pickem: "No games to pick right now.",
  leaderboard: "No scores yet.",
  prizes: "No prizes right now.",
  // Empty only where the game is switched off: anywhere else they show how to start one.
  "crowd-sourced": "Not available here.",
  "category-blitz": "Not available here.",
  snatchphrase: "Not available here.",
};

export const tvEmptyChannelLine = ({ view, fewPlayers }: TvEmptyChannel): string =>
  view === "leaderboard" && fewPlayers ? "Not enough players yet." : LINES[view];

/** The picked channel with nothing on, or null when that isn't known for sure. */
export const tvEmptySlideChannel = (view: TvView, nothing: TvNothingFound | undefined): TvEmptyChannel | null => {
  if (view === "pickem") return nothing?.pickEm ? { view } : null;
  if (view === "prizes") return nothing?.prizes ? { view } : null;
  if (view !== "leaderboard" || !nothing?.allTimeLeaderboard) return null;
  return nothing.allTimeLeaderboard === "few-players" ? { view, fewPlayers: true } : { view };
};
