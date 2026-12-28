import type { BusinessType } from "@/lib/partnerBusinessType";
import type { SnatchphraseLayout } from "@/lib/snatchphraseNormalize";
import type { SnatchphrasePhase } from "@/lib/snatchphraseClock";

export type AdSlot =
  | "header"
  | "inline-content"
  | "sidebar"
  | "mid-content"
  | "leaderboard-sidebar"
  | "footer"
  | "mobile-adhesion"
  | "popup-on-entry"
  | "popup-on-scroll"
  | "venue-leaderboard-rows-1-10"
  | "venue-leaderboard-rows-11-20"
  | "venue-leaderboard-rows-21-30"
  | "venue-leaderboard-rows-31-40"
  | "venue-leaderboard-rows-41-50"
  | "pickem-inline-cards-1-5"
  | "pickem-inline-cards-6-10"
  | "pickem-inline-cards-11-15"
  | "pickem-inline-cards-16-20"
  | "pickem-inline-cards-21-25"
  | "pickem-inline-cards-26-30";

export type AdPageKey =
  | "global"
  | "join"
  | "venue"
  | "trivia"        // kept for backward compat — existing DB records use this key
  | "speed-trivia"
  | "live-trivia"
  | "sports-bingo"
  | "pickem"
  | "fantasy";

export type AdType = "popup" | "banner" | "inline";

export type AdDisplayTrigger = "on-load" | "on-scroll" | "round-end";

export type PredictionStatus = "pending" | "won" | "lost" | "push" | "canceled";

export interface Venue {
  id: string;
  name: string;
  displayName?: string;
  logoText?: string;
  iconEmoji?: string;
  street?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
  county?: string;
  region?: string;
  latitude: number;
  longitude: number;
  radius: number;
  placeId?: string;
  screenEnabled?: boolean;
  screenBrandImageUrl?: string;
  screenBrandPrimary?: string;
  screenBrandSecondary?: string;
  screenSponsorRotationEnabled?: boolean;
  /** What share pictures show (Phase 9e, lib/venueShareDetails.ts). Absent = the defaults. */
  instagramHandle?: string;
  shareShowName?: boolean;
  shareShowAddress?: boolean;
  shareShowInstagram?: boolean;
}

export interface User {
  id: string;
  authId?: string;
  username: string;
  venueId: string;
  points: number;
  createdAt?: string;
}

export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  acceptableAnswers?: string[];
  category?: string;
  difficulty?: string;
  questionPool?: "anytime_blitz" | "live_showdown";
  answerFormat?: "multiple_choice" | "write_in" | "numeric" | "true_false";
  createdAt?: string;
  /** Fully-qualified image URL to display above the question text (e.g. an Unsplash photo URL or Wikimedia map SVG). */
  imageUrl?: string;
  /** Attribution text required by the image source (e.g. "Photo by Jane Doe on Unsplash"). */
  imageCredit?: string;
}

/**
 * A Speed Trivia question as the player GET serves it (D31, Phase 4c.6): options in `questionOptionOrder` order and
 * no correct answer, which only the POST's reply reveals. `order: 1` tells the POST the options were shuffled; the
 * player POST refuses a pick without it (409 "refresh", Phase 4c.8), so the screen drops cached questions lacking it.
 * Never add `correctAnswer` here (`tests/speed-trivia-answer-hidden-contract.test.ts`).
 */
export interface PlayerTriviaQuestion {
  id: string;
  question: string;
  options: string[];
  category?: string;
  difficulty?: string;
  imageUrl?: string;
  imageCredit?: string;
  order: 1;
}

export interface TriviaAnswer {
  id: string;
  userId: string;
  questionId: string;
  answer: number;
  isCorrect: boolean;
  timeElapsed: number;
  answeredAt: string;
}

export interface PredictionOutcome {
  id: string;
  title: string;
  probability: number;
}

export interface Prediction {
  id: string;
  question: string;
  source: "mock" | "polymarket" | "odds-api";
  closesAt: string;
  outcomes: PredictionOutcome[];
  category?: string;
  sport?: string;
  league?: string;
  tags?: string[];
  createdAt?: string;
  volume?: number;
  liquidity?: number;
  isClosed?: boolean;
}

