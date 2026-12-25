// Games where several groups can each play their own game at one bar, and which group's game a TV shows
// (docs/tv-channels-plan.md C5, C6). Pure and shared. The TV's list and Left / Right read only `TvGroupGames`, never a
// particular game, so a new team game joins with an entry here, its list in `getVenueScreenState`, and its own screen.
import type { TvView } from "@/lib/tvView";

/** A new team game adds its channel here. */
export const TV_GROUP_GAME_VIEWS = ["crowd-sourced"] as const satisfies readonly TvView[];

export type TvGroupGameView = (typeof TV_GROUP_GAME_VIEWS)[number];

export const isTvGroupGameView = (view: TvView): view is TvGroupGameView =>
  (TV_GROUP_GAME_VIEWS as readonly TvView[]).includes(view);

export interface TvGroupGame {
  id: string;
  /** Names to tell the groups apart by: two games can have the same team names. */
  teams: { name: string; players: string[] }[];
  status: "lobby" | "playing";
}

/** Only on a group game's channel. */
export interface TvGroupGames {
  /** Oldest first, at most 8. A finished game is not in it, even while its result is on screen. */
  games: TvGroupGame[];
  /** The game on screen. */
  shownId: string | null;
  /**
   * The pick the server still honours, for the TV to save as it is (C14): the game on screen, which becomes the group's
   * rematch once that shows. Null: no pick, or it is over, so the game that came first shows.
   */
  pickedId: string | null;
}

export const NO_GROUP_GAMES: TvGroupGames = { games: [], shownId: null, pickedId: null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** `?game=` → a game's id; anything else is no pick. */
export const parseTvGameId = (value: unknown): string | null => {
  const id = String(value ?? "").trim().toLowerCase();
  return UUID.test(id) ? id : null;
};
