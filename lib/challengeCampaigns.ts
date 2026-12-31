import "server-only";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { createNotification } from "@/lib/notifications";
import { getVenueTimezone } from "@/lib/timezone";
import { rewardTermsUnchangedSinceWin } from "@/lib/rewardDescription";
import { isScannableGiftCardPrize, normalizePrizePosDelivery, prizeCanBeScannableGiftCard } from "@/lib/pos/prizeDelivery";
import {
  normalizeGameWinnerSlots,
  serializeGameWinnerSlots,
} from "@/lib/rewardGameSlots";
import {
  normalizePlacePrizes,
  rankedPlaceWinMessage,
  rankedPlacesRpcPayload,
  serializePlacePrizes,
  type RankedPlace,
} from "@/lib/rankedPlaceRewards";
import { isMissingFunction } from "@/lib/supabaseRpcErrors";
import { refuseAlcoholPrize } from "@/lib/alcoholPrizeGuard";
import { chunkIds } from "@/lib/postgrestIds";
import { SQUARES_PRIZE_DEFINITION_ID, normalizeSquaresMoments } from "@/lib/squaresPrizes";
import { BRACKET_PRIZE_DEFINITION_ID, normalizeBracketPrizeKeys, type BracketPrizeKey } from "@/lib/bracketPrizes";
import {
  PICKEM_PRIZE_DEFINITION_ID,
  PICKEM_PRIZE_MAX_TIERS,
  normalizePickEmPrizeScope,
  normalizePickEmPrizeWindow,
  pickemPrizeCycleStart,
} from "@/lib/pickemPrizes";
import { PICKEM_PRIZE_ENDED_CARD_MS, pickemPrizeCardPeriod } from "@/lib/pickemPrizeStandings";
import { prizeCardEndState } from "@/lib/prizeCardEndState";
import { normalizePickEmPrizeTiers, serializePickEmPrizeTiers } from "@/lib/pickemPrizeTiers";
import type { RewardDefinitionId } from "@/lib/rewardDefinitions";
import type { SquaresMoment } from "@/lib/seasonalPoints";
import type {
  ChallengeCampaign,
  ChallengeCampaignProgress,
  ChallengeCampaignWin,
  ChallengeGameType,
  ChallengeGameWinnerSlot,
  CampaignRecurringType,
  ChallengeScheduleType,
  ChallengeImageFitMode,
  ChallengeLeaderboardEntry,
  ChallengeLeaderboardTiebreaker,
  ChallengeLeaderboardViewer,
  ChallengeMode,
  ChallengeWinCondition,
  NFLWeekScope,
  PickEmPrizeScope,
  PickEmPrizeTier,
  PickEmPrizeWindow,
  PrizePosDelivery,
  PrizeType,
  RewardPlacePrize,
  RewardPrizeKind,
  RewardMenuItem,
  RewardDiscountKind,
} from "@/types";

type ChallengeCampaignRow = {
  id: string;
  created_at: string;
  name: string;
  image_url: string | null;
  image_scale: number | null;
  image_focus_x: number | null;
  image_focus_y: number | null;
  image_fit: ChallengeImageFitMode | null;
  rules: string;
  venue_ids: string[] | null;
  schedule_type: string;
  active_days: string[] | null;
  start_date: string | null;
  start_time: string | null;
  end_day: string | null;
  end_time: string | null;
  end_date: string | null;
  game_types: string[] | null;
  point_multiplier: number | string;
  points_required_to_win: number;
  recurring_type: CampaignRecurringType;
  display_order: number | null;
  challenge_mode: ChallengeMode | null;
  leaderboard_display_limit: number | null;
  leaderboard_tiebreaker: ChallengeLeaderboardTiebreaker | null;
  winner_user_id: string | null;
  prize_type: string | null;
  prize_gift_certificate_amount: number | null;
  is_active: boolean;
  // Phase 9a: the venue owner who created this campaign, or null for admin-created.
  created_by_owner_id: string | null;
  // Rewards Phase 2: quota + richer prize model (nullable on legacy rows).
  win_condition: string | null;
  winner_quota: number | null;
  // Game-winner slot pinning; null = award at every game (see lib/rewardGameSlots.ts).
  game_winner_slots: unknown;
  // NFL Pick 'Em week scope; null = not an NFL Pick 'Em reward (see docs/nfl-pickem-reward-plan.md).
  nfl_week_scope: unknown;
  reward_definition_id: string | null;
  prize_kind: string | null;
  prize_menu_item: string | null;
  prize_menu_item_name: string | null;
  prize_discount_kind: string | null;
  prize_discount_value: number | null;
  // Ranked-places rewards (20261014010000_live_trivia_ranked_places.sql).
  place_prizes: unknown;
  min_players: number | null;
};

// Single source of truth for the campaign SELECT list (was duplicated across the
// list + create-insert queries). Includes created_by_owner_id (Phase 9a).
const CAMPAIGN_SELECT_COLUMNS =
  "id, created_at, name, image_url, image_scale, image_focus_x, image_focus_y, image_fit, rules, venue_ids, schedule_type, active_days, start_date, start_time, end_day, end_time, end_date, game_types, challenge_mode, leaderboard_display_limit, leaderboard_tiebreaker, point_multiplier, points_required_to_win, recurring_type, display_order, winner_user_id, prize_type, prize_gift_certificate_amount, is_active, created_by_owner_id, win_condition, winner_quota, game_winner_slots, nfl_week_scope, reward_definition_id, prize_kind, prize_menu_item, prize_menu_item_name, prize_discount_kind, prize_discount_value, place_prizes, min_players";

type ChallengeCampaignProgressRow = {
  id: string;
  challenge_id: string;
  user_id: string;
  venue_id: string;
  points_earned: number;
  updated_at: string;
};

type ChallengeCampaignRedemptionRow = {
  /**
   * Null once the reward this coupon came from has been deleted — the row is
   * detached history, not a broken reference. See
   * supabase/migrations/20260726120000_rewards_detachable_redemptions.sql.
   */
  challenge_id: string | null;
  winner_user_id: string;
  venue_id: string;
  claimed_at: string;
  prize_expires_at: string | null;
  prize_redeemed_at: string | null;
  cycle_start: string;
};

/** The award-time snapshot carried on a redemption row (see redemptionPrizeSnapshot). */
type ChallengeCampaignRedemptionSnapshotRow = {
  reward_name: string | null;
  prize_type: string | null;
  prize_gift_certificate_amount: number | null;
  prize_kind: string | null;
  prize_menu_item: string | null;
  prize_menu_item_name: string | null;
  prize_discount_kind: string | null;
  prize_discount_value: number | null;
  /** Absent when read before migration 20261007030714 is applied (listChallengeCampaignWinsForUser). */
  prize_pos_delivery?: string | null;
  /** Weekly places coupons: 1-3. Null on every other coupon. */
  place?: number | null;
};

type ChallengeLeaderboardProgressRow = {
  userId: string;
  username: string;
  pointsEarned: number;
  updatedAt: string;
};

type ChallengeLeaderboardRpcRow = {
  rank_position: number;
  user_id: string;
  username: string | null;
  points_earned: number;
  updated_at: string;
  is_viewer: boolean;
  in_top: boolean;
};

const VALID_PRIZE_TYPES: PrizeType[] = ["wine_bottle", "free_appetizer", "gift_certificate"];

// ── Rewards prize model (Phase 2) ──
const VALID_PRIZE_KINDS: RewardPrizeKind[] = ["menu_item", "gift_card"];
const VALID_MENU_ITEMS: RewardMenuItem[] = [
  "whole_order",
  "appetizer",
  "entree",
  "dessert",
  "wine_bottle",
  "other",
];
const VALID_DISCOUNT_KINDS: RewardDiscountKind[] = ["dollar", "percent"];

function normalizePrizeKind(value: string | null | undefined): RewardPrizeKind | null {
  const normalized = String(value ?? "").trim().toLowerCase();
  return VALID_PRIZE_KINDS.includes(normalized as RewardPrizeKind) ? (normalized as RewardPrizeKind) : null;
}
function normalizeMenuItem(value: string | null | undefined): RewardMenuItem | null {
  const normalized = String(value ?? "").trim().toLowerCase();
  return VALID_MENU_ITEMS.includes(normalized as RewardMenuItem) ? (normalized as RewardMenuItem) : null;
}
function normalizeDiscountKind(value: string | null | undefined): RewardDiscountKind | null {
  const normalized = String(value ?? "").trim().toLowerCase();
  return VALID_DISCOUNT_KINDS.includes(normalized as RewardDiscountKind) ? (normalized as RewardDiscountKind) : null;
}
function normalizeWinnerQuota(value: number | null | undefined): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.round(Number(value)));
}

// Unknown/legacy/null values fall back to the historical points-threshold
// behavior, so a row written before the win_condition column existed keeps
// resolving exactly as it did.
//
// "ranked_places" MUST be recognised here: mapped to "points_threshold" it would be paid by the
// points-accrual path, whose sentinel target of 1 would make every guest a winner. (The
// award_cycle_winner RPC also refuses a ranked reward, 20261014010000.)
function normalizeWinCondition(value: string | null | undefined): ChallengeWinCondition {
  const normalized = String(value ?? "").trim();
  if (normalized === "game_winner" || normalized === "ranked_places") return normalized;
  return "points_threshold";
}

function normalizeMinPlayers(value: number | null | undefined): number | null {
  const n = Number(value);
  return value === null || value === undefined || !Number.isFinite(n) || n < 2 ? null : Math.trunc(n);
}

// Coupons are minted for winners of any campaign that carries a prize. Rewards
// (Phase 2+) may set only the new-model `prizeKind` with `prizeType = null`, so
// the win engine gates on "has any prize" — legacy prizeType OR new prizeKind —
// rather than the old `prizeType`-only check.
export function campaignHasPrize(
  campaign: Pick<ChallengeCampaign, "prizeType" | "prizeKind">
): boolean {
  return Boolean(campaign.prizeType || campaign.prizeKind);
}

const PRIZE_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;

/** createChallengeCampaign / updateChallengeCampaign refuse "gift_card" delivery on any other prize. */
export const PRIZE_POS_DELIVERY_INVALID_MESSAGE =
  "A scannable Square gift card is only available for a dollar-off menu prize.";

/**
 * The reward's name/prize, snapshotted onto the coupon row at award time.
 *
 * A redeemed coupon can outlive its reward: `challenge_id` is nullable with
 * `on delete set null` (supabase/migrations/20260726120000_…sql) so a partner
 * can delete a reward without destroying the record of prizes players already
 * redeemed. Without this snapshot a detached row loses its identity — the wallet
 * fell back to the literal string "Challenge" with no prize at all.
 *
 * Written at award time, never reconstructed at delete time: by then the
 * campaign may already be gone, and a reward edited between the win and the
 * delete would misreport what the player was actually promised.
 *
 * Deliberately WITHOUT prize_pos_delivery (docs/square-scannable-prizes-plan.md S1): only the
 * leaderboard finalizers use this, leaderboard rewards can no longer be created, and the one
 * way to set "gift_card" (the reward wizard → createReward) mints its coupons through the
 * award_cycle_winner RPC, which copies the column. Null here = "discount" = today.
 */
export function redemptionPrizeSnapshot(
  campaign: Pick<
    ChallengeCampaign,
    | "name"
    | "prizeType"
    | "prizeGiftCertificateAmount"
    | "prizeKind"
    | "prizeMenuItem"
    | "prizeMenuItemName"
    | "prizeDiscountKind"
    | "prizeDiscountValue"
  >,
): Record<string, unknown> {
  return {
    reward_name: campaign.name ?? null,
    prize_type: campaign.prizeType ?? null,
    prize_gift_certificate_amount: campaign.prizeGiftCertificateAmount ?? null,
    prize_kind: campaign.prizeKind ?? null,
    prize_menu_item: campaign.prizeMenuItem ?? null,
    prize_menu_item_name: campaign.prizeMenuItemName ?? null,
    prize_discount_kind: campaign.prizeDiscountKind ?? null,
    prize_discount_value: campaign.prizeDiscountValue ?? null,
  };
}

/**
 * Resolve the new prize-model fields for a campaign row. New-model rows carry
 * prize_kind directly; pre-Rewards rows carry only the legacy prize_type, which we
 * derive into the new shape so downstream renderers see one consistent prize shape.
 *   gift_certificate → gift_card (amount = prize_gift_certificate_amount)
 *   free_appetizer   → 100% off appetizer
 *   wine_bottle      → 100% off (free) bottle of wine
 */
export type RewardPrizeSourceRow = Pick<
  ChallengeCampaignRow,
  "prize_kind" | "prize_menu_item" | "prize_menu_item_name" | "prize_discount_kind" | "prize_discount_value" | "prize_type"
>;

export function resolveRewardPrize(row: RewardPrizeSourceRow): {
  prizeKind: RewardPrizeKind | null;
  prizeMenuItem: RewardMenuItem | null;
  prizeMenuItemName: string | null;
  prizeDiscountKind: RewardDiscountKind | null;
  prizeDiscountValue: number | null;
} {
  const explicitKind = normalizePrizeKind(row.prize_kind);
  if (explicitKind) {
    return {
      prizeKind: explicitKind,
      prizeMenuItem: normalizeMenuItem(row.prize_menu_item),
      prizeMenuItemName: row.prize_menu_item_name?.trim() || null,
      prizeDiscountKind: normalizeDiscountKind(row.prize_discount_kind),
      prizeDiscountValue:
        row.prize_discount_value === null || row.prize_discount_value === undefined
          ? null
          : Math.max(0, Number(row.prize_discount_value)),
    };
  }

  // Legacy fallback (prize_kind is null): derive the new shape from prize_type.
  const legacy = VALID_PRIZE_TYPES.includes(row.prize_type as PrizeType) ? (row.prize_type as PrizeType) : null;
  if (legacy === "gift_certificate") {
    return { prizeKind: "gift_card", prizeMenuItem: null, prizeMenuItemName: null, prizeDiscountKind: null, prizeDiscountValue: null };
  }
  if (legacy === "free_appetizer") {
    return { prizeKind: "menu_item", prizeMenuItem: "appetizer", prizeMenuItemName: null, prizeDiscountKind: "percent", prizeDiscountValue: 100 };
  }
  if (legacy === "wine_bottle") {
    return { prizeKind: "menu_item", prizeMenuItem: "wine_bottle", prizeMenuItemName: null, prizeDiscountKind: "percent", prizeDiscountValue: 100 };
  }
  return { prizeKind: null, prizeMenuItem: null, prizeMenuItemName: null, prizeDiscountKind: null, prizeDiscountValue: null };
}

// The game types a campaign may name. "squares" is only ever a Super Bowl Squares prize's own
// game (squares_prizes migration 20261019131139), and "bracket" a March Madness prize's
// (bracket_prizes migration 20261019213121); their venue points are seasonal credits that never
// accrue to a campaign, so neither is part of the "every game" default below. Nor is "crowd-sourced"
// (a game night Prize's own game): its points never count toward a prize. "snatchphrase" counts only for a Prize
// that names it (docs/snatchphrase-plan.md D14, D18): it is not part of "every game", so no existing Prize's rules
// change under it.
const VALID_GAME_TYPES: Array<Exclude<ChallengeGameType, "trivia">> = [
  "pickem",
  "fantasy",
  "speed-trivia",
  "live-trivia",
  "bingo",
  "nfl-pickem",
  "squares",
  "bracket",
  "crowd-sourced",
  "snatchphrase",
];
/** What an empty / unrecognised game_types means: every year-round game (as before Squares). */
const ALL_GAMES_DEFAULT: Array<Exclude<ChallengeGameType, "trivia">> = VALID_GAME_TYPES.filter(
  (type) => type !== "squares" && type !== "bracket" && type !== "crowd-sourced" && type !== "snatchphrase",
);
const VALID_DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const VALID_IMAGE_FITS: ChallengeImageFitMode[] = ["cover", "contain"];
const VALID_CHALLENGE_MODES: ChallengeMode[] = ["progress", "leaderboard"];
const VALID_LEADERBOARD_TIEBREAKERS: ChallengeLeaderboardTiebreaker[] = ["first_to_score", "latest_activity"];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeChallengeMode(value: string | undefined | null): ChallengeMode {
  const normalized = String(value ?? "").trim().toLowerCase();
  return VALID_CHALLENGE_MODES.includes(normalized as ChallengeMode) ? (normalized as ChallengeMode) : "progress";
}

function normalizeLeaderboardDisplayLimit(value: number | undefined | null): number {
  if (!Number.isFinite(value)) return 10;
  return Math.max(1, Math.min(50, Math.round(Number(value))));
}

function normalizeLeaderboardTiebreaker(value: string | undefined | null): ChallengeLeaderboardTiebreaker {
  const normalized = String(value ?? "").trim().toLowerCase();
  return VALID_LEADERBOARD_TIEBREAKERS.includes(normalized as ChallengeLeaderboardTiebreaker)
    ? (normalized as ChallengeLeaderboardTiebreaker)
    : "first_to_score";
}

function toSortableTimestamp(value: string): number {
  const parsed = Date.parse(String(value ?? ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Deterministic tie-breaking:
 * 1) Higher points wins.
 * 2) If tied:
 *    - first_to_score: earlier updatedAt wins.
 *    - latest_activity: later updatedAt wins.
 * 3) Final fallback: lexical userId.
 */
export function compareChallengeLeaderboardRows(
  a: ChallengeLeaderboardProgressRow,
  b: ChallengeLeaderboardProgressRow,
  tiebreaker: ChallengeLeaderboardTiebreaker
): number {
  if (a.pointsEarned !== b.pointsEarned) {
    return b.pointsEarned - a.pointsEarned;
  }

  const aTime = toSortableTimestamp(a.updatedAt);
  const bTime = toSortableTimestamp(b.updatedAt);
  if (aTime !== bTime) {
    return tiebreaker === "latest_activity" ? bTime - aTime : aTime - bTime;
  }

  return a.userId.localeCompare(b.userId);
}

export function buildChallengeLeaderboardSnapshot(
  rows: ChallengeLeaderboardProgressRow[],
  options: {
    displayLimit: number;
    viewerUserId?: string;
    tiebreaker: ChallengeLeaderboardTiebreaker;
  }
): {
  topEntries: ChallengeLeaderboardEntry[];
  viewer: ChallengeLeaderboardViewer | null;
  ordered: ChallengeLeaderboardProgressRow[];
} {
  const displayLimit = normalizeLeaderboardDisplayLimit(options.displayLimit);
  const viewerUserId = String(options.viewerUserId ?? "").trim();
  const ordered = [...rows].sort((a, b) => compareChallengeLeaderboardRows(a, b, options.tiebreaker));

  const topEntries = ordered.slice(0, displayLimit).map((row, index) => ({
    rank: index + 1,
    userId: row.userId,
    username: row.username,
    points: row.pointsEarned,
    updatedAt: row.updatedAt,
  }));

  if (!viewerUserId) {
    return { topEntries, viewer: null, ordered };
  }

  const viewerIndex = ordered.findIndex((row) => row.userId === viewerUserId);
  if (viewerIndex < 0) {
    return {
      topEntries,
      viewer: {
        rank: null,
        userId: viewerUserId,
        username: null,
        points: 0,
        inTop: false,
      },
      ordered,
    };
  }

  const viewerRow = ordered[viewerIndex];
  return {
    topEntries,
    viewer: {
      rank: viewerIndex + 1,
      userId: viewerRow.userId,
      username: viewerRow.username,
      points: viewerRow.pointsEarned,
      inTop: viewerIndex < displayLimit,
    },
    ordered,
  };
}

export function pickLeaderboardWinner(
  rows: ChallengeLeaderboardProgressRow[],
  tiebreaker: ChallengeLeaderboardTiebreaker
): ChallengeLeaderboardProgressRow | null {
  if (rows.length === 0) return null;
  const ordered = [...rows].sort((a, b) => compareChallengeLeaderboardRows(a, b, tiebreaker));
  return ordered[0] ?? null;
}

/**
 * Round-trip only — no business validation. The DB check constraint
 * (`challenge_campaigns_nfl_week_scope_shape`) already rejects malformed
 * jsonb; Phase 3 (lib/nflPickEmRewardWeeks.ts) owns validating season/fromWeek
 * against the real NFL calendar. A shape that fails to narrow here reads as
 * null rather than throwing, matching how gameWinnerSlots fails open.
 */
function normalizeNFLWeekScope(value: unknown): NFLWeekScope | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const season = Number(record.season);
  if (!Number.isFinite(season)) return null;
  if (record.kind === "weekly") return { kind: "weekly", season };
  if (record.kind === "season") {
    const fromWeek = Number(record.fromWeek);
    if (!Number.isFinite(fromWeek)) return null;
    return { kind: "season", season, fromWeek };
  }
  if (record.kind === "single_week") {
    const week = Number(record.week);
    if (!Number.isFinite(week)) return null;
    return { kind: "single_week", season, week };
  }
  return null;
}

function serializeNFLWeekScope(value: NFLWeekScope | null | undefined): NFLWeekScope | null {
  return normalizeNFLWeekScope(value ?? null);
}

function normalizeGameTypeAlias(value: string): ChallengeGameType {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (normalized === "trivia") return "speed-trivia";
  if (normalized === "live_trivia") return "live-trivia";
  return normalized as ChallengeGameType;
}

