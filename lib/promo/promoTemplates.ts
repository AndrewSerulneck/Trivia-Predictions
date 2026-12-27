import { SNATCHPHRASE_NAME, isSnatchphraseEnabled } from "@/lib/snatchphraseShared";
import { isContinuousDefaultEnabled } from "@/lib/categoryBlitzShared";
import type { PostRow } from "@/lib/promo/posts/postTypes";
import { venueHomeCardState } from "@/lib/seasonalGames";
import {
  BRACKET_GAME_NAME,
  SQUARES_EVENT_NAME,
  SQUARES_GAME_NAME,
  VENUE_GAME_CARD_BY_KEY,
  type VenueGameKey,
} from "@/lib/venueGameCards";
import type { ChallengeGameType, OwnerScheduleGameType } from "@/types";

// Every game a bar can post about on Share to social (docs/instagram-growth-plan.md Phases B3–B4; prizes ride on their game's post,
// docs/partner-social-promo-plan.md D13). One entry per game, never one per prize. A game is a registry entry, not a branch: the
// post styles (lib/promo/posts/styles/) and the sheet never name one. Its look is its entry in lib/promo/posts/postThemes.ts.
//
// Adding a Venue Home game = one entry here and one there. tests/promo-coverage-contract.test.ts fails until every Venue Home game,
// every supportedOwnerScheduleGameTypes() entry and every REWARD_DEFINITIONS game has one.

export type PromoGameId =
  | "live_trivia"
  | "category_blitz"
  | "pickem"
  | "nfl_pickem"
  | "squares"
  | "bracket"
  | "crowd_sourced"
  | "snatchphrase"
  | "speed_trivia"
  | "prop_bingo"
  | "fantasy";

export type PromoTemplate = {
  game: PromoGameId;
  /** The game's on-screen name: "Live Trivia". */
  name: string;
  /** Where the name breaks when it takes two lines. */
  titleLines: readonly [string] | readonly [string, string];
  /** The same game on Venue Home. */
  venueKey: VenueGameKey;
  /**
   * Its line in "What's on" when it has no schedule. Null: only a scheduled game is listed (and a seasonal one, which has no day
   * to give, never is).
   */
  listed: Omit<PostRow, "name"> | null;
  /** The schedule engine this game is scheduled through, or null when partners don't schedule it. */
  scheduleGameType: OwnerScheduleGameType | null;
  /** The prize definitions' `gameType`s whose prizes can be shown on this design. */
  prizeGameTypes: readonly ChallengeGameType[];
  /**
   * The "when" line for a game partners don't schedule ("Make your picks every week"), and for a
   * schedulable game that runs without a schedule (Category Blitz, "Play any time"). Null = a schedule
   * is required to promote it.
   */
  standingWhen: string | null;
  /**
   * When the standing line is offered: "always" (an everyday game), "with-prize" (seasonal: only while
   * the venue offers a prize for it), or a check (Category Blitz: only while continuous play is on).
   */
  standingOffer: "always" | "with-prize" | ((nowMs: number) => boolean);
  /** Caption hashtags, without "#". */
  hashtags: readonly string[];
  /** File-name slug: "hightop-live-trivia-post.jpg". */
  fileSlug: string;
};

const ANY_TIME = { day: "Daily", time: "Any time" } as const;
const WEEKLY = { day: "Weekly", time: null } as const;

/** A game that is always open: no schedule, no prizes, its name as Venue Home writes it. */
const alwaysOpen = (
  game: PromoGameId,
  venueKey: VenueGameKey,
  titleLines: PromoTemplate["titleLines"],
  standingWhen: string,
  listed: PromoTemplate["listed"],
  hashtags: readonly string[],
): PromoTemplate => ({
  game,
  venueKey,
  name: VENUE_GAME_CARD_BY_KEY[venueKey].title,
  titleLines,
  listed,
  scheduleGameType: null,
  prizeGameTypes: [],
  standingWhen,
  standingOffer: (nowMs) => venueHomeCardState(venueKey, new Date(nowMs)) === "open",
  hashtags,
  fileSlug: game.replace("_", "-"),
});

