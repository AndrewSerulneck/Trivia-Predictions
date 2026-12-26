import { PROMO_TEMPLATES, type PromoTemplate } from "@/lib/promo/promoTemplates";
import type { PostGameId, PostRow } from "@/lib/promo/posts/postTypes";
import { VENUE_GAME_CARD_BY_KEY, type VenueGameKey } from "@/lib/venueGameCards";

// Every game a bar can post about (docs/instagram-growth-plan.md Phase B3): Share to social's games, plus the three it never had.
// A game's name, title and "when" come from its Share to social entry; a game without one says them here. Once B4 retires the
// old designs the two lists can become one.

export type PostGame = Pick<PromoTemplate, "name" | "titleLines"> & {
  game: PostGameId;
  /** The same game on Venue Home. */
  venueKey: VenueGameKey;
  /** The "when" line without a schedule. Null: only a scheduled game is posted about. */
  standingWhen: string | null;
  /** Its line in "What's on" when it has no schedule. A seasonal game (Squares, the Bracket) has no day to give, so it isn't listed. */
  listed: Omit<PostRow, "name"> | null;
};

const ANY_TIME = { day: "Daily", time: "Any time" } as const;
const WEEKLY = { day: "Weekly", time: null } as const;

/** What a Share to social game needs besides its entry there. A Record: a new one doesn't compile until it is here. */
const SHARED: Record<PromoTemplate["game"], Pick<PostGame, "venueKey" | "listed">> = {
  live_trivia: { venueKey: "live_trivia", listed: null },
  category_blitz: { venueKey: "category-blitz", listed: ANY_TIME },
  pickem: { venueKey: "pickem", listed: WEEKLY },
  nfl_pickem: { venueKey: "nfl-pickem", listed: WEEKLY },
  squares: { venueKey: "squares", listed: null },
  bracket: { venueKey: "bracket", listed: null },
  crowd_sourced: { venueKey: "crowd-sourced", listed: null },
  snatchphrase: { venueKey: "snatchphrase", listed: ANY_TIME },
};

const cardName = (key: VenueGameKey): string => VENUE_GAME_CARD_BY_KEY[key].title;

/** Always open, never scheduled, no prizes of their own. */
export const UNSHARED_GAMES: readonly PostGame[] = [
  { game: "speed_trivia", venueKey: "speed-trivia", name: cardName("speed-trivia"), titleLines: ["SPEED", "TRIVIA"], standingWhen: "Play any time", listed: ANY_TIME },
  { game: "prop_bingo", venueKey: "bingo", name: cardName("bingo"), titleLines: ["PROP", "BINGO"], standingWhen: "Play along with live games", listed: WEEKLY },
  { game: "fantasy", venueKey: "fantasy", name: cardName("fantasy"), titleLines: ["FANTASY", "SPORTS"], standingWhen: "Pick your players before the game", listed: WEEKLY },
];

export const POST_GAMES: readonly PostGame[] = [
  ...PROMO_TEMPLATES.map(({ game, name, titleLines, standingWhen }): PostGame => ({ game, name, titleLines, standingWhen, ...SHARED[game] })),
  ...UNSHARED_GAMES,
];

export const postGameFor = (game: PostGameId): PostGame => {
  const found = POST_GAMES.find((entry) => entry.game === game);
  if (!found) throw new Error(`No bar post for ${game}.`);
  return found;
};