export interface UserPrediction {
  id: string;
  userId: string;
  predictionId: string;
  outcomeId: string;
  outcomeTitle: string;
  points: number;
  status: PredictionStatus;
  marketQuestion?: string;
  marketClosesAt?: string;
  marketSport?: string;
  marketLeague?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface LeaderboardEntry {
  userId: string;
  username: string;
  venueId: string;
  points: number;
  rank: number;
}

export interface Notification {
  id: string;
  userId: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  read: boolean;
  createdAt: string;
  linkUrl?: string;
}

export type ChallengeGameType =
  | "pickem"
  | "fantasy"
  | "speed-trivia"
  | "live-trivia"
  | "trivia"
  | "bingo"
  | "nfl-pickem"
  | "squares"
  | "bracket"
  | "crowd-sourced"
  | "snatchphrase";
export type ChallengeStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "canceled"
  | "expired"
  | "completed";

export interface ChallengeInvite {
  id: string;
  venueId: string;
  gameType: ChallengeGameType;
  senderUserId: string;
  senderUsername: string;
  receiverUserId: string;
  receiverUsername: string;
  challengeTitle: string;
  challengeDetails?: string;
  status: ChallengeStatus;
  weekStart: string;
  expiresAt?: string;
  createdAt: string;
  respondedAt?: string;
}

export type PrizeType = "wine_bottle" | "free_appetizer" | "gift_certificate";

// ── Rewards prize model (Phase 2) ────────────────────────────────────────────
// The new prize shape for Rewards. A reward prize is either a discounted menu
// item or a gift card. Legacy PrizeType above is kept for pre-Rewards campaigns;
// the mapping layer derives these fields from legacy values when prize_kind is null.
// Share to social shows prizes via lib/prizeCardFace.ts, so a new kind/menu item must read well there
// (docs/partner-social-promo-plan.md §4.1).
export type RewardPrizeKind = "menu_item" | "gift_card";
export type RewardMenuItem =
  | "whole_order"
  | "appetizer"
  | "entree"
  | "dessert"
  | "wine_bottle"
  | "other";
export type RewardDiscountKind = "dollar" | "percent";
/**
 * How a dollar-off menu-item prize is taken at a Square register
 * (docs/square-scannable-prizes-plan.md): "discount" = staff apply the ready-made Hightop
 * discount (the default; null means this too), "gift_card" = the coupon becomes a scannable
 * Square gift card for the dollar amount. Rules: lib/pos/prizeDelivery.ts.
 */
export type PrizePosDelivery = "discount" | "gift_card";

export type CampaignRecurringType = "none" | "daily" | "weekly" | "monthly" | "yearly";
export type ChallengeScheduleType = "single_day" | "multi_day" | "recurring" | "one_time";
export type ChallengeImageFitMode = "cover" | "contain";
export type ChallengeMode = "progress" | "leaderboard";

/**
 * How a reward is won. "points_threshold" is the historical (and default)
 * behavior — cross pointsRequiredToWin. "game_winner" awards the top scorer(s)
 * of a finished Live Trivia occurrence regardless of score; those campaigns are
 * resolved by the resolve-live-trivia-winners cron, never by points accrual.
 */
export type ChallengeWinCondition = "points_threshold" | "game_winner" | "ranked_places";
/**
 * One place's prize on a "ranked_places" reward (1st / 2nd / 3rd over a week — see
 * docs/live-trivia-weekly-places-reward-plan.md). Each place carries a full prize of its own.
 * Stored snake_case in `challenge_campaigns.place_prizes`; parsed by normalizePlacePrizes
 * (lib/rankedPlaceRewards.ts), the one home of that shape.
 */
export type RewardPlacePrize = {
  /** 1, 2 or 3. */
  place: number;
  prizeKind: RewardPrizeKind;
  /** Gift-card prizes: the dollar amount. */
  prizeGiftCertificateAmount: number | null;
  prizeMenuItem: RewardMenuItem | null;
  prizeMenuItemName: string | null;
  prizeDiscountKind: RewardDiscountKind | null;
  prizeDiscountValue: number | null;
  prizePosValueCents: number | null;
  prizePosDelivery: PrizePosDelivery | null;
};
/** The regular Pick 'Em sports a Pick 'Em Prize can cover (never the NFL — it has its own Prize). */
export type PickEmPrizeSportSlug = "nba" | "mlb" | "nhl" | "soccer" | "ncaaf" | "mma" | "tennis";
/**
 * Which games a Pick 'Em Prize counts. A sport means every league in it, including ones added
 * later; a league is a provider sport key ("soccer_epl"). At least one of the two is non-empty.
 */
export type PickEmPrizeScope = { sports: PickEmPrizeSportSlug[]; leagues: string[] };
/** When a Pick 'Em Prize runs, in the venue's time zone. Dates are YYYY-MM-DD, inclusive. */
export type PickEmPrizeWindow =
  | { kind: "day"; date: string }
  | { kind: "weekday"; weekday: "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat" }
  | { kind: "week" }
  | { kind: "range"; from: string; to: string };
/**
 * One "X out of N" tier: `correct` right (of the prize's N) wins this prize. `place` is the tier
 * number, 1 = the lowest; the prize fields are stored in the same shape as `place_prizes`.
 */
export type PickEmPrizeTier = RewardPlacePrize & {
  correct: number;
  /** Prizes of this tier available per period. */
  quantity: number;
};
/**
 * One scheduled game a game-winner reward is pinned to. The `{scheduleId,
 * weekday}` PAIR is the identity — two schedules on the same weekday (a 6pm and
 * a 9pm Tuesday game) stay independently selectable. Stored on
 * `challenge_campaigns.game_winner_slots`; parsed/validated by
 * lib/rewardGameSlots.ts.
 */
export type ChallengeGameWinnerSlot = { scheduleId: string; weekday: string };
/**
 * NFL Pick 'Em reward week scope. Stored on `challenge_campaigns.nfl_week_scope`;
 * NULL means "not an NFL Pick 'Em reward" — only `reward_definition_id =
 * 'nfl_pickem_challenge'` campaigns ever read it. "weekly" repeats every NFL week
 * the reward is active (one contest + one winner per week). "season" is a single
 * cumulative contest from `fromWeek` (the current/next week at creation time)
 * through the season's last week. See lib/nflPickEmRewardWeeks.ts (Phase 3).
 */
export type NFLWeekScope =
  | { kind: "weekly"; season: number }
  | { kind: "season"; season: number; fromWeek: number }
  | { kind: "single_week"; season: number; week: number };
export type ChallengeLeaderboardTiebreaker = "first_to_score" | "latest_activity";
export interface ChallengeLeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  points: number;
  updatedAt: string;
}
export interface ChallengeLeaderboardViewer {
  rank: number | null;
  userId: string;
  username?: string | null;
  points: number;
  inTop: boolean;
}