function mapCampaignRow(
  row: ChallengeCampaignRow,
  winnerUsername?: string | null,
  prizeClaimedAt?: string | null
): ChallengeCampaign {
  const gameTypes = (row.game_types ?? [])
    .map((value) => normalizeGameTypeAlias(value))
    .filter(
      (value): value is Exclude<ChallengeGameType, "trivia"> =>
        VALID_GAME_TYPES.includes(value as Exclude<ChallengeGameType, "trivia">)
    );

  return {
    id: row.id,
    createdAt: row.created_at,
    name: row.name,
    imageUrl: row.image_url ?? undefined,
    imageScale: row.image_scale === null || row.image_scale === undefined ? 1 : clamp(Number(row.image_scale), 0.6, 2.5),
    imageFocusX: row.image_focus_x === null || row.image_focus_x === undefined ? 50 : clamp(Number(row.image_focus_x), 0, 100),
    imageFocusY: row.image_focus_y === null || row.image_focus_y === undefined ? 50 : clamp(Number(row.image_focus_y), 0, 100),
    imageFit: VALID_IMAGE_FITS.includes((row.image_fit ?? "cover") as ChallengeImageFitMode)
      ? (row.image_fit as ChallengeImageFitMode)
      : "cover",
    rules: row.rules,
    venueIds: Array.isArray(row.venue_ids) ? row.venue_ids : [],
    scheduleType: (row.schedule_type === "multi_day" || row.schedule_type === "one_time") ? "multi_day" : "single_day",
    activeDays: Array.isArray(row.active_days) ? row.active_days : [],
    startDate: row.start_date ?? undefined,
    startTime: row.start_time ?? undefined,
    endDay: row.end_day ?? undefined,
    endTime: row.end_time ?? undefined,
    endDate: row.end_date ?? undefined,
    gameTypes: gameTypes.length > 0 ? gameTypes : [...ALL_GAMES_DEFAULT],
    challengeMode: normalizeChallengeMode(row.challenge_mode),
    leaderboardDisplayLimit: normalizeLeaderboardDisplayLimit(row.leaderboard_display_limit),
    leaderboardTiebreaker: normalizeLeaderboardTiebreaker(row.leaderboard_tiebreaker),
    pointMultiplier: Math.max(0.001, Number(row.point_multiplier ?? 1)),
    pointsRequiredToWin: Math.max(1, Number(row.points_required_to_win ?? 100)),
    recurringType: row.recurring_type,
    displayOrder: row.display_order ?? null,
    winnerUserId: row.winner_user_id,
    winnerUsername: winnerUsername ?? null,
    prizeClaimedAt: prizeClaimedAt ?? null,
    prizeType: VALID_PRIZE_TYPES.includes(row.prize_type as PrizeType) ? (row.prize_type as PrizeType) : null,
    prizeGiftCertificateAmount: row.prize_gift_certificate_amount ?? null,
    winCondition: normalizeWinCondition(row.win_condition),
    winnerQuota: normalizeWinnerQuota(row.winner_quota),
    gameWinnerSlots: normalizeGameWinnerSlots(row.game_winner_slots),
    nflWeekScope: normalizeNFLWeekScope(row.nfl_week_scope),
    placePrizes: normalizePlacePrizes(row.place_prizes),
    minPlayers: normalizeMinPlayers(row.min_players),
    rewardDefinitionId: row.reward_definition_id?.trim() || null,
    ...resolveRewardPrize(row),
    isActive: Boolean(row.is_active),
    createdByOwnerId: row.created_by_owner_id ?? null,
  };
}

function mapProgressRow(row: ChallengeCampaignProgressRow): ChallengeCampaignProgress {
  return {
    id: row.id,
    challengeId: row.challenge_id,
    userId: row.user_id,
    venueId: row.venue_id,
    pointsEarned: Math.max(0, Number(row.points_earned ?? 0)),
    updatedAt: row.updated_at,
  };
}

function normalizeDays(input: string[] | undefined): string[] {
  const normalized = new Set<string>();
  for (const value of input ?? []) {
    const key = String(value ?? "").trim().toLowerCase().slice(0, 3);
    if ((VALID_DAYS as readonly string[]).includes(key)) {
      normalized.add(key);
    }
  }
  return [...normalized];
}

function normalizeGameTypes(input: string[] | undefined): Array<Exclude<ChallengeGameType, "trivia">> {
  const normalized = new Set<Exclude<ChallengeGameType, "trivia">>();
  for (const value of input ?? []) {
    const key = normalizeGameTypeAlias(value);
    if (VALID_GAME_TYPES.includes(key as Exclude<ChallengeGameType, "trivia">)) {
      normalized.add(key as Exclude<ChallengeGameType, "trivia">);
    }
  }
  return normalized.size > 0 ? [...normalized] : [...ALL_GAMES_DEFAULT];
}

function toLocalParts(date: Date, timezone: string): { dow: number; hour: number; minute: number } {
  const DOW_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  const dowStr = get("weekday").toLowerCase().slice(0, 3);
  const rawHour = parseInt(get("hour"), 10);
  return {
    dow: Math.max(0, DOW_KEYS.indexOf(dowStr)),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: parseInt(get("minute"), 10),
  };
}

function getWeekdayKey(date: Date, timezone: string): string {
  const { dow } = toLocalParts(date, timezone);
  return ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][dow] ?? "sun";
}

/** The local calendar date an instant falls on. `month` is 1-based. */
function toLocalCalendar(date: Date, timezone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "1";
  return {
    year: parseInt(get("year"), 10),
    month: parseInt(get("month"), 10),
    day: parseInt(get("day"), 10),
  };
}

function parseHhMm(value: string | null | undefined, fallback: string): [number, number] {
  const [h, m] = String(value ?? "").trim().split(":").map(Number);
  if (Number.isFinite(h) && Number.isFinite(m)) return [h, m];
  const [fh, fm] = fallback.split(":").map(Number);
  return [fh, fm];
}

// ── Calendar-anchored recurrence (daily / monthly / yearly) ─────────────────
// "weekly" is anchored on the campaign's own activeDays[0] (see computeCycleStart)
// because a weekly reward exists to track the night its game runs. The other three
// are anchored to the CALENDAR instead — a partner who promises "2 rewards every
// month" means the month on the wall, not "every 30 days from whenever I clicked
// create". Boundaries are local wall-clock at the campaign's startTime (00:00 for
// wizard-created rewards, which never set one), so DST days are still exactly one
// calendar day long.
type CalendarRecurrence = "daily" | "monthly" | "yearly";

function calendarRecurrenceOf(campaign: ChallengeCampaign): CalendarRecurrence | null {
  const type = campaign.recurringType;
  return type === "daily" || type === "monthly" || type === "yearly" ? type : null;
}

/** The local-calendar boundary of the `offset`-th period relative to the one containing `from`. */
function calendarBoundary(
  from: { year: number; month: number; day: number },
  period: CalendarRecurrence,
  offset: number,
  startH: number,
  startM: number,
  timezone: string,
): Date {
  // Date.UTC normalizes out-of-range day/month values (day 0 → last day of the
  // previous month, month 12 → January of the next year), so stepping by ±1
  // period never needs its own overflow arithmetic.
  if (period === "daily") {
    return localDateTimeToUtc(from.year, from.month - 1, from.day + offset, startH, startM, timezone);
  }
  if (period === "monthly") {
    return localDateTimeToUtc(from.year, from.month - 1 + offset, 1, startH, startM, timezone);
  }
  return localDateTimeToUtc(from.year + offset, 0, 1, startH, startM, timezone);
}

function computeCalendarCycleStart(
  campaign: ChallengeCampaign,
  now: Date,
  timezone: string,
  period: CalendarRecurrence,
): Date {
  const [startH, startM] = parseHhMm(campaign.startTime, "00:00");
  const local = toLocalCalendar(now, timezone);
  const current = calendarBoundary(local, period, 0, startH, startM, timezone);
  // A campaign with a startTime later than the current wall clock hasn't reached
  // this period's boundary yet — it's still inside the previous one.
  if (current.getTime() > now.getTime()) {
    return calendarBoundary(local, period, -1, startH, startM, timezone);
  }
  return current;
}

/**
 * The instant the cycle AFTER the one starting at `cycleStart` begins. For
 * calendar recurrences this is the true next boundary (28/29/30/31-day months and
 * leap years included); weekly and one-off keep the flat 7-day step they've always
 * used.
 */
function computeNextCycleStart(campaign: ChallengeCampaign, cycleStart: Date, timezone: string): Date {
  const period = calendarRecurrenceOf(campaign);
  if (!period) return new Date(cycleStart.getTime() + 7 * 86400000);
  const [startH, startM] = parseHhMm(campaign.startTime, "00:00");
  return calendarBoundary(toLocalCalendar(cycleStart, timezone), period, 1, startH, startM, timezone);
}

/** The instant the cycle BEFORE the one starting at `cycleStart` begins. */
function computePreviousCycleStart(campaign: ChallengeCampaign, cycleStart: Date, timezone: string): Date {
  const period = calendarRecurrenceOf(campaign);
  if (!period) return new Date(cycleStart.getTime() - 7 * 86400000);
  const [startH, startM] = parseHhMm(campaign.startTime, "00:00");
  return calendarBoundary(toLocalCalendar(cycleStart, timezone), period, -1, startH, startM, timezone);
}

// Convert a local wall-clock date/time to its UTC equivalent using a probe+offset approach.
// Accurate for all but the ambiguous DST hour (acceptable for cycle boundary math).
function localDateTimeToUtc(year: number, month: number, day: number, hour: number, minute: number, timezone: string): Date {
  const probe = new Date(Date.UTC(year, month, day, hour, minute, 0));
  const { hour: localH, minute: localM } = toLocalParts(probe, timezone);
  let offsetMinutes = (localH * 60 + localM) - (hour * 60 + minute);
  if (offsetMinutes > 12 * 60) offsetMinutes -= 24 * 60;
  if (offsetMinutes < -12 * 60) offsetMinutes += 24 * 60;
  return new Date(probe.getTime() - offsetMinutes * 60 * 1000);
}

// Return the canonical UTC start timestamp of the recurrence cycle that `now` falls in.
// For weekly challenges this is the most recent activeDays[0] at startTime in local time;
// for daily/monthly/yearly it is the current local calendar day/month/year boundary.
// For one-time challenges it is always startDate + startTime.
// Exported for tests/lib.challenge-cycle-periods.test.ts — cycle boundaries are the
// hinge every reward's quota reset turns on, so they are asserted directly rather
// than inferred through a fully-mocked snapshot read.
export function computeCycleStart(campaign: ChallengeCampaign, now: Date, timezone: string): Date {
  const isRecurring = campaign.recurringType && campaign.recurringType !== "none";
  if (!isRecurring) {
    if (campaign.startDate) {
      const [h, m] = (campaign.startTime ?? "00:00").split(":").map(Number);
      const [y, mo, d] = campaign.startDate.split("-").map(Number);
      return localDateTimeToUtc(y, mo - 1, d, h, m, timezone);
    }
    return new Date(0);
  }

  const calendarPeriod = calendarRecurrenceOf(campaign);
  if (calendarPeriod) return computeCalendarCycleStart(campaign, now, timezone, calendarPeriod);

  const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const startDayKey = campaign.activeDays[0];
  if (!startDayKey) return new Date(0);
  const startDowIndex = DOW.indexOf(startDayKey);
  if (startDowIndex < 0) return new Date(0);

  const [startH, startM] = (campaign.startTime ?? "00:00").split(":").map(Number);
  const { dow: nowDow, hour: nowH, minute: nowM } = toLocalParts(now, timezone);
  const daysFromStart = ((nowDow - startDowIndex) + 7) % 7;
  const minutesFromCycleStart = daysFromStart * 1440 + (nowH * 60 + nowM) - (startH * 60 + startM);

  // If negative, we haven't reached this week's start yet — roll back to prior week
  const daysBack = minutesFromCycleStart < 0 ? daysFromStart + 7 : daysFromStart;

  // Derive local calendar date of `now`, then step back daysBack days
  const localDateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const getP = (type: string) => localDateParts.find((p) => p.type === type)?.value ?? "1";
  const localNowMs = Date.UTC(parseInt(getP("year")), parseInt(getP("month")) - 1, parseInt(getP("day")));
  const cycleDate = new Date(localNowMs - daysBack * 86400000);

  return localDateTimeToUtc(cycleDate.getUTCFullYear(), cycleDate.getUTCMonth(), cycleDate.getUTCDate(), startH, startM, timezone);
}

/**
 * The instant the NEXT cycle of a recurring campaign begins, as seen at `now` —
 * the same boundary resolveCurrentCycleWinnersForSnapshot scopes the current
 * quota to, so "Next contest starts …" (lib/rewardDescription.ts) names the
 * moment the quota really refills. Null for a one-time campaign, or a weekly one
 * whose cycle can't be anchored (computeCycleStart's epoch sentinel).
 */
export function computeUpcomingCycleStart(campaign: ChallengeCampaign, now: Date, timezone: string): Date | null {
  if (!campaign.recurringType || campaign.recurringType === "none") return null;
  const cycleStart = computeCycleStart(campaign, now, timezone);
  if (cycleStart.getTime() === 0) return null;
  return computeNextCycleStart(campaign, cycleStart, timezone);
}

// Returns the UTC timestamp when the cycle that started at cycleStart ends.
// Exported alongside computeCycleStart for the cycle-boundary tests.
export function computeCycleEnd(campaign: ChallengeCampaign, cycleStart: Date, timezone: string): Date {
  const isRecurring = campaign.recurringType && campaign.recurringType !== "none";
  if (!isRecurring) {
    if (campaign.endDate) {
      const [h, m] = (campaign.endTime ?? "23:59").split(":").map(Number);
      const [y, mo, d] = campaign.endDate.split("-").map(Number);
      return localDateTimeToUtc(y, mo - 1, d, h, m, timezone);
    }
    return new Date(8640000000000000);
  }

  // Calendar recurrences own the whole period: the cycle runs right up to the next
  // calendar boundary, so a monthly reward's quota resets on the 1st rather than
  // after the campaign's daily time window closes.
  const calendarPeriod = calendarRecurrenceOf(campaign);
  if (calendarPeriod) return computeNextCycleStart(campaign, cycleStart, timezone);

  const [startH, startM] = (campaign.startTime ?? "00:00").split(":").map(Number);
  const [endH, endM] = (campaign.endTime ?? "23:59").split(":").map(Number);

  const isMultiDay = campaign.scheduleType === "multi_day" || campaign.scheduleType === "one_time";
  if (isMultiDay && campaign.endDay) {
    const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const startDowIndex = DOW.indexOf(campaign.activeDays[0] ?? "");
    const endDowIndex = DOW.indexOf(campaign.endDay);
    if (startDowIndex >= 0 && endDowIndex >= 0) {
      const daySpan = ((endDowIndex - startDowIndex) + 7) % 7;
      const durationMinutes = (daySpan === 0 ? 7 : daySpan) * 1440 + (endH * 60 + endM) - (startH * 60 + startM);
      return new Date(cycleStart.getTime() + durationMinutes * 60 * 1000);
    }
  }

  const durationMinutes = (endH * 60 + endM) - (startH * 60 + startM);
  const safeDuration = durationMinutes > 0 ? durationMinutes : durationMinutes + 24 * 60;
  return new Date(cycleStart.getTime() + safeDuration * 60 * 1000);
}

async function getCycleWinnerForCampaign(params: {
  campaignId: string;
  cycleStart: Date;
  tiebreaker: ChallengeLeaderboardTiebreaker;
}): Promise<{ userId: string; venueId: string; pointsEarned: number } | null> {
  assertConfigured();
  const updatedAtAscending = params.tiebreaker !== "latest_activity";
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaign_progress")
    .select("user_id, venue_id, points_earned")
    .eq("challenge_id", params.campaignId)
    .eq("cycle_start", params.cycleStart.toISOString())
    .order("points_earned", { ascending: false })
    .order("updated_at", { ascending: updatedAtAscending })
    .order("user_id", { ascending: true })
    .limit(1)
    .maybeSingle<{ user_id: string; venue_id: string; points_earned: number }>();
  if (error) throw new Error(error.message ?? "Failed to determine cycle winner.");
  return data ? { userId: data.user_id, venueId: data.venue_id, pointsEarned: data.points_earned } : null;
}