export const PROMO_TEMPLATES: readonly PromoTemplate[] = [
  {
    game: "live_trivia",
    name: "Live Trivia",
    titleLines: ["LIVE", "TRIVIA"],
    venueKey: "live_trivia",
    listed: null,
    scheduleGameType: "live_trivia",
    prizeGameTypes: ["live-trivia"],
    standingWhen: null,
    standingOffer: "with-prize",
    hashtags: ["trivianight", "bartrivia", "livetrivia"],
    fileSlug: "live-trivia",
  },
  {
    game: "category_blitz",
    name: "Category Blitz",
    titleLines: ["CATEGORY", "BLITZ"],
    venueKey: "category-blitz",
    listed: ANY_TIME,
    scheduleGameType: "category_blitz",
    prizeGameTypes: [],
    standingWhen: "Play any time",
    standingOffer: isContinuousDefaultEnabled,
    hashtags: ["categoryblitz", "bargames", "gamenight"],
    fileSlug: "category-blitz",
  },
  {
    game: "pickem",
    name: "Pick 'Em",
    titleLines: ["PICK 'EM"],
    venueKey: "pickem",
    listed: WEEKLY,
    scheduleGameType: null,
    prizeGameTypes: ["pickem"],
    standingWhen: "Make your picks every week",
    standingOffer: "always",
    hashtags: ["pickem", "sportsbar", "gameday"],
    fileSlug: "pickem",
  },
  {
    game: "nfl_pickem",
    name: "NFL Pick 'Em",
    titleLines: ["NFL", "PICK 'EM"],
    venueKey: "nfl-pickem",
    listed: WEEKLY,
    scheduleGameType: null,
    prizeGameTypes: ["nfl-pickem"],
    standingWhen: "Make your picks every week",
    standingOffer: "always",
    hashtags: ["nflpickem", "nfl", "sportsbar"],
    fileSlug: "nfl-pickem",
  },
  {
    game: "squares",
    name: SQUARES_GAME_NAME,
    titleLines: [SQUARES_EVENT_NAME.toUpperCase(), "SQUARES"],
    venueKey: "squares",
    listed: null,
    scheduleGameType: null,
    prizeGameTypes: ["squares"],
    standingWhen: "Claim your square",
    standingOffer: "with-prize",
    hashtags: ["superbowlsquares", "superbowl", "sportsbar"],
    fileSlug: "squares",
  },
  {
    game: "bracket",
    name: BRACKET_GAME_NAME,
    // BRACKET_GAME_NAME ("March Madness") on two lines, so it stays big.
    titleLines: ["MARCH", "MADNESS"],
    venueKey: "bracket",
    listed: null,
    scheduleGameType: null,
    prizeGameTypes: ["bracket"],
    standingWhen: "Fill out your bracket",
    standingOffer: "with-prize",
    hashtags: ["marchmadness", "bracket", "sportsbar"],
    fileSlug: "bracket",
  },
  {
    // Only a scheduled game night is promoted (docs/crowd-sourced-plan.md Phase 14): no standing line, and nothing is
    // offered while game nights are off.
    game: "crowd_sourced",
    name: "Crowd Sourced",
    titleLines: ["CROWD", "SOURCED"],
    venueKey: "crowd-sourced",
    listed: null,
    scheduleGameType: "crowd_sourced",
    prizeGameTypes: ["crowd-sourced"],
    standingWhen: null,
    standingOffer: "with-prize",
    hashtags: ["crowdsourced", "bargames", "gamenight"],
    fileSlug: "crowd-sourced",
  },
  {
    // No schedule: it runs whenever someone plays, so it is offered whenever the game is on (docs/snatchphrase-plan.md D14).
    game: "snatchphrase",
    name: SNATCHPHRASE_NAME,
    titleLines: [SNATCHPHRASE_NAME.toUpperCase()],
    venueKey: "snatchphrase",
    listed: ANY_TIME,
    scheduleGameType: null,
    prizeGameTypes: ["snatchphrase"],
    standingWhen: "Play any time",
    standingOffer: isSnatchphraseEnabled,
    hashtags: ["snatchphrase", "bargames", "gamenight"],
    fileSlug: "snatchphrase",
  },
  // Always open, never scheduled, no prizes of their own. Offered while the game is open on Venue Home.
  alwaysOpen("speed_trivia", "speed-trivia", ["SPEED", "TRIVIA"], "Play any time", ANY_TIME, ["speedtrivia", "bartrivia", "gamenight"]),
  alwaysOpen("prop_bingo", "bingo", ["PROP", "BINGO"], "Play along with live games", WEEKLY, ["propbingo", "sportsbar", "gameday"]),
  alwaysOpen("fantasy", "fantasy", ["FANTASY", "SPORTS"], "Pick your players before the game", WEEKLY, ["fantasysports", "sportsbar", "gameday"]),
];

export const promoTemplateFor = (game: PromoGameId): PromoTemplate => {
  const template = PROMO_TEMPLATES.find((entry) => entry.game === game);
  if (!template) throw new Error(`No Share to social design for ${game}.`);
  return template;
};

/** The design that shows prizes for this prize `gameType`, or null (no design shows them). */
export const promoGameForPrizeGameType = (gameType: ChallengeGameType): PromoGameId | null =>
  PROMO_TEMPLATES.find((entry) => entry.prizeGameTypes.includes(gameType))?.game ?? null;

/** The design for a scheduled game. */
export const promoGameForSchedule = (gameType: OwnerScheduleGameType): PromoGameId | null =>
  PROMO_TEMPLATES.find((entry) => entry.scheduleGameType === gameType)?.game ?? null;