/**
 * A reward's guest-facing description — when, how often, what to do, what you
 * win — composed at READ time by describeReward (lib/rewardDescription.ts) and
 * attached server-side by attachRewardDescriptions (lib/rewards.ts).
 */
export type RewardDescription = {
  /** Line 1 — what to do + what you win. Shown on the card, the modal and the Confirm screen. */
  summary: string;
  /** When / how often. Modal + Confirm screen. Null for a legacy campaign. */
  when: string | null;
  /** Fine print (ties, minimums, how many win). Modal + Confirm screen. Null for a legacy campaign. */
  fineprint: string | null;
  /** True when `summary` is the campaign's own hand-written `rules` (no reward definition). */
  isCustom: boolean;
};

export interface ChallengeCampaign {
  id: string;
  createdAt: string;
  name: string;
  imageUrl?: string;
  imageScale?: number;
  imageFocusX?: number;
  imageFocusY?: number;
  imageFit?: ChallengeImageFitMode;
  rules: string;
  venueIds: string[];
  scheduleType: ChallengeScheduleType;
  activeDays: string[];
  startDate?: string;
  startTime?: string;
  endDay?: string;
  endTime?: string;
  endDate?: string;
  gameTypes: ChallengeGameType[];
  challengeMode: ChallengeMode;
  leaderboardDisplayLimit: number;
  leaderboardTiebreaker: ChallengeLeaderboardTiebreaker;
  leaderboard?: {
    topEntries: ChallengeLeaderboardEntry[];
    viewer: ChallengeLeaderboardViewer | null;
    isBetweenCycles?: boolean;
    nextCycleStart?: string;
  };
  pointMultiplier: number;
  pointsRequiredToWin: number;
  recurringType: CampaignRecurringType;
  displayOrder?: number | null;
  winnerUserId?: string | null;
  winnerUsername?: string | null;
  prizeClaimedAt?: string | null;
  prizeType?: PrizeType | null;
  prizeGiftCertificateAmount?: number | null;
  // ── Rewards (Phase 2) ──
  /**
   * How this reward is won. "points_threshold" (default) resolves via points
   * accrual against pointsRequiredToWin; "game_winner" is awarded to the top
   * scorer(s) of a finished Live Trivia occurrence by the resolver cron and
   * ignores pointsRequiredToWin entirely. "ranked_places" pays 1st/2nd/3rd over a
   * week, each its own prize (placePrizes), settled once by the weekly resolver.
   */
  winCondition: ChallengeWinCondition;
  /** "ranked_places" rewards only: one prize per place, ordered 1st first. Null otherwise. */
  placePrizes?: RewardPlacePrize[] | null;
  /**
   * Competitive rewards ("game_winner", "ranked_places"): pay out only if at least this many
   * players took part. Null = no minimum.
   */
  minPlayers?: number | null;
  /** Winners awarded per cycle (one-time rewards: total). Defaults to 1. */
  winnerQuota: number;
  /**
   * Game-winner rewards only: the scheduled games this reward is pinned to.
   * **null means "award at every game"** — the legacy behavior every reward
   * created before the game picker still carries. See lib/rewardGameSlots.ts.
   */
  gameWinnerSlots?: ChallengeGameWinnerSlot[] | null;
  /**
   * NFL Pick 'Em reward week scope. Null for every non-NFL reward. See
   * `NFLWeekScope` for shape; only ever set on `nfl_pickem_challenge` campaigns.
   */
  nflWeekScope?: NFLWeekScope | null;
  /**
   * Super Bowl Squares prizes: the scoring moments that each pay one coupon. Null/absent for every
   * other reward. NOT in the shared campaign select (challenge_campaigns.squares_moments is read
   * only by the Squares paths — lib/squaresPrizeAwards.ts and attachRewardDescriptions).
   */
  squaresMoments?: Array<"q1" | "half" | "q3" | "final"> | null;
  /**
   * March Madness bracket prizes: the brackets that each pay the place ladder. Null/absent for every
   * other reward. NOT in the shared campaign select (challenge_campaigns.bracket_keys is read only by
   * the bracket paths — lib/bracketPrizeAwards.ts and attachRewardDescriptions).
   */
  bracketKeys?: Array<"men_main" | "women_main" | "men_second" | "women_second"> | null;
  /**
   * Pick 'Em Prizes (`pickem_challenge`, lib/pickemPrizes.ts) only — null/absent for every other
   * reward. NOT in the shared campaign select: read only by the Pick 'Em Prize paths
   * (listActivePickEmPrizeCampaigns, loadPickEmPrizeTerms).
   *   pickemScope     — which games count (whole sports and/or single leagues)
   *   pickemWindow    — when (one day, a repeating weekday, each Mon–Sun week, a date range)
   *   pickemPickLimit — "X out of N": players get N picks in the scope per period (D5)
   *   pickemTiers     — "X out of N": 1–3 tiers, lowest first, each with its own prize and quantity
   *   pickemMinPicks  — "most picks right": picks a player must make to be ranked
   */
  pickemScope?: PickEmPrizeScope | null;
  pickemWindow?: PickEmPrizeWindow | null;
  pickemPickLimit?: number | null;
  pickemTiers?: PickEmPrizeTier[] | null;
  pickemMinPicks?: number | null;
  /** Which pre-set reward definition created this (e.g. "live_trivia_challenge"), or null. */
  rewardDefinitionId?: string | null;
  /** New prize model. Null on pre-Rewards campaigns unless derived from legacy prizeType. */
  prizeKind?: RewardPrizeKind | null;
  prizeMenuItem?: RewardMenuItem | null;
  prizeMenuItemName?: string | null;
  prizeDiscountKind?: RewardDiscountKind | null;
  prizeDiscountValue?: number | null;
  isActive: boolean;
  /** Phase 9a: the venue owner who created this competition, or null for admin-created. */
  createdByOwnerId?: string | null;
  // ── Rewards (Phase 6) ── current-cycle multi-winner state, viewer-scoped.
  /** Usernames of winners for the CURRENT cycle, oldest-first, capped at winnerQuota. */
  winnerUsernames?: string[];
  /** winnerQuota minus current-cycle winner count (never negative). */
  quotaRemaining?: number;
  /** Whether the requesting viewer is among the current cycle's winners. */
  viewerWon?: boolean;
  /**
   * Guest-facing description, attached by the server (attachRewardDescriptions).
   * Optional so an old server / new client skew falls back to `rules`.
   */
  description?: RewardDescription;
}