function isMultiDayCampaignActive(campaign: ChallengeCampaign, now: Date, timezone: string): boolean {
  const isRecurring = campaign.recurringType && campaign.recurringType !== "none";
  if (isRecurring) {
    return isMultiDayRecurringActive(campaign, now, timezone);
  }
  // One-time: absolute start_date → end_date window
  if (!campaign.startDate || !campaign.endDate) return false;
  const startMs = Date.parse(campaign.startTime ? `${campaign.startDate}T${campaign.startTime}:00` : `${campaign.startDate}T00:00:00`);
  const endMs = Date.parse(campaign.endTime ? `${campaign.endDate}T${campaign.endTime}:59` : `${campaign.endDate}T23:59:59`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false;
  return now.getTime() >= startMs && now.getTime() <= endMs;
}

function isMultiDayRecurringActive(campaign: ChallengeCampaign, now: Date, timezone: string): boolean {
  const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
  const startDayKey = campaign.activeDays[0];
  const endDayKey = campaign.endDay;
  if (!startDayKey || !endDayKey) return false;
  const startDowIndex = DOW.indexOf(startDayKey as typeof DOW[number]);
  const endDowIndex = DOW.indexOf(endDayKey as typeof DOW[number]);
  if (startDowIndex < 0 || endDowIndex < 0) return false;

  const [startH, startM] = (campaign.startTime ?? "00:00").split(":").map(Number);
  const [endH, endM] = (campaign.endTime ?? "23:59").split(":").map(Number);

  // Day span from start dow to end dow in local time (0 = treat as full 7-day span)
  const daySpan = ((endDowIndex - startDowIndex) + 7) % 7;

  const { dow: nowDow, hour: nowH, minute: nowM } = toLocalParts(now, timezone);
  const daysFromStart = ((nowDow - startDowIndex) + 7) % 7;

  const nowMinOfDay = nowH * 60 + nowM;
  const startMinOfDay = startH * 60 + startM;
  const endMinOfDay = endH * 60 + endM;
  const windowDurationMinutes = (daySpan === 0 ? 7 : daySpan) * 1440 + (endMinOfDay - startMinOfDay);
  const minutesFromWindowStart = daysFromStart * 1440 + nowMinOfDay - startMinOfDay;

  let inWindow: boolean;
  if (minutesFromWindowStart < 0) {
    // May still be inside the previous week's window
    const minutesFromPrevWindowStart = minutesFromWindowStart + 7 * 1440;
    inWindow = minutesFromPrevWindowStart >= 0 && minutesFromPrevWindowStart <= windowDurationMinutes;
  } else {
    inWindow = minutesFromWindowStart <= windowDurationMinutes;
  }
  if (!inWindow) return false;

  // Optional expiry: end_date as the last date this recurring challenge runs
  if (campaign.endDate) {
    const expiryMs = Date.parse(`${campaign.endDate}T23:59:59`);
    if (Number.isFinite(expiryMs) && now.getTime() > expiryMs) return false;
  }

  return true;
}

function isTimeInWindow(now: Date, startTime: string | undefined, endTime: string | undefined, timezone: string): boolean {
  if (!startTime || !endTime) {
    return true;
  }
  const { hour, minute } = toLocalParts(now, timezone);
  const hhmm = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const start = startTime.slice(0, 5);
  const end = endTime.slice(0, 5);
  if (start <= end) {
    return hhmm >= start && hhmm <= end;
  }
  // Overnight window (e.g. 22:00 -> 02:00)
  return hhmm >= start || hhmm <= end;
}

function campaignMatchesVenue(campaign: ChallengeCampaign, venueId: string): boolean {
  if (!venueId) return false;
  if (!campaign.venueIds || campaign.venueIds.length === 0) return true;
  return campaign.venueIds.includes(venueId);
}

/**
 * A Pick 'Em Prize (game_types ['pickem']) counts only correct picks in ITS games and window, through
 * its own sweep (Phase 4b) — never the 10 points every correct Pick 'Em pick pays, which would count
 * every league, every day.
 */
function isPointsAccrualExempt(campaign: Pick<ChallengeCampaign, "rewardDefinitionId">): boolean {
  return campaign.rewardDefinitionId === PICKEM_PRIZE_DEFINITION_ID;
}

function isCampaignEligibleAtTime(campaign: ChallengeCampaign, now: Date, gameType: ChallengeGameType, timezone: string): boolean {
  if (!campaign.isActive || campaign.winnerUserId) return false;
  if (!campaign.gameTypes.includes(gameType)) return false;
  if (isPointsAccrualExempt(campaign)) return false;
  if (campaign.scheduleType === "multi_day" || campaign.scheduleType === "one_time") {
    return isMultiDayCampaignActive(campaign, now, timezone);
  }
  // Recurring single-day path
  if (campaign.endDate) {
    const endDate = new Date(`${campaign.endDate}T23:59:59.999Z`);
    if (Number.isFinite(endDate.getTime()) && now.getTime() > endDate.getTime()) {
      return false;
    }
  }
  if (campaign.activeDays.length > 0 && !campaign.activeDays.includes(getWeekdayKey(now, timezone))) {
    return false;
  }
  if (!isTimeInWindow(now, campaign.startTime, campaign.endTime, timezone)) {
    return false;
  }
  return true;
}

/**
 * An exact half-open [startMs, endMsExclusive) instant span during which a
 * campaign accepts points, supplied by a caller that knows the campaign's real
 * window better than its stored calendar dates do. See
 * isCampaignEligibleForAccrual.
 */
export type CampaignAccrualWindow = { startMs: number; endMsExclusive: number };

/**
 * May `campaign` accrue points for an event at `occurredAt`?
 *
 * Without a `window` this is isCampaignEligibleAtTime, unchanged. With one, the
 * window REPLACES the date / weekday / time-of-day gates (the activity gates —
 * active, unresolved, right game type — still apply). It exists for the NFL
 * single-week reward (lib/nflPickEmRewardAccrual.ts): its stored Thu→Mon dates
 * would both let earlier weeks' picks in (the single-day path has no start
 * bound) and shut out Monday Night Football (which kicks off after Monday ends
 * in UTC, the end bound's zone). A window with a non-finite bound fails closed.
 * Exported for tests.
 */
export function isCampaignEligibleForAccrual(
  campaign: ChallengeCampaign,
  occurredAt: Date,
  gameType: ChallengeGameType,
  timezone: string,
  window: CampaignAccrualWindow | null,
): boolean {
  if (!window) return isCampaignEligibleAtTime(campaign, occurredAt, gameType, timezone);
  if (!campaign.isActive || campaign.winnerUserId) return false;
  if (!campaign.gameTypes.includes(gameType)) return false;
  if (isPointsAccrualExempt(campaign)) return false;
  if (!Number.isFinite(window.startMs) || !Number.isFinite(window.endMsExclusive)) return false;
  const atMs = occurredAt.getTime();
  return atMs >= window.startMs && atMs < window.endMsExclusive;
}

/**
 * Did this campaign already exist at `occurredAt`? Used only by callers passing
 * `requireCampaignCreatedBeforeOccurrence` to applyChallengeCampaignPoints (see
 * the note there). An unparseable created_at is not a licence to award — fail
 * closed, matching campaignWasLiveForOccurrence.
 */
function campaignExistedAt(campaign: ChallengeCampaign, occurredAt: Date): boolean {
  const createdAtMs = Date.parse(String(campaign.createdAt ?? ""));
  if (!Number.isFinite(createdAtMs)) return false;
  return occurredAt.getTime() >= createdAtMs;
}

// Exported for the game-winner resolver (lib/liveTriviaWinnerRewards.ts), which
// needs the same close boundary to avoid awarding a game that ran after the
// campaign's end date — kept here rather than copied so the two can't drift.
export function getCampaignCloseTimestampMs(
  campaign: Pick<ChallengeCampaign, "scheduleType" | "recurringType" | "endDate" | "endTime">,
): number | null {
  const isMultiDay = campaign.scheduleType === "multi_day" || campaign.scheduleType === "one_time";
  if (isMultiDay) {
    // Recurring multi-day campaigns have no fixed close — they repeat each period.
    if (campaign.recurringType && campaign.recurringType !== "none") return null;
    if (!campaign.endDate) return null;
    const endTime = String(campaign.endTime ?? "").trim();
    const boundary = endTime ? `${campaign.endDate}T${endTime}:59` : `${campaign.endDate}T23:59:59`;
    const parsed = Date.parse(boundary);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (!campaign.endDate) return null;
  const endTime = String(campaign.endTime ?? "").trim();
  const boundary = endTime
    ? `${campaign.endDate}T${endTime}:59.999Z`
    : `${campaign.endDate}T23:59:59.999Z`;
  const parsed = Date.parse(boundary);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Is this campaign inside its stored window right now? Closed (past its end) or not yet open (a
 * one-time window that starts later) → false. Read only: it never finalizes anything, so the TV
 * Prizes slide can use it. Time-of-day and weekday gates are ignored on purpose (a prize is
 * advertised all day).
 */
export function isCampaignWindowOpen(
  campaign: Pick<ChallengeCampaign, "scheduleType" | "recurringType" | "startDate" | "startTime" | "endDate" | "endTime">,
  nowMs: number,
): boolean {
  const closeAt = getCampaignCloseTimestampMs(campaign);
  if (closeAt !== null && nowMs > closeAt) return false;
  const isOneTime =
    (campaign.scheduleType === "multi_day" || campaign.scheduleType === "one_time") &&
    (!campaign.recurringType || campaign.recurringType === "none");
  if (isOneTime && campaign.startDate) {
    const startMs = Date.parse(
      campaign.startTime ? `${campaign.startDate}T${campaign.startTime}:00` : `${campaign.startDate}T00:00:00`,
    );
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  return true;
}

/** A points target is real only for a points-target prize; game-winner and ranked prizes store a placeholder. */
export function hasPointsTarget(challengeMode: string | null | undefined, winCondition: string | null | undefined): boolean {
  return challengeMode === "progress" && normalizeWinCondition(winCondition) === "points_threshold";
}

function isLeaderboardCampaignClosed(campaign: ChallengeCampaign, now: Date): boolean {
  if (campaign.challengeMode !== "leaderboard" || campaign.winnerUserId) return false;
  const closeAt = getCampaignCloseTimestampMs(campaign);
  if (closeAt !== null) {
    return now.getTime() > closeAt;
  }
  return !campaign.isActive;
}

async function listLeaderboardProgressRows(params: {
  challengeId: string;
  venueId?: string;
  cycleStart?: Date;
}): Promise<ChallengeLeaderboardProgressRow[]> {
  assertConfigured();
  let query = supabaseAdmin!
    .from("challenge_campaign_progress")
    .select("user_id, points_earned, updated_at")
    .eq("challenge_id", params.challengeId)
    .limit(5000);
  if (params.venueId) {
    query = query.eq("venue_id", params.venueId);
  }
  if (params.cycleStart) {
    query = query.eq("cycle_start", params.cycleStart.toISOString());
  }

  const { data, error } = await query.returns<Array<{ user_id: string; points_earned: number; updated_at: string }>>();
  if (error || !data) {
    throw new Error(error?.message ?? "Failed to load challenge leaderboard progress.");
  }
  if (data.length === 0) return [];

  const userIds = Array.from(new Set(data.map((row) => row.user_id).filter(Boolean)));
  const { data: userRows, error: userError } = await supabaseAdmin!
    .from("users")
    .select("id, username")
    .in("id", userIds)
    .returns<Array<{ id: string; username: string }>>();
  if (userError) {
    throw new Error(userError.message ?? "Failed to load challenge leaderboard users.");
  }
  const usernameById = new Map<string, string>((userRows ?? []).map((row) => [row.id, row.username]));

  return data.map((row) => ({
    userId: row.user_id,
    username: usernameById.get(row.user_id) ?? "Player",
    pointsEarned: Math.max(0, Number(row.points_earned ?? 0)),
    updatedAt: row.updated_at,
  }));
}

async function getLeaderboardSnapshotViaRpc(params: {
  challengeId: string;
  venueId: string;
  viewerUserId?: string;
  displayLimit: number;
  tiebreaker: ChallengeLeaderboardTiebreaker;
  cycleStart?: Date;
}): Promise<{ topEntries: ChallengeLeaderboardEntry[]; viewer: ChallengeLeaderboardViewer | null } | null> {
  assertConfigured();
  const viewerUserId = String(params.viewerUserId ?? "").trim();
  const { data, error } = await supabaseAdmin!.rpc("get_challenge_leaderboard_snapshot", {
    p_challenge_id: params.challengeId,
    p_venue_id: params.venueId,
    p_viewer_user_id: viewerUserId || null,
    p_limit: normalizeLeaderboardDisplayLimit(params.displayLimit),
    p_tiebreaker: params.tiebreaker,
    p_cycle_start: params.cycleStart ? params.cycleStart.toISOString() : null,
  });

  if (error || !Array.isArray(data)) {
    return null;
  }

  const rows = data as ChallengeLeaderboardRpcRow[];
  const topEntries = rows
    .filter((row) => row.in_top)
    .sort((a, b) => Number(a.rank_position) - Number(b.rank_position))
    .map((row) => ({
      rank: Math.max(1, Number(row.rank_position)),
      userId: row.user_id,
      username: row.username ?? "Player",
      points: Math.max(0, Number(row.points_earned ?? 0)),
      updatedAt: row.updated_at,
    }));

  const viewerRow = rows.find((row) => row.is_viewer);
  const viewer: ChallengeLeaderboardViewer | null = viewerUserId
    ? viewerRow
      ? {
          rank: Math.max(1, Number(viewerRow.rank_position)),
          userId: viewerRow.user_id,
          username: viewerRow.username ?? "Player",
          points: Math.max(0, Number(viewerRow.points_earned ?? 0)),
          inTop: Boolean(viewerRow.in_top),
        }
      : {
          rank: null,
          userId: viewerUserId,
          username: null,
          points: 0,
          inTop: false,
        }
    : null;

  return { topEntries, viewer };
}

async function getLeaderboardWinnerUserId(params: {
  campaignId: string;
  tiebreaker: ChallengeLeaderboardTiebreaker;
}): Promise<{ userId: string; venueId: string } | null> {
  assertConfigured();
  const updatedAtAscending = params.tiebreaker !== "latest_activity";
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaign_progress")
    .select("user_id, venue_id")
    .eq("challenge_id", params.campaignId)
    .order("points_earned", { ascending: false })
    .order("updated_at", { ascending: updatedAtAscending })
    .order("user_id", { ascending: true })
    .limit(1)
    .maybeSingle<{ user_id: string; venue_id: string }>();
  if (error) {
    throw new Error(error.message ?? "Failed to determine leaderboard winner.");
  }
  return data ? { userId: data.user_id, venueId: data.venue_id } : null;
}

async function getLeaderboardSnapshotForCampaign(params: {
  campaign: ChallengeCampaign;
  venueId: string;
  viewerUserId?: string;
  now?: Date;
}): Promise<{ topEntries: ChallengeLeaderboardEntry[]; viewer: ChallengeLeaderboardViewer | null; isBetweenCycles?: boolean; nextCycleStart?: string }> {
  const effectiveNow = params.now ?? new Date();
  const venueTimezone = await getVenueTimezone(params.venueId);
  const cycleStart = computeCycleStart(params.campaign, effectiveNow, venueTimezone);

  const isRecurring = params.campaign.recurringType && params.campaign.recurringType !== "none";
  if (isRecurring) {
    const cycleEnd = computeCycleEnd(params.campaign, cycleStart, venueTimezone);
    if (effectiveNow.getTime() > cycleEnd.getTime()) {
      const nextCycleStart = computeNextCycleStart(params.campaign, cycleStart, venueTimezone);
      const prevRpc = await getLeaderboardSnapshotViaRpc({
        challengeId: params.campaign.id,
        venueId: params.venueId,
        viewerUserId: params.viewerUserId,
        displayLimit: params.campaign.leaderboardDisplayLimit,
        tiebreaker: params.campaign.leaderboardTiebreaker,
        cycleStart,
      });
      const prevData = prevRpc ?? { topEntries: [], viewer: null };
      return { ...prevData, isBetweenCycles: true, nextCycleStart: nextCycleStart.toISOString() };
    }
  }

  const viaRpc = await getLeaderboardSnapshotViaRpc({
    challengeId: params.campaign.id,
    venueId: params.venueId,
    viewerUserId: params.viewerUserId,
    displayLimit: params.campaign.leaderboardDisplayLimit,
    tiebreaker: params.campaign.leaderboardTiebreaker,
    cycleStart,
  });
  if (viaRpc) return viaRpc;

  const rows = await listLeaderboardProgressRows({
    challengeId: params.campaign.id,
    venueId: params.venueId,
    cycleStart,
  });

  const snapshot = buildChallengeLeaderboardSnapshot(rows, {
    displayLimit: params.campaign.leaderboardDisplayLimit,
    viewerUserId: params.viewerUserId,
    tiebreaker: params.campaign.leaderboardTiebreaker,
  });
  return { topEntries: snapshot.topEntries, viewer: snapshot.viewer };
}

async function finalizeClosedLeaderboardCampaigns(
  campaigns: ChallengeCampaign[],
  now: Date
): Promise<Map<string, string>> {
  assertConfigured();
  const finalizedWinnerByCampaignId = new Map<string, string>();
  const candidates = campaigns.filter((campaign) => isLeaderboardCampaignClosed(campaign, now));
  for (const campaign of candidates) {
    const winner = await getLeaderboardWinnerUserId({
      campaignId: campaign.id,
      tiebreaker: campaign.leaderboardTiebreaker,
    });
    if (!winner) continue;

    const { data: updatedRow } = await supabaseAdmin!
      .from("challenge_campaigns")
      .update({ winner_user_id: winner.userId, is_active: false })
      .eq("id", campaign.id)
      .is("winner_user_id", null)
      .select("id, winner_user_id")
      .maybeSingle<{ id: string; winner_user_id: string | null }>();
    if (updatedRow?.id && updatedRow.winner_user_id) {
      finalizedWinnerByCampaignId.set(updatedRow.id, updatedRow.winner_user_id);
      if (campaignHasPrize(campaign)) {
        const prizeExpiresAt = new Date(now.getTime() + PRIZE_EXPIRY_MS).toISOString();
        await supabaseAdmin!
          .from("challenge_campaign_redemptions")
          .upsert(
            {
              challenge_id: campaign.id,
              winner_user_id: winner.userId,
              venue_id: winner.venueId,
              cycle_start: new Date(0).toISOString(),
              prize_expires_at: prizeExpiresAt,
              ...redemptionPrizeSnapshot(campaign),
            },
            { onConflict: "challenge_id,winner_user_id,cycle_start", ignoreDuplicates: true }
          );
        await createNotification({
          userId: winner.userId,
          message: `You won a prize in "${campaign.name}"! Tap here to view your coupon before it expires.`,
          type: "success",
          linkUrl: "/redeem-prizes",
        });
      }
    }
  }
  return finalizedWinnerByCampaignId;
}

// For each closed cycle of recurring leaderboard campaigns, record the winner in
// challenge_cycle_winners and create a redemption row — but leave the campaign
// active so it recurs next week.
async function finalizeClosedRecurringCycles(campaigns: ChallengeCampaign[], now: Date): Promise<void> {
  assertConfigured();
  const candidates = campaigns.filter(
    (c) =>
      c.challengeMode === "leaderboard" &&
      c.recurringType &&
      c.recurringType !== "none" &&
      c.isActive &&
      !c.winnerUserId
  );
  if (candidates.length === 0) return;

  for (const campaign of candidates) {
    const venueIds = campaign.venueIds ?? [];
    if (venueIds.length === 0) continue;
    const venueId = venueIds[0];

    const timezone = await getVenueTimezone(venueId);
    const currentCycleStart = computeCycleStart(campaign, now, timezone);
    const createdAt = new Date(campaign.createdAt ?? 0);

    let probe = currentCycleStart;
    for (let i = 0; i < 8; i++) {
      if (probe.getTime() < createdAt.getTime()) break;
      const cycleEnd = computeCycleEnd(campaign, probe, timezone);

      if (now.getTime() <= cycleEnd.getTime()) {
        // Cycle still open — step back one period (a calendar day/month/year for
        // calendar recurrences, one week otherwise).
        probe = computePreviousCycleStart(campaign, probe, timezone);
        continue;
      }

      const cycleStartIso = probe.toISOString();

      const { data: existingWinner } = await supabaseAdmin!
        .from("challenge_cycle_winners")
        .select("id")
        .eq("challenge_id", campaign.id)
        .eq("cycle_start", cycleStartIso)
        .maybeSingle<{ id: string }>();

      if (existingWinner) break; // All earlier cycles already handled

      const winner = await getCycleWinnerForCampaign({
        campaignId: campaign.id,
        cycleStart: probe,
        tiebreaker: campaign.leaderboardTiebreaker,
      });

      if (winner) {
        await supabaseAdmin!
          .from("challenge_cycle_winners")
          .insert({
            challenge_id: campaign.id,
            cycle_start: cycleStartIso,
            winner_user_id: winner.userId,
            venue_id: winner.venueId,
            points_earned: winner.pointsEarned,
            prize_type: campaign.prizeType ?? null,
            prize_gift_certificate_amount: campaign.prizeGiftCertificateAmount ?? null,
          })
          .select()
          .maybeSingle();

        if (campaignHasPrize(campaign)) {
          const prizeExpiresAt = new Date(now.getTime() + PRIZE_EXPIRY_MS).toISOString();
          await supabaseAdmin!
            .from("challenge_campaign_redemptions")
            .upsert(
              {
                challenge_id: campaign.id,
                winner_user_id: winner.userId,
                venue_id: winner.venueId,
                cycle_start: cycleStartIso,
                prize_expires_at: prizeExpiresAt,
                ...redemptionPrizeSnapshot(campaign),
              },
              { onConflict: "challenge_id,winner_user_id,cycle_start", ignoreDuplicates: true }
            );
          await createNotification({
            userId: winner.userId,
            message: `You won a prize in "${campaign.name}"! Tap here to view your coupon before it expires.`,
            type: "success",
            linkUrl: "/redeem-prizes",
          });
        }
      }

      probe = computePreviousCycleStart(campaign, probe, timezone);
    }
  }
}

function assertConfigured() {
  if (!supabaseAdmin) {
    throw new Error("Supabase admin client is not configured.");
  }
}

export async function listChallengeCampaigns(params: {
  venueId?: string;
  includeInactive?: boolean;
  includeResolved?: boolean;
  /** Phase 9a: scope to campaigns created by this owner (null/absent = all). */
  createdByOwnerId?: string | null;
  /**
   * Also read the pickem_* columns in this same query and attach each Pick 'Em Prize's terms (the
   * venue Prizes panel needs its window: plan Phase 7.2). The columns missing → retried once without
   * them, and those prizes carry no terms.
   */
  withPickEmTerms?: boolean;
} = {}): Promise<ChallengeCampaign[]> {
  assertConfigured();
  const includeInactive = Boolean(params.includeInactive);
  const includeResolved = Boolean(params.includeResolved);

  const readCampaigns = (columns: string) => {
    let query = supabaseAdmin!
      .from("challenge_campaigns")
      .select(columns)
      .order("display_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(200);

    if (!includeInactive) {
      query = query.eq("is_active", true);
    }
    if (!includeResolved) {
      query = query.is("winner_user_id", null);
    }
    // Phase 9a: owner-scoped listing filters to a single owner's campaigns.
    if (params.createdByOwnerId) {
      query = query.eq("created_by_owner_id", params.createdByOwnerId);
    }
    // Push the venue scope into the WHERE clause (not just the in-memory filter
    // below) so the 200-row cap applies PER VENUE instead of globally — without
    // this, a venue's campaign can be truncated by unrelated campaigns at other
    // venues filling the cap first. venue_ids = '{}' means "global" (matches
    // every venue), so it's kept alongside the overlap check.
    if (params.venueId) {
      query = query.or(`venue_ids.ov.{${params.venueId}},venue_ids.eq.{}`);
    }
    return query.returns<Array<ChallengeCampaignRow & Partial<PickEmPrizeTermsRow>>>();
  };

  let read = await readCampaigns(
    params.withPickEmTerms ? `${CAMPAIGN_SELECT_COLUMNS}, ${PICKEM_PRIZE_COLUMNS}` : CAMPAIGN_SELECT_COLUMNS,
  );
  if (params.withPickEmTerms && read.error && isMissingColumn(read.error, "pickem_")) {
    console.error("[PickEmPrize] terms-columns-missing");
    read = await readCampaigns(CAMPAIGN_SELECT_COLUMNS);
  }
  const { data, error } = read;
  if (error || !data) {
    throw new Error(error?.message ?? "Failed to load challenge campaigns.");
  }
  const pickemTermsOfRow = (row: ChallengeCampaignRow & Partial<PickEmPrizeTermsRow>): PickEmPrizeTerms | null =>
    params.withPickEmTerms && row.reward_definition_id?.trim() === PICKEM_PRIZE_DEFINITION_ID && row.pickem_window !== undefined
      ? mapPickEmPrizeTerms(row as PickEmPrizeTermsRow)
      : null;

  const now = new Date();
  const parsedCampaigns = data.map((row) => mapCampaignRow(row));
  const [finalizedWinnerByCampaignId] = await Promise.all([
    finalizeClosedLeaderboardCampaigns(parsedCampaigns, now),
    finalizeClosedRecurringCycles(parsedCampaigns, now),
  ]);
  if (finalizedWinnerByCampaignId.size > 0) {
    for (const row of data) {
      const winnerUserId = finalizedWinnerByCampaignId.get(row.id);
      if (winnerUserId) {
        row.winner_user_id = winnerUserId;
        row.is_active = false;
      }
    }
  }

  const winnerIds = Array.from(new Set(data.map((row) => row.winner_user_id).filter(Boolean))) as string[];
  const winnerNameById = new Map<string, string>();
  if (winnerIds.length > 0) {
    const { data: winners } = await supabaseAdmin!
      .from("users")
      .select("id, username")
      .in("id", winnerIds)
      .returns<Array<{ id: string; username: string }>>();
    for (const winner of winners ?? []) {
      winnerNameById.set(winner.id, winner.username);
    }
  }

  let mapped = data.map((row) => {
    const campaign = mapCampaignRow(row, row.winner_user_id ? winnerNameById.get(row.winner_user_id) ?? null : null);
    const pickemTerms = pickemTermsOfRow(row);
    return pickemTerms ? { ...campaign, ...pickemTerms } : campaign;
  });
  if (!includeInactive) {
    mapped = mapped.filter((campaign) => campaign.isActive);
  }
  if (!includeResolved) {
    mapped = mapped.filter((campaign) => !campaign.winnerUserId);
  }
  if (!params.venueId) {
    return mapped;
  }
  return mapped.filter((campaign) => campaignMatchesVenue(campaign, params.venueId ?? ""));
}

export async function listChallengeCampaignProgress(params: {
  challengeId?: string;
  venueId?: string;
  userId?: string;
} = {}): Promise<ChallengeCampaignProgress[]> {
  assertConfigured();
  let query = supabaseAdmin!
    .from("challenge_campaign_progress")
    .select("id, challenge_id, user_id, venue_id, points_earned, updated_at")
    .order("updated_at", { ascending: false })
    .limit(500);
  if (params.challengeId) query = query.eq("challenge_id", params.challengeId);
  if (params.venueId) query = query.eq("venue_id", params.venueId);
  if (params.userId) query = query.eq("user_id", params.userId);
  const { data, error } = await query.returns<ChallengeCampaignProgressRow[]>();
  if (error || !data) {
    throw new Error(error?.message ?? "Failed to load challenge progress.");
  }
  return data.map((row) => mapProgressRow(row));
}

type AlcoholColumns = {
  name?: unknown;
  rules?: unknown;
  venue_ids?: unknown;
  prize_type?: unknown;
  prize_kind?: unknown;
  prize_menu_item?: unknown;
  prize_menu_item_name?: unknown;
};

/** A row's columns as the alcohol check reads them (lib/alcoholPrizeGuard.ts). */
const alcoholFieldsOf = (row: AlcoholColumns) => ({
  name: String(row.name ?? ""),
  rules: String(row.rules ?? ""),
  venueIds: Array.isArray(row.venue_ids) ? row.venue_ids.map(String) : [],
  prizeType: (row.prize_type as PrizeType | null | undefined) ?? null,
  prizeKind: normalizePrizeKind(row.prize_kind as RewardPrizeKind | null | undefined),
  prizeMenuItem: normalizeMenuItem(row.prize_menu_item as RewardMenuItem | null | undefined),
  prizeMenuItemName: (row.prize_menu_item_name as string | null | undefined) ?? null,
});

/**
 * An edit is checked as the whole prize it leaves behind, so a prize that has become refused can't be saved again until it changes
 * (docs/instagram-growth-plan.md L1). Only an edit that touches what is won, where, or its words, or switches it on, is checked:
 * switching a prize off, finishing one and moving its games always work, and cost no extra read.
 */
const refuseAlcoholEdit = async (id: string, update: Record<string, unknown>): Promise<void> => {
  const touched = ["name", "rules", "venue_ids", "prize_type", "prize_kind"].some((column) => column in update);
  if (update.is_active === false || !(touched || update.is_active === true)) return;
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .select("name, rules, venue_ids, prize_type, prize_kind, prize_menu_item, prize_menu_item_name, place_prizes, pickem_tiers")
    .eq("id", id)
    .maybeSingle<AlcoholColumns & { place_prizes: unknown; pickem_tiers: unknown }>();
  if (error) throw new Error(error.message);
  if (!data) return;
  await refuseAlcoholPrize({
    ...alcoholFieldsOf({ ...data, ...update }),
    placePrizes: normalizePlacePrizes(data.place_prizes),
    pickemTiers: normalizePickEmPrizeTiers(data.pickem_tiers),
  });
};

export async function createChallengeCampaign(input: {
  name: string;
  imageUrl?: string;
  imageScale?: number;
  imageFocusX?: number;
  imageFocusY?: number;
  imageFit?: ChallengeImageFitMode;
  rules: string;
  venueIds?: string[];
  scheduleType?: ChallengeScheduleType;
  activeDays?: string[];
  startDate?: string;
  startTime?: string;
  endDay?: string;
  endTime?: string;
  endDate?: string;
  gameTypes?: string[];
  challengeMode?: ChallengeMode;
  leaderboardDisplayLimit?: number;
  leaderboardTiebreaker?: ChallengeLeaderboardTiebreaker;
  pointMultiplier?: number;
  pointsRequiredToWin?: number;
  recurringType?: CampaignRecurringType;
  displayOrder?: number | null;
  prizeType?: PrizeType | null;
  prizeGiftCertificateAmount?: number | null;
  // ── Rewards (Phase 2) ──
  winnerQuota?: number;
  rewardDefinitionId?: string | null;
  prizeKind?: RewardPrizeKind | null;
  prizeMenuItem?: RewardMenuItem | null;
  prizeMenuItemName?: string | null;
  prizeDiscountKind?: RewardDiscountKind | null;
  prizeDiscountValue?: number | null;
  /**
   * POS plan Phase 1: a percent-off prize's value at the register, in cents
   * (lib/pos/prizeValue.ts). Written ONLY when set — see the insert below.
   */
  prizePosValueCents?: number | null;
  /**
   * Square scannable prizes S1: "gift_card" = this dollar-off menu prize becomes a scannable
   * Square gift card. Written ONLY when "gift_card" (null/"discount" mean the same thing and
   * write nothing) — see the insert below. Refused on any other prize shape.
   */
  prizePosDelivery?: PrizePosDelivery | null;
  isActive?: boolean;
  /** Phase 9a: stamp the creating owner (null/absent = admin-created). */
  createdByOwnerId?: string | null;
  /** Rewards: "game_winner" resolves via the resolver cron, not points accrual. */
  winCondition?: ChallengeWinCondition;
  /**
   * Game-winner rewards: the scheduled games this reward is pinned to. Omit (or
   * null) to keep the legacy "award at every game" behavior. Callers must have
   * validated the selection against the venue's real schedule first —
   * validateGameWinnerSlots in lib/rewardGameSlots.ts is the gate.
   */
  gameWinnerSlots?: ChallengeGameWinnerSlot[] | null;
  /**
   * NFL Pick 'Em rewards only: which weeks the campaign covers. Omit (or null)
   * for every non-NFL reward. See `NFLWeekScope` in types/index.ts.
   */
  nflWeekScope?: NFLWeekScope | null;
  /**
   * Weekly places rewards only: one prize per place (validated by createReward). Written only
   * when set, like the POS columns, so every other reward's insert is unchanged.
   */
  placePrizes?: RewardPlacePrize[] | null;
  /** Competitive rewards' optional minimum players (2-100). Written only when set. */
  minPlayers?: number | null;
  /**
   * Super Bowl Squares prizes only: the moments that pay (validated by createReward). Written only
   * when set, so every other reward's insert is unchanged even before 20261019131139 is applied.
   */
  squaresMoments?: SquaresMoment[] | null;
  /**
   * March Madness bracket prizes only: the brackets that pay (validated by createReward). Written
   * only when set, so every other reward's insert is unchanged even before 20261019213121 is applied.
   */
  bracketKeys?: BracketPrizeKey[] | null;
  /**
   * Pick 'Em Prizes only (validated by createReward): scope, window, and how it's won. Written only
   * when set, so every other reward's insert is unchanged even before 20261031200417 is applied.
   */
  pickemScope?: PickEmPrizeScope | null;
  pickemWindow?: PickEmPrizeWindow | null;
  pickemPickLimit?: number | null;
  pickemTiers?: PickEmPrizeTier[] | null;
  pickemMinPicks?: number | null;
}): Promise<ChallengeCampaign> {
  assertConfigured();
  const name = String(input.name ?? "").trim();
  if (!name) throw new Error("Challenge name is required.");
  const rules = String(input.rules ?? "").trim();
  if (!rules) throw new Error("Challenge rules are required.");
  const challengeMode = normalizeChallengeMode(input.challengeMode);
  const prizeKind = normalizePrizeKind(input.prizeKind);
  // Gift-card amount lives in prize_gift_certificate_amount (reused). It's set by
  // either a legacy gift_certificate prizeType or a new gift_card prizeKind.
  const giftCardAmount =
    (input.prizeType === "gift_certificate" || prizeKind === "gift_card") && Number.isFinite(input.prizeGiftCertificateAmount)
      ? Math.max(0.01, Number(input.prizeGiftCertificateAmount))
      : null;
  const prizePosDelivery = normalizePrizePosDelivery(input.prizePosDelivery);
  const squaresMoments = normalizeSquaresMoments(input.squaresMoments ?? null);
  const bracketKeys = normalizeBracketPrizeKeys(input.bracketKeys ?? null);
  const pickemTerms = pickemTermsOf(input);
  const pickemTermsRow = pickemTerms ? serializePickEmPrizeTerms(pickemTerms) : {};
  if (
    prizePosDelivery === "gift_card" &&
    !prizeCanBeScannableGiftCard(prizeKind, prizeKind === "menu_item" ? normalizeDiscountKind(input.prizeDiscountKind) : null)
  ) {
    throw new Error(PRIZE_POS_DELIVERY_INVALID_MESSAGE);
  }

  const row = {
    name,
    image_url: String(input.imageUrl ?? "").trim() || null,
    image_scale: Number.isFinite(input.imageScale) ? clamp(Number(input.imageScale), 0.6, 2.5) : 1,
    image_focus_x: Number.isFinite(input.imageFocusX) ? clamp(Number(input.imageFocusX), 0, 100) : 50,
    image_focus_y: Number.isFinite(input.imageFocusY) ? clamp(Number(input.imageFocusY), 0, 100) : 50,
    image_fit: VALID_IMAGE_FITS.includes((input.imageFit ?? "cover") as ChallengeImageFitMode) ? (input.imageFit ?? "cover") : "cover",
    rules,
    venue_ids: Array.from(new Set((input.venueIds ?? []).map((value) => String(value).trim()).filter(Boolean))),
    schedule_type: (() => {
      const isMulti = input.scheduleType === "multi_day" || input.scheduleType === "one_time";
      if (!isMulti) return "recurring";
      return (input.recurringType && input.recurringType !== "none") ? "multi_day" : "one_time";
    })() as ChallengeScheduleType,
    active_days: normalizeDays(input.activeDays),
    start_date: String(input.startDate ?? "").trim() || null,
    start_time: String(input.startTime ?? "").trim() || null,
    end_day: String(input.endDay ?? "").trim() || null,
    end_time: String(input.endTime ?? "").trim() || null,
    end_date: String(input.endDate ?? "").trim() || null,
    game_types: normalizeGameTypes(input.gameTypes),
    challenge_mode: challengeMode,
    leaderboard_display_limit: normalizeLeaderboardDisplayLimit(input.leaderboardDisplayLimit),
    leaderboard_tiebreaker: normalizeLeaderboardTiebreaker(input.leaderboardTiebreaker),
    point_multiplier: Number.isFinite(input.pointMultiplier) ? Math.max(0.001, Number(input.pointMultiplier)) : 1,
    points_required_to_win: Number.isFinite(input.pointsRequiredToWin)
      ? Math.max(1, Math.round(Number(input.pointsRequiredToWin)))
      : 100,
    recurring_type: (input.recurringType ?? "none") as CampaignRecurringType,
    display_order: input.displayOrder ?? null,
    prize_type: VALID_PRIZE_TYPES.includes(input.prizeType as PrizeType) ? input.prizeType : null,
    prize_gift_certificate_amount: giftCardAmount,
    win_condition: normalizeWinCondition(input.winCondition),
    winner_quota: normalizeWinnerQuota(input.winnerQuota),
    game_winner_slots: serializeGameWinnerSlots(input.gameWinnerSlots),
    nfl_week_scope: serializeNFLWeekScope(input.nflWeekScope),
    reward_definition_id: String(input.rewardDefinitionId ?? "").trim() || null,
    prize_kind: prizeKind,
    prize_menu_item: prizeKind === "menu_item" ? normalizeMenuItem(input.prizeMenuItem) : null,
    prize_menu_item_name:
      prizeKind === "menu_item" && normalizeMenuItem(input.prizeMenuItem) === "other"
        ? String(input.prizeMenuItemName ?? "").trim() || null
        : null,
    prize_discount_kind: prizeKind === "menu_item" ? normalizeDiscountKind(input.prizeDiscountKind) : null,
    prize_discount_value:
      prizeKind === "menu_item" && Number.isFinite(input.prizeDiscountValue)
        ? Math.max(0, Number(input.prizeDiscountValue))
        : null,
    is_active: input.isActive ?? true,
    created_by_owner_id: input.createdByOwnerId ?? null,
    // Only when set: the column arrives in 20261004192844_pos_foundation.sql, and a cap can
    // only be asked for once a venue has a POS connection (which needs that migration), so a
    // deploy that runs ahead of the migration never sends an unknown column.
    ...(Number.isInteger(input.prizePosValueCents) && prizeKind === "menu_item"
      ? { prize_pos_value_cents: input.prizePosValueCents }
      : {}),
    // Same rule for the delivery (20261007030714_square_scannable_prizes.sql): only "gift_card"
    // is ever sent, so a deploy ahead of the migration still saves every ordinary reward.
    ...(prizePosDelivery === "gift_card" ? { prize_pos_delivery: "gift_card" } : {}),
    // 20261014010000_live_trivia_ranked_places.sql checks both: place_prizes is set exactly
    // when the reward is ranked_places, min_players only on a competitive reward.
    ...(input.placePrizes && input.placePrizes.length > 0
      ? { place_prizes: serializePlacePrizes(input.placePrizes) }
      : {}),
    ...(Number.isInteger(input.minPlayers) ? { min_players: input.minPlayers } : {}),
    ...(squaresMoments ? { squares_moments: squaresMoments } : {}),
    ...(bracketKeys ? { bracket_keys: bracketKeys } : {}),
    ...pickemTermsRow,
  };
  // The prize as it will be stored, plus the places and tiers as they were asked for.
  await refuseAlcoholPrize({
    ...alcoholFieldsOf(row),
    placePrizes: input.placePrizes ?? null,
    pickemTiers: input.pickemTiers ?? null,
  });

  const { data, error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .insert(row)
    .select(CAMPAIGN_SELECT_COLUMNS)
    .single<ChallengeCampaignRow>();
  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create challenge campaign.");
  }
  const created = mapCampaignRow(data);
  return {
    ...created,
    ...(squaresMoments ? { squaresMoments } : {}),
    ...(bracketKeys ? { bracketKeys } : {}),
    ...(pickemTerms ?? {}),
  };
}

export async function updateChallengeCampaign(input: {
  id: string;
  name?: string;
  imageUrl?: string;
  imageScale?: number;
  imageFocusX?: number;
  imageFocusY?: number;
  imageFit?: ChallengeImageFitMode;
  rules?: string;
  venueIds?: string[];
  scheduleType?: ChallengeScheduleType;
  activeDays?: string[];
  startDate?: string;
  startTime?: string;
  endDay?: string;
  endTime?: string;
  endDate?: string;
  gameTypes?: string[];
  challengeMode?: ChallengeMode;
  leaderboardDisplayLimit?: number;
  leaderboardTiebreaker?: ChallengeLeaderboardTiebreaker;
  pointMultiplier?: number;
  pointsRequiredToWin?: number;
  recurringType?: CampaignRecurringType;
  displayOrder?: number | null;
  winnerUserId?: string | null;
  prizeType?: PrizeType | null;
  prizeGiftCertificateAmount?: number | null;
  // ── Rewards (Phase 2) ──
  winnerQuota?: number;
  rewardDefinitionId?: string | null;
  prizeKind?: RewardPrizeKind | null;
  prizeMenuItem?: RewardMenuItem | null;
  prizeMenuItemName?: string | null;
  prizeDiscountKind?: RewardDiscountKind | null;
  prizeDiscountValue?: number | null;
  /**
   * Game-winner slot pinning. Pass the surviving slots when a schedule change
   * shrinks a reward; pass null to fall back to "award at every game". Absent
   * leaves the column untouched.
   */
  gameWinnerSlots?: ChallengeGameWinnerSlot[] | null;
  /** NFL Pick 'Em rewards only. Pass null to clear. Absent leaves the column untouched. */
  nflWeekScope?: NFLWeekScope | null;
  /**
   * Square scannable prizes S1. Must come WITH `prizeKind` (the rule depends on the prize
   * shape); null/"discount" clears it. Absent leaves the column untouched — the database
   * shape check refuses a prize edit that would strand "gift_card" on a non-dollar prize.
   */
  prizePosDelivery?: PrizePosDelivery | null;
  isActive?: boolean;
}): Promise<ChallengeCampaign> {
  assertConfigured();
  const id = String(input.id ?? "").trim();
  if (!id) throw new Error("Challenge id is required.");

  const update: Record<string, unknown> = {};
  if (typeof input.name === "string") update.name = input.name.trim();
  if (typeof input.imageUrl === "string") update.image_url = input.imageUrl.trim() || null;
  if (Number.isFinite(input.imageScale)) update.image_scale = clamp(Number(input.imageScale), 0.6, 2.5);
  if (Number.isFinite(input.imageFocusX)) update.image_focus_x = clamp(Number(input.imageFocusX), 0, 100);
  if (Number.isFinite(input.imageFocusY)) update.image_focus_y = clamp(Number(input.imageFocusY), 0, 100);
  if (typeof input.imageFit === "string" && VALID_IMAGE_FITS.includes(input.imageFit)) update.image_fit = input.imageFit;
  if (typeof input.rules === "string") update.rules = input.rules.trim();
  if (Array.isArray(input.venueIds)) update.venue_ids = Array.from(new Set(input.venueIds.map((v) => String(v).trim()).filter(Boolean)));
  if (typeof input.scheduleType === "string") {
    const isMulti = input.scheduleType === "multi_day" || input.scheduleType === "one_time";
    if (!isMulti) {
      update.schedule_type = "recurring";
    } else {
      const isRecurring = typeof input.recurringType === "string" && input.recurringType !== "none";
      update.schedule_type = isRecurring ? "multi_day" : "one_time";
    }
  }
  if (Array.isArray(input.activeDays)) update.active_days = normalizeDays(input.activeDays);
  if (typeof input.startDate === "string") update.start_date = input.startDate.trim() || null;
  if (typeof input.startTime === "string") update.start_time = input.startTime.trim() || null;
  if (typeof input.endDay === "string") update.end_day = input.endDay.trim() || null;
  if (typeof input.endTime === "string") update.end_time = input.endTime.trim() || null;
  if (typeof input.endDate === "string") update.end_date = input.endDate.trim() || null;
  if (Array.isArray(input.gameTypes)) update.game_types = normalizeGameTypes(input.gameTypes);
  if (typeof input.challengeMode === "string") update.challenge_mode = normalizeChallengeMode(input.challengeMode);
  if (Number.isFinite(input.leaderboardDisplayLimit)) {
    update.leaderboard_display_limit = normalizeLeaderboardDisplayLimit(input.leaderboardDisplayLimit);
  }
  if (typeof input.leaderboardTiebreaker === "string") {
    update.leaderboard_tiebreaker = normalizeLeaderboardTiebreaker(input.leaderboardTiebreaker);
  }
  if (Number.isFinite(input.pointMultiplier)) update.point_multiplier = Math.max(0.001, Number(input.pointMultiplier));
  if (Number.isFinite(input.pointsRequiredToWin)) update.points_required_to_win = Math.max(1, Math.round(Number(input.pointsRequiredToWin)));
  if (typeof input.recurringType === "string") update.recurring_type = input.recurringType;
  if (input.displayOrder !== undefined) update.display_order = input.displayOrder;
  if (input.winnerUserId !== undefined) update.winner_user_id = input.winnerUserId;
  if (input.prizeType !== undefined) {
    update.prize_type = VALID_PRIZE_TYPES.includes(input.prizeType as PrizeType) ? input.prizeType : null;
    update.prize_gift_certificate_amount =
      input.prizeType === "gift_certificate" && Number.isFinite(input.prizeGiftCertificateAmount)
        ? Math.max(0.01, Number(input.prizeGiftCertificateAmount))
        : null;
  }
  // ── Rewards (Phase 2) ── new prize model + quota. When prizeKind is provided it
  // takes precedence for the gift-card amount over the legacy prizeType block above.
  if (input.winnerQuota !== undefined && Number.isFinite(input.winnerQuota)) {
    update.winner_quota = normalizeWinnerQuota(input.winnerQuota);
  }
  if (input.gameWinnerSlots !== undefined) {
    update.game_winner_slots = serializeGameWinnerSlots(input.gameWinnerSlots);
  }
  if (input.nflWeekScope !== undefined) {
    update.nfl_week_scope = serializeNFLWeekScope(input.nflWeekScope);
  }
  if (input.rewardDefinitionId !== undefined) {
    update.reward_definition_id = String(input.rewardDefinitionId ?? "").trim() || null;
  }
  if (input.prizeKind !== undefined) {
    const kind = normalizePrizeKind(input.prizeKind);
    const menuItem = kind === "menu_item" ? normalizeMenuItem(input.prizeMenuItem) : null;
    update.prize_kind = kind;
    update.prize_menu_item = menuItem;
    update.prize_menu_item_name =
      menuItem === "other" ? String(input.prizeMenuItemName ?? "").trim() || null : null;
    update.prize_discount_kind = kind === "menu_item" ? normalizeDiscountKind(input.prizeDiscountKind) : null;
    update.prize_discount_value =
      kind === "menu_item" && Number.isFinite(input.prizeDiscountValue)
        ? Math.max(0, Number(input.prizeDiscountValue))
        : null;
    update.prize_gift_certificate_amount =
      kind === "gift_card" && Number.isFinite(input.prizeGiftCertificateAmount)
        ? Math.max(0.01, Number(input.prizeGiftCertificateAmount))
        : null;
    if (input.prizePosDelivery !== undefined) {
      const delivery = normalizePrizePosDelivery(input.prizePosDelivery);
      if (delivery === "gift_card" && !prizeCanBeScannableGiftCard(kind, update.prize_discount_kind as RewardDiscountKind | null)) {
        throw new Error(PRIZE_POS_DELIVERY_INVALID_MESSAGE);
      }
      update.prize_pos_delivery = delivery === "gift_card" ? "gift_card" : null;
    } else if (!prizeCanBeScannableGiftCard(kind, update.prize_discount_kind as RewardDiscountKind | null)) {
      // A new prize shape that can't be scannable clears a stored "gift_card" rather than
      // failing on challenge_campaigns_prize_pos_delivery_shape_check.
      update.prize_pos_delivery = null;
    }
  } else if (input.prizePosDelivery !== undefined) {
    throw new Error("prizePosDelivery must be sent together with prizeKind.");
  }
  if (typeof input.isActive === "boolean") update.is_active = input.isActive;
  await refuseAlcoholEdit(id, update);

  const { data, error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .update(update)
    .eq("id", id)
    .select(CAMPAIGN_SELECT_COLUMNS)
    .single<ChallengeCampaignRow>();
  if (error || !data) {
    throw new Error(error?.message ?? "Failed to update challenge campaign.");
  }

  let winnerUsername: string | null = null;
  if (data.winner_user_id) {
    const { data: winner } = await supabaseAdmin!
      .from("users")
      .select("username")
      .eq("id", data.winner_user_id)
      .maybeSingle<{ username: string }>();
    winnerUsername = winner?.username ?? null;
  }
  return mapCampaignRow(data, winnerUsername);
}

/** What a reward's redemption history looks like before deciding how to remove it. */
export type ChallengeCampaignRedemptionCounts = {
  /** Coupons ever awarded from this reward. */
  awarded: number;
  /** Of those, still sitting unredeemed in a player's wallet. */
  unredeemed: number;
  /** Of those, already walked up and redeemed at the venue. */
  redeemed: number;
};

/**
 * How many prizes a reward has paid out, so the partner can be told the real
 * consequence BEFORE choosing archive vs. delete. Read separately from the
 * delete itself because the confirm dialog needs it while the partner is still
 * deciding.
 */
export async function getChallengeCampaignRedemptionCounts(
  id: string,
): Promise<ChallengeCampaignRedemptionCounts> {
  assertConfigured();
  const challengeId = String(id ?? "").trim();
  if (!challengeId) throw new Error("Challenge id is required.");

  const { data, error } = await supabaseAdmin!
    .from("challenge_campaign_redemptions")
    .select("prize_redeemed_at")
    .eq("challenge_id", challengeId)
    .returns<Array<{ prize_redeemed_at: string | null }>>();
  if (error) throw new Error(error.message ?? "Failed to check redemption history.");

  const rows = data ?? [];
  const redeemed = rows.filter((row) => Boolean(row.prize_redeemed_at)).length;
  return { awarded: rows.length, unredeemed: rows.length - redeemed, redeemed };
}

export type DeleteChallengeCampaignResult = ChallengeCampaignRedemptionCounts & {
  /** What actually happened — never inferred by the caller. */
  outcome: "archived" | "deleted";
  /** Redeemed coupons kept as detached history by a hard delete. */
  redeemedKept: number;
};

/**
 * Remove a reward, in one of two explicitly chosen ways.
 *
 *  - `mode: "archive"` — `is_active = false`. The reward stops running and every
 *    coupon it ever awarded keeps working. The safe default.
 *  - `mode: "delete"`  — a real DELETE. UNREDEEMED coupons are voided along with
 *    it (that is what the partner is choosing), while ALREADY-REDEEMED coupons
 *    survive as detached history: `challenge_id` is nullable with
 *    `on delete set null` and each row carries an award-time snapshot of the
 *    reward's name/prize (supabase/migrations/20260726120000_…sql), so the record
 *    of what the venue handed out is not destroyed. `challenge_cycle_winners`
 *    still cascades — the multi-winner quota ledger is meaningless without the
 *    campaign it guards.
 *
 * This function no longer decides FOR the partner. It used to silently downgrade
 * a delete to a deactivate whenever any redemption existed while returning
 * `void`, so the API answered `ok: true` and the reward was still sitting in the
 * list after a "this cannot be undone" confirm. The mode is now the caller's, and
 * the returned outcome always states what really happened.
 */
export async function deleteChallengeCampaign(
  id: string,
  options: { mode: "archive" | "delete" } = { mode: "archive" },
): Promise<DeleteChallengeCampaignResult> {
  assertConfigured();
  const challengeId = String(id ?? "").trim();
  if (!challengeId) throw new Error("Challenge id is required.");

  const counts = await getChallengeCampaignRedemptionCounts(challengeId);

  if (options.mode === "archive") {
    const { error } = await supabaseAdmin!
      .from("challenge_campaigns")
      .update({ is_active: false })
      .eq("id", challengeId);
    if (error) throw new Error(error.message ?? "Failed to deactivate challenge campaign.");
    return { ...counts, outcome: "archived", redeemedKept: counts.redeemed };
  }

  // Capture the unredeemed row ids BEFORE deleting the campaign: once the
  // campaign is gone, `on delete set null` detaches these rows and
  // `.eq("challenge_id", challengeId)` can no longer find them to void.
  const { data: unredeemedRows, error: unredeemedError } = await supabaseAdmin!
    .from("challenge_campaign_redemptions")
    .select("id")
    .eq("challenge_id", challengeId)
    .is("prize_redeemed_at", null)
    .returns<Array<{ id: string }>>();
  if (unredeemedError) throw new Error(unredeemedError.message ?? "Failed to check unredeemed prizes.");
  const unredeemedIds = (unredeemedRows ?? []).map((row) => row.id);

  // Delete the campaign FIRST. If this succeeds but the cleanup below fails, the
  // worst case is a handful of leftover (harmless, detached) redemption rows —
  // never an active reward that keeps minting coupons after a failed delete.
  const { error } = await supabaseAdmin!.from("challenge_campaigns").delete().eq("id", challengeId);
  if (error) throw new Error(error.message ?? "Failed to delete challenge campaign.");

  // Void the unredeemed coupons explicitly rather than leaning on the cascade:
  // the FK is `on delete set null` now, so without this they would survive as
  // detached rows and keep showing up in players' wallets as claimable prizes
  // for a reward that no longer exists.
  if (unredeemedIds.length > 0) {
    const { error: voidError } = await supabaseAdmin!
      .from("challenge_campaign_redemptions")
      .delete()
      .in("id", unredeemedIds);
    if (voidError) throw new Error(voidError.message ?? "Failed to void unredeemed prizes.");
  }

  return { ...counts, outcome: "deleted", redeemedKept: counts.redeemed };
}

/**
 * Minimal ownership lookup for the owner-scoped competitions surface (Phase 9a):
 * just the fields needed to enforce "is this the creator, and does the owner
 * control the venue" before a delete. Returns null when the id doesn't exist.
 */
export async function getChallengeCampaignOwnership(
  id: string,
): Promise<{ id: string; createdByOwnerId: string | null; venueIds: string[] } | null> {
  assertConfigured();
  const challengeId = String(id ?? "").trim();
  if (!challengeId) return null;
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .select("id, created_by_owner_id, venue_ids")
    .eq("id", challengeId)
    .maybeSingle<{ id: string; created_by_owner_id: string | null; venue_ids: string[] | null }>();
  if (error) throw new Error(error.message ?? "Failed to load campaign.");
  if (!data) return null;
  return {
    id: data.id,
    createdByOwnerId: data.created_by_owner_id ?? null,
    venueIds: Array.isArray(data.venue_ids) ? data.venue_ids : [],
  };
}

/**
 * The prize definition a campaign was made from (`reward_definition_id`), or null when it has none
 * or the id doesn't exist. One read by id, for the admin PATCH's Pick 'Em Prize check (plan Phase
 * 7.6.1). Throws on a read error: that check must never read a failure as "not a Pick 'Em Prize".
 */
export async function getChallengeCampaignDefinitionId(id: string): Promise<string | null> {
  assertConfigured();
  const challengeId = String(id ?? "").trim();
  if (!CAMPAIGN_ID_PATTERN.test(challengeId)) return null;
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .select("reward_definition_id")
    .eq("id", challengeId)
    .maybeSingle<{ reward_definition_id: string | null }>();
  if (error) throw new Error(error.message ?? "Failed to load campaign.");
  return data?.reward_definition_id?.trim() || null;
}

export type ChallengeCycleWinnerRecord = {
  id: string;
  challengeId: string;
  cycleStart: string;
  /** Null when the winner deleted their account: the slot stays used, the name is gone. */
  winnerUserId: string | null;
  winnerUsername: string | null;
  venueId: string;
  pointsEarned: number;
  finalizedAt: string;
  prizeType: string | null;
  prizeRedeemedAt: string | null;
  /** "ranked_places" rewards only: the place won (1-3). Null on every other reward's rows. */
  place?: number | null;
};

export async function listChallengeCycleWinners(challengeId: string): Promise<ChallengeCycleWinnerRecord[]> {
  assertConfigured();
  const cid = String(challengeId ?? "").trim();
  if (!cid) throw new Error("challengeId is required.");

  const { data, error } = await supabaseAdmin!
    .from("challenge_cycle_winners")
    .select("id, challenge_id, cycle_start, winner_user_id, venue_id, points_earned, finalized_at, prize_type, place")
    .eq("challenge_id", cid)
    .order("cycle_start", { ascending: false })
    .order("place", { ascending: true, nullsFirst: false })
    .returns<Array<{
      id: string; challenge_id: string; cycle_start: string; winner_user_id: string | null;
      venue_id: string; points_earned: number; finalized_at: string; prize_type: string | null;
      place: number | null;
    }>>();
  if (error) throw new Error(error.message ?? "Failed to load cycle winners.");
  if (!data || data.length === 0) return [];

  const userIds = [...new Set(data.flatMap((r) => (r.winner_user_id ? [r.winner_user_id] : [])))];
  const { data: users } = await supabaseAdmin!
    .from("users")
    .select("id, username")
    .in("id", userIds)
    .returns<Array<{ id: string; username: string }>>();
  const usernameById = new Map((users ?? []).map((u) => [u.id, u.username]));

  const { data: redemptions } = await supabaseAdmin!
    .from("challenge_campaign_redemptions")
    .select("winner_user_id, cycle_start, prize_redeemed_at")
    .eq("challenge_id", cid)
    .returns<Array<{ winner_user_id: string; cycle_start: string; prize_redeemed_at: string | null }>>();
  const redemptionMap = new Map(
    (redemptions ?? []).map((r) => [`${r.winner_user_id}:${r.cycle_start}`, r.prize_redeemed_at])
  );

  return data.map((r) => ({
    id: r.id,
    challengeId: r.challenge_id,
    cycleStart: r.cycle_start,
    winnerUserId: r.winner_user_id,
    winnerUsername: r.winner_user_id ? usernameById.get(r.winner_user_id) ?? null : null,
    venueId: r.venue_id,
    pointsEarned: r.points_earned,
    finalizedAt: r.finalized_at,
    prizeType: r.prize_type,
    prizeRedeemedAt: r.winner_user_id ? redemptionMap.get(`${r.winner_user_id}:${r.cycle_start}`) ?? null : null,
    place: normalizePlace(r.place),
  }));
}

/**
 * Who took each place in ONE settled week of a ranked-places reward, 1st first (usernames
 * only; a player who deleted their account has a null name). One ledger read plus one
 * username read, bounded by the reward's place count. `toleranceMs` matches a ledger key
 * that differs from `cycleStart` by less than that (the resolver's timezone-fallback
 * guard, SETTLED_WEEK_MATCH_TOLERANCE_MS). Throws on a read error.
 */
export async function listRankedCycleWinners(params: {
  challengeId: string;
  cycleStart: Date;
  toleranceMs: number;
}): Promise<Array<{ place: number; winnerUserId: string | null; username: string | null }>> {
  assertConfigured();
  const centre = params.cycleStart.getTime();
  const { data, error } = await supabaseAdmin!
    .from("challenge_cycle_winners")
    .select("winner_user_id, place")
    .eq("challenge_id", params.challengeId)
    .gte("cycle_start", new Date(centre - params.toleranceMs).toISOString())
    .lte("cycle_start", new Date(centre + params.toleranceMs).toISOString())
    .not("place", "is", null)
    .order("place", { ascending: true })
    .returns<Array<{ winner_user_id: string | null; place: number | null }>>();
  if (error) throw new Error(error.message ?? "Failed to load the week's winners.");
  const rows = (data ?? []).flatMap((row) => {
    const place = normalizePlace(row.place);
    return place === null ? [] : [{ place, winnerUserId: row.winner_user_id }];
  });
  const userIds = [...new Set(rows.flatMap((row) => (row.winnerUserId ? [row.winnerUserId] : [])))];
  const usernameById = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: users, error: usersError } = await supabaseAdmin!
      .from("users")
      .select("id, username")
      .in("id", userIds)
      .returns<Array<{ id: string; username: string }>>();
    if (usersError) throw new Error(usersError.message ?? "Failed to load the week's winner names.");
    for (const user of users ?? []) usernameById.set(user.id, user.username);
  }
  return rows.map((row) => ({
    place: row.place,
    winnerUserId: row.winnerUserId,
    username: row.winnerUserId ? usernameById.get(row.winnerUserId) ?? null : null,
  }));
}

type SquaresPrizeCampaignRow = ChallengeCampaignRow & { squares_moments: string[] | null };

/**
 * Every active Super Bowl Squares prize at any of these venues, each with its moments — the award
 * step's input (lib/squaresPrizeAwards.ts). One read. `squares_moments` is selected here by name
 * because it is deliberately NOT in CAMPAIGN_SELECT_COLUMNS (only Squares code needs it, so every
 * other read is unaffected by migration 20261019131139). Archived prizes (is_active = false) are
 * left out: archiving stops a prize. Throws on any read error — including that column missing —
 * so the award step never mistakes a failed read for "no prizes" (it retries next run).
 */
export async function listActiveSquaresPrizeCampaigns(venueIds: readonly string[]): Promise<ChallengeCampaign[]> {
  assertConfigured();
  const wanted = [...new Set(venueIds.map((id) => String(id ?? "").trim()).filter(Boolean))];
  if (wanted.length === 0) return [];
  // One read per POSTGREST_ID_CHUNK venues (the venue list rides in the URL; a Super Bowl moment can
  // name hundreds). A prize spanning two chunks comes back twice: kept once, in created_at order.
  const rows = new Map<string, SquaresPrizeCampaignRow>();
  for (const chunk of chunkIds(wanted)) {
    const { data, error } = await supabaseAdmin!
      .from("challenge_campaigns")
      .select(`${CAMPAIGN_SELECT_COLUMNS}, squares_moments`)
      .eq("reward_definition_id", SQUARES_PRIZE_DEFINITION_ID)
      .eq("is_active", true)
      .overlaps("venue_ids", chunk)
      .order("created_at", { ascending: true })
      .returns<SquaresPrizeCampaignRow[]>();
    if (error) throw new Error(error.message ?? "Failed to load Squares prizes.");
    for (const row of data ?? []) rows.set(row.id, row);
  }
  return [...rows.values()]
    .sort((a, b) => (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0))
    .map((row) => ({ ...mapCampaignRow(row), squaresMoments: normalizeSquaresMoments(row.squares_moments) }));
}

/**
 * campaign id → the moments it pays, for describing Squares prizes (attachRewardDescriptions).
 * Never throws: a failed read (or migration 20261019131139 not applied yet) is logged and answers
 * an empty map, and those prizes fall back to their stored wording.
 */
export async function loadSquaresPrizeMoments(campaignIds: readonly string[]): Promise<Map<string, SquaresMoment[]>> {
  const moments = new Map<string, SquaresMoment[]>();
  const wanted = [...new Set(campaignIds.map((id) => String(id ?? "").trim()))].filter((id) => CAMPAIGN_ID_PATTERN.test(id));
  if (wanted.length === 0 || !supabaseAdmin) return moments;
  const { data, error } = await supabaseAdmin
    .from("challenge_campaigns")
    .select("id, squares_moments")
    .in("id", wanted)
    .returns<Array<{ id: string; squares_moments: string[] | null }>>();
  if (error) {
    console.error(
      isMissingColumn(error, "squares_moments") ? "[SquaresPrize] moments-column-missing" : "[SquaresPrize] moments-read-failed",
      { message: error.message },
    );
    return moments;
  }
  for (const row of data ?? []) {
    const parsed = normalizeSquaresMoments(row.squares_moments);
    if (parsed) moments.set(row.id, parsed);
  }
  return moments;
}

type BracketPrizeCampaignRow = ChallengeCampaignRow & { bracket_keys: string[] | null };

/**
 * Every active March Madness bracket prize, each with its brackets — the award step's input
 * (lib/bracketPrizeAwards.ts), read once per tournament when its championship is graded. One read
 * (a season has a few dozen bracket prizes at most; capped). `bracket_keys` is selected here by name
 * because it is deliberately NOT in CAMPAIGN_SELECT_COLUMNS (only bracket code needs it, so every
 * other read is unaffected by migration 20261019213121). Archived prizes (is_active = false) are left
 * out: archiving stops a prize. Throws on any read error — including that column missing — so the
 * award step never mistakes a failed read for "no prizes" (the sync retries next run).
 */
export async function listActiveBracketPrizeCampaigns(): Promise<ChallengeCampaign[]> {
  assertConfigured();
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .select(`${CAMPAIGN_SELECT_COLUMNS}, bracket_keys`)
    .eq("reward_definition_id", BRACKET_PRIZE_DEFINITION_ID)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(2000)
    .returns<BracketPrizeCampaignRow[]>();
  if (error) throw new Error(error.message ?? "Failed to load bracket prizes.");
  return (data ?? []).map((row) => ({ ...mapCampaignRow(row), bracketKeys: normalizeBracketPrizeKeys(row.bracket_keys) }));
}

/**
 * campaign id → the brackets it pays, for describing bracket prizes (attachRewardDescriptions).
 * Never throws: a failed read (or migration 20261019213121 not applied yet) is logged and answers an
 * empty map, and those prizes fall back to their stored wording.
 */
export async function loadBracketPrizeKeys(campaignIds: readonly string[]): Promise<Map<string, BracketPrizeKey[]>> {
  const keys = new Map<string, BracketPrizeKey[]>();
  const wanted = [...new Set(campaignIds.map((id) => String(id ?? "").trim()))].filter((id) => CAMPAIGN_ID_PATTERN.test(id));
  if (wanted.length === 0 || !supabaseAdmin) return keys;
  const { data, error } = await supabaseAdmin
    .from("challenge_campaigns")
    .select("id, bracket_keys")
    .in("id", wanted)
    .returns<Array<{ id: string; bracket_keys: string[] | null }>>();
  if (error) {
    console.error(
      isMissingColumn(error, "bracket_keys") ? "[BracketPrize] keys-column-missing" : "[BracketPrize] keys-read-failed",
      { message: error.message },
    );
    return keys;
  }
  for (const row of data ?? []) {
    const parsed = normalizeBracketPrizeKeys(row.bracket_keys);
    if (parsed) keys.set(row.id, parsed);
  }
  return keys;
}

// ── Pick 'Em Prizes (docs/pickem-college-football-and-prize-plan.md Phase 4a) ─────────────────

/** A Pick 'Em Prize's own terms — the pickem_* columns, never in CAMPAIGN_SELECT_COLUMNS. */
export type PickEmPrizeTerms = {
  pickemScope: PickEmPrizeScope;
  pickemWindow: PickEmPrizeWindow;
  pickemPickLimit: number | null;
  pickemTiers: PickEmPrizeTier[] | null;
  pickemMinPicks: number | null;
};

const PICKEM_PRIZE_COLUMNS = "pickem_scope, pickem_window, pickem_pick_limit, pickem_tiers, pickem_min_picks";

type PickEmPrizeTermsRow = {
  pickem_scope: unknown;
  pickem_window: unknown;
  pickem_pick_limit: number | null;
  pickem_tiers: unknown;
  pickem_min_picks: number | null;
};

const positiveIntOrNull = (value: unknown): number | null => {
  const n = Number(value);
  return value !== null && value !== undefined && Number.isInteger(n) && n > 0 ? n : null;
};

/** Stored columns → typed terms, or null when the scope or window can't be read (never guessed). */
function mapPickEmPrizeTerms(row: PickEmPrizeTermsRow): PickEmPrizeTerms | null {
  const pickemScope = normalizePickEmPrizeScope(row.pickem_scope);
  const pickemWindow = normalizePickEmPrizeWindow(row.pickem_window);
  if (!pickemScope || !pickemWindow) return null;
  const pickemTiers = row.pickem_tiers === null || row.pickem_tiers === undefined ? null : normalizePickEmPrizeTiers(row.pickem_tiers);
  // Tiers that are stored but unreadable make the prize unreadable: never treat it as a "get N right".
  if (row.pickem_tiers !== null && row.pickem_tiers !== undefined && !pickemTiers) return null;
  return {
    pickemScope,
    pickemWindow,
    pickemPickLimit: positiveIntOrNull(row.pickem_pick_limit),
    pickemTiers,
    pickemMinPicks: positiveIntOrNull(row.pickem_min_picks),
  };
}

/** The Pick 'Em terms createChallengeCampaign was handed, or null for every other reward. */
function pickemTermsOf(input: {
  pickemScope?: PickEmPrizeScope | null;
  pickemWindow?: PickEmPrizeWindow | null;
  pickemPickLimit?: number | null;
  pickemTiers?: PickEmPrizeTier[] | null;
  pickemMinPicks?: number | null;
}): PickEmPrizeTerms | null {
  if (!input.pickemScope || !input.pickemWindow) return null;
  return {
    pickemScope: input.pickemScope,
    pickemWindow: input.pickemWindow,
    pickemPickLimit: input.pickemPickLimit ?? null,
    pickemTiers: input.pickemTiers && input.pickemTiers.length > 0 ? input.pickemTiers : null,
    pickemMinPicks: input.pickemMinPicks ?? null,
  };
}

function serializePickEmPrizeTerms(terms: PickEmPrizeTerms): PickEmPrizeTermsRow {
  return {
    pickem_scope: terms.pickemScope,
    pickem_window: terms.pickemWindow,
    pickem_pick_limit: terms.pickemPickLimit,
    pickem_tiers: terms.pickemTiers ? serializePickEmPrizeTiers(terms.pickemTiers) : null,
    pickem_min_picks: terms.pickemMinPicks,
  };
}

type PickEmPrizeCampaignRow = ChallengeCampaignRow & PickEmPrizeTermsRow;

/**
 * Every active Pick 'Em Prize at this venue, each with its terms — the input of the pick limit
 * (lib/pickemPrizeLimit.ts), the overlap check (createReward) and the tiebreaker route. One read on
 * the partial index idx_challenge_campaigns_pickem_prizes. The pickem_* columns are selected here by
 * name because they are deliberately NOT in CAMPAIGN_SELECT_COLUMNS. Archived prizes
 * (is_active = false) are left out: archiving stops a prize. A row whose terms can't be read is left
 * out and logged. Throws on any read error — including the columns missing — so no caller mistakes a
 * failed read for "no prizes".
 */
export async function listActivePickEmPrizeCampaigns(venueId: string): Promise<Array<ChallengeCampaign & PickEmPrizeTerms>> {
  const vid = String(venueId ?? "").trim();
  if (!vid) return [];
  return queryActivePickEmPrizeCampaigns(vid);
}

/**
 * Every active Pick 'Em Prize at every venue — the award sweep's first read (lib/pickemPrizeAwards.ts).
 * Same rules and failure behaviour as listActivePickEmPrizeCampaigns.
 */
export async function listAllActivePickEmPrizeCampaigns(): Promise<Array<ChallengeCampaign & PickEmPrizeTerms>> {
  return queryActivePickEmPrizeCampaigns(null);
}

const NFL_PICKEM_PRIZE_DEFINITION_ID: RewardDefinitionId = "nfl_pickem_challenge";

/**
 * The Pick 'Em and NFL Pick 'Em prizes on at this venue, in the partner's order, for the venue TV
 * (lib/tvPickEmPrize.ts). One read. READ ONLY: unlike listChallengeCampaigns it never closes a finished period, which a
 * TV poll must never do. `pickemTerms` is null on an NFL prize, and on a Pick 'Em Prize whose terms can't be read.
 * Throws on a read error, so a failed read is never "no prize".
 */
export async function listActivePickEmGamePrizes(
  venueId: string,
): Promise<Array<ChallengeCampaign & { pickemTerms: PickEmPrizeTerms | null }>> {
  const vid = String(venueId ?? "").trim();
  if (!vid) return [];
  assertConfigured();
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .select(`${CAMPAIGN_SELECT_COLUMNS}, ${PICKEM_PRIZE_COLUMNS}`)
    .in("reward_definition_id", [NFL_PICKEM_PRIZE_DEFINITION_ID, PICKEM_PRIZE_DEFINITION_ID])
    .eq("is_active", true)
    .is("winner_user_id", null)
    .contains("venue_ids", [vid])
    .order("display_order", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(50)
    .returns<PickEmPrizeCampaignRow[]>();
  if (error || !data) throw new Error(error?.message ?? "Failed to load Pick 'Em prizes.");
  return data.map((row) => ({
    ...mapCampaignRow(row),
    pickemTerms: row.reward_definition_id === PICKEM_PRIZE_DEFINITION_ID ? mapPickEmPrizeTerms(row) : null,
  }));
}

/** One prize win on the ledger: which prize, which period or week (its cycle key). */
export type PrizeCycleWin = { challengeId: string; cycleStart: string };

const PRIZE_CYCLE_WINS_CAP = 1000;

/** The newest wins of these prizes, one bounded read, no names. Throws on a read error (never "nobody has won"). */
export async function listPrizeCycleWins(campaignIds: readonly string[]): Promise<PrizeCycleWin[]> {
  if (campaignIds.length === 0) return [];
  assertConfigured();
  const { data, error } = await supabaseAdmin!
    .from("challenge_cycle_winners")
    .select("challenge_id, cycle_start")
    .in("challenge_id", [...campaignIds])
    .order("cycle_start", { ascending: false })
    .limit(PRIZE_CYCLE_WINS_CAP)
    .returns<Array<{ challenge_id: string; cycle_start: string }>>();
  if (error || !data) throw new Error(error?.message ?? "Failed to load prize winners.");
  return data.map((row) => ({ challengeId: row.challenge_id, cycleStart: row.cycle_start }));
}

const PICKEM_PRIZE_LIST_CAP = 500;

async function queryActivePickEmPrizeCampaigns(venueId: string | null): Promise<Array<ChallengeCampaign & PickEmPrizeTerms>> {
  assertConfigured();
  let query = supabaseAdmin!
    .from("challenge_campaigns")
    .select(`${CAMPAIGN_SELECT_COLUMNS}, ${PICKEM_PRIZE_COLUMNS}`)
    .eq("reward_definition_id", PICKEM_PRIZE_DEFINITION_ID)
    .eq("is_active", true);
  if (venueId) query = query.contains("venue_ids", [venueId]);
  const { data, error } = await query
    .order("created_at", { ascending: true })
    .limit(venueId ? 200 : PICKEM_PRIZE_LIST_CAP)
    .returns<PickEmPrizeCampaignRow[]>();
  if (error) {
    throw new Error(
      isMissingColumn(error, "pickem_scope")
        ? "[PickEmPrize] terms-columns-missing"
        : error.message ?? "Failed to load Pick 'Em prizes.",
    );
  }
  if (!venueId && (data?.length ?? 0) >= PICKEM_PRIZE_LIST_CAP) {
    console.error("[PickEmPrize] active-list-capped", { cap: PICKEM_PRIZE_LIST_CAP });
  }
  const campaigns: Array<ChallengeCampaign & PickEmPrizeTerms> = [];
  for (const row of data ?? []) {
    const terms = mapPickEmPrizeTerms(row);
    if (!terms) {
      console.error("[PickEmPrize] terms-unreadable", { campaignId: row.id });
      continue;
    }
    campaigns.push({ ...mapCampaignRow(row), ...terms });
  }
  return campaigns;
}

/**
 * End a one-day or date-range Pick 'Em Prize whose only period is settled (plan Phase 7.2): is_active
 * = false, so the venue Prizes card says it ended and the partner's list files it under Ended. Only an
 * active Pick 'Em Prize is touched. Called only by the award sweep (lib/pickemPrizeAwards.ts). Throws
 * on a write error.
 */
export async function endPickEmPrize(campaignId: string): Promise<void> {
  assertConfigured();
  const { error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .update({ is_active: false })
    .eq("id", campaignId)
    .eq("reward_definition_id", PICKEM_PRIZE_DEFINITION_ID)
    .eq("is_active", true);
  if (error) throw new Error(error.message ?? "Failed to end the Pick 'Em prize.");
}

/**
 * campaign id → its Pick 'Em terms, for describing Pick 'Em Prizes (attachRewardDescriptions).
 * Never throws: a failed read (or migration 20261031200417 not applied yet) is logged and answers an
 * empty map, and those prizes fall back to their stored wording.
 */
export async function loadPickEmPrizeTerms(campaignIds: readonly string[]): Promise<Map<string, PickEmPrizeTerms>> {
  const terms = new Map<string, PickEmPrizeTerms>();
  const wanted = [...new Set(campaignIds.map((id) => String(id ?? "").trim()))].filter((id) => CAMPAIGN_ID_PATTERN.test(id));
  if (wanted.length === 0 || !supabaseAdmin) return terms;
  for (const chunk of chunkIds(wanted)) {
    const { data, error } = await supabaseAdmin
      .from("challenge_campaigns")
      .select(`id, ${PICKEM_PRIZE_COLUMNS}`)
      .in("id", chunk)
      .returns<Array<{ id: string } & PickEmPrizeTermsRow>>();
    if (error) {
      console.error(
        isMissingColumn(error, "pickem_scope") ? "[PickEmPrize] terms-columns-missing" : "[PickEmPrize] terms-read-failed",
        { message: error.message },
      );
      return new Map();
    }
    for (const row of data ?? []) {
      const parsed = mapPickEmPrizeTerms(row);
      if (parsed) terms.set(row.id, parsed);
    }
  }
  return terms;
}

/**
 * Every active, unresolved "ranked_places" reward — the weekly resolver's input
 * (lib/liveTriviaRankedRewards.ts). A direct filtered query on the partial index
 * idx_challenge_campaigns_ranked_places, NOT listChallengeCampaigns(): that one
 * caps at 200 rows across every venue and runs the leaderboard finalizers, so a
 * ranked reward could silently drop out of the sweep once enough unrelated
 * rewards exist. Throws on a read error (the sweep must not mistake a failed read
 * for "no ranked rewards").
 */
export async function listActiveRankedPlaceCampaigns(venueIds?: readonly string[]): Promise<ChallengeCampaign[]> {
  assertConfigured();
  // `venueIds` narrows to prizes at those venues (a partner's own schedule change,
  // lib/rewardGameSlotCascade.ts); omitted = every venue (the cron).
  const venues = venueIds ? [...new Set(venueIds.map((id) => String(id ?? "").trim()).filter(Boolean))] : null;
  if (venues && venues.length === 0) return [];
  let query = supabaseAdmin!
    .from("challenge_campaigns")
    .select(CAMPAIGN_SELECT_COLUMNS)
    .eq("win_condition", "ranked_places")
    .eq("is_active", true)
    .is("winner_user_id", null);
  if (venues) query = query.overlaps("venue_ids", venues);
  const { data, error } = await query
    .order("created_at", { ascending: true })
    .returns<ChallengeCampaignRow[]>();
  if (error) throw new Error(error.message ?? "Failed to load ranked-place rewards.");
  return (data ?? []).map((row) => mapCampaignRow(row));
}

/**
 * Every active, unresolved prize of one definition, at every venue: a sweep's hourly look for prizes whose game has
 * gone (lib/nightPrizeAwards.ts). One read, NOT listChallengeCampaigns(): that one caps at 200 rows across every venue.
 * Throws on a read error, so a failed read is never taken for "none".
 */
export async function listActiveCampaignsForDefinition(definitionId: string): Promise<ChallengeCampaign[]> {
  assertConfigured();
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .select(CAMPAIGN_SELECT_COLUMNS)
    .eq("reward_definition_id", definitionId)
    .eq("is_active", true)
    .is("winner_user_id", null)
    .order("created_at", { ascending: true })
    .returns<ChallengeCampaignRow[]>();
  if (error) throw new Error(error.message ?? "Failed to load prizes.");
  return (data ?? []).map((row) => mapCampaignRow(row));
}

const CAMPAIGN_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The rewards with these ids, any state (active or not, resolved or not), for Game Results
 * (docs/live-trivia-weekly-places-reward-plan.md §5f). A direct bounded read — the caller passes
 * at most a page of ids, found from the venue's own ledger — NOT listChallengeCampaigns(): that one
 * runs the leaderboard finalizers and is shaped for the live panels. Malformed ids are dropped (an
 * `in` filter with a non-uuid would fail the whole read). Throws on a read error.
 */
export async function listChallengeCampaignsByIds(ids: readonly string[]): Promise<ChallengeCampaign[]> {
  assertConfigured();
  const wanted = [...new Set(ids.map((id) => String(id ?? "").trim()))].filter((id) => CAMPAIGN_ID_PATTERN.test(id));
  if (wanted.length === 0) return [];
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaigns")
    .select(CAMPAIGN_SELECT_COLUMNS)
    .in("id", wanted)
    .returns<ChallengeCampaignRow[]>();
  if (error) throw new Error(error.message ?? "Failed to load prizes.");
  return (data ?? []).map((row) => mapCampaignRow(row));
}

export type ChallengeCycleSettlementRecord = {
  challengeId: string;
  cycleStart: string;
  venueId: string;
  outcome: "awarded" | "no_scorers" | "below_minimum";
  participantCount: number;
  winnerCount: number;
  minPlayers: number | null;
  settledAt: string;
};

/**
 * Settled weeks of ranked-place rewards (`challenge_cycle_settlements`, written
 * only by award_ranked_cycle_places), for the given rewards at or after
 * `cycleStartFrom`. One bounded read: the weekly resolver passes its lookback, so
 * it returns at most a few rows per reward. Throws on a read error — the resolver
 * must never treat a failed read as "nothing settled yet".
 */
export async function listChallengeCycleSettlements(params: {
  challengeIds: readonly string[];
  cycleStartFrom: Date;
}): Promise<ChallengeCycleSettlementRecord[]> {
  assertConfigured();
  const ids = [...new Set(params.challengeIds.map((id) => String(id ?? "").trim()).filter(Boolean))];
  if (ids.length === 0) return [];
  const { data, error } = await supabaseAdmin!
    .from("challenge_cycle_settlements")
    .select("challenge_id, cycle_start, venue_id, outcome, participant_count, winner_count, min_players, settled_at")
    .in("challenge_id", ids)
    .gte("cycle_start", params.cycleStartFrom.toISOString())
    .returns<Array<{
      challenge_id: string; cycle_start: string; venue_id: string;
      outcome: ChallengeCycleSettlementRecord["outcome"]; participant_count: number;
      winner_count: number; min_players: number | null; settled_at: string;
    }>>();
  if (error) throw new Error(error.message ?? "Failed to load cycle settlements.");
  return (data ?? []).map((r) => ({
    challengeId: r.challenge_id,
    cycleStart: r.cycle_start,
    venueId: r.venue_id,
    outcome: r.outcome,
    participantCount: Number(r.participant_count) || 0,
    winnerCount: Number(r.winner_count) || 0,
    minPlayers: r.min_players ?? null,
    settledAt: r.settled_at,
  }));
}

export type ChallengeFinalizedPrize = {
  winnerUserId: string;
  winnerUsername: string | null;
  prizeType: string | null;
  prizeGiftCertificateAmount: number | null;
  prizeExpiresAt: string | null;
  prizeRedeemedAt: string | null;
  claimedAt: string | null;
};

export async function getChallengeFinalizedPrize(challengeId: string): Promise<ChallengeFinalizedPrize | null> {
  assertConfigured();
  const cid = String(challengeId ?? "").trim();
  if (!cid) throw new Error("challengeId is required.");

  const epochIso = new Date(0).toISOString();
  const { data, error } = await supabaseAdmin!
    .from("challenge_campaign_redemptions")
    .select("winner_user_id, prize_type, prize_gift_certificate_amount, prize_expires_at, prize_redeemed_at, claimed_at, cycle_start")
    .eq("challenge_id", cid)
    .eq("cycle_start", epochIso)
    .order("claimed_at", { ascending: false })
    .limit(1)
    .maybeSingle<{
      winner_user_id: string; prize_type: string | null; prize_gift_certificate_amount: number | null;
      prize_expires_at: string | null; prize_redeemed_at: string | null; claimed_at: string | null; cycle_start: string;
    }>();
  if (error) throw new Error(error.message ?? "Failed to load prize status.");
  if (!data) return null;

  const { data: user } = await supabaseAdmin!
    .from("users")
    .select("username")
    .eq("id", data.winner_user_id)
    .maybeSingle<{ username: string }>();

  return {
    winnerUserId: data.winner_user_id,
    winnerUsername: user?.username ?? null,
    prizeType: data.prize_type,
    prizeGiftCertificateAmount: data.prize_gift_certificate_amount,
    prizeExpiresAt: data.prize_expires_at,
    prizeRedeemedAt: data.prize_redeemed_at,
    claimedAt: data.claimed_at,
  };
}

export async function getActiveChallengeMultiplier(
  venueId: string,
  gameType: ChallengeGameType,
  now?: Date
): Promise<{ multiplier: number; campaign: ChallengeCampaign | null }> {
  const vid = String(venueId ?? "").trim();
  if (!vid || !supabaseAdmin) return { multiplier: 1, campaign: null };

  const effectiveNow = now ?? new Date();
  let campaigns: ChallengeCampaign[];
  let venueTimezone: string;
  try {
    [campaigns, venueTimezone] = await Promise.all([
      listChallengeCampaigns({ venueId: vid, includeInactive: false, includeResolved: false }),
      getVenueTimezone(vid),
    ]);
  } catch {
    return { multiplier: 1, campaign: null };
  }

  const eligible = campaigns.filter((c) => isCampaignEligibleAtTime(c, effectiveNow, gameType, venueTimezone));
  if (eligible.length === 0) return { multiplier: 1, campaign: null };

  const best = eligible.reduce((a, b) => (b.pointMultiplier > a.pointMultiplier ? b : a));
  return { multiplier: best.pointMultiplier, campaign: best };
}

type AwardCycleWinnerRpcRow = { won: boolean; exhausted: boolean };

/**
 * Rewards (Phase 3): atomically record a threshold-crossing winner in the
 * challenge_cycle_winners ledger, capped at `campaign.winnerQuota` by the
 * `award_cycle_winner` RPC (advisory-locked count-then-insert — see
 * supabase/migrations/20260720130000_rewards_multi_winner.sql). On a fresh win
 * for a prize-bearing campaign it mints the redemption coupon + win
 * notification. The canonical ledger for BOTH cadences: recurring passes the
 * real `cycleStart`, one-time passes the epoch sentinel (`new Date(0)`).
 *
 * `winnerQuota` is passed explicitly (not read off the campaign) so the caller
 * controls the effective cap rather than trusting the row unconditionally.
 *
 * Returns `won` (did THIS user just win — false for a repeat crosser already in
 * the ledger, or an already-full cycle) and `exhausted` (the cycle has now
 * reached its winner_quota).
 */
export async function awardCycleWinner(params: {
  campaign: ChallengeCampaign;
  userId: string;
  venueId: string;
  cycleStart: Date;
  pointsEarned: number;
  winnerQuota: number;
  now: Date;
}): Promise<{ won: boolean; exhausted: boolean }> {
  assertConfigured();
  const { campaign, userId, venueId, pointsEarned, now } = params;
  const cycleStartIso = params.cycleStart.toISOString();

  // Compute the coupon expiry up front and hand it to the RPC, which mints the
  // challenge_campaign_redemptions row in the SAME transaction as the winner
  // ledger row (see supabase/migrations/20260720150000_rewards_atomic_redemption.sql).
  // A non-null expiry is how we signal "this reward has a prize" to the RPC; a
  // non-prize reward passes null and no coupon is minted. This closes the old
  // window where a crash between the ledger commit and a separate coupon write
  // left a ledgered winner with no coupon.
  const prizeExpiresAtIso = campaignHasPrize(campaign)
    ? new Date(now.getTime() + PRIZE_EXPIRY_MS).toISOString()
    : null;

  const { data, error } = await supabaseAdmin!.rpc("award_cycle_winner", {
    p_challenge_id: campaign.id,
    p_cycle_start: cycleStartIso,
    p_winner_user_id: userId,
    p_venue_id: venueId,
    p_points_earned: pointsEarned,
    p_winner_quota: Math.max(1, Math.round(params.winnerQuota)),
    p_prize_type: campaign.prizeType ?? null,
    p_prize_gift_certificate_amount: campaign.prizeGiftCertificateAmount ?? null,
    p_prize_expires_at: prizeExpiresAtIso,
  });
  if (error) {
    throw new Error(`award_cycle_winner RPC failed: ${error.message}`);
  }

  const row = (Array.isArray(data) ? data[0] : data) as AwardCycleWinnerRpcRow | null;
  const won = Boolean(row?.won);
  const exhausted = Boolean(row?.exhausted);

  // The durable coupon is already committed atomically above; the win
  // notification is the only remaining external side effect, so it is
  // best-effort — a failure here must never fail the award or lose the coupon
  // (which /redeem-prizes reads directly, not the notification).
  if (won && prizeExpiresAtIso) {
    await notifyPrizeWinBestEffort({ userId, campaignId: campaign.id, campaignName: campaign.name });
  }

  return { won, exhausted };
}

export type RankedCycleAwardStatus = "awarded" | "no_scorers" | "below_minimum" | "already_resolved";

type AwardRankedCyclePlacesRpcRow = { status: string; winners_awarded: number };

const RANKED_CYCLE_AWARD_STATUSES: readonly RankedCycleAwardStatus[] = [
  "awarded",
  "no_scorers",
  "below_minimum",
  "already_resolved",
];

/**
 * Ranked-places rewards (docs/live-trivia-weekly-places-reward-plan.md): settle ONE week of a
 * "ranked_places" reward through the `award_ranked_cycle_places` RPC — the only writer of ranked
 * wins. All or nothing: a settlement row, plus one ledger row and one coupon per place (each
 * coupon snapshots THAT place's prize), under the same advisory lock as award_cycle_winner. A
 * week already settled returns "already_resolved" and writes nothing, so re-running is safe.
 *
 * `places` and `participantCount` come from rankWeekPlaces (lib/rankedPlaceRewards.ts); an empty
 * `places` records a week nobody won ("no_scorers" / "below_minimum") so it is never re-read.
 * `cycleStart` MUST be computeCycleStart(campaign, <an instant in that week>, venueTz).
 * `prizeExpiresAt` defaults to the normal 7 days; the backfill passes its own (D3: 30 days).
 *
 * Fails closed: any RPC error throws, and a missing function logs `[RankedReward] rpc-missing`.
 * Win notifications are best-effort after the commit, like awardCycleWinner's.
 */
export async function awardRankedCyclePlaces(params: {
  campaign: Pick<ChallengeCampaign, "id" | "name"> & Partial<Pick<ChallengeCampaign, "placePrizes">>;
  venueId: string;
  cycleStart: Date;
  places: readonly RankedPlace[];
  participantCount: number;
  now: Date;
  prizeExpiresAt?: Date;
}): Promise<{ status: RankedCycleAwardStatus; winnersAwarded: number }> {
  assertConfigured();
  const { campaign, venueId, places, now } = params;
  const prizeExpiresAtIso = (params.prizeExpiresAt ?? new Date(now.getTime() + PRIZE_EXPIRY_MS)).toISOString();

  const { data, error } = await supabaseAdmin!.rpc("award_ranked_cycle_places", {
    p_challenge_id: campaign.id,
    p_cycle_start: params.cycleStart.toISOString(),
    p_venue_id: venueId,
    p_winners: rankedPlacesRpcPayload(places),
    p_participant_count: Math.max(0, Math.trunc(params.participantCount)),
    p_prize_expires_at: prizeExpiresAtIso,
  });
  if (error) {
    if (isMissingFunction(error, "award_ranked_cycle_places")) {
      console.error("[RankedReward] rpc-missing", { campaignId: campaign.id });
    }
    throw new Error(`award_ranked_cycle_places RPC failed: ${error.message}`);
  }

  const row = (Array.isArray(data) ? data[0] : data) as AwardRankedCyclePlacesRpcRow | null;
  const status = RANKED_CYCLE_AWARD_STATUSES.find((s) => s === row?.status);
  if (!status) {
    throw new Error(`award_ranked_cycle_places returned an unknown status: ${String(row?.status)}`);
  }
  const winnersAwarded = Math.max(0, Number(row?.winners_awarded ?? 0));

  if (status === "awarded") {
    for (const place of places) {
      await notifyPrizeWinBestEffort({
        userId: place.userId,
        campaignId: campaign.id,
        campaignName: campaign.name,
        message: rankedPlaceWinMessage({
          place: place.place,
          campaignName: campaign.name,
          prize: campaign.placePrizes?.find((prize) => prize.place === place.place) ?? null,
        }),
      });
    }
  }

  return { status, winnersAwarded };
}

export type PickEmTierAwardStatus = "awarded" | "already_won" | "not_reached" | "exhausted";

const PICKEM_TIER_AWARD_STATUSES: readonly PickEmTierAwardStatus[] = ["awarded", "already_won", "not_reached", "exhausted"];

/**
 * Pick 'Em Prize "X out of N" (docs/pickem-college-football-and-prize-plan.md Phase 4b): pay ONE
 * player the highest tier they reached that still has a prize left, through the
 * `award_pickem_tier_prize` RPC — the only writer of tier wins. It copies that tier's prize onto the
 * ledger row and the coupon under the tier's own key (period start + tier seconds) and refuses a
 * second prize for the player in the same period at any tier (D4). Repeating is safe: an award
 * already made answers "already_won" and writes nothing.
 *
 * `periodStart` MUST be pickemPrizeCycleStart(period, 0); `correct` = the player's correct picks
 * among their first N in the period. Fails closed: any RPC error throws (a missing function logs
 * `[PickEmPrize] tier-rpc-missing`). The win notification is best-effort after the commit.
 */
export async function awardPickEmTierPrize(params: {
  campaign: Pick<ChallengeCampaign, "id" | "name">;
  venueId: string;
  userId: string;
  periodStart: Date;
  correct: number;
  now: Date;
}): Promise<{ status: PickEmTierAwardStatus; tier: number | null }> {
  assertConfigured();
  const { campaign, venueId, userId, now } = params;
  const { data, error } = await supabaseAdmin!.rpc("award_pickem_tier_prize", {
    p_challenge_id: campaign.id,
    p_period_start: params.periodStart.toISOString(),
    p_winner_user_id: userId,
    p_venue_id: venueId,
    p_correct: Math.max(0, Math.trunc(params.correct)),
    p_prize_expires_at: new Date(now.getTime() + PRIZE_EXPIRY_MS).toISOString(),
  });
  if (error) {
    if (isMissingFunction(error, "award_pickem_tier_prize")) {
      console.error("[PickEmPrize] tier-rpc-missing", { campaignId: campaign.id });
    }
    throw new Error(`award_pickem_tier_prize RPC failed: ${error.message}`);
  }
  const row = (Array.isArray(data) ? data[0] : data) as { status?: string; tier?: number | null } | null;
  const status = PICKEM_TIER_AWARD_STATUSES.find((s) => s === row?.status);
  if (!status) {
    throw new Error(`award_pickem_tier_prize returned an unknown status: ${String(row?.status)}`);
  }
  const tier = status === "awarded" && Number.isInteger(row?.tier) ? Number(row?.tier) : null;
  if (status === "awarded") {
    await notifyPrizeWinBestEffort({
      userId,
      campaignId: campaign.id,
      campaignName: campaign.name,
      message: `You got ${Math.trunc(params.correct)} picks right and won a prize in "${campaign.name}"! Tap here to view your coupon before it expires.`,
    });
  }
  return { status, tier };
}

/**
 * Fire the prize-win notification without ever throwing. The redemption coupon
 * is already durably committed by the award_cycle_winner RPC, so a transient
 * notification failure must not bubble up (it would look like the award failed)
 * — we retry a couple of times, then log and move on. The winner still sees
 * their coupon on /redeem-prizes regardless.
 */
async function notifyPrizeWinBestEffort(params: {
  userId: string;
  campaignId: string;
  campaignName: string;
  /** Overrides the generic copy (a weekly places win names its place and prize). */
  message?: string;
}): Promise<void> {
  const { userId, campaignId, campaignName } = params;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await createNotification({
        userId,
        message: params.message ?? `You won a prize in "${campaignName}"! Tap here to view your coupon before it expires.`,
        type: "success",
        linkUrl: "/redeem-prizes",
      });
      return;
    } catch (err) {
      if (attempt === maxAttempts) {
        console.error(
          `[rewards] prize-win notification failed after ${maxAttempts} attempts (coupon already minted) for user ${userId} / campaign ${campaignId}`,
          err
        );
      }
    }
  }
}

/**
 * Adds to a player's progress toward one prize and returns the new total, or null if it wasn't saved.
 * The live site's only writer of that total: `add_challenge_campaign_progress` adds in one statement, so two
 * games paying at once both count. Never read the total and write it back, and never retry a failed
 * call: it may have been saved, and each call adds.
 */
const addCampaignProgress = async (params: {
  campaignId: string;
  userId: string;
  venueId: string;
  cycleStartIso: string;
  points: number;
}): Promise<number | null> => {
  const { data, error } = await supabaseAdmin!.rpc("add_challenge_campaign_progress", {
    p_challenge_id: params.campaignId,
    p_user_id: params.userId,
    p_venue_id: params.venueId,
    p_cycle_start: params.cycleStartIso,
    p_points: params.points,
  });
  if (error || typeof data !== "number") {
    console.error(isMissingFunction(error) ? "[PrizeProgress] rpc-missing" : "[PrizeProgress] add-failed", {
      campaignId: params.campaignId,
      message: error?.message ?? "no total returned",
    });
    return null;
  }
  return data;
};

/**
 * `requireCampaignCreatedBeforeOccurrence` (NFL Pick 'Em accrual, Phase 6):
 * drop campaigns created AFTER `occurredAt`. Default (undefined/false) is
 * today's behavior for every other caller — those accrue at the moment the
 * player acts, so "now" is always after the campaign's creation and the check
 * would be a no-op anyway.
 *
 * It matters for a retro-accruing sweep: NFL picks settle hours after kickoff,
 * so a partner creating a points-target reward mid-week would otherwise
 * instantly credit guests for games that finished before the reward existed.
 * Same bar (and same reasoning) as campaignWasLiveForOccurrence in
 * lib/liveTriviaWinnerRewards.ts — the reward had to exist when the game
 * STARTED. Conservative on purpose: the failure mode on the other side is
 * spending real money.
 */
export async function applyChallengeCampaignPoints(params: {
  userId: string;
  venueId: string;
  gameType: ChallengeGameType;
  basePoints: number;
  occurredAt?: Date;
  requireCampaignCreatedBeforeOccurrence?: boolean;
  /**
   * Optional per-campaign exact accrual window (see isCampaignEligibleForAccrual).
   * Return null to keep a campaign on the normal date gates. Only the NFL
   * accrual sweep passes this.
   */
  accrualWindowFor?: (campaign: ChallengeCampaign) => CampaignAccrualWindow | null;
}): Promise<{ finalPoints: number; multiplierApplied: number; campaignUpdates: Array<{ challengeId: string; progress: number; won: boolean }> }> {
  assertConfigured();
  const userId = String(params.userId ?? "").trim();
  const venueId = String(params.venueId ?? "").trim();
  const gameType = params.gameType;
  const basePoints = Math.max(0, Math.round(Number(params.basePoints ?? 0)));
  if (!userId || !venueId || basePoints <= 0) {
    return { finalPoints: basePoints, multiplierApplied: 1, campaignUpdates: [] };
  }

  const now = params.occurredAt ?? new Date();
  const [campaigns, venueTimezone] = await Promise.all([
    listChallengeCampaigns({ venueId, includeInactive: false, includeResolved: false }),
    getVenueTimezone(venueId),
  ]);

  const eligible = campaigns.filter(
    (campaign) =>
      isCampaignEligibleForAccrual(
        campaign,
        now,
        gameType,
        venueTimezone,
        params.accrualWindowFor ? params.accrualWindowFor(campaign) : null,
      ) &&
      (!params.requireCampaignCreatedBeforeOccurrence || campaignExistedAt(campaign, now))
  );
  if (eligible.length === 0) {
    return { finalPoints: basePoints, multiplierApplied: 1, campaignUpdates: [] };
  }

  const maxMultiplier = eligible.reduce((max, campaign) => Math.max(max, campaign.pointMultiplier), 1);
  const finalPoints = Math.max(1, Math.round(basePoints * maxMultiplier));

  const campaignUpdates: Array<{ challengeId: string; progress: number; won: boolean }> = [];

  for (const campaign of eligible) {
    const increment = Math.max(1, Math.round(basePoints * campaign.pointMultiplier));
    const cycleStart = computeCycleStart(campaign, now, venueTimezone);
    const nextProgress = await addCampaignProgress({
      campaignId: campaign.id,
      userId,
      venueId,
      cycleStartIso: cycleStart.toISOString(),
      points: increment,
    });
    // Not saved (already logged): the game's own points still count, and no prize is awarded on a guess.
    if (nextProgress === null) continue;

    let won = false;
    // One engine for both cadences (Phase 3): the award_cycle_winner RPC records
    // winners in the challenge_cycle_winners ledger, atomically capped at quota.
    // The Phase-3 migration replaced the old unique(challenge_id, cycle_start)
    // ledger key with unique(challenge_id, cycle_start, winner_user_id), so the
    // pre-Rewards ON CONFLICT single-winner insert no longer caps a cycle — the
    // RPC's count-guard is now the only cap. A one-time reward already resolved
    // is inactive and never reaches here.
    // A "game_winner" reward is NOT won by accruing points — it is awarded to the
    // top scorer(s) of a finished Live Trivia occurrence by the
    // resolve-live-trivia-winners cron (lib/liveTriviaWinnerRewards.ts). Its
    // points_required_to_win is a NOT NULL sentinel, so without this guard every
    // such campaign would fire here on the player's very first point. A "ranked_places"
    // reward is the same: settled once a week by its own resolver
    // (award_ranked_cycle_places). Anything that is not a points target is never paid here.
    const resolvedByCron = campaign.winCondition !== "points_threshold";
    if (
      campaign.challengeMode === "progress" &&
      !resolvedByCron &&
      nextProgress >= campaign.pointsRequiredToWin
    ) {
      const isRecurring = Boolean(campaign.recurringType && campaign.recurringType !== "none");
      const effectiveQuota = campaign.winnerQuota;
      // One-time rewards use the epoch-sentinel cycle_start; recurring use the
      // real cycle (so the quota resets each cycle and prior winners may win again).
      const awardCycleStart = isRecurring ? cycleStart : new Date(0);
      const { won: didWin, exhausted } = await awardCycleWinner({
        campaign,
        userId,
        venueId,
        cycleStart: awardCycleStart,
        pointsEarned: nextProgress,
        winnerQuota: effectiveQuota,
        now,
      });
      won = didWin;
      // A one-time reward that has filled its quota is permanently resolved:
      // deactivate it so it stops accruing points and leaves the eligible set.
      // winner_user_id is retained only as a non-null "resolved/exhausted" marker
      // for legacy readers (it no longer means "the winner" under multi-winner).
      if (!isRecurring && exhausted) {
        await supabaseAdmin!
          .from("challenge_campaigns")
          .update({ is_active: false, winner_user_id: campaign.winnerUserId ?? userId })
          .eq("id", campaign.id);
      }
    }

    campaignUpdates.push({
      challengeId: campaign.id,
      progress: nextProgress,
      won,
    });
  }

  return {
    finalPoints,
    multiplierApplied: maxMultiplier,
    campaignUpdates,
  };
}

// Current-cycle winners for MANY progress-mode campaigns in a single batched read.
// One-time rewards use the epoch sentinel cycle_start; recurring use the real
// cycle so quota + winner list reset each cycle (mirrors applyChallengeCampaignPoints).
//
// This replaces a per-campaign listChallengeCycleWinners() fan-out that pulled
// each campaign's ENTIRE historical ledger (plus a usernames + redemptions join)
// only to filter to the current cycle in JS — cost that grew unbounded with cycle
// count and multiplied by campaign count on every venue-home load. Here we fetch
// ONLY the ledger rows at each campaign's current cycle_start in one query, plus
// one usernames lookup: two queries total, independent of history depth or
// campaign count. (prizeRedeemedAt is intentionally not resolved — the snapshot
// never reads it; the caller resolves prizeClaimedAt separately from redemptions.)
//
// "game_winner" rewards are the one exception to the batched read — they have no
// computable cycle anchor and cost one small bounded query each. That branch is
// skipped entirely for venues with no such reward, so the two-query shape above
// still describes the common path.
/**
 * Row ceiling for one game-winner campaign's current-cycle ledger read. A cycle
 * holds at most one row per game per tied co-winner (GAME_WINNER_TIE_QUOTA_CAP
 * in lib/liveTriviaWinnerRewards.ts), so this sits far above the widest window a
 * reward can be created for while still bounding an admin-edited outlier.
 */
const GAME_WINNER_CYCLE_ROW_CAP = 200;

async function resolveCurrentCycleWinnersForSnapshot(params: {
  campaigns: ChallengeCampaign[];
  venueTimezone: string;
  now: Date;
  /**
   * Pick 'Em Prizes: the keys of the period the card shows, tier 0 first (pickemPrizeSnapshotState).
   * Read inside the batched read below; an empty list = no period yet (no winners).
   */
  pickemKeysById?: Map<string, Date[]>;
}): Promise<Map<string, { cycleStartIso: string; winners: ChallengeCycleWinnerRecord[] }>> {
  const { campaigns, venueTimezone, now } = params;
  const pickemKeysById = params.pickemKeysById ?? new Map<string, Date[]>();
  const result = new Map<string, { cycleStartIso: string; winners: ChallengeCycleWinnerRecord[] }>();
  if (campaigns.length === 0) return result;

  // A "game_winner" reward has NO computable cycle anchor. The resolver cron keys
  // each award on the Live Trivia occurrence's own start instant (one game, one
  // cycle — see lib/liveTriviaWinnerRewards.ts), which by design never equals the
  // epoch sentinel or a computeCycleStart result. Resolving those campaigns the
  // normal way therefore matches zero ledger rows and the winner is never shown
  // as having won. They are resolved below from their most recent ledger row
  // instead of from a computed anchor.
  // A March Madness bracket prize is "ranked_places" but one-off with one cycle per bracket
  // (lib/bracketPrizes.ts), so it has no computable anchor either: it rides the same path.
  // A Pick 'Em Prize ("most right" is game_winner too) is keyed by its own period, every tier of it
  // (pickemPrizeCycleStart), so it rides the batched read with up to four keys.
  const readsOwnCycles = (c: ChallengeCampaign): boolean =>
    !pickemKeysById.has(c.id) &&
    (c.winCondition === "game_winner" || c.rewardDefinitionId === BRACKET_PRIZE_DEFINITION_ID);
  const cycleKeyedCampaigns = campaigns.filter((c) => !readsOwnCycles(c));
  const gameWinnerCampaigns = campaigns.filter(readsOwnCycles);

  // Per-campaign target cycle start(s) (recurring: real cycle; one-time: epoch; a Pick 'Em Prize:
  // its period's tier keys).
  const targetMsById = new Map<string, Set<number>>();
  const targetIsos = new Set<string>();
  for (const campaign of cycleKeyedCampaigns) {
    const pickemKeys = pickemKeysById.get(campaign.id);
    const isRecurring = Boolean(campaign.recurringType && campaign.recurringType !== "none");
    const keys = pickemKeys ?? [isRecurring ? computeCycleStart(campaign, now, venueTimezone) : new Date(0)];
    targetMsById.set(campaign.id, new Set(keys.map((key) => key.getTime())));
    for (const key of keys) targetIsos.add(key.toISOString());
    result.set(campaign.id, { cycleStartIso: (keys[0] ?? new Date(0)).toISOString(), winners: [] });
  }

  const challengeIds = cycleKeyedCampaigns.filter((c) => (targetMsById.get(c.id)?.size ?? 0) > 0).map((c) => c.id);

  type CycleWinnerRow = {
    id: string; challenge_id: string; cycle_start: string; winner_user_id: string | null;
    venue_id: string; points_earned: number; finalized_at: string; prize_type: string | null;
  };
  const CYCLE_WINNER_COLUMNS =
    "id, challenge_id, cycle_start, winner_user_id, venue_id, points_earned, finalized_at, prize_type";

  // One batched read: only rows at one of the campaigns' current cycle starts.
  // The .in("cycle_start", …) matches by instant at the DB (timestamptz parses
  // each ISO string), so it never pulls prior cycles regardless of how the DB
  // renders the stored value.
  const rows: CycleWinnerRow[] = [];
  if (challengeIds.length > 0) {
    const { data, error } = await supabaseAdmin!
      .from("challenge_cycle_winners")
      .select(CYCLE_WINNER_COLUMNS)
      .in("challenge_id", challengeIds)
      .in("cycle_start", [...targetIsos])
      .returns<CycleWinnerRow[]>();
    if (error) throw new Error(error.message ?? "Failed to load cycle winners.");
    rows.push(...(data ?? []));
  }

  // Game-winner campaigns: one small bounded read each. This list is venue-scoped
  // and in practice 0–2 entries, and the loop is skipped entirely when a venue has
  // none — so the common path (and the venue-home hot path) is unchanged.
  //
  //  - RECURRING: read EVERY occurrence inside the campaign's current cycle
  //    window. winner_quota is a per-PERIOD promise ("2 winner rewards every
  //    week" at a Tue+Thu venue), so resolving only the newest game's rows left
  //    quotaRemaining stuck at 1 and the "All Claimed" state unreachable no
  //    matter how many of the week's games had been decided.
  //  - ONE-OFF: there is no window to aggregate — computeCycleStart returns the
  //    epoch sentinel, which is unrelated to the game's own instant — so resolve
  //    "current cycle" as the most recent game that produced a winner, as before.
  const gameWinnerResolved: Array<{
    campaignId: string;
    cycleStartIso: string;
    rows: CycleWinnerRow[];
  }> = [];
  if (gameWinnerCampaigns.length > 0) {
    const gameWinnerRowSets = await Promise.all(
      gameWinnerCampaigns.map(async (campaign) => {
        const isRecurring = Boolean(campaign.recurringType && campaign.recurringType !== "none");
        const computedCycleStart = isRecurring ? computeCycleStart(campaign, now, venueTimezone) : null;
        // computeCycleStart falls back to the epoch sentinel for a "weekly" campaign
        // missing activeDays[0] (createReward's own defense-in-depth check refuses
        // this at creation time, but an admin-edited row could still hit it) — the
        // same sentinel a genuine one-off uses. Treat it as "no computable window"
        // rather than querying [epoch, epoch+7d), which would just read as empty.
        const cycleStart =
          computedCycleStart !== null && computedCycleStart.getTime() !== 0 ? computedCycleStart : null;
        const base = supabaseAdmin!
          .from("challenge_cycle_winners")
          .select(CYCLE_WINNER_COLUMNS)
          .eq("challenge_id", campaign.id);
        // computeNextCycleStart, not computeCycleEnd: for a weekly campaign
        // computeCycleEnd returns the end of that day's time window, whereas the
        // quota spans the whole week up to the next cycle boundary.
        const scoped =
          cycleStart !== null
            ? base
                .gte("cycle_start", cycleStart.toISOString())
                .lt(
                  "cycle_start",
                  computeNextCycleStart(campaign, cycleStart, venueTimezone).toISOString()
                )
            : base;
        const { data, error } = await scoped
          .order("cycle_start", { ascending: false })
          // A cycle holds at most one row per game per tied co-winner
          // (GAME_WINNER_TIE_QUOTA_CAP), so this clears the widest window a
          // reward can actually be created for — a weekly one at a daily venue,
          // 7 games × 5 — many times over.
          .limit(GAME_WINNER_CYCLE_ROW_CAP)
          .returns<CycleWinnerRow[]>();
        if (error) throw new Error(error.message ?? "Failed to load game-winner cycle winners.");
        return { campaign, cycleStart, rows: data ?? [] };
      })
    );

    for (const { campaign, cycleStart, rows: campaignRows } of gameWinnerRowSets) {
      if (cycleStart !== null) {
        // Already scoped to the current cycle by the query — every row counts
        // toward this period's quota, whichever game it came from.
        gameWinnerResolved.push({
          campaignId: campaign.id,
          cycleStartIso: cycleStart.toISOString(),
          rows: campaignRows,
        });
        continue;
      }
      if (campaignRows.length === 0) {
        // Never resolved yet — fall back to the epoch sentinel so quotaRemaining
        // reads as "full" and viewerWon as false, exactly like a fresh campaign.
        gameWinnerResolved.push({
          campaignId: campaign.id,
          cycleStartIso: new Date(0).toISOString(),
          rows: [],
        });
        continue;
      }
      if (
        campaign.rewardDefinitionId === SQUARES_PRIZE_DEFINITION_ID ||
        campaign.rewardDefinitionId === BRACKET_PRIZE_DEFINITION_ID
      ) {
        // A Super Bowl Squares prize is ONE contest whose moments are separate cycles
        // (lib/squaresPrizes.ts), and winner_quota is its moment count — so every row counts,
        // and a guest who won any moment (not just the latest) sees their coupon. A bracket prize
        // is the same with one cycle per bracket (winner_quota = brackets × places).
        gameWinnerResolved.push({
          campaignId: campaign.id,
          cycleStartIso: campaignRows[0].cycle_start,
          rows: campaignRows,
        });
        continue;
      }
      // Compare by instant, not string — same Postgres "+00:00" vs JS "...Z"
      // reason noted throughout this file.
      const latestMs = Math.max(...campaignRows.map((r) => new Date(r.cycle_start).getTime()));
      gameWinnerResolved.push({
        campaignId: campaign.id,
        cycleStartIso: new Date(latestMs).toISOString(),
        rows: campaignRows.filter((r) => new Date(r.cycle_start).getTime() === latestMs),
      });
    }
  }

  // One username read across BOTH paths.
  const allRows = [...rows, ...gameWinnerResolved.flatMap((entry) => entry.rows)];
  const userIds = [...new Set(allRows.flatMap((r) => (r.winner_user_id ? [r.winner_user_id] : [])))];
  let usernameById = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: users } = await supabaseAdmin!
      .from("users")
      .select("id, username")
      .in("id", userIds)
      .returns<Array<{ id: string; username: string }>>();
    usernameById = new Map((users ?? []).map((u) => [u.id, u.username]));
  }

  const toWinnerRecord = (r: CycleWinnerRow): ChallengeCycleWinnerRecord => ({
    id: r.id,
    challengeId: r.challenge_id,
    cycleStart: r.cycle_start,
    winnerUserId: r.winner_user_id,
    winnerUsername: r.winner_user_id ? usernameById.get(r.winner_user_id) ?? null : null,
    venueId: r.venue_id,
    pointsEarned: r.points_earned,
    finalizedAt: r.finalized_at,
    prizeType: r.prize_type,
    prizeRedeemedAt: null, // not consumed by the snapshot (see fn header)
  });

  // Bucket each row to its OWN campaign's current cycle. A one-time reward and a
  // recurring reward can share the epoch/other cycle_start value, so match on the
  // row's own challenge_id target — and compare by instant, not string equality,
  // for the same Postgres "+00:00" vs JS "...Z" reason noted throughout this file.
  for (const r of rows) {
    const targetMs = targetMsById.get(r.challenge_id);
    if (!targetMs?.has(new Date(r.cycle_start).getTime())) continue;
    result.get(r.challenge_id)!.winners.push(toWinnerRecord(r));
  }

  // Game-winner campaigns were scoped by their own query, so no further matching.
  for (const entry of gameWinnerResolved) {
    result.set(entry.campaignId, {
      cycleStartIso: entry.cycleStartIso,
      winners: entry.rows.map(toWinnerRecord),
    });
  }

  // Oldest-first within each cycle (winner list + quota ordering).
  for (const state of result.values()) {
    state.winners.sort((a, b) => new Date(a.finalizedAt).getTime() - new Date(b.finalizedAt).getTime());
  }
  return result;
}

/** A Pick 'Em Prize's state on the venue Prizes card (plan Phase 7.2, F2). */
type PickEmPrizeSnapshotState = {
  /** The shown period's tier 0–3 keys (tier 0 first); empty before its first period. */
  keys: Date[];
  /** Venue-local first day of the next period while none is running. */
  upcomingStartDate: string | null;
  /** Nothing more to run: archived, or its last period settled (the sweep then ends it) or long past. */
  prizeEnded: boolean;
  /** An ended prize's card has outlived PICKEM_PRIZE_ENDED_CARD_MS (or has no period to show): leave the panel. */
  dropCard: boolean;
};

function pickemPrizeSnapshotState(campaign: ChallengeCampaign, venueTimezone: string, now: Date): PickEmPrizeSnapshotState {
  const tierKeys = (startMs: number): Date[] =>
    Array.from({ length: PICKEM_PRIZE_MAX_TIERS + 1 }, (_, tier) => pickemPrizeCycleStart({ startMs }, tier)).filter(
      (key): key is Date => key !== null,
    );
  if (!campaign.pickemWindow) {
    // Terms unreadable: the generic cycle start is the period's tier-0 key (createReward stores the
    // calendar from the window), so winners still show; no upcoming or ended state.
    const start = computeCycleStart(campaign, now, venueTimezone).getTime();
    return { keys: start > 0 ? tierKeys(start) : [], upcomingStartDate: null, prizeEnded: !campaign.isActive, dropCard: false };
  }
  const card = pickemPrizeCardPeriod(campaign.pickemWindow, campaign.createdAt, now.getTime(), venueTimezone);
  const prizeEnded = !campaign.isActive || card.pastLookback;
  return {
    keys: card.shown ? tierKeys(card.shown.startMs) : [],
    upcomingStartDate: prizeEnded ? null : card.nextStartDate,
    prizeEnded,
    dropCard: prizeEnded && (!card.shown || now.getTime() - card.shown.endMsExclusive > PICKEM_PRIZE_ENDED_CARD_MS),
  };
}

/**
 * Of these prizes, the ones with nothing left to win at `at` (a time now or ahead): every winner their cycle allows has been
 * found, or a Pick 'Em Prize whose last period is over. For telling people what they can still win (automatic posts,
 * docs/instagram-growth-plan.md Phase C3). A Pick 'Em Prize's winners belong to a period that has ended, so they don't count here.
 * Pass campaigns read with `withPickEmTerms`.
 */
export const listWonOutCampaignIds = async ({ campaigns, venueTimezone, at }: {
  campaigns: ChallengeCampaign[];
  venueTimezone: string;
  at: Date;
}): Promise<Set<string>> => {
  const progress = campaigns.filter((campaign) => campaign.challengeMode === "progress");
  const isPickEm = (campaign: ChallengeCampaign) => campaign.rewardDefinitionId === PICKEM_PRIZE_DEFINITION_ID;
  const over = progress.filter((campaign) => isPickEm(campaign) && pickemPrizeSnapshotState(campaign, venueTimezone, at).prizeEnded);
  const others = progress.filter((campaign) => !isPickEm(campaign));
  const states = await resolveCurrentCycleWinnersForSnapshot({ campaigns: others, venueTimezone, now: at });
  const wonOut = others.filter((campaign) => (states.get(campaign.id)?.winners.length ?? 0) >= campaign.winnerQuota);
  return new Set([...over, ...wonOut].map(({ id }) => id));
};

export async function getChallengeCampaignSnapshotForUser(params: {
  userId: string;
  venueId: string;
}): Promise<Array<ChallengeCampaign & { progressPoints: number; upcomingStartDate?: string; prizeEnded?: boolean }>> {
  const userId = String(params.userId ?? "").trim();
  const venueId = String(params.venueId ?? "").trim();
  if (!userId || !venueId) return [];

  // withPickEmTerms: a Pick 'Em Prize's card follows its own periods (its window), read in this same
  // query — never a request of its own on the 30-second poll. attachRewardDescriptions then skips its
  // terms read for them (they already carry pickemScope).
  const campaigns = await listChallengeCampaigns({
    venueId,
    includeInactive: true,
    includeResolved: true,
    withPickEmTerms: true,
  });
  if (campaigns.length === 0) return [];

  const progressRows = await listChallengeCampaignProgress({ venueId, userId });
  const progressByChallenge = new Map(progressRows.map((row) => [row.challengeId, row.pointsEarned]));

  // Multi-winner (Phase 6): resolve each progress-mode campaign's CURRENT cycle
  // winners from the challenge_cycle_winners ledger — campaign.winnerUserId no
  // longer identifies "the winner" once winnerQuota > 1 (see plan §7).
  const venueTimezone = await getVenueTimezone(venueId);
  const now = new Date();
  const progressCampaigns = campaigns.filter((campaign) => campaign.challengeMode === "progress");
  const pickemStateById = new Map(
    progressCampaigns
      .filter((campaign) => campaign.rewardDefinitionId === PICKEM_PRIZE_DEFINITION_ID)
      .map((campaign) => [campaign.id, pickemPrizeSnapshotState(campaign, venueTimezone, now)] as const),
  );
  const cycleStateById = await resolveCurrentCycleWinnersForSnapshot({
    campaigns: progressCampaigns,
    venueTimezone,
    now,
    pickemKeysById: new Map([...pickemStateById].map(([id, state]) => [id, state.keys])),
  });

  const winnerCampaignIds = progressCampaigns
    .filter((campaign) => (cycleStateById.get(campaign.id)?.winners ?? []).some((winner) => winner.winnerUserId === userId))
    .map((campaign) => campaign.id);
  const claimedAtByKey = new Map<string, string>();
  if (winnerCampaignIds.length > 0) {
    const { data: redemptionRows } = await supabaseAdmin!
      .from("challenge_campaign_redemptions")
      .select("challenge_id, winner_user_id, venue_id, claimed_at, cycle_start")
      .eq("winner_user_id", userId)
      .eq("venue_id", venueId)
      .in("challenge_id", winnerCampaignIds)
      .returns<ChallengeCampaignRedemptionRow[]>();
    for (const row of redemptionRows ?? []) {
      if (row.challenge_id) {
        // Same instant-vs-string-format fix as getCurrentCycleWinnerState above.
        claimedAtByKey.set(`${row.challenge_id}:${new Date(row.cycle_start).getTime()}`, row.claimed_at);
      }
    }
  }

  const baseCampaigns = campaigns.flatMap((campaign) => {
    const cycleState = cycleStateById.get(campaign.id);
    const winners = cycleState?.winners ?? [];
    const viewerWin = winners.find((winner) => winner.winnerUserId === userId) ?? null;
    // Key the coupon lookup on the viewer's OWN winning row, not the campaign's
    // cycle anchor: a game-winner reward's ledger row — and the redemption row
    // the same award_cycle_winner transaction mints — is keyed on the Live
    // Trivia occurrence's instant, which for a recurring reward is one of
    // SEVERAL instants inside the current cycle. For every other reward the two
    // are the same value, so this is a strict generalization.
    const prizeClaimedAt = viewerWin
      ? claimedAtByKey.get(`${campaign.id}:${new Date(viewerWin.cycleStart).getTime()}`) ?? null
      : null;
    // A Pick 'Em Prize also says when its next period starts, or that it has ended.
    const pickemState = pickemStateById.get(campaign.id);
    // One rule for every prize (lib/prizeCardEndState.ts): a retired prize the viewer didn't win this
    // cycle leaves the panel; a Pick 'Em Prize follows its own period.
    const endState = prizeCardEndState({ campaign, viewerWon: viewerWin !== null, pickemPrize: pickemState });
    if (endState.dropCard) return [];
    return [{
      ...campaign,
      progressPoints: progressByChallenge.get(campaign.id) ?? 0,
      prizeClaimedAt,
      winnerUsernames: winners.map((winner) => winner.winnerUsername ?? "Champion"),
      quotaRemaining: Math.max(0, campaign.winnerQuota - winners.length),
      viewerWon: viewerWin !== null,
      ...(pickemState?.upcomingStartDate ? { upcomingStartDate: pickemState.upcomingStartDate } : {}),
      ...(endState.prizeEnded ? { prizeEnded: true } : {}),
    }];
  });

  return attachLeaderboardSnapshotsToCampaigns({
    campaigns: baseCampaigns,
    venueId,
    viewerUserId: userId,
  });
}

export async function attachLeaderboardSnapshotsToCampaigns<T extends ChallengeCampaign & { progressPoints: number }>(params: {
  campaigns: T[];
  venueId: string;
  viewerUserId?: string;
}): Promise<T[]> {
  const venueId = String(params.venueId ?? "").trim();
  if (!venueId || params.campaigns.length === 0) return params.campaigns;

  const leaderboardByChallengeId = new Map<string, { topEntries: ChallengeLeaderboardEntry[]; viewer: ChallengeLeaderboardViewer | null }>();
  await Promise.all(
    params.campaigns
      .filter((campaign) => campaign.challengeMode === "leaderboard")
      .map(async (campaign) => {
        const snapshot = await getLeaderboardSnapshotForCampaign({
          campaign,
          venueId,
          viewerUserId: params.viewerUserId,
        });
        leaderboardByChallengeId.set(campaign.id, snapshot);
      })
  );

  return params.campaigns.map((campaign) => ({
    ...campaign,
    leaderboard: leaderboardByChallengeId.get(campaign.id) ?? campaign.leaderboard,
  }));
}

export async function listChallengeCampaignWinsForUser(params: {
  userId: string;
  venueId: string;
}): Promise<ChallengeCampaignWin[]> {
  assertConfigured();
  const userId = String(params.userId ?? "").trim();
  const venueId = String(params.venueId ?? "").trim();
  if (!userId || !venueId) return [];

  // Read directly from redemptions — covers both one-time and per-cycle recurring prizes.
  // The award-time snapshot columns come along so a coupon whose reward has since
  // been deleted (challenge_id = null) still shows what was won.
  const readRedemptions = (columns: string) =>
    supabaseAdmin!
      .from("challenge_campaign_redemptions")
      .select(columns)
      .eq("winner_user_id", userId)
      .eq("venue_id", venueId)
      .order("cycle_start", { ascending: false })
      .returns<Array<ChallengeCampaignRedemptionRow & ChallengeCampaignRedemptionSnapshotRow & { id?: string | null; created_at?: string | null }>>();
  // prize_pos_delivery arrives in its own migration (20261007030714); code live ahead of it
  // retries once without the column, and every coupon then reads as "discount" — today.
  let redemptionRead = await readRedemptions(`${WALLET_REDEMPTION_COLUMNS}, prize_pos_delivery`);
  if (redemptionRead.error && isMissingColumn(redemptionRead.error, "prize_pos_delivery")) {
    console.warn("[ChallengeWallet] pos-delivery-column-missing");
    redemptionRead = await readRedemptions(WALLET_REDEMPTION_COLUMNS);
  }
  const { data: redemptionRows, error: redemptionError } = redemptionRead;

  if (redemptionError) throw new Error(redemptionError.message ?? "Failed to load challenge wins.");
  if (!redemptionRows || redemptionRows.length === 0) return [];

  // Detached rows carry no challenge_id; filtering them out keeps a `null` from
  // reaching the `in(...)` filter, and their snapshot supplies everything the
  // campaign lookup would have.
  const challengeIds = Array.from(
    new Set(redemptionRows.map((r) => r.challenge_id).filter((id): id is string => Boolean(id)))
  );
  const campaignRows = await loadWalletCampaignRows(challengeIds);
  const campaignById = new Map((campaignRows ?? []).map((c) => [c.id, c]));
  // A Pick 'Em Prize coupon says what it was won for ("You got 15 of 20 college football picks right on
  // Sat, Nov 7") from the prize's own terms, which the wallet select leaves out. One read, only when the
  // wallet holds such a coupon; never throws (a failed read keeps "Won from: …").
  const pickemTermsById = await loadPickEmPrizeTerms(
    (campaignRows ?? []).filter((c) => c.reward_definition_id?.trim() === PICKEM_PRIZE_DEFINITION_ID).map((c) => c.id),
  );

  return redemptionRows.map((row) => {
    const campaign = row.challenge_id ? campaignById.get(row.challenge_id) : undefined;
    // Compare by instant, not string equality: Postgres/PostgREST renders
    // timestamptz as "+00:00"-offset text, which never string-equals a JS
    // Date's toISOString() ("...Z", millisecond-padded) even for the same instant.
    const cycleStart = !row.cycle_start || new Date(row.cycle_start).getTime() === 0 ? null : row.cycle_start;
    // The live campaign wins where it still exists (it reflects any later edit the
    // player would see on the Rewards panel); the award-time snapshot is what
    // keeps a coupon readable after its reward is deleted. Older rows predate the
    // snapshot columns, so every field still falls back to null rather than
    // assuming one of the two sources is populated.
    const snapshotPrize: RewardPrizeSourceRow = {
      prize_type: row.prize_type,
      prize_kind: row.prize_kind,
      prize_menu_item: row.prize_menu_item,
      prize_menu_item_name: row.prize_menu_item_name,
      prize_discount_kind: row.prize_discount_kind,
      prize_discount_value: row.prize_discount_value,
    };
    // Except a scannable Square gift-card coupon: the money path (lib/pos/squareGiftCards.ts)
    // decides and prices it from the coupon's OWN columns, so the wallet must show the same.
    const snapshotScannable = isScannableGiftCardPrize({
      prizeKind: row.prize_kind,
      prizeDiscountKind: row.prize_discount_kind,
      prizePosDelivery: row.prize_pos_delivery,
    });
    // And a weekly places coupon: its reward has no single prize (each place has its own, in
    // place_prizes), so only the coupon's own snapshot says what THIS place won.
    const rankedCoupon = campaign ? normalizeWinCondition(campaign.win_condition) === "ranked_places" : false;
    const prizeSource: RewardPrizeSourceRow =
      (snapshotScannable || rankedCoupon ? undefined : campaign) ?? snapshotPrize;
    const prizeType = campaign?.prize_type ?? row.prize_type;
    return {
      // The exact coupon a Redeem tap names (redeemChallengePrize) — never another cycle's.
      redemptionId: row.id ?? null,
      challengeId: row.challenge_id,
      venueId: row.venue_id,
      challengeName: campaign?.name ?? row.reward_name ?? "Challenge",
      challengeRules: campaign?.rules ?? "",
      winnerUserId: userId,
      cycleStart,
      claimedAt: row.claimed_at ?? null,
      prizeType: VALID_PRIZE_TYPES.includes(prizeType as PrizeType) ? (prizeType as PrizeType) : null,
      prizeGiftCertificateAmount:
        (rankedCoupon ? null : campaign?.prize_gift_certificate_amount) ?? row.prize_gift_certificate_amount ?? null,
      prizeExpiresAt: row.prize_expires_at ?? null,
      prizeRedeemedAt: row.prize_redeemed_at ?? null,
      ...resolveRewardPrize(prizeSource),
      // Always the coupon's OWN snapshot, never the live reward: how the prize is taken at a
      // Square register was fixed when it was won.
      prizePosDelivery: normalizePrizePosDelivery(row.prize_pos_delivery),
      place: normalizePlace(row.place),
      // What the coupon was won FOR (describeRewardWin) needs the live reward's
      // terms; a deleted reward has none, and a reward whose terms changed after
      // this win (terms_updated_at > the redemption's created_at, the award
      // time) would describe terms the guest never played under. Both keep
      // "Won from: …".
      rewardTerms:
        campaign && rewardTermsUnchangedSinceWin(campaign.terms_updated_at, row.created_at ?? row.claimed_at)
        ? {
            rewardDefinitionId: campaign.reward_definition_id?.trim() || null,
            winCondition: normalizeWinCondition(campaign.win_condition),
            recurringType: campaign.recurring_type ?? "none",
            pointsRequiredToWin: Math.max(1, Number(campaign.points_required_to_win ?? 1)),
            activeDays: Array.isArray(campaign.active_days) ? campaign.active_days : [],
            winnerQuota: Math.max(1, Number(campaign.winner_quota ?? 1)),
            nflWeekScope: normalizeNFLWeekScope(campaign.nfl_week_scope),
            gameWinnerSlots: normalizeGameWinnerSlots(campaign.game_winner_slots),
            ...(pickemTermsById.get(campaign.id) ?? {}),
          }
        : null,
    };
  });
}

// `place` is from 20261014010000_live_trivia_ranked_places.sql (applied 2026-10-14, before this read).
const WALLET_REDEMPTION_COLUMNS =
  "id, challenge_id, winner_user_id, venue_id, claimed_at, created_at, prize_expires_at, prize_redeemed_at, cycle_start, reward_name, prize_type, prize_gift_certificate_amount, prize_kind, prize_menu_item, prize_menu_item_name, prize_discount_kind, prize_discount_value, place";

/** A coupon's place (1-3), or null for every coupon that isn't a weekly places win. */
const normalizePlace = (value: unknown): number | null => {
  const place = Number(value);
  return value !== null && value !== undefined && Number.isInteger(place) && place >= 1 && place <= 3 ? place : null;
};

const WALLET_CAMPAIGN_COLUMNS =
  "id, name, rules, prize_type, prize_gift_certificate_amount, winner_user_id, prize_kind, prize_menu_item, prize_menu_item_name, prize_discount_kind, prize_discount_value, reward_definition_id, win_condition, recurring_type, points_required_to_win, active_days, winner_quota, nfl_week_scope, game_winner_slots";

type WalletCampaignRow = RewardPrizeSourceRow & {
  id: string;
  name: string;
  rules: string;
  prize_gift_certificate_amount: number | null;
  winner_user_id: string | null;
  reward_definition_id: string | null;
  win_condition: string | null;
  recurring_type: CampaignRecurringType | null;
  points_required_to_win: number | null;
  active_days: string[] | null;
  winner_quota: number | null;
  nfl_week_scope: unknown;
  game_winner_slots: unknown;
  /** Absent when read before migration 20261004170244 is applied. */
  terms_updated_at?: string | null;
};

/**
 * Is this read error "`column` does not exist yet"? Such columns arrive in their own
 * migration, applied by hand, so this code can be live before it. PostgREST answers an
 * unknown column with 42703, or PGRST204 + the column name on a stale schema cache. Same
 * shape as signupSweep's isMissingCheckoutStampColumn.
 */
const isMissingColumn = (error: { message?: string; code?: string }, column: string): boolean => {
  // 42703 names the column too ("column x.prize_pos_delivery does not exist"); requiring it keeps
  // an unrelated missing column from triggering this column's fallback.
  const message = String(error.message ?? "").toLowerCase();
  if (!message.includes(column)) return false;
  return (
    String(error.code ?? "") === "42703" ||
    message.includes("does not exist") ||
    message.includes("schema cache") ||
    message.includes("could not find")
  );
};

/**
 * The prize wallet's ONE campaign read. A missing `terms_updated_at` column
 * (code deployed before the migration) retries once without it — the coupons
 * then behave exactly as before the column existed. Any other read error keeps
 * the long-standing wallet behaviour: no live campaigns, every coupon reads from
 * its award-time snapshot.
 */
async function loadWalletCampaignRows(challengeIds: string[]): Promise<WalletCampaignRow[]> {
  const withStamp = await supabaseAdmin!
    .from("challenge_campaigns")
    .select(`${WALLET_CAMPAIGN_COLUMNS}, terms_updated_at`)
    .in("id", challengeIds)
    .returns<WalletCampaignRow[]>();
  if (!withStamp.error) return withStamp.data ?? [];
  if (!isMissingColumn(withStamp.error, "terms_updated_at")) return [];

  console.warn("[ChallengeWallet] terms-updated-at-column-missing");
  const legacy = await supabaseAdmin!
    .from("challenge_campaigns")
    .select(WALLET_CAMPAIGN_COLUMNS)
    .in("id", challengeIds)
    .returns<WalletCampaignRow[]>();
  return legacy.data ?? [];
}

/** How a coupon was redeemed — `challenge_campaign_redemptions.redeemed_method`. */
export type PrizeRedeemMethod = "guest_confirm" | "pos_square" | "pos_clover" | "pos_toast";

/** Thrown when redeeming is impossible for a reason that is not the guest's (→ 503). */
export class PrizeRedeemUnavailableError extends Error {
  constructor() {
    super("Redeeming prizes is temporarily unavailable. Please try again in a minute.");
    this.name = "PrizeRedeemUnavailableError";
  }
}

type RedeemPrizeRpcRow = {
  outcome: "redeemed" | "already_redeemed" | "expired" | "not_found";
  redemption_id: string | null;
  redeemed_at: string | null;
  cycle_start: string | null;
};

/**
 * Is this RPC error "`redeem_challenge_prize` does not exist yet"? The function arrives in
 * migration 20261005123950_reward_redeem_once.sql, applied by hand, so this code can be live
 * before it. PostgREST answers PGRST202 (not in its schema cache); Postgres answers 42883.
 */
const isMissingRedeemRpc = (error: { message?: string; code?: string }): boolean => {
  const code = String(error.code ?? "");
  if (code === "PGRST202" || code === "42883") return true;
  const message = String(error.message ?? "").toLowerCase();
  return message.includes("redeem_challenge_prize") && message.includes("could not find");
};

/**
 * Mark ONE prize coupon redeemed — once. The write is the `redeem_challenge_prize` RPC's single
 * conditional UPDATE, so two simultaneous taps can never both succeed (the old read-then-update
 * could). Scoped to the guest, the reward AND the venue the coupon was won at.
 *
 * `redemptionId` names the exact coupon on screen; without it (a client from before Phase 1)
 * the oldest still-valid coupon for this reward is taken.
 *
 * Returns `{ redeemed: false }` when the coupon was already redeemed — callers must not show
 * that as a fresh success. Throws for expired / not found, and `PrizeRedeemUnavailableError`
 * when the RPC is missing or fails: never falls back to an unguarded write.
 */
export async function redeemChallengePrize(params: {
  userId: string;
  venueId: string;
  challengeId: string;
  redemptionId?: string | null;
  method?: PrizeRedeemMethod;
}): Promise<{ redeemed: boolean; redeemedAt: string }> {
  assertConfigured();
  const userId = String(params.userId ?? "").trim();
  const venueId = String(params.venueId ?? "").trim();
  const challengeId = String(params.challengeId ?? "").trim();
  const redemptionId = String(params.redemptionId ?? "").trim() || null;
  if (!userId || !venueId || !challengeId) {
    throw new Error("userId, venueId, and challengeId are required.");
  }

  const { data, error } = await supabaseAdmin!.rpc("redeem_challenge_prize", {
    p_challenge_id: challengeId,
    p_user_id: userId,
    p_venue_id: venueId,
    p_method: params.method ?? "guest_confirm",
    p_redemption_id: redemptionId,
  });

  if (error) {
    // A malformed id (not a uuid) can't name anyone's coupon.
    if (String(error.code ?? "") === "22P02") throw new Error("No redemption record found for this prize.");
    if (isMissingRedeemRpc(error)) {
      console.error("[RewardRedeem] rpc-missing", { code: error.code });
    } else {
      console.error("[RewardRedeem] rpc-failed", { code: error.code, message: error.message });
    }
    throw new PrizeRedeemUnavailableError();
  }

  const row = (Array.isArray(data) ? data[0] : data) as RedeemPrizeRpcRow | null;
  switch (row?.outcome) {
    case "redeemed":
    case "already_redeemed":
      if (row.redeemed_at) {
        return { redeemed: row.outcome === "redeemed", redeemedAt: row.redeemed_at };
      }
      break;
    case "expired":
      throw new Error("This prize has expired.");
    case "not_found":
      throw new Error("No redemption record found for this prize.");
  }
  console.error("[RewardRedeem] rpc-unexpected-result", { outcome: row?.outcome ?? null });
  throw new PrizeRedeemUnavailableError();
}

export async function claimChallengeCampaignPrize(params: {
  userId: string;
  venueId: string;
  challengeId: string;
  cycleStart?: string;
}): Promise<{ claimed: boolean; claimedAt?: string | null; challengeName: string }> {
  assertConfigured();
  const userId = String(params.userId ?? "").trim();
  const venueId = String(params.venueId ?? "").trim();
  const challengeId = String(params.challengeId ?? "").trim();
  if (!userId || !venueId || !challengeId) {
    throw new Error("userId, venueId, and challengeId are required.");
  }

  const { data: campaign, error: campaignError } = await supabaseAdmin!
    .from("challenge_campaigns")
    .select("id, name")
    .eq("id", challengeId)
    .maybeSingle<{ id: string; name: string }>();
  if (campaignError) throw new Error(campaignError.message ?? "Failed to verify challenge.");
  if (!campaign?.id) throw new Error("Challenge not found.");

  // Authorization: a redemption row pre-created at win time is the proof of winning.
  const epochIso = new Date(0).toISOString();
  const effectiveCycleStart = params.cycleStart && params.cycleStart !== epochIso ? params.cycleStart : null;

  let lookupQuery = supabaseAdmin!
    .from("challenge_campaign_redemptions")
    .select("claimed_at, cycle_start")
    .eq("challenge_id", challengeId)
    .eq("winner_user_id", userId)
    .eq("venue_id", venueId);

  if (effectiveCycleStart) {
    lookupQuery = lookupQuery.eq("cycle_start", effectiveCycleStart);
  } else {
    // Claim the oldest unclaimed row — handles both epoch (one-time) and legacy rows.
    lookupQuery = lookupQuery.order("cycle_start", { ascending: true }).limit(1);
  }

  const { data: existingClaim, error: existingClaimError } = await lookupQuery
    .maybeSingle<{ claimed_at: string | null; cycle_start: string }>();
  if (existingClaimError) throw new Error(existingClaimError.message ?? "Failed to verify challenge claim status.");
  if (!existingClaim) throw new Error("Only the winner can claim this challenge prize.");
  if (existingClaim.claimed_at) {
    return { claimed: false, claimedAt: existingClaim.claimed_at, challengeName: campaign.name };
  }

  const nowIso = new Date().toISOString();
  const { data: updatedRow, error: updateError } = await supabaseAdmin!
    .from("challenge_campaign_redemptions")
    .update({ claimed_at: nowIso })
    .eq("challenge_id", challengeId)
    .eq("winner_user_id", userId)
    .eq("venue_id", venueId)
    .eq("cycle_start", existingClaim.cycle_start)
    .select("claimed_at")
    .maybeSingle<{ claimed_at: string }>();
  if (updateError) throw new Error(updateError.message ?? "Failed to claim challenge prize.");

  return { claimed: true, claimedAt: updatedRow?.claimed_at ?? nowIso, challengeName: campaign.name };
}
