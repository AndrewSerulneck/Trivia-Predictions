// The big moments of a game, said over the middle of the phone (docs/crowd-sourced-phone-clarity-plan.md Phases 5 and 6).
// Pure: which one is on now, from what this phone was sent. The words are `wordsFor`'s, so the banner, the line under it
// and a screen reader never say different things. How they move is `withCallout`'s business, in the game's fx/plays.ts.
import type { TeamId } from "@/lib/crowdSourced/types";
import { leaning, wordsFor, type GameNow } from "@/lib/crowdSourced/words";

export type CalloutTone = TeamId | "accent" | "miss";

export interface Callout {
  /** One moment, one key: it slams in once for each. */
  key: string;
  title: string;
  body: string;
  /** The team whose moment it is, or neither's. */
  tone: CalloutTone;
  /**
   * `banner`: slams in and stays while the phase lasts. `panel`: the status row itself, in the team's colour, for as long
   * as the phase lasts. `pop`: slams in, then shrinks into the status row; a phone that hears of it late never shows it.
   */
  form: "banner" | "panel" | "pop";
  /** A `pop`'s whole life. At most `POP_TYPING_MS` for a player who can type. */
  popMs?: number;
  /** Lamps to show in it, because it covers the ones on the strip. */
  misses?: number;
}

export const POP_TYPING_MS = 1_200;

/** The Steal, from the miss that hands it over to its result. */
const stealCallout = (game: GameNow): Callout | null => {
  const { view, me } = game;
  const thief = leaning(view);
  const words = thief && wordsFor(game);
  if (!thief || !words || !view.board) return null;
  const said = { key: view.moment, title: words.headline, body: words.sub };
  if (view.phase === "turn_result") return { ...said, tone: thief, form: "banner", misses: view.board.misses };
  if (view.phase === "swing_result") return { ...said, tone: view.board.paid?.team ?? thief, form: "banner" };
  // While they answer and while it's checked. The team stealing has a box to look at instead.
  return me?.team === thief ? null : { ...said, tone: thief, form: "panel" };
};

export const calloutFor = (game: GameNow): Callout | null => stealCallout(game);