export interface ChallengeCampaignWin {
  /**
   * This coupon's `challenge_campaign_redemptions.id`. The wallet sends it back on Redeem so
   * the server redeems exactly this coupon (redeem_challenge_prize RPC) — a double tap can't
   * spill onto the guest's next coupon for the same reward. Belongs only to its winner.
   */
  redemptionId?: string | null;
  /**
   * Null when the reward this coupon came from has been deleted by the partner.
   * Such a coupon is always already-redeemed history (a hard delete voids the
   * unredeemed ones), so it renders as a REDEEMED badge and is never the subject
   * of a redeem call. Its name/prize come from the award-time snapshot on the
   * redemption row — see redemptionPrizeSnapshot in lib/challengeCampaigns.ts.
   */
  challengeId: string | null;
  venueId: string;
  challengeName: string;
  challengeRules: string;
  winnerUserId: string;
  winnerUsername?: string | null;
  cycleStart?: string | null;
  claimedAt?: string | null;
  prizeType?: PrizeType | null;
  prizeGiftCertificateAmount?: number | null;
  prizeExpiresAt?: string | null;
  prizeRedeemedAt?: string | null;
  // ── Rewards (Phase 2/6) ── new prize model, derived from legacy prizeType when null.
  prizeKind?: RewardPrizeKind | null;
  prizeMenuItem?: RewardMenuItem | null;
  prizeMenuItemName?: string | null;
  prizeDiscountKind?: RewardDiscountKind | null;
  prizeDiscountValue?: number | null;
  /**
   * How this coupon is taken at a Square register — from the coupon's OWN award-time
   * snapshot, never the live reward, so editing a reward never changes a coupon already
   * won. Null = "discount" (every coupon won before the column existed). Only meaningful on
   * a dollar-off menu prize; use isScannableGiftCardPrize (lib/pos/prizeDelivery.ts).
   */
  prizePosDelivery?: PrizePosDelivery | null;
  /** "ranked_places" coupons: the place won (1-3), from the coupon's own snapshot. Null otherwise. */
  place?: number | null;
  /**
   * The live reward's terms, for saying what the coupon was won FOR
   * (describeRewardWin, lib/rewardDescription.ts). Null when the reward has been
   * deleted (`challengeId` null), or when its terms changed after this coupon was
   * won (rewardTermsUnchangedSinceWin) — that coupon keeps "Won from: {challengeName}".
   */
  rewardTerms?: ChallengeCampaignWinTerms | null;
  /**
   * Past-tense "what you won it for" line — "You got the most NFL picks right in
   * Week 5". Attached server-side by attachRewardWinDescriptions (lib/rewards.ts);
   * null/absent → show "Won from: {challengeName}".
   */
  winDescription?: string | null;
  /**
   * Gift-card coupons at a Square-connected venue (docs/pos-rewards-integration-plan.md
   * Phase 2), attached server-side by attachSquareGiftCardStates (lib/pos/squareGiftCards.ts):
   * "available" = can become a Square gift card; "issued" = already is one (redeemed, method
   * pos_square — show its number); "used" = is one with a $0 last-known balance.
   * Absent everywhere else, including whenever the POS flag is off.
   */
  squareGiftCard?: SquareGiftCardState | null;
  /**
   * Menu-item coupons that can use a ready-made Square discount (POS plan Phase 2d), attached
   * server-side by attachSquareDiscountStates (lib/pos/squareDiscounts.ts): unredeemed,
   * unexpired, at a venue whose Square connection granted the catalog scopes. The open coupon
   * then asks POST /api/prizes/square-discount for the discount's name to show staff. Absent
   * everywhere else, including whenever the POS flag is off.
   */
  squareDiscount?: boolean;
  /** What the bar's state makes this prize say: "Not valid for alcohol", "Sealed bottle, to go" (lib/alcoholRules.ts). Added by the wallet route. */
  alcoholNote?: string;
}

export type SquareGiftCardState = "available" | "issued" | "used";

/**
 * The slice of a reward's terms a prize-wallet coupon needs to describe its win.
 * `gameWinnerSlots` only locates the schedule whose timezone dates a Live Trivia
 * game win (attachRewardWinDescriptions, lib/rewards.ts).
 */
export type ChallengeCampaignWinTerms = Pick<
  ChallengeCampaign,
  | "rewardDefinitionId"
  | "winCondition"
  | "recurringType"
  | "pointsRequiredToWin"
  | "activeDays"
  | "winnerQuota"
  | "nflWeekScope"
  | "gameWinnerSlots"
  | "pickemScope"
  | "pickemWindow"
  | "pickemPickLimit"
  | "pickemTiers"
  | "pickemMinPicks"
>;

export interface ChallengeCampaignProgress {
  id: string;
  challengeId: string;
  userId: string;
  venueId: string;
  pointsEarned: number;
  updatedAt: string;
}

export interface WeeklyPrize {
  id: string;
  venueId: string;
  weekStart: string;
  prizeTitle: string;
  prizeDescription?: string;
  rewardPoints: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PrizeWinStatus = "awarded" | "claimed";

export interface PrizeWin {
  id: string;
  venueId: string;
  userId: string;
  weekStart: string;
  prizeTitle: string;
  prizeDescription?: string;
  rewardPoints: number;
  status: PrizeWinStatus;
  awardedAt: string;
  claimedAt?: string;
}

export type RedeemablePrize =
  | {
      source: "weekly";
      id: string;
      venueId: string;
      challengeName: string;
      prizeTitle: string;
      prizeDescription?: string;
      rewardPoints: number;
      status: PrizeWinStatus;
      awardedAt: string;
      claimedAt?: string | null;
      expiresAt?: never;
    }
  | {
      source: "challenge";
      id: string;
      venueId: string;
      challengeName: string;
      prizeType: PrizeType;
      prizeGiftCertificateAmount?: number | null;
      awardedAt: string;
      expiresAt: string;
      redeemedAt?: string | null;
    };

export interface Advertisement {
  id: string;
  slot: AdSlot;
  slotKey: string;
  priority: number;
  isPlaceholder?: boolean;
  pageKey: AdPageKey;
  // Distinct taxonomy: popup (interruptive), banner (persistent strip), inline (embedded content).
  adType: AdType;
  displayTrigger: AdDisplayTrigger;
  placementKey?: string;
  roundNumber?: number;
  sequenceIndex?: number;
  venueIds: string[] | null;
  targetAllVenues?: boolean;
  cities: string[] | null;
  zipCodes: string[] | null;
  counties: string[] | null;
  states: string[] | null;
  regions: string[] | null;
  /** Backward-compat aliases while older callers migrate. */
  targetCities?: string[];
  targetZipCodes?: string[];
  targetCounties?: string[];
  targetStates?: string[];
  targetRegions?: string[];
  advertiserName: string;
  /** How often the ad is served: 1 = every load, N = every Nth load (modulo counter). */
  frequencyInterval: number;
  imageUrl: string;
  clickUrl: string;
  altText: string;
  width: number;
  height: number;
  dismissDelaySeconds: number;
  popupCooldownSeconds: number;
  active: boolean;
  startDate: string;
  endDate?: string;
  impressions?: number;
  clicks?: number;
}

export interface AdSlotConfig {
  slot: AdSlot;
  width: number;
  height: number;
  mobileWidth?: number;
  mobileHeight?: number;
}

export interface AdCampaign {
  id: string;
  slot_key: string;
  priority: number;
  size: string;
  content: string;
  enabled: boolean;
  createdAt?: string;
}

export interface PickEmGame {
  id: string;
  home_team: string;
  away_team: string;
  home_team_id: string;
  away_team_id: string;
  start_time: string;
}

export type NFLPickEmScoringMode = "standard" | "spread";

export interface VenueGameSettings {
  venueId: string;
  nflPickEmScoringMode: NFLPickEmScoringMode;
  createdAt?: string;
  updatedAt?: string;
}

export interface NFLPickEmGameLine {
  gameId: string;
  startsAt: string;
  homeTeam: string;
  awayTeam: string;
  homeSpread: number;
  awaySpread: number;
  provider: string;
  fetchedAt: string;
  lockedAt?: string | null;
}

export interface VenueOwner {
  id: string;
  authId: string;
  email: string;
  name: string;
  /** `venue_owners.business_type`; `null` = unknown, never Bar/Restaurant. List: lib/partnerBusinessType.ts. */
  businessType?: BusinessType | null;
  createdAt?: string;
}

export interface BillingSubscription {
  id: string;
  venueId: string;
  planType: string;
  amountCents: number;
  status: 'active' | 'past_due' | 'cancelled';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  createdAt?: string;
}

// ── Category Blitz ───────────────────────────────────────────────────────────

export type CategoryBlitzSessionStatus  = 'lobby' | 'active' | 'scoring' | 'complete' | 'abandoned';
export type CategoryBlitzRoundStatus    = 'active' | 'scoring' | 'complete';
export type CategoryBlitzRecurringType  = 'none' | 'daily' | 'weekly';
export type CategoryBlitzSessionType    = 'scheduled' | 'continuous';
export type CategoryBlitzModeSelection  = 'random' | 'weighted_standard' | 'weighted_reverse';

export interface CategoryBlitzSchedule {
  id:             string;
  venueId:        string;
  title:          string;
  startTime:      string;
  endTime:        string;
  timezone:       string;
  recurringType:  CategoryBlitzRecurringType;
  recurringDays:  string[];
  windowMinutes:  number;
  isActive:       boolean;
  createdAt:      string;
  updatedAt:      string;
}

// ── Partner Dashboard: owner-scoped live-game scheduling ──────────────────────
// The owner scheduling surface is game-type-agnostic on the wire so the UI can
// be built once for every game. Which ones can be scheduled today is
// supportedOwnerScheduleGameTypes() in lib/ownerSchedule.ts; Crowd Sourced
// (game nights) is built but switched off.
export type OwnerScheduleGameType = 'category_blitz' | 'live_trivia' | 'crowd_sourced';

/** A schedule as returned by the owner surface: the engine row tagged with its game type. */
export type OwnerSchedule = CategoryBlitzSchedule & { gameType: OwnerScheduleGameType };

export type CategoryBlitzSessionSource = 'manual' | 'auto';

export interface CategoryBlitzSession {
  id:             string;
  venueId:        string;
  status:         CategoryBlitzSessionStatus;
  source:         CategoryBlitzSessionSource;
  /** 'scheduled' for time-boxed sessions, 'continuous' for infinite loop mode */
  sessionType:    CategoryBlitzSessionType;
  scheduledEndAt: string | null;
  /** When the lobby's round should start (set on auto-created sessions). Null for manual sessions the admin starts explicitly. */
  startsAt:       string | null;
  /** Pinned once at session creation — see docs/category-blitz-no-grading-analysis.md Root Cause 2 for why this must not be re-negotiated per-request. */
  testMode:       boolean;
  createdAt:      string;
  completedAt:    string | null;
  /**
   * Number of unique participants registered for this session.
   * Populated by the API when requested; undefined when the session is loaded
   * from a context that doesn't compute it (e.g. admin panel).
   */
  playerCount?:  number;
  /**
   * Continuous-mode round length, in seconds. Transport-only: attached by the
   * sessions API for continuous sessions so the client's "next round in"
   * countdown anchors on the venue's configured cadence. Undefined for
   * scheduled sessions (they use the shared defaults). Not a persisted column.
   */
  roundDurationSeconds?: number;
  /**
   * Continuous-mode intermission between rounds, in seconds. Transport-only —
   * see roundDurationSeconds. Undefined for scheduled sessions.
   */
  intermissionSeconds?: number;
}

/** Configuration for Category Blitz continuous loop mode per venue */
export interface CategoryBlitzContinuousConfig {
  id:                     string;
  venueId:                string;
  isActive:               boolean;
  roundDurationSeconds:   number;
  intermissionSeconds:    number;
  modeSelection:          CategoryBlitzModeSelection;
  categoryPool:           string[];
  minCategoriesPerLetter: number;
  createdAt:              string;
  updatedAt:              string;
}

/** Internal enum only — never rendered. See lib/categoryBlitzModes.ts MODE_CONFIG for player-facing labels. */
export type CategoryBlitzMode = "standard" | "reverse";

export interface CategoryBlitzRound {
  id:               string;
  sessionId:        string;
  venueId:          string;
  letter:           string;
  categorySetIndex: number;
  categories:       string[];
  startedAt:        string;
  endsAt:           string;
  status:           CategoryBlitzRoundStatus;
  createdAt:        string;
  /** When scoreRound finished grading and marked the round complete; null until then. */
  scoredAt:         string | null;
  /** 'standard' ("Be Unique!") or 'reverse' ("Blend In!"). */
  mode:             CategoryBlitzMode;
}

export interface CategoryBlitzSubmission {
  id:               string;
  roundId:          string;
  venueId:          string;
  userId:           string;
  authId:           string;
  categoryIndex:    number;
  answer:           string;
  normalizedAnswer: string;
  isUnique:         boolean | null;
  isValid:          boolean | null;
  pointsAwarded:    number;
  submittedAt:      string;
}

export type CategoryBlitzAnswerReason =
  | 'correct'               // scored: standard = unique+valid; reverse = matched the crowd
  | 'duplicate'             // standard only: another player gave the same answer (0 pts)
  | 'wrong_letter'          // answer didn't start with the round letter (0 pts)
  | 'invalid'               // standard only: failed the Is-A validity judge (0 pts)
  | 'too_obscure'           // reverse only: safe & on-topic but solo — nobody matched (scores 1)
  | 'moderated'             // reverse only: flagged unsafe — 0 pts AND suppressed from the reveal
  | 'pending'               // not yet scored
  | 'insufficient_players'; // <3 players present — whole round scored 0

/** Shape returned by the results API after scoring — one entry per category */
export interface CategoryBlitzCategoryResult {
  categoryIndex: number;
  category:      string;
  answers: {
    userId:        string;
    username:      string;
    answer:        string;
    isUnique:      boolean;
    isValid:       boolean | null;
    pointsAwarded: number;
    reason:        CategoryBlitzAnswerReason;
    /**
     * Short player-facing explanation of a non-scoring verdict, for the live
     * grading reveal. Present only when reason !== 'correct' and !== 'pending':
     * Haiku's ≤8-word "why" for `invalid`, a templated line for `wrong_letter`
     * / `duplicate`. Undefined for correct/pending answers.
     */
    explanation?:  string;
  }[];
}

export interface CategoryBlitzRoundResults {
  roundId:     string;
  letter:      string;
  /** The scored round's mode — drives the reveal's color world (see lib/categoryBlitzModes.ts). */
  mode:        CategoryBlitzMode;
  categories:  string[];
  results:     CategoryBlitzCategoryResult[];
  /** Number of unique participants registered for this session at scoring time. */
  playerCount: number;
  /** Session-cumulative leaderboard (points across all rounds so far, not just this one), sorted descending. */
  totals: {
    userId:   string;
    username: string;
    points:   number;
  }[];
}

// ── BillingInvoice ────────────────────────────────────────────────────────────

export interface BillingInvoice {
  id: string;
  subscriptionId: string;
  venueId: string;
  description: string;
  amountCents: number;
  status: 'paid' | 'failed' | 'pending';
  chargedAt: string;
}

// ── Snatchphrase (docs/snatchphrase-plan.md) ────────────────────────────────────
// Everything a phone or TV receives. Built ONLY by lib/snatchphrasePublic.ts, which emits a letter only once the server
// clock has made it due and the phrase only once the puzzle is over.

export type { SnatchphraseLayout, SnatchphrasePhase };

/** One letter on the board: its 0-based position among the phrase's letters (SnatchphraseLayout cell `i`). */
export type SnatchphraseRevealedLetter = { position: number; letter: string };

export type SnatchphraseWinnerPublic = {
  /** The winner's username; null if the player has since deleted their account. */
  name: string | null;
  /** The viewer won it (false on the TV and in broadcasts). */
  isMe: boolean;
  /** Points paid (after any Prize multiplier), or the base points while payment is in flight. */
  points: number;
  hiddenAtSolve: number;
};

export type SnatchphrasePuzzlePublic = {
  id: string;
  /** 1 … puzzlesPerMatch. */
  index: number;
  category: string;
  layout: SnatchphraseLayout;
  letterCount: number;
  startedAtMs: number;
  /** When it ends unsolved: the moment the last letter appears. */
  endsAtMs: number;
  revealIntervalMs: number;
  status: "open" | "solved" | "unsolved";
  /** How many letters `revealed` holds. Never goes down for one puzzle; a lower step from a broadcast is stale. */
  step: number;
  /** Every letter shown so far (the full list, not a delta). All letters once the puzzle is over. */
  revealed: SnatchphraseRevealedLetter[];
  /** Letters the clock had revealed when the puzzle closed (null while open). */
  cluesAtClose: number | null;
  /** The answer as written; null while the puzzle is open. */
  phrase: string | null;
  closedAtMs: number | null;
  winner: SnatchphraseWinnerPublic | null;
};

export type SnatchphraseStanding = {
  name: string | null;
  solves: number;
  points: number;
  /** The viewer's own row (always false on the TV and in broadcasts). */
  isMe: boolean;
};

export type SnatchphraseViewer = {
  /** Guessed wrong on the current puzzle: out until the next one (D3). */
  eliminated: boolean;
  /** Solved the current puzzle. */
  solved: boolean;
  /** Points won so far in this match. */
  matchPoints: number;
};

export type SnatchphrasePublicState = {
  phase: SnatchphrasePhase;
  /** The next moment the room changes on the clock (a reveal, a card's end, the standings' end); null when idle. */
  phaseEndsAtMs: number | null;
  /** Something is showing (a puzzle, a card or standings): venue home's "LIVE" badge. */
  live: boolean;
  matchId: string | null;
  puzzlesPerMatch: number;
  /** The match's latest puzzle; null when idle. */
  puzzle: SnatchphrasePuzzlePublic | null;
  /** This match so far, best first (top 10). Empty when idle. */
  standings: SnatchphraseStanding[];
  /** Null for a reader with no player (the TV, a peek without a user). */
  viewer: SnatchphraseViewer | null;
  realtimeChannel: string;
  /** The server's clock (ms epoch) as the reply leaves, for the phone's clock offset. */
  serverNowMs: number;
  /** The database's clock when this was read. Orders replies. */
  snapshotAtMs: number;
};

export type SnatchphraseGuessOutcome =
  | "solved"
  | "wrong"
  | "eliminated"
  | "already_solved"
  | "closed"
  | "not_started"
  | "invalid"
  | "not_found"
  | "stale";

export type SnatchphraseGuessResult = {
  outcome: SnatchphraseGuessOutcome;
  /** solved: points won. */
  points?: number;
  /** solved: letters still hidden at the solve. */
  hiddenAtSolve?: number;
  /** already_solved: who got it (null if since deleted). */
  winnerName?: string | null;
  state: SnatchphrasePublicState;
};
