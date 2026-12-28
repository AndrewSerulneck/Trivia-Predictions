import "server-only";

import type { PickEmPickWindows } from "@/lib/pickemPickWindow";
import { getVenueGameSettings } from "@/lib/venueGameSettings";

import {
  computeUpcomingCycleStart,
  createChallengeCampaign,
  listActivePickEmPrizeCampaigns,
  loadBracketPrizeKeys,
  loadPickEmPrizeTerms,
  loadSquaresPrizeMoments,
  type PickEmPrizeTerms,
} from "@/lib/challengeCampaigns";
import {
  BRACKET_PRIZE_DEFINITION_ID,
  BRACKET_PRIZE_KEYS_MESSAGE,
  BRACKET_PRIZE_LOCKED_MESSAGE,
  BRACKET_PRIZE_PAIRS,
  BRACKET_PRIZE_UNAVAILABLE_MESSAGE,
  isBracketPrizeOffered,
  normalizeBracketPrizeKeys,
  type BracketPrizeKey,
} from "@/lib/bracketPrizes";
import { listCurrentBracketTournaments } from "@/lib/bracketsStore";
import {
  SNATCHPHRASE_PRIZE_CADENCES,
  SNATCHPHRASE_PRIZE_DAYS,
  SNATCHPHRASE_PRIZE_DEFINITION_ID,
  SNATCHPHRASE_PRIZE_SCHEDULE_SHAPES,
  SNATCHPHRASE_PRIZE_UNAVAILABLE_MESSAGE,
} from "@/lib/snatchphrasePrizes";
import { isSnatchphraseEnabled } from "@/lib/snatchphraseShared";
import { SEASONAL_GAME_WINDOWS } from "@/lib/seasonalGames";
import {
  SQUARES_PRIZE_DEFINITION_ID,
  SQUARES_PRIZE_MOMENTS_MESSAGE,
  SQUARES_PRIZE_UNAVAILABLE_MESSAGE,
  isSquaresPrizeOffered,
  normalizeSquaresMoments,
} from "@/lib/squaresPrizes";
import { getCurrentSquaresEvent } from "@/lib/squaresStore";
import {
  PICKEM_PRIZE_DEFINITION_ID,
  PICKEM_PRIZE_SCOPE_MESSAGE,
  PICKEM_PRIZE_TERMS_MISMATCH_MESSAGE,
  PICKEM_PRIZE_ADMIN_EDIT_MESSAGE,
  PICKEM_PRIZE_WINDOW_MESSAGE,
  findPickEmPrizeConflict,
  normalizePickEmPrizeScope,
  normalizePickEmPrizeWindow,
  pickemPrizeCampaignCalendar,
  validatePickEmPrizeTerms,
  type PickEmPrizeWinKind,
} from "@/lib/pickemPrizes";
import {
  CROWD_SOURCED_PRIZE_DEFINITION_ID,
  NIGHT_PRIZE_LEAST_MIN_PLAYERS,
  NIGHT_PRIZE_MIN_PLAYERS_MESSAGE,
  NIGHT_PRIZE_ONE_NIGHT_MESSAGE,
  NIGHT_PRIZE_UNAVAILABLE_MESSAGE,
  NIGHT_PRIZE_WIN_CONDITION_MESSAGE,
  NIGHT_PRIZE_WINNERS_MESSAGE,
  isNightPrizeWinnerCount,
} from "@/lib/crowdSourcedPrizes";
import { listNightSlots } from "@/lib/nightPrizeSlots";
import { claimPickEmPrizeSave, releasePickEmPrizeSave } from "@/lib/pickemPrizeSaveLease";
import { BRACKET_GAME_NAME, SQUARES_GAME_NAME } from "@/lib/venueGameCards";
import type { SquaresMoment } from "@/lib/seasonalPoints";
import {
  listScheduleTimezones,
  listVenueLiveShowdownSchedules,
  type AdminLiveShowdownSchedule,
} from "@/lib/liveShowdownAdmin";
import {
  hasLiveOrUpcomingOccurrence,
  rewardRecurringType,
  toGameScheduleShapes,
} from "@/lib/liveTriviaScheduleSlots";
import {
  getRewardDefinition,
  isSupportedRewardCadence,
  isValidRewardThreshold,
  rewardThresholdStepMessage,
  type RewardDefinitionId,
} from "@/lib/rewardDefinitions";
import {
  allowedPeriodsFor,
  cadenceForPeriod,
  deriveRewardTerms,
  periodForCadence,
  summarizeRewardSchedules,
  validateRewardTerms,
  type RewardScheduleFacts,
  type RewardScheduleShape,
} from "@/lib/rewardTerms";
import {
  enumerateGameSlots,
  normalizeGameWinnerSlots,
  scheduleRunWeekdays,
  validateGameWinnerSlots,
  type RewardGameScheduleShape,
  type RewardGameSlot,
} from "@/lib/rewardGameSlots";
import {
  NFL_SINGLE_WEEK_INVALID_MESSAGE,
  NFL_WEEK_SCOPE_INVALID_MESSAGE,
  REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE,
  buildNFLSelectableWeeks,
  deriveNFLWeekScopeTerms,
  normalizeNFLWeekScope,
  nflRewardUpcomingStartDate,
  type NFLRewardSeasonContext,
  type NFLRewardWeekScope,
  type NFLWeekScopeTerms,
} from "@/lib/nflPickEmRewardWeeks";
import { listNFLSeasonWeekDates, listNFLWeeks, type NFLWeekDates } from "@/lib/nflPickEm";
import { normalizePrizePosDelivery, prizeCanBeScannableGiftCard } from "@/lib/pos/prizeDelivery";
import { POS_VALUE_MAX_CENTS } from "@/lib/pos/prizeValue";
import { describeReward, describeRewardWin, type RewardDescription } from "@/lib/rewardDescription";
import {
  MAX_RANKED_PLACES,
  REWARD_MIN_PLAYERS_MAX,
  REWARD_MIN_PLAYERS_MIN,
  rankedNightsForVenue,
  rankedWeekNights,
} from "@/lib/rankedPlaceRewards";
import { getVenueBasics } from "@/lib/venueDisplayName";
import { getLocalDateKey, getVenueTimezone } from "@/lib/timezone";
import type {
  CampaignRecurringType,
  ChallengeCampaign,
  ChallengeCampaignWin,
  ChallengeGameWinnerSlot,
  ChallengeWinCondition,
  PrizePosDelivery,
  RewardDiscountKind,
  RewardMenuItem,
  RewardPlacePrize,
  RewardPrizeKind,
} from "@/types";

// ── Rewards (Phase 4) ───────────────────────────────────────────────────────
// Rewards are pre-set, constrained challenges a venue offers its guests. Like
// owner Competitions (lib/ownerCompetitions.ts), this is a thin definition +
// gating boundary over the existing challenge_campaigns engine — NOT a new
// engine. The caller never sends raw engine fields; it picks a definition (the
// client-safe registry in lib/rewardDefinitions.ts), a cadence, a prize, and a
// quantity, which are expanded into the full createChallengeCampaign input here.
//
// The Live Trivia Challenge gates on the venue already having Live Trivia
// scheduled (source of truth: the `trivia_schedules` table, read via
// lib/liveShowdownAdmin.listVenueLiveShowdownSchedules). The venue's schedule
// also drives which cadence options are offered and the weekday anchor a weekly
// reward's cycle math needs.
//
// The NFL Pick 'Em Challenge is the second gate shape: it hangs off the NFL
// season calendar (`nfl_pickem_weeks`), which no venue controls. It therefore
// takes NONE of the schedule-shaped machinery above — no schedule shapes, no
// terms sentence, no game slots. Its cadence, quota, activeDays and date bounds
// are derived from a week SCOPE by lib/nflPickEmRewardWeeks.ts, exactly the way a
// slot selection derives them for a Live Trivia game-winner reward. The two paths
// meet again only at the shared prize normalization + createChallengeCampaign
// call at the bottom of createReward.

export {
  REWARD_DEFINITIONS,
  getRewardDefinition,
  renderRewardRequirement,
  isSupportedRewardCadence,
  SUPPORTED_REWARD_CADENCES,
  type RewardDefinition,
  type RewardDefinitionId,
} from "@/lib/rewardDefinitions";

export { REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE };
// Squares' equivalent (a state conflict → 409 in both create routes). Lives in the client-safe
// lib/squaresPrizes.ts so the wizard's block shows the same words.
export const REWARD_SQUARES_UNAVAILABLE_MESSAGE = SQUARES_PRIZE_UNAVAILABLE_MESSAGE;
export const REWARD_SQUARES_WIN_CONDITION_MESSAGE = `A ${SQUARES_GAME_NAME} prize goes to whoever holds the winning square, so it has no points target.`;
// March Madness's equivalents: out of season is a 409 like Squares; a bracket already locked is too
// (the partner chose nothing wrong, the bracket simply started).
/** Crowd Sourced: no game night is scheduled (or they are switched off). */
export const REWARD_NIGHT_UNAVAILABLE_MESSAGE = NIGHT_PRIZE_UNAVAILABLE_MESSAGE;
export const REWARD_SNATCHPHRASE_UNAVAILABLE_MESSAGE = SNATCHPHRASE_PRIZE_UNAVAILABLE_MESSAGE;

export const REWARD_BRACKET_UNAVAILABLE_MESSAGE = BRACKET_PRIZE_UNAVAILABLE_MESSAGE;
export const REWARD_BRACKET_LOCKED_MESSAGE = BRACKET_PRIZE_LOCKED_MESSAGE;
export const REWARD_BRACKET_WIN_CONDITION_MESSAGE = `A ${BRACKET_GAME_NAME} prize goes to the top brackets at your venue (1st, 2nd and 3rd).`;
// The Pick 'Em Prize's equivalents. A failed read of the bar's other Pick 'Em Prizes refuses the new
// one (500): the overlap rule (D6) can't be checked, so nothing is created on a guess.
export const REWARD_PICKEM_RANKED_PLACES_MESSAGE =
  "A Pick 'Em prize is won by the most picks right, a number of picks right, or picks right out of a set number.";
export const REWARD_PICKEM_OVERLAP_UNCHECKED_MESSAGE =
  "We couldn't check this bar's other Pick 'Em prizes. Please try again.";
// Another Pick 'Em Prize save holds this bar's save lease (Phase 7.5.3): a 409, like a clash. A failed
// or missing lease is the unchecked message above (500): never create without the overlap check.
export const REWARD_PICKEM_SAVE_BUSY_MESSAGE =
  "Another Pick 'Em Prize is being saved for this bar. Try again in a moment.";
// Admin Rewards' Enable/Edit on a Pick 'Em Prize past its rules (Phase 7.6.1): a 409. The words live in
// the client-safe lib/pickemPrizes.ts (pickemPrizeAdminPatchRefusal) so the admin list can show them.
export const REWARD_PICKEM_ADMIN_EDIT_MESSAGE = PICKEM_PRIZE_ADMIN_EDIT_MESSAGE;

const WINNER_QUOTA_CAP = 100;

const VALID_MENU_ITEMS: readonly RewardMenuItem[] = [
  "whole_order",
  "appetizer",
  "entree",
  "dessert",
  "wine_bottle",
  "other",
];

// Sentinel messages the route layer maps to specific HTTP statuses (mirrors the
// OWNER_COMPETITION_* pattern in lib/ownerCompetitions.ts).
export const REWARD_UNKNOWN_DEFINITION_MESSAGE = "Unknown prize type.";
export const REWARD_REQUIRES_SCHEDULED_GAME_MESSAGE =
  "Schedule Live Trivia to create a Live Trivia prize.";
// REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE (the NFL equivalent, mapped to 409 by
// the routes) now lives in lib/nflPickEmRewardWeeks.ts and is re-exported above
// — that module is client-safe, so the wizard's "not available" block can use
// the exact same string.
export const REWARD_UNSUPPORTED_CADENCE_MESSAGE =
  "That competition cadence isn't available for this prize.";
export const REWARD_INVALID_THRESHOLD_MESSAGE = "Enter a valid points target.";
// A threshold that misses the definition's step is no longer one fixed string —
// the step is per-definition (10 for Live Trivia points, 1 for NFL correct
// picks), so the message is composed by rewardThresholdStepMessage and raised as
// a RewardTermsError, which every route already maps to 400 by TYPE.
export const REWARD_GAME_WINNER_UNSUPPORTED_MESSAGE =
  "This prize can't be offered to the winner of the game.";
export const REWARD_INVALID_QUANTITY_MESSAGE =
  "Enter how many of this prize are available.";
export const REWARD_INVALID_PRIZE_MESSAGE = "Check what the winner gets: pick a prize and enter a valid amount.";

// Weekly places ("ranked_places", docs/live-trivia-weekly-places-reward-plan.md) and the
// partner's minimum players (D7). All raised as RewardTermsError, so every route maps them to
// 400 by type with no route change.
export const REWARD_RANKED_PLACES_UNSUPPORTED_MESSAGE =
  "This prize can't be offered to the top players of the week.";
/** Pinned games for a top-players reward must repeat weekly (unpinned, any scheduled game will do). */
export const REWARD_RANKED_PLACES_WEEKLY_ONLY_MESSAGE =
  "Top players this week needs a Live Trivia game that runs every week. Schedule a weekly game first.";
export const REWARD_RANKED_PLACES_NO_GAMES_MESSAGE =
  "Top players this week needs a scheduled Live Trivia game. Schedule a game first.";
export const REWARD_RANKED_PLACES_LADDER_MESSAGE = `Choose a prize for each place, from 1 to ${MAX_RANKED_PLACES} places.`;
export const REWARD_PLACE_PRIZES_NOT_RANKED_MESSAGE =
  "A prize for each place works only with Top players this week.";
export const REWARD_MIN_PLAYERS_RANGE_MESSAGE = `Minimum players must be a whole number from ${REWARD_MIN_PLAYERS_MIN} to ${REWARD_MIN_PLAYERS_MAX}.`;
export const REWARD_MIN_PLAYERS_UNSUPPORTED_MESSAGE =
  "A minimum number of players works only for a prize where players compete for the top spot.";

/**
 * A terms-sentence violation ("you run 1 game a week, you can't promise 2
 * rewards a week"). Its message is composed from the venue's own numbers rather
 * than drawn from a fixed set, so routes detect it by type instead of by string
 * equality — every one of these is a 400, never a 500.
 */
export class RewardTermsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RewardTermsError";
  }
}

/**
 * The new prize clashes with one the venue already offers (the Pick 'Em overlap rule, D6). Its
 * message names the existing prize. Routes map it to 409 by type: the input is fine on its own, the
 * venue's current prizes are what refuse it.
 */
export class RewardConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RewardConflictError";
  }
}

/** A schedule counts as recurring if it repeats at all (a type or specific days). */
function isRecurringSchedule(schedule: AdminLiveShowdownSchedule): boolean {
  return schedule.recurringType !== "none" || schedule.recurringDays.length > 0;
}

/**
 * The weekday key(s) a schedule actually runs on. Two jobs: it anchors a weekly
 * reward's computeCycleStart (activeDays[0]), and it becomes the reward's
 * `activeDays`, which isCampaignEligibleAtTime uses to gate whether points may
 * accrue at all on a given day.
 *
 * That second job is why the recurrence type has to be honored rather than just
 * falling back to the start_time weekday:
 *   - daily — the game runs EVERY weekday. Anchoring on start_time's weekday
 *     would restrict a daily reward to one day in seven, leaving it dead the
 *     other six while its quota reset daily.
 *   - monthly / yearly — the occurrence lands on a different weekday from period
 *     to period, so no single weekday is right. Return none, meaning "no day
 *     restriction"; these cadences are calendar-anchored and never read
 *     activeDays for their cycle boundary anyway, and `gameTypes` already
 *     confines accrual to Live Trivia play.
 *   - weekly / one-off — explicit recurring_days when present, else the weekday
 *     of start_time, which is exactly right for a schedule that repeats weekly.
 */
function scheduleWeekdays(schedule: AdminLiveShowdownSchedule): string[] {
  // Delegates to lib/rewardGameSlots.ts so the picker, a reward's activeDays,
  // and the schedule-change cascade all read a schedule's days the same way.
  // NOT coerceRecurringType — that narrows to CategoryBlitzRecurringType
  // ("none" | "daily" | "weekly") and silently collapses monthly/yearly to
  // "none". trivia_schedules.recurring_type allows all five, and
  // AdminLiveShowdownSchedule.recurringType is already typed as all five.
  return scheduleRunWeekdays(schedule);
}

// hasLiveOrUpcomingOccurrence lives in lib/liveTriviaScheduleSlots.ts (shared with the cascade).

/**
 * Live-or-upcoming Live Trivia schedules for one venue (source of truth:
 * trivia_schedules, filtered to occurrences that haven't already ended — see
 * hasLiveOrUpcomingOccurrence).
 */
export async function getVenueLiveTriviaSchedules(
  venueId: string,
  now: Date = new Date(),
): Promise<AdminLiveShowdownSchedule[]> {
  const vid = String(venueId ?? "").trim();
  if (!vid) return [];
  const all = await listVenueLiveShowdownSchedules([vid], now);
  return all.filter(
    (schedule) => schedule.venueId === vid && hasLiveOrUpcomingOccurrence(schedule, now),
  );
}

export type RewardCreationContext = {
  definitionId: RewardDefinitionId;
  /** Whether the reward's required game is scheduled at this venue at all. */
  scheduled: boolean;
  /** Whether any qualifying schedule recurs (unlocks the recurring cadence). */
  hasRecurringSchedule: boolean;
  /** The weekday keys the required game runs on (weekly-cycle anchor). */
  scheduleDays: string[];
  /** The venue's schedule timezone, if any schedule exists. */
  timezone: string | null;
  /** Cadences the wizard may offer, already intersected with what the engine supports. */
  allowedCadences: CampaignRecurringType[];
  /**
   * The venue's schedules reduced to what the terms sentence needs — every
   * period/quantity rule is derived from this by lib/rewardTerms.ts, on the client
   * (to hide impossible options) and here (to refuse them). Sending the shapes
   * rather than a pre-computed answer keeps the two sides on one implementation.
   */
  scheduleShapes: RewardScheduleShape[];
  /**
   * The individual games a game-winner reward can be pinned to — the picker's
   * options, and the set createReward re-validates a submitted selection
   * against. Empty for a venue with no live-or-upcoming game.
   */
  gameSlots: RewardGameSlot[];
  /**
   * Present only for definitions whose gate is the NFL season rather than a venue
   * schedule (today: nfl_pickem_challenge). null for every other definition, and
   * for an NFL reward when the season has no current-or-future weeks loaded.
   */
  nflSeason: NFLRewardSeasonContext | null;
  /**
   * Present only for the Super Bowl Squares prize (and only while it can be created): when the
   * numbers are drawn, if the game is known yet. null for every other definition.
   */
  squares?: RewardSquaresContext | null;
  /**
   * Present only for the March Madness prize (and only while it can be created): which brackets have
   * locked. null for every other definition.
   */
  bracket?: RewardBracketContext | null;
  /**
   * Present only for the Pick 'Em Prize: the venue's own day and time zone, which every window is
   * judged in (a one-day prize can't be for a day that has passed there). null for every other definition.
   */
  pickem?: RewardPickEmContext | null;
};

/** What the wizard needs to judge a Pick 'Em Prize's window the way the server will. */
export type RewardPickEmContext = {
  /** The venue's today, YYYY-MM-DD. */
  today: string;
  /** The venue's IANA time zone. */
  timezone: string;
  /** The venue's Pick 'Em pick windows (Game Settings), for the wizard's one-line notice (away-mode plan B4). */
  pickWindows?: PickEmPickWindows;
};

/** What the wizard may say about the brackets a March Madness prize can pay. */
export type RewardBracketContext = {
  /** Every bracket, in BRACKET_PRIZE_KEYS order. A locked one can't be chosen. */
  brackets: Array<{ key: BracketPrizeKey; lockAt: string | null; locked: boolean }>;
};

/** What the wizard may say about the Squares game a prize is being set up for. */
export type RewardSquaresContext = {
  /** ISO instant claims close and the numbers are drawn; null until the matchup is known. */
  lockAt: string | null;
};

/** The reward definition whose gate is the NFL season calendar, not a venue schedule. */
const NFL_REWARD_DEFINITION_ID = "nfl_pickem_challenge";

/**
 * The NFL calendar is published in US Eastern time and the leaderboard's week
 * list is still built in that zone (isNFLWeekStarted), so "which week are we in"
 * has to be asked in the same zone or a reward created late on a Wednesday night
 * would start a week early. (The PICKING surface no longer consults a timezone —
 * it rolls over at a fixed Tue 05:00 UTC; see nflWeekSpanMs in lib/nflPickEm.ts.)
 */
const NFL_SEASON_TIMEZONE = "America/New_York";

/**
 * What a reward creator needs to know about the season: which week it would start
 * from and where the season ends.
 *
 * The season number matches how the rest of NFL Pick 'Em resolves it
 * (app/api/nfl-pickem/weeks/route.ts) — the calendar year — so a reward can never
 * be pinned to a different season than the one the game page is showing.
 *
 * "Current, else next" falls straight out of `weekEndDate >= today`: a week that
 * hasn't ended yet is either the one being played or a future one, and the weeks
 * come back ordered by week_number.
 */
async function resolveNFLSeasonContext(now: Date): Promise<NFLRewardSeasonContext | null> {
  const season = now.getFullYear();
  // includeComplete: true — a finished week still has to count toward the
  // season's end date, and dropping them would make the LAST week of the season
  // look like the end of the calendar the moment it finals.
  const weeks = await listNFLWeeks(season, true);
  if (weeks.length === 0) return null;

  const today = getLocalDateKey(now, NFL_SEASON_TIMEZONE);
  const remaining = weeks.filter((week) => week.weekEndDate >= today);
  if (remaining.length === 0) return null;

  const fromWeek = remaining[0];
  const seasonEndDate = weeks.reduce(
    (latest, week) => (week.weekEndDate > latest ? week.weekEndDate : latest),
    weeks[0].weekEndDate,
  );

  return {
    season,
    fromWeek: fromWeek.weekNumber,
    fromWeekStartDate: fromWeek.weekStartDate,
    seasonFirstWeekStartDate: seasonFirstWeekStartDate(weeks),
    seasonEndDate,
    weeksRemaining: remaining.length,
    // From the SAME rows — no extra read. createReward re-derives this list
    // fresh and only accepts a single_week scope whose week is on it.
    selectableWeeks: buildNFLSelectableWeeks(weeks, now),
  };
}

// ── Description read cache (docs/reward-descriptions-review-fixes-plan.md F3 / D2) ──
//
// The venue page re-fetches its rewards every 30 seconds per player
// (VenueHubClient), and every fetch used to re-read the venue's Live Trivia
// schedule and the NFL season's weeks to word the cards: one player for an hour
// = 120 + 120 reads, 30 players = 3,600 + 3,600. Neither changes minute to
// minute, so the polled guest route (`cachedReads: true`) reuses a recent read
// per server instance instead — about 12 + 6 reads an hour per instance however
// many players. The trade-off Andrew accepted: after a partner changes a game
// time, guest cards can show the old time for up to 5 minutes. The admin and
// partner lists always read fresh (and refresh the cache as they go), so a
// partner never sees their own edit lag.
//
// Only successes are kept. A failed schedule read, or a season with no weeks
// (listNFLSeasonWeekDates answers [] on a read error), is dropped so the next
// poll retries — a failure must degrade to "no time", never stick. Concurrent
// misses share one in-flight read. Expiry uses Date.now(), so tests drive it with
// fake timers (same pattern as lib/timezone.ts).

/** How long an instance reuses a venue's Live Trivia schedule rows for reward wording. */
export const REWARD_SCHEDULE_CACHE_TTL_MS = 5 * 60_000;
/** How long an instance reuses an NFL season's week dates for reward wording. */
export const REWARD_NFL_WEEKS_CACHE_TTL_MS = 10 * 60_000;

type ReadCacheEntry<V> = { value: Promise<V>; expiresAtMs: number };

const venueScheduleCache = new Map<string, ReadCacheEntry<AdminLiveShowdownSchedule[]>>();
const nightSlotCache = new Map<string, ReadCacheEntry<Map<string, RewardGameSlot[]>>>();
const nflSeasonWeeksCache = new Map<number, ReadCacheEntry<NFLWeekDates[]>>();
// Squares prizes' moments, keyed by the sorted campaign ids. A prize's moments never change after
// it is created, so the guest route reuses them like the NFL weeks.
const squaresMomentsCache = new Map<string, ReadCacheEntry<Map<string, SquaresMoment[]>>>();
// March Madness prizes' brackets, the same way (they never change after creation either).
const bracketKeysCache = new Map<string, ReadCacheEntry<Map<string, BracketPrizeKey[]>>>();
// Pick 'Em Prizes' terms (scope, window, tiers…), the same way.
const pickemTermsCache = new Map<string, ReadCacheEntry<Map<string, PickEmPrizeTerms>>>();

/** Test hook: forget every cached schedule and NFL season read. */
export function clearRewardDescriptionCaches(): void {
  venueScheduleCache.clear();
  nightSlotCache.clear();
  nflSeasonWeeksCache.clear();
  squaresMomentsCache.clear();
  bracketKeysCache.clear();
  pickemTermsCache.clear();
}

/**
 * `load()` through `cache`: reuse an unexpired entry when `reuse` is true, else
 * read and store the result for `ttlMs` — unless the read throws or `keep`
 * rejects the value, in which case the entry is dropped and the next call reads.
 */
function readThroughCache<K, V>(
  cache: Map<K, ReadCacheEntry<V>>,
  key: K,
  ttlMs: number,
  reuse: boolean,
  load: () => Promise<V>,
  keep: (value: V) => boolean = () => true,
): Promise<V> {
  const nowMs = Date.now();
  const cached = cache.get(key);
  if (reuse && cached && cached.expiresAtMs > nowMs) return cached.value;

  for (const [staleKey, entry] of cache) {
    if (entry.expiresAtMs <= nowMs) cache.delete(staleKey);
  }
  const entry: ReadCacheEntry<V> = { value: load(), expiresAtMs: nowMs + ttlMs };
  cache.set(key, entry);
  const forget = () => {
    if (cache.get(key) === entry) cache.delete(key);
  };
  entry.value.then((value) => {
    if (!keep(value)) forget();
  }, forget);
  return entry.value;
}

/** Every week of each distinct season the campaigns' NFL scopes name — one read per season. */
async function loadNFLSeasonWeekDates(
  campaigns: ReadonlyArray<Pick<ChallengeCampaign, "nflWeekScope">>,
  cachedReads = false,
): Promise<Map<number, NFLWeekDates[]>> {
  const seasons = new Set<number>();
  for (const campaign of campaigns) {
    const scope = normalizeNFLWeekScope(campaign.nflWeekScope);
    if (scope) seasons.add(scope.season);
  }
  const spansBySeason = new Map<number, NFLWeekDates[]>();
  await Promise.all(
    [...seasons].map(async (season) => {
      spansBySeason.set(
        season,
        await readThroughCache(
          nflSeasonWeeksCache,
          season,
          REWARD_NFL_WEEKS_CACHE_TTL_MS,
          cachedReads,
          () => listNFLSeasonWeekDates(season),
          (weeks) => weeks.length > 0,
        ),
      );
    }),
  );
  return spansBySeason;
}

/**
 * The moments of every Squares prize in `campaigns` that doesn't already carry them (the shared
 * campaign select leaves squares_moments out). One read for all of them, none when there are none.
 */
async function loadSquaresMoments(
  campaigns: ReadonlyArray<Pick<ChallengeCampaign, "id" | "rewardDefinitionId" | "squaresMoments">>,
  cachedReads: boolean,
): Promise<Map<string, SquaresMoment[]>> {
  const ids = [
    ...new Set(
      campaigns
        .filter((campaign) => campaign.rewardDefinitionId === SQUARES_PRIZE_DEFINITION_ID && !campaign.squaresMoments)
        .map((campaign) => campaign.id),
    ),
  ].sort();
  if (ids.length === 0) return new Map();
  return readThroughCache(
    squaresMomentsCache,
    ids.join(","),
    REWARD_NFL_WEEKS_CACHE_TTL_MS,
    cachedReads,
    () => loadSquaresPrizeMoments(ids),
    (moments) => moments.size > 0,
  );
}

/**
 * The brackets of every March Madness prize in `campaigns` that doesn't already carry them (the shared
 * campaign select leaves bracket_keys out). One read for all of them, none when there are none.
 */
async function loadBracketKeys(
  campaigns: ReadonlyArray<Pick<ChallengeCampaign, "id" | "rewardDefinitionId" | "bracketKeys">>,
  cachedReads: boolean,
): Promise<Map<string, BracketPrizeKey[]>> {
  const ids = [
    ...new Set(
      campaigns
        .filter((campaign) => campaign.rewardDefinitionId === BRACKET_PRIZE_DEFINITION_ID && !campaign.bracketKeys)
        .map((campaign) => campaign.id),
    ),
  ].sort();
  if (ids.length === 0) return new Map();
  return readThroughCache(
    bracketKeysCache,
    ids.join(","),
    REWARD_NFL_WEEKS_CACHE_TTL_MS,
    cachedReads,
    () => loadBracketPrizeKeys(ids),
    (keys) => keys.size > 0,
  );
}

/**
 * The terms of every Pick 'Em Prize in `campaigns` that doesn't already carry them (the shared
 * campaign select leaves the pickem_* columns out). One read for all of them, none when there are none.
 */
async function loadPickEmTerms(
  campaigns: ReadonlyArray<Pick<ChallengeCampaign, "id" | "rewardDefinitionId" | "pickemScope">>,
  cachedReads: boolean,
): Promise<Map<string, PickEmPrizeTerms>> {
  const ids = [
    ...new Set(
      campaigns
        .filter((campaign) => campaign.rewardDefinitionId === PICKEM_PRIZE_DEFINITION_ID && !campaign.pickemScope)
        .map((campaign) => campaign.id),
    ),
  ].sort();
  if (ids.length === 0) return new Map();
  return readThroughCache(
    pickemTermsCache,
    ids.join(","),
    REWARD_NFL_WEEKS_CACHE_TTL_MS,
    cachedReads,
    () => loadPickEmPrizeTerms(ids),
    (terms) => terms.size > 0,
  );
}

/** YYYY-MM-DD of a season's earliest week_start_date, or null when none are synced. */
const seasonFirstWeekStartDate = (spans: readonly NFLWeekDates[] | undefined): string | null =>
  spans && spans.length > 0
    ? spans.reduce((earliest, week) => (week.weekStartDate < earliest ? week.weekStartDate : earliest), spans[0].weekStartDate)
    : null;

/** YYYY-MM-DD of a season's latest week_end_date, or null when none are synced. */
const seasonLastWeekEndDate = (spans: readonly NFLWeekDates[] | undefined): string | null =>
  spans && spans.length > 0
    ? spans.reduce((latest, week) => (week.weekEndDate > latest ? week.weekEndDate : latest), spans[0].weekEndDate)
    : null;

/**
 * Attach `upcomingStartDate` to any NFL Pick 'Em reward whose first covered NFL
 * week has not started yet, so the venue Rewards panel can say "Starts Sept 10"
 * instead of rendering a live-looking progress bar on something unwinnable for
 * weeks (docs/nfl-pickem-week1-early-access-plan.md, locked decisions).
 *
 * Set ONLY when the date is genuinely in the future — a campaign already in
 * season, or any non-NFL reward, comes back untouched. The rule itself is
 * nflRewardUpcomingStartDate (lib/nflPickEmRewardWeeks.ts), shared with the
 * Create Reward wizard's guest preview. Only attachRewardDescriptions calls
 * this, from its own single nfl_pickem_weeks read.
 */
function applyNFLRewardUpcomingState<T extends Pick<ChallengeCampaign, "nflWeekScope" | "startDate">>(
  campaigns: T[],
  spansBySeason: Map<number, NFLWeekDates[]>,
  now: Date,
): Array<T & { upcomingStartDate?: string }> {
  return campaigns.map((campaign) => {
    const scope = normalizeNFLWeekScope(campaign.nflWeekScope);
    if (!scope) return campaign;

    const upcomingStartDate = nflRewardUpcomingStartDate(
      scope,
      {
        campaignStartDate: campaign.startDate ?? null,
        seasonFirstWeekStartDate: seasonFirstWeekStartDate(spansBySeason.get(scope.season)),
      },
      now,
    );
    return upcomingStartDate ? { ...campaign, upcomingStartDate } : campaign;
  });
}

/**
 * Each venue's live-or-upcoming Live Trivia games as description slot facts, from
 * ONE venue-filtered trivia_schedules read. Returns null when the read fails —
 * the composer then states no time at all ("Check the Live Trivia schedule…")
 * rather than a stale or invented one, and the page still loads.
 *
 * With `cachedReads`, the raw schedule rows may come from the cache (keyed by
 * the sorted venue ids); the "still on" filter and slot list below are always
 * recomputed against `now`, so a game that just ended drops off at once.
 */
async function loadNightSlots(
  venueIds: readonly string[],
  now: Date,
  cachedReads: boolean,
): Promise<Map<string, RewardGameSlot[]> | null> {
  if (venueIds.length === 0) return null;
  try {
    return await readThroughCache(nightSlotCache, venueIds.join(","), REWARD_SCHEDULE_CACHE_TTL_MS, cachedReads, () => listNightSlots(venueIds, now));
  } catch (error) {
    console.error("[RewardDescriptions] night-schedule-read-failed", error);
    return null;
  }
}

async function loadVenueGameSlots(
  venueIds: readonly string[],
  now: Date,
  cachedReads = false,
): Promise<Map<string, RewardGameSlot[]> | null> {
  let schedules: AdminLiveShowdownSchedule[];
  try {
    const sortedIds = [...new Set(venueIds)].sort();
    schedules = await readThroughCache(
      venueScheduleCache,
      sortedIds.join(","),
      REWARD_SCHEDULE_CACHE_TTL_MS,
      cachedReads,
      () => listVenueLiveShowdownSchedules(sortedIds, now),
    );
  } catch (error) {
    console.error("[RewardDescriptions] schedule-read-failed", error);
    return null;
  }
  const byVenue = new Map<string, AdminLiveShowdownSchedule[]>(venueIds.map((id) => [id, []]));
  for (const schedule of schedules) {
    // Same "is this game still on" reading the reward picker uses
    // (getVenueLiveTriviaSchedules), so a description never names a game the
    // partner's own schedule page files under "Past".
    if (!schedule.venueId || !hasLiveOrUpcomingOccurrence(schedule, now)) continue;
    byVenue.get(schedule.venueId)?.push(schedule);
  }
  return new Map(
    [...byVenue].map(([venueId, venueSchedules]) => [
      venueId,
      enumerateGameSlots(toGameScheduleShapes(venueSchedules)),
    ]),
  );
}

/**
 * Attach the guest-facing `description` (lib/rewardDescription.ts — when, how
 * often, what to do, what you win) to every campaign, plus NFL rewards'
 * `upcomingStartDate` (applyNFLRewardUpcomingState, from the same read).
 *
 * `venueId` is the venue being viewed; pass null for a cross-venue list (the
 * admin Rewards list's "All venues"), and each campaign is described against its
 * own first venue.
 *
 * Cost (docs/reward-descriptions-plan.md Phase 2): no per-campaign queries.
 *  - trivia_schedules: ONE read, venue-filtered, only when a Live Trivia reward
 *    is present.
 *  - nfl_pickem_weeks: ONE read per distinct season (in practice one), only when
 *    an NFL reward is present — the same read the upcoming state needs.
 *  - challenge_campaigns.squares_moments: ONE read, only when a Super Bowl Squares
 *    prize is present (the shared select leaves that column out), cached 10 minutes.
 *  - challenge_campaigns.bracket_keys: the same, only when a March Madness prize is present.
 *  - challenge_campaigns.pickem_*: the same, only when a Pick 'Em Prize is present.
 *  - With `cachedReads` (the guest route, polled every 30 s per player), both of
 *    the above are reused per server instance for 5 / 10 minutes — see the
 *    description read cache above. Admin and partner lists leave it off.
 *  - venues.timezone: only when a recurring reward's quota is filled this cycle
 *    (the "Next contest starts …" line), and cached per server instance for
 *    10 minutes by getVenueTimezone (lib/timezone.ts) — the snapshot path has
 *    usually warmed it already.
 *  - venues.state, for "Not valid for alcohol" (lib/alcoholRules.ts): getVenueBasics, cached the same way.
 * A failed read degrades the wording, never the response.
 */
export async function attachRewardDescriptions<T extends ChallengeCampaign>(
  campaigns: T[],
  venueId: string | null,
  now: Date = new Date(),
  { cachedReads = false }: { cachedReads?: boolean } = {},
): Promise<Array<T & { upcomingStartDate?: string; description: RewardDescription }>> {
  if (campaigns.length === 0) return [];
  const viewedVenueId = String(venueId ?? "").trim() || null;
  const venueOf = (campaign: ChallengeCampaign): string | null =>
    viewedVenueId ?? (String(campaign.venueIds?.[0] ?? "").trim() || null);

  const hasNFL = campaigns.some((campaign) => normalizeNFLWeekScope(campaign.nflWeekScope));
  const scheduleVenueIds = [
    ...new Set(
      campaigns
        .filter((campaign) => {
          const definition = campaign.rewardDefinitionId
            ? getRewardDefinition(campaign.rewardDefinitionId)
            : null;
          return definition?.requiresScheduledGame === "live_trivia";
        })
        .map(venueOf)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  // Crowd Sourced: the same, from its own schedules (one read, only when such a prize is here and game nights are on).
  const nightVenueIds = [
    ...new Set(
      campaigns
        .filter((campaign) => campaign.rewardDefinitionId === CROWD_SOURCED_PRIZE_DEFINITION_ID)
        .map(venueOf)
        .filter((id): id is string => Boolean(id)),
    ),
  ].sort();
  const timezoneVenueIds = [
    ...new Set(
      campaigns
        .filter(
          (campaign) =>
            campaign.rewardDefinitionId &&
            campaign.quotaRemaining === 0 &&
            campaign.recurringType &&
            campaign.recurringType !== "none",
        )
        .map(venueOf)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const venueIds = [...new Set(campaigns.map(venueOf).filter((id): id is string => Boolean(id)))];

  const [spansBySeason, slotsByVenue, timezoneByVenue, squaresMomentsById, bracketKeysById, pickemTermsById, nightSlotsByVenue, stateByVenue] = await Promise.all([
    hasNFL ? loadNFLSeasonWeekDates(campaigns, cachedReads) : Promise.resolve(new Map<number, NFLWeekDates[]>()),
    scheduleVenueIds.length > 0 ? loadVenueGameSlots(scheduleVenueIds, now, cachedReads) : Promise.resolve(null),
    Promise.all(
      timezoneVenueIds.map(async (id) => {
        try {
          return [id, await getVenueTimezone(id)] as const;
        } catch (error) {
          console.error("[RewardDescriptions] timezone-read-failed", error);
          return [id, null] as const;
        }
      }),
    ).then((entries) => new Map<string, string | null>(entries)),
    loadSquaresMoments(campaigns, cachedReads),
    loadBracketKeys(campaigns, cachedReads),
    loadPickEmTerms(campaigns, cachedReads),
    loadNightSlots(nightVenueIds, now, cachedReads),
    Promise.all(venueIds.map(async (id) => [id, (await getVenueBasics(id))?.state ?? null] as const)).then((entries) => new Map(entries)),
  ]);

  const withUpcoming: Array<T & { upcomingStartDate?: string }> = hasNFL
    ? applyNFLRewardUpcomingState(campaigns, spansBySeason, now)
    : campaigns;

  return withUpcoming.map((campaign) => {
    const campaignVenueId = venueOf(campaign);
    const timezone = campaignVenueId ? timezoneByVenue.get(campaignVenueId) ?? null : null;
    const scope = normalizeNFLWeekScope(campaign.nflWeekScope);
    const venueSlots = campaign.rewardDefinitionId === CROWD_SOURCED_PRIZE_DEFINITION_ID ? nightSlotsByVenue : slotsByVenue;
    const slots = campaignVenueId && venueSlots ? venueSlots.get(campaignVenueId) ?? null : null;
    const nextCycleStart = timezone ? computeUpcomingCycleStart(campaign, now, timezone)?.toISOString() ?? null : null;
    const pickemTerms = campaign.pickemScope ? null : pickemTermsById.get(campaign.id) ?? null;
    const description = describeReward(
      {
        ...campaign,
        ...(pickemTerms ?? {}),
        squaresMoments: campaign.squaresMoments ?? squaresMomentsById.get(campaign.id) ?? null,
        bracketKeys: campaign.bracketKeys ?? bracketKeysById.get(campaign.id) ?? null,
        schedule: slots ? { slots } : null,
        nfl: scope
          ? {
              upcomingStartDate: campaign.upcomingStartDate ?? null,
              seasonEndDate: seasonLastWeekEndDate(spansBySeason.get(scope.season)),
            }
          : null,
        timezone,
        nextCycleStart,
        venueState: campaignVenueId ? stateByVenue.get(campaignVenueId) : null,
      },
      now,
    );
    const squaresMoments = campaign.squaresMoments ?? squaresMomentsById.get(campaign.id);
    const bracketKeys = campaign.bracketKeys ?? bracketKeysById.get(campaign.id);
    return {
      ...campaign,
      ...(squaresMoments ? { squaresMoments } : {}),
      ...(bracketKeys ? { bracketKeys } : {}),
      ...(pickemTerms ?? {}),
      description,
    };
  });
}

/**
 * Attach `winDescription` — the past-tense "what you won it for" line
 * (describeRewardWin: "You got the most NFL picks right in Week 5", "You won
 * Live Trivia on Tue, Oct 7") — to each prize-wallet coupon. A coupon whose
 * reward was deleted, or was never definition-based, gets null and keeps
 * "Won from: {challengeName}".
 *
 * A Live Trivia game win is dated in its GAME's timezone — the schedule its
 * pinned slots point at — because cycle_start is the game's start instant and an
 * 11:30 PM Central game read in another zone lands on the wrong day. No pinned
 * slots, an unreadable schedule, or slots on schedules in different zones → the
 * venue's zone; describeRewardWin then defaults to America/New_York, never UTC.
 *
 * Cost: nothing at all when no coupon is definition-based. Otherwise one
 * venues.timezone read (getVenueTimezone, cached 10 minutes); only when a Live
 * Trivia game-winner coupon has pinned slots, ONE trivia_schedules read for all
 * their schedules; and only for weekly NFL coupons, one nfl_pickem_weeks read
 * per distinct season to turn the cycle start into a week number (a single-week
 * coupon's week is in its scope, so it needs none). No per-coupon queries.
 */
export async function attachRewardWinDescriptions<T extends ChallengeCampaignWin>(
  wins: T[],
  venueId: string,
): Promise<Array<T & { winDescription: string | null }>> {
  const describable = (win: T) => {
    const id = win.rewardTerms?.rewardDefinitionId;
    return id ? getRewardDefinition(id) !== null : false;
  };
  if (!wins.some(describable)) return wins.map((win) => ({ ...win, winDescription: null }));

  const weeklyNFL = wins.filter(
    (win) => describable(win) && normalizeNFLWeekScope(win.rewardTerms?.nflWeekScope)?.kind === "weekly",
  );
  const gameSlotsOf = (win: T) => {
    const terms = win.rewardTerms;
    if (!terms || !describable(win) || terms.winCondition !== "game_winner") return [];
    const definition = getRewardDefinition(terms.rewardDefinitionId ?? "");
    if (!definition || definition.description.calendar === "nfl_season") return [];
    return normalizeGameWinnerSlots(terms.gameWinnerSlots) ?? [];
  };
  const scheduleIds = wins.flatMap((win) => gameSlotsOf(win).map((slot) => slot.scheduleId));
  const [timezone, weeksBySeason, scheduleZones] = await Promise.all([
    getVenueTimezone(venueId).catch((error: unknown) => {
      console.error("[RewardDescriptions] timezone-read-failed", error);
      return null;
    }),
    weeklyNFL.length > 0
      ? loadNFLSeasonWeekDates(weeklyNFL.map((win) => ({ nflWeekScope: win.rewardTerms?.nflWeekScope ?? null })))
      : Promise.resolve(new Map<number, NFLWeekDates[]>()),
    scheduleIds.length > 0
      ? listScheduleTimezones(scheduleIds).catch((error: unknown) => {
          console.error("[RewardDescriptions] schedule-timezone-read-failed", error);
          return new Map<string, string>();
        })
      : Promise.resolve(new Map<string, string>()),
  ]);

  /** The one zone every pinned game's schedule shares, else the venue's. */
  const winTimezone = (win: T): string | null => {
    const zones = new Set(
      gameSlotsOf(win)
        .map((slot) => scheduleZones.get(slot.scheduleId))
        .filter((zone): zone is string => Boolean(zone)),
    );
    return zones.size === 1 ? [...zones][0] : timezone;
  };

  return wins.map((win) => {
    const terms = win.rewardTerms;
    if (!terms || !describable(win)) return { ...win, winDescription: null };

    // A weekly NFL cycle starts on its week's first day in the venue's zone
    // (nflWinnerCycleStart), so the week is the one whose dates contain it. A
    // single-week reward names its week outright — and must, because its
    // picks-target coupons carry the one-off epoch cycle_start, not a date.
    let nflWeekNumber: number | null = null;
    const scope = normalizeNFLWeekScope(terms.nflWeekScope);
    const cycleMs = Date.parse(String(win.cycleStart ?? ""));
    if (scope?.kind === "single_week") {
      nflWeekNumber = scope.week;
    } else if (scope?.kind === "weekly" && Number.isFinite(cycleMs) && cycleMs > 0) {
      const day = getLocalDateKey(new Date(cycleMs), timezone || NFL_SEASON_TIMEZONE);
      nflWeekNumber =
        weeksBySeason.get(scope.season)?.find((week) => week.weekStartDate <= day && day <= week.weekEndDate)
          ?.weekNumber ?? null;
    }

    return {
      ...win,
      winDescription: describeRewardWin(
        { ...terms, rules: win.challengeRules },
        { cycleStart: win.cycleStart ?? null, timezone: winTimezone(win), nflWeekNumber, place: win.place ?? null },
      ),
    };
  });
}

/**
 * How a schedule really recurs, for reward purposes.
 *
 * A schedule with explicit recurring_days repeats weekly even when its
 * recurring_type column says "none" — the same reading isRecurringSchedule uses.
 * monthly/yearly are collapsed to "none" too: enumerateScheduleOccurrences
 * (lib/liveShowdownEngine.ts) — the single source of truth for when a
 * schedule's games actually happen — treats both as a single fixed start,
 * same as a one-off. There is no cron or admin flow that ever advances one
 * forward, so counting it as real recurrence here would lock a reward
 * ("1 every month") against a game that only ever plays once. The
 * owner-facing scheduler (app/owner/schedule/page.tsx) already hides
 * Monthly/Yearly for this exact reason.
 *
 * rewardRecurringType itself lives in lib/liveTriviaScheduleSlots.ts, shared with
 * the schedule-change cascade.
 */

/** Reduce a venue's live-or-upcoming schedules to the terms-sentence inputs. */
function toScheduleShapes(schedules: AdminLiveShowdownSchedule[]): RewardScheduleShape[] {
  return schedules.map((schedule) => ({
    recurringType: rewardRecurringType(schedule),
    // A weekly schedule with no explicit recurring_days still runs once a week —
    // on the weekday of its own start_time (see scheduleWeekdays).
    weekdayCount: Math.max(1, scheduleWeekdays(schedule).length),
  }));
}

export { toGameScheduleShapes };

/** The terms facts for a context DTO, on either side of the wire. */
export function rewardScheduleFacts(context: {
  scheduleShapes?: RewardScheduleShape[];
}): RewardScheduleFacts {
  return summarizeRewardSchedules(context.scheduleShapes ?? []);
}

/**
 * Resolve whether a reward definition can be created at a venue and which cadence
 * options to offer, by reading the venue's schedule for the definition's required
 * group game. Blocks (empty allowedCadences + scheduled=false) when the game isn't
 * scheduled — the UI turns that into the "schedule it first" message + link.
 */
export async function resolveRewardCreationContext(
  venueId: string,
  definitionId: string,
): Promise<RewardCreationContext> {
  const definition = getRewardDefinition(definitionId);
  if (!definition) throw new Error(REWARD_UNKNOWN_DEFINITION_MESSAGE);

  // ── NFL branch ────────────────────────────────────────────────────────────
  // Gated on the season calendar, so none of the venue-schedule fields below
  // apply: no shapes for the terms sentence (the scope replaces it), no game
  // slots (there is no venue-scheduled game to pin to), no schedule timezone.
  // scheduleDays stays empty on purpose — a weekly NFL reward's activeDays come
  // from NFL_REWARD_ACTIVE_DAYS via deriveNFLWeekScopeTerms, never from here.
  if (definition.id === NFL_REWARD_DEFINITION_ID) {
    const nflSeason = await resolveNFLSeasonContext(new Date());
    return {
      definitionId: definition.id,
      scheduled: nflSeason !== null,
      // The NFL season itself is the recurrence — every week is another contest.
      hasRecurringSchedule: nflSeason !== null,
      scheduleDays: [],
      timezone: null,
      // Exactly the two week-scope shapes: "weekly" and season-long ("none").
      allowedCadences: nflSeason ? ["none", "weekly"] : [],
      scheduleShapes: [],
      gameSlots: [],
      nflSeason,
    };
  }

  // ── Super Bowl Squares branch ─────────────────────────────────────────────
  // Gated on the Squares flag + season and on the numbers not being drawn yet (a prize must be on
  // offer before claims close), never on a venue schedule. One read: the current event, if any.
  if (definition.id === SQUARES_PRIZE_DEFINITION_ID) {
    const squares = await resolveSquaresPrizeContext(new Date());
    return {
      definitionId: definition.id,
      scheduled: squares !== null,
      hasRecurringSchedule: false,
      scheduleDays: [],
      timezone: null,
      allowedCadences: squares ? ["none"] : [],
      scheduleShapes: [],
      gameSlots: [],
      nflSeason: null,
      squares,
    };
  }

  // ── March Madness branch ──────────────────────────────────────────────────
  // Gated on the brackets flag + season, never a venue schedule. One read: the current tournaments,
  // so the wizard can grey out a bracket that has already locked (the server refuses it too).
  if (definition.id === BRACKET_PRIZE_DEFINITION_ID) {
    const bracket = await resolveBracketPrizeContext(new Date());
    return {
      definitionId: definition.id,
      scheduled: bracket !== null,
      hasRecurringSchedule: false,
      scheduleDays: [],
      timezone: null,
      allowedCadences: bracket ? ["none"] : [],
      scheduleShapes: [],
      gameSlots: [],
      nflSeason: null,
      bracket,
    };
  }

  // ── Pick 'Em Prize branch ─────────────────────────────────────────────────
  // Gated on nothing the venue schedules: Pick 'Em is always on. One read (cached): the venue's
  // time zone, which every window is judged in.
  if (definition.id === PICKEM_PRIZE_DEFINITION_ID) {
    // Plus the venue's pick windows (one small row; a failed read just drops the wizard's notice).
    const [timezone, pickWindows] = await Promise.all([
      getVenueTimezone(venueId),
      getVenueGameSettings(venueId).then(
        (settings) => settings.pickWindows,
        (): PickEmPickWindows => ({}),
      ),
    ]);
    return {
      definitionId: definition.id,
      scheduled: true,
      hasRecurringSchedule: true,
      scheduleDays: [],
      timezone,
      allowedCadences: ["none", "weekly"],
      scheduleShapes: [],
      gameSlots: [],
      nflSeason: null,
      pickem: { today: getLocalDateKey(new Date(), timezone), timezone, pickWindows },
    };
  }

  // ── Snatchphrase branch ────────────────────────────────────────────────────
  // Gated on the game's switch only: it has no schedule (it runs whenever a player opens it), so the terms sentence is
  // judged against a game played every day. No reads.
  if (definition.id === SNATCHPHRASE_PRIZE_DEFINITION_ID) {
    const on = isSnatchphraseEnabled();
    return {
      definitionId: definition.id,
      scheduled: on,
      hasRecurringSchedule: on,
      scheduleDays: on ? [...SNATCHPHRASE_PRIZE_DAYS] : [],
      timezone: null,
      allowedCadences: on ? [...SNATCHPHRASE_PRIZE_CADENCES] : [],
      scheduleShapes: on ? [...SNATCHPHRASE_PRIZE_SCHEDULE_SHAPES] : [],
      gameSlots: [],
      nflSeason: null,
    };
  }

  // ── Crowd Sourced branch ──────────────────────────────────────────────────
  // Gated on a scheduled game night (none while they are switched off). Pinned to one night: no terms sentence.
  if (definition.id === CROWD_SOURCED_PRIZE_DEFINITION_ID) {
    const gameSlots = (await listNightSlots([venueId], new Date())).get(venueId) ?? [];
    return {
      definitionId: definition.id,
      scheduled: gameSlots.length > 0,
      hasRecurringSchedule: gameSlots.some((slot) => slot.recurring),
      scheduleDays: [],
      timezone: null,
      allowedCadences: gameSlots.length > 0 ? ["none", "weekly"] : [],
      scheduleShapes: [],
      gameSlots,
      nflSeason: null,
    };
  }

  const schedules =
    definition.requiresScheduledGame === "live_trivia"
      ? await getVenueLiveTriviaSchedules(venueId)
      : [];

  const scheduled = schedules.length > 0;
  const hasRecurringSchedule = schedules.some(isRecurringSchedule);
  const scheduleDays = Array.from(new Set(schedules.flatMap(scheduleWeekdays)));
  const timezone = schedules[0]?.timezone ?? null;
  const scheduleShapes = toScheduleShapes(schedules);

  // A one-off reward is always possible once the game is scheduled. Recurring
  // periods come from the venue's actual schedule via lib/rewardTerms.ts — this
  // is the permissive (points-target) set; a game-winner reward narrows it
  // further, which validateRewardTerms enforces at creation.
  //
  // A weekly reward additionally needs at least one resolvable weekday anchor: a
  // recurring schedule whose weekday can't be resolved (scheduleWeekdays returns
  // []) would expand into activeDays: [], which computeCycleStart silently
  // treats as the epoch sentinel — the reward would quietly behave like a
  // one-time reward instead of a weekly one.
  const allowedCadences: CampaignRecurringType[] = ["none"];
  if (scheduled) {
    for (const period of allowedPeriodsFor(
      summarizeRewardSchedules(scheduleShapes),
      "points_threshold",
    )) {
      if (period === "weekly" && scheduleDays.length === 0) continue;
      allowedCadences.push(cadenceForPeriod(period));
    }
  }

  return {
    definitionId: definition.id,
    scheduled,
    hasRecurringSchedule,
    scheduleDays,
    timezone,
    allowedCadences: scheduled
      ? allowedCadences.filter((cadence) => isSupportedRewardCadence(cadence))
      : [],
    scheduleShapes,
    gameSlots: enumerateGameSlots(toGameScheduleShapes(schedules)),
    nflSeason: null,
  };
}

/**
 * Can a Squares prize be created right now, and what do we know about the game? Null = no: the
 * flag is off, the season is over, the numbers are drawn (or the lock has passed), or the event
 * couldn't be read (fail closed: never offer a prize on a game that may already be under way).
 */
async function resolveSquaresPrizeContext(now: Date): Promise<RewardSquaresContext | null> {
  if (!isSquaresPrizeOffered(now)) return null;
  const current = await getCurrentSquaresEvent();
  if (!current.ok) {
    console.error("[SquaresPrize] event-read-failed", { message: current.error });
    return null;
  }
  const event = current.value;
  if (!event) return { lockAt: null };
  const lockMs = Date.parse(event.lockAt);
  if (event.drawnAt || !Number.isFinite(lockMs) || now.getTime() >= lockMs) return null;
  return { lockAt: new Date(lockMs).toISOString() };
}

/**
 * Can a March Madness prize be created right now, and which brackets have locked? Null = no: the flag
 * is off, the season is over, every bracket has locked, or the tournaments couldn't be read (fail
 * closed: never offer a prize on a bracket that may already be under way). Only LIVE tournaments are
 * read; a rehearsal's own lock is checked when it pays (lib/bracketPrizeAwards.ts). Before Selection
 * Sunday no tournament exists yet, so every bracket is open.
 */
async function resolveBracketPrizeContext(now: Date): Promise<RewardBracketContext | null> {
  if (!isBracketPrizeOffered(now)) return null;
  const current = await listCurrentBracketTournaments();
  if (!current.ok) {
    console.error("[BracketPrize] tournaments-read-failed", { message: current.error });
    return null;
  }
  const nowMs = now.getTime();
  const brackets = BRACKET_PRIZE_PAIRS.map(({ key, gender, kind }) => {
    const tournament = current.value.find((t) => t.purpose === "live" && t.gender === gender) ?? null;
    const lockAt = tournament ? (kind === "main" ? tournament.mainLockAt : tournament.secondLockAt) : null;
    const lockMs = lockAt ? Date.parse(lockAt) : Number.NaN;
    const locked = Boolean(tournament?.completedAt) || (Number.isFinite(lockMs) && nowMs >= lockMs);
    return { key, lockAt: Number.isFinite(lockMs) ? new Date(lockMs).toISOString() : null, locked };
  });
  return brackets.every((bracket) => bracket.locked) ? null : { brackets };
}

// Discriminated prize input — the wizard sends one of these shapes.
export type RewardPrizeInput =
  | {
      prizeKind: "menu_item";
      menuItem: RewardMenuItem;
      menuItemName?: string | null;
      discountKind: RewardDiscountKind;
      discountValue: number;
      /**
       * POS plan Phase 1: what a percent-off prize is worth at the register, in cents
       * (lib/pos/prizeValue.ts). The wizard sends it only when the venue has a POS
       * connected; ignored for dollar-off prizes, whose discount already is the value.
       */
      posValueCents?: number | null;
      /**
       * Square plan S1 (docs/square-scannable-prizes-plan.md): how a DOLLAR-off prize is taken
       * at a Square register. Absent/null/"discount" = the ready-made discount (today);
       * "gift_card" = a scannable Square gift card for the dollar amount. "gift_card" on any
       * other prize is refused (400), never silently dropped.
       */
      posDelivery?: PrizePosDelivery | null;
    }
  | { prizeKind: "gift_card"; amount: number };

type NormalizedRewardPrize = {
  prizeKind: RewardPrizeKind;
  prizeMenuItem: RewardMenuItem | null;
  prizeMenuItemName: string | null;
  prizeDiscountKind: RewardDiscountKind | null;
  prizeDiscountValue: number | null;
  prizeGiftCertificateAmount: number | null;
  prizePosValueCents: number | null;
  /** "gift_card" or null — "discount" is stored as null (the same meaning, and no write). */
  prizePosDelivery: PrizePosDelivery | null;
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Validate the prize input and normalize it into engine (createChallengeCampaign) fields. */
function normalizeRewardPrize(prize: RewardPrizeInput | undefined): NormalizedRewardPrize {
  if (!prize) throw new Error(REWARD_INVALID_PRIZE_MESSAGE);

  // Read off the raw body, whatever the prize kind: a forged value on a gift-card prize must be
  // refused too. Present-but-unknown is refused; "gift_card" only on a dollar-off menu prize.
  const rawDelivery = (prize as { posDelivery?: unknown }).posDelivery;
  const posDelivery = normalizePrizePosDelivery(rawDelivery);
  if (rawDelivery !== undefined && rawDelivery !== null && posDelivery === null) {
    throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
  }
  if (
    posDelivery === "gift_card" &&
    !(prize.prizeKind === "menu_item" && prizeCanBeScannableGiftCard(prize.prizeKind, prize.discountKind))
  ) {
    throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
  }

  if (prize.prizeKind === "gift_card") {
    const amount = Number(prize.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
    return {
      prizeKind: "gift_card",
      prizeMenuItem: null,
      prizeMenuItemName: null,
      prizeDiscountKind: null,
      prizeDiscountValue: null,
      prizeGiftCertificateAmount: round2(amount),
      prizePosValueCents: null,
      prizePosDelivery: null,
    };
  }

  if (prize.prizeKind === "menu_item") {
    if (!VALID_MENU_ITEMS.includes(prize.menuItem)) throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
    if (prize.discountKind !== "dollar" && prize.discountKind !== "percent") {
      throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
    }
    const discountValue = Number(prize.discountValue);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
    }
    if (prize.discountKind === "percent" && discountValue > 100) {
      throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
    }
    const menuItemName =
      prize.menuItem === "other" ? String(prize.menuItemName ?? "").trim() : null;
    if (prize.menuItem === "other" && !menuItemName) throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
    // Optional "value at the register" — kept only where it means something (percent off).
    // A value that is present but out of range is refused, never silently dropped.
    let prizePosValueCents: number | null = null;
    if (prize.discountKind === "percent" && prize.posValueCents !== undefined && prize.posValueCents !== null) {
      const cents = Number(prize.posValueCents);
      if (!Number.isInteger(cents) || cents < 1 || cents > POS_VALUE_MAX_CENTS) {
        throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
      }
      prizePosValueCents = cents;
    }
    return {
      prizeKind: "menu_item",
      prizeMenuItem: prize.menuItem,
      prizeMenuItemName: menuItemName,
      prizeDiscountKind: prize.discountKind,
      prizeDiscountValue: prize.discountKind === "dollar" ? round2(discountValue) : Math.round(discountValue),
      prizeGiftCertificateAmount: null,
      prizePosValueCents,
      prizePosDelivery: posDelivery === "gift_card" ? "gift_card" : null,
    };
  }

  throw new Error(REWARD_INVALID_PRIZE_MESSAGE);
}

export type CreateRewardParams = {
  venueId: string;
  definitionId: string;
  /** Must be one of the resolveRewardCreationContext allowedCadences for this venue. */
  cadence: CampaignRecurringType;
  /**
   * How the reward is won. "game_winner" awards the top scorer(s) of a finished
   * Live Trivia game and ignores `threshold` / `winnerQuota` entirely.
   */
  winCondition?: ChallengeWinCondition;
  /** Points target to win. Ignored when winCondition is "game_winner". */
  threshold: number;
  /**
   * How many of this prize are available per cycle — the [N] in the wizard's
   * terms sentence ("I want to make [N] of these rewards available every
   * [period]" for points-target, "give out" for game-winner).
   * For a game-winner reward this must equal the venue's real games in that
   * period exactly (see lib/rewardTerms.ts's lockedQuantityFor); it is not merely
   * a cap, because the resolver awards every finished game's winner regardless.
   */
  winnerQuota: number;
  prize: RewardPrizeInput;
  /**
   * Game-winner rewards: the exact scheduled games this reward is offered at.
   * When present, it REPLACES `cadence` and `winnerQuota` — both are derived
   * from the selection here, never taken from the client (see below). Absent
   * keeps the legacy period-based path, where the reward awards at every game.
   */
  gameWinnerSlots?: ChallengeGameWinnerSlot[] | null;
  /**
   * NFL Pick 'Em rewards: whether the reward runs every NFL week, once for the
   * rest of the season, or for one chosen week. Like `gameWinnerSlots`, it
   * REPLACES `cadence` (and, for a week winner, `winnerQuota`). Only its `kind`
   * is honored — plus a single week's `week`, which must be on the server's own
   * selectableWeeks list — the season, `fromWeek` and every date are re-derived
   * from the server's own reading of nfl_pickem_weeks, so a client can't backdate
   * the reward over weeks that already played.
   */
  nflWeekScope?: NFLRewardWeekScope | null;
  /**
   * Weekly places ("ranked_places") only: one prize per place, 1st first, 1 to 3 of them.
   * Each goes through the same prize validator as `prize`, which a ranked reward ignores
   * (its campaign-level prize columns stay null). Sent for any other win condition = refused.
   */
  placePrizes?: RewardPrizeInput[] | null;
  /**
   * The partner's optional "only pay out if at least N players took part" (D7): 2-100, on
   * "ranked_places" and Live Trivia "game_winner" only. Null/absent = no minimum.
   */
  minPlayers?: number | null;
  /**
   * Super Bowl Squares prizes only: the moments that pay (q1 / half / q3 / final), one coupon each.
   * Required for that definition, ignored by every other.
   */
  squaresMoments?: SquaresMoment[] | null;
  /**
   * March Madness prizes only: the brackets that pay (men_main / women_main / men_second /
   * women_second), each its own 1st / 2nd / 3rd. Required for that definition, ignored by every other.
   */
  bracketKeys?: BracketPrizeKey[] | null;
  /**
   * Pick 'Em Prizes only (lib/pickemPrizes.ts), required for that definition and ignored by every
   * other. How it's won follows `winCondition`: "game_winner" = most picks right (needs
   * pickemMinPicks, takes `prize` and `minPlayers`); "points_threshold" with pickemTiers = "X out of
   * N" (needs pickemPickLimit; each tier brings its own prize); "points_threshold" without tiers =
   * "get N right" (`threshold` = N, `winnerQuota` = prizes per period, takes `prize`).
   */
  pickemScope?: unknown;
  pickemWindow?: unknown;
  pickemPickLimit?: number | null;
  pickemTiers?: Array<{ correct: number; quantity: number; prize: RewardPrizeInput }> | null;
  pickemMinPicks?: number | null;
  /** Stamp the creating owner (null/absent = admin-created). */
  createdByOwnerId?: string | null;
};

/** One prize per place, through the ordinary prize validator. */
function normalizePlacePrizeInputs(input: RewardPrizeInput[] | null | undefined): RewardPlacePrize[] {
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_RANKED_PLACES) {
    throw new RewardTermsError(REWARD_RANKED_PLACES_LADDER_MESSAGE);
  }
  return input.map((raw, index) => {
    const prize = normalizeRewardPrize(raw);
    return {
      place: index + 1,
      prizeKind: prize.prizeKind,
      prizeGiftCertificateAmount: prize.prizeGiftCertificateAmount,
      prizeMenuItem: prize.prizeMenuItem,
      prizeMenuItemName: prize.prizeMenuItemName,
      prizeDiscountKind: prize.prizeDiscountKind,
      prizeDiscountValue: prize.prizeDiscountValue,
      prizePosValueCents: prize.prizePosValueCents,
      prizePosDelivery: prize.prizePosDelivery,
    };
  });
}

/**
 * D7: null = no minimum; anything else must be a whole 2-100 on a reward players compete for —
 * Live Trivia win-the-game / weekly places, or NFL most picks right (an NFL reward is only ever
 * game_winner or points_threshold, docs/reward-minimum-players-plan.md A2). Never on a points target (A1).
 */
function normalizeMinPlayersInput(
  raw: number | null | undefined,
  winCondition: ChallengeWinCondition,
): number | null {
  if (raw === null || raw === undefined) return null;
  if (winCondition === "points_threshold") {
    throw new RewardTermsError(REWARD_MIN_PLAYERS_UNSUPPORTED_MESSAGE);
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < REWARD_MIN_PLAYERS_MIN || value > REWARD_MIN_PLAYERS_MAX) {
    throw new RewardTermsError(REWARD_MIN_PLAYERS_RANGE_MESSAGE);
  }
  return value;
}

/**
 * Create a Reward — validate the chosen definition, cadence, threshold, quantity,
 * and prize against the venue's schedule, then expand into the challenge_campaigns
 * engine. Throws a sentinel message the route maps to 400/409. Assumes venue
 * ownership/authorization is already verified by the caller (as with owner
 * Competitions).
 *
 * Engine mapping:
 *   - weekly reward → single_day + recurringType "weekly", anchored on the day(s)
 *     the required game runs, so the multi-winner quota resets each week
 *     (computeCycleStart is weekly-anchored on activeDays[0]).
 *   - one-off reward → single_day + recurringType "none" (the one-time engine
 *     path; resolves once the quota is filled).
 *   - slot-pinned game-winner reward → the same two shapes, except the cadence,
 *     quota and activeDays all come from the picked games rather than from the
 *     client (see the slot block below).
 *   - weekly places ("ranked_places") → always weekly, for this one venue; quota =
 *     place count; activeDays = the counted game nights in week order, FIRST NIGHT
 *     FIRST (rankedWeekNights), because that is the week's anchor; place_prizes
 *     holds the prizes and the campaign-level prize columns stay null.
 */
export async function createReward(params: CreateRewardParams): Promise<ChallengeCampaign> {
  const definition = getRewardDefinition(params.definitionId);
  if (!definition) throw new Error(REWARD_UNKNOWN_DEFINITION_MESSAGE);

  // Which "you can't create this yet" message applies — see
  // REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE for why they must stay distinct.
  const isNFLReward = definition.id === NFL_REWARD_DEFINITION_ID;
  const isSquaresReward = definition.id === SQUARES_PRIZE_DEFINITION_ID;
  const isBracketReward = definition.id === BRACKET_PRIZE_DEFINITION_ID;
  const unavailableMessage = isNFLReward
    ? REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE
    : isSquaresReward
      ? REWARD_SQUARES_UNAVAILABLE_MESSAGE
      : isBracketReward
        ? REWARD_BRACKET_UNAVAILABLE_MESSAGE
        : definition.id === CROWD_SOURCED_PRIZE_DEFINITION_ID
          ? REWARD_NIGHT_UNAVAILABLE_MESSAGE
          : definition.id === SNATCHPHRASE_PRIZE_DEFINITION_ID
            ? REWARD_SNATCHPHRASE_UNAVAILABLE_MESSAGE
            : REWARD_REQUIRES_SCHEDULED_GAME_MESSAGE;

  const venueId = String(params.venueId ?? "").trim();
  if (!venueId) throw new Error(unavailableMessage);

  const context = await resolveRewardCreationContext(venueId, definition.id);
  if (!context.scheduled) throw new Error(unavailableMessage);

  if (isSquaresReward) return createSquaresReward(definition, params, venueId);
  if (definition.id === PICKEM_PRIZE_DEFINITION_ID) {
    return createPickEmReward(definition, params, venueId, context.pickem ?? null);
  }
  if (isBracketReward) return createBracketReward(definition, params, venueId, context.bracket ?? null);
  if (definition.id === CROWD_SOURCED_PRIZE_DEFINITION_ID) return createNightReward(definition, params, venueId, context.gameSlots);
  // Snatchphrase takes the ordinary points-target path below; only its one-time form has nothing to mean.
  if (definition.id === SNATCHPHRASE_PRIZE_DEFINITION_ID && !context.allowedCadences.includes(params.cadence)) {
    throw new Error(REWARD_UNSUPPORTED_CADENCE_MESSAGE);
  }

  const winCondition: ChallengeWinCondition =
    params.winCondition === "game_winner" || params.winCondition === "ranked_places"
      ? params.winCondition
      : "points_threshold";
  if (winCondition === "game_winner" && !definition.supportsGameWinner) {
    throw new Error(REWARD_GAME_WINNER_UNSUPPORTED_MESSAGE);
  }
  const isRanked = winCondition === "ranked_places";
  if (isRanked && !definition.supportsRankedPlaces) {
    throw new RewardTermsError(REWARD_RANKED_PLACES_UNSUPPORTED_MESSAGE);
  }
  const minPlayers = normalizeMinPlayersInput(params.minPlayers, winCondition);
  // Present-but-wrong is refused, never silently dropped: a ladder on any other reward would
  // mean the partner was shown prizes nobody can win.
  if (!isRanked && Array.isArray(params.placePrizes) && params.placePrizes.length > 0) {
    throw new RewardTermsError(REWARD_PLACE_PRIZES_NOT_RANKED_MESSAGE);
  }
  const placePrizes = isRanked ? normalizePlacePrizeInputs(params.placePrizes) : null;

  // ── Slot-pinned game-winner rewards ───────────────────────────────────────
  // When the partner picked specific games, that selection IS the terms: the
  // cadence and the quota are DERIVED from it here and the client's own values
  // for both are discarded. Nothing — least of all whether a slot recurs — is
  // taken on trust, because every unit of quota is a real coupon at a real game
  // (docs/rewards-game-winner-picker-plan.md Phase 3). A selection is only
  // honored for game_winner; a points-target reward keeps the terms sentence.
  // A weekly places reward may be pinned the same way: then only the pinned games count
  // (lib/liveTriviaRankedRewards.ts reads game_winner_slots for both).
  const slotSelection =
    !isNFLReward &&
    (winCondition === "game_winner" || isRanked) &&
    params.gameWinnerSlots !== undefined &&
    params.gameWinnerSlots !== null
      ? validateGameWinnerSlots(context.gameSlots, params.gameWinnerSlots)
      : null;
  if (slotSelection && !slotSelection.ok) throw new RewardTermsError(slotSelection.message);
  const slots = slotSelection?.ok ? slotSelection.value : null;

  // ── NFL week-scoped rewards ───────────────────────────────────────────────
  // The scope IS the terms, the same way a slot selection is above. The client
  // picks only the SHAPE ("every week", "the rest of the season" or "one week" —
  // plus, for the last, WHICH week, checked against the server's list); the season
  // and the starting week are re-read from context.nflSeason, because a
  // client-supplied fromWeek in the past would let a partner backdate a reward
  // over already-played weeks and mint prizes for contests nobody knew were
  // running. The dates handed to the derivation are the server's too — the whole
  // point of deriveNFLWeekScopeTerms refusing a dateless season scope is that
  // recurringType "none" with no startDate never closes.
  let nflTerms: NFLWeekScopeTerms | null = null;
  let nflWeekScope: NFLRewardWeekScope | null = null;
  if (isNFLReward) {
    const requested = normalizeNFLWeekScope(params.nflWeekScope);
    if (!requested) throw new RewardTermsError(NFL_WEEK_SCOPE_INVALID_MESSAGE);
    const season = context.nflSeason;
    if (!season) throw new Error(REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE);

    let weekDates: { startDate: string; endDate: string; gamesCount: number | null };
    if (requested.kind === "single_week") {
      // The one scope where the client's week number IS honored — but only as a
      // pick from the server's own fresh list (D1/D2): a stale tab, a week that
      // has kicked off, a preseason week or another season's week is refused, not
      // re-pointed. The dates and game count come from the server's row; the
      // client never supplies them.
      const chosen =
        requested.season === season.season
          ? season.selectableWeeks?.find((week) => week.weekNumber === requested.week)
          : undefined;
      if (!chosen) throw new RewardTermsError(NFL_SINGLE_WEEK_INVALID_MESSAGE);
      nflWeekScope = { kind: "single_week", season: season.season, week: chosen.weekNumber };
      weekDates = { startDate: chosen.weekStartDate, endDate: chosen.weekEndDate, gamesCount: chosen.gamesCount };
    } else {
      nflWeekScope =
        requested.kind === "weekly"
          ? { kind: "weekly", season: season.season }
          : { kind: "season", season: season.season, fromWeek: season.fromWeek };
      weekDates = { startDate: season.fromWeekStartDate, endDate: season.seasonEndDate, gamesCount: null };
    }

    const derived = deriveNFLWeekScopeTerms(nflWeekScope, {
      winCondition,
      quantity: Math.round(Number(params.winnerQuota)),
      startDate: weekDates.startDate,
      endDate: weekDates.endDate,
      // D3: a single week's picks target can't exceed its games. Ignored for the
      // other scopes (gamesCount null) and for a most-picks reward.
      gamesCount: weekDates.gamesCount,
      threshold: winCondition === "game_winner" ? null : Math.round(Number(params.threshold)),
    });
    if (!derived.ok) throw new RewardTermsError(derived.message);
    nflTerms = derived.terms;
  }

  // cadence / activeDays / winnerQuota come from ONE shared derivation
  // (lib/rewardTerms.ts) — the same one the wizard previews and submits with.
  // An NFL scope or a picked-games selection IS the terms; only the terms
  // sentence uses the client's cadence and N, and both are validated below.
  // activeDays rules (slot-pinned = the pinned weekdays only, never every day the
  // venue plays; NFL = all seven days for both cadences) live on deriveRewardTerms.
  //
  // A weekly places reward ignores the client's cadence and N outright: it is weekly by
  // definition, its quota is its place count, and its nights are the games that count (the
  // pinned ones, else every recurring game, else the one-off games), ordered first night first.
  let rankedNights: string[] = [];
  if (isRanked) {
    if (slots && slots.terms.cadence !== "weekly") {
      throw new RewardTermsError(REWARD_RANKED_PLACES_WEEKLY_ONLY_MESSAGE);
    }
    // Unpinned: the venue's repeating nights, else its one-off games' nights (offered even with a
    // single scheduled game) — rankedNightsForVenue is the one rule the wizard previews too.
    rankedNights = slots ? rankedWeekNights(slots.terms.weekdays) : rankedNightsForVenue(context);
    if (rankedNights.length === 0) throw new RewardTermsError(REWARD_RANKED_PLACES_NO_GAMES_MESSAGE);
  }
  const { cadence, activeDays, winnerQuota } =
    isRanked && placePrizes
      ? { cadence: "weekly" as const, activeDays: rankedNights, winnerQuota: placePrizes.length }
      : deriveRewardTerms({
          nflTerms,
          pickedSlots: slots ? slots.terms : null,
          sentenceCadence: params.cadence ?? "none",
          sentenceQuantity: Math.round(Number(params.winnerQuota)),
          scheduleDays: context.scheduleDays,
        });
  if (!isSupportedRewardCadence(cadence)) {
    throw new Error(REWARD_UNSUPPORTED_CADENCE_MESSAGE);
  }

  // A game-winner reward has no points target. points_required_to_win is NOT
  // NULL, so we write the sentinel 1 — it is never evaluated, because
  // recordChallengeProgress skips game_winner campaigns entirely and the
  // resolver cron is the only thing that awards them.
  // A weekly places reward has no target either (its award RPC is the only writer).
  const isGameWinner = winCondition === "game_winner";
  const threshold = isGameWinner || isRanked ? 1 : Math.round(Number(params.threshold));
  if (!isGameWinner && !isRanked) {
    if (!Number.isFinite(threshold) || threshold < 1) throw new Error(REWARD_INVALID_THRESHOLD_MESSAGE);
    if (!isValidRewardThreshold(threshold, definition)) {
      throw new RewardTermsError(rewardThresholdStepMessage(definition));
    }
  }

  // ── The terms sentence is the contract ────────────────────────────────────
  // "I want to make [N] of these prizes available every [period]." The period
  // IS the campaign's recurrence and N IS the winner quota, so both are validated here
  // against the venue's real schedule — the wizard hides impossible combinations,
  // but it is never the only gate (docs/rewards-terms-sentence-plan.md §1d).
  //
  // For a game-winner reward N is locked to the games in the period rather than
  // chosen: each game produces one winner, so N games = N prizes. It is still
  // range-checked here because the client computed it.
  //
  // A slot-pinned reward skips the sentence entirely — its selection already
  // answers "how many, how often", and the period rules it would be judged
  // against (exactGameCountForPeriod) are exactly what the picker replaces.
  //
  // An NFL reward skips it for a stronger reason still: validateRewardTerms
  // judges a proposal against the venue's LIVE TRIVIA schedule, and an NFL reward
  // has none. Its quota is already range-checked inside deriveNFLWeekScopeTerms
  // (1…REWARD_MAX_QUANTITY for a picks target, exactly 1 for a week winner —
  // refused, never clamped).
  if (!slots && !nflTerms && !isRanked) {
    const termsError = validateRewardTerms(rewardScheduleFacts(context), {
      winCondition,
      period: periodForCadence(cadence),
      quantity: winnerQuota,
    });
    if (termsError) throw new RewardTermsError(termsError);
  }
  if (!Number.isFinite(winnerQuota) || winnerQuota < 1 || winnerQuota > WINNER_QUOTA_CAP) {
    throw new Error(REWARD_INVALID_QUANTITY_MESSAGE);
  }

  // A weekly places reward's prizes are its ladder; the single `prize` is not read.
  const prize = isRanked ? null : normalizeRewardPrize(params.prize);

  // Defense in depth: a WEEKLY reward must never expand with activeDays: [] —
  // computeCycleStart anchors the weekly cycle on activeDays[0] and silently
  // treats an empty list as the epoch sentinel, so the quota would never reset.
  // Daily/monthly/yearly cycles are calendar-anchored and don't need the anchor
  // (their activeDays only restrict which days points may accrue on).
  if (cadence === "weekly" && activeDays.length === 0) {
    throw new Error(REWARD_UNSUPPORTED_CADENCE_MESSAGE);
  }

  return createChallengeCampaign({
    name: definition.name,
    // A frozen fallback snapshot of the guest-facing Line 1 — every reader that
    // can, composes the description fresh at read time (attachRewardDescriptions);
    // this is only what an old client or a raw `rules` reader sees.
    rules: describeReward(
      {
        rules: "",
        recurringType: cadence,
        activeDays,
        winnerQuota,
        pointsRequiredToWin: threshold,
        winCondition,
        rewardDefinitionId: definition.id,
        gameWinnerSlots: slots ? slots.slots : null,
        nflWeekScope,
        placePrizes,
        minPlayers,
        ...(prize ?? {}),
        schedule: { slots: context.gameSlots },
      },
      new Date(),
    ).summary,
    winCondition,
    // CRITICAL: non-empty venue_ids so the reward is scoped to this venue. Empty
    // venue_ids would make the engine treat it as a global campaign (see
    // campaignMatchesVenue in lib/challengeCampaigns.ts).
    venueIds: [venueId],
    gameTypes: [definition.gameType],
    challengeMode: definition.challengeMode,
    pointsRequiredToWin: threshold,
    scheduleType: "single_day",
    recurringType: cadence,
    // Weekly rewards anchor on the day(s) the game runs so the cycle resets each
    // week; one-off rewards need no day restriction.
    activeDays,
    winnerQuota,
    // A season-long or single-week NFL reward needs real bounds (a single week's
    // are that week's stored Thu→Mon dates): with recurringType "none" and
    // no startDate, computeCycleStart returns the epoch sentinel and
    // getCampaignCloseTimestampMs returns null — the reward would never close and
    // never award. A weekly scope leaves both null so the weekly cycle math owns
    // the boundaries (deriveNFLWeekScopeTerms drops any dates for that kind).
    ...(nflTerms?.startDate ? { startDate: nflTerms.startDate } : {}),
    ...(nflTerms?.endDate ? { endDate: nflTerms.endDate } : {}),
    // null (absent selection) keeps the legacy "award at every game" behavior.
    gameWinnerSlots: slots ? slots.slots : null,
    // Read back by Phase 7's resolver to know which weeks this reward covers.
    nflWeekScope,
    rewardDefinitionId: definition.id,
    prizeKind: prize?.prizeKind ?? null,
    prizeMenuItem: prize?.prizeMenuItem ?? null,
    prizeMenuItemName: prize?.prizeMenuItemName ?? null,
    prizeDiscountKind: prize?.prizeDiscountKind ?? null,
    prizeDiscountValue: prize?.prizeDiscountValue ?? null,
    prizeGiftCertificateAmount: prize?.prizeGiftCertificateAmount ?? null,
    prizePosValueCents: prize?.prizePosValueCents ?? null,
    prizePosDelivery: prize?.prizePosDelivery ?? null,
    placePrizes,
    minPlayers,
    createdByOwnerId: params.createdByOwnerId ?? null,
  });
}

/**
 * A Super Bowl Squares prize (docs/squares-and-brackets-plan.md Phase 4). The partner picks only the
 * moments and the prize; everything else is fixed here:
 *   - won by "game_winner": whoever holds the venue's winning square at a chosen moment
 *     (lib/squaresPrizeAwards.ts, through award_cycle_winner with a quota of 1 per moment);
 *   - one-off ("none"), winner_quota = the number of moments (one coupon each), no active days,
 *     no points target (the NOT NULL sentinel 1, never read), no minimum players;
 *   - end_date = the Squares card window's last day, so the prize has a real close.
 * Anything else the client sends for those is refused, never silently changed.
 */
async function createSquaresReward(
  definition: NonNullable<ReturnType<typeof getRewardDefinition>>,
  params: CreateRewardParams,
  venueId: string,
): Promise<ChallengeCampaign> {
  if (params.winCondition !== "game_winner") throw new RewardTermsError(REWARD_SQUARES_WIN_CONDITION_MESSAGE);
  if (params.minPlayers !== null && params.minPlayers !== undefined) {
    throw new RewardTermsError(REWARD_MIN_PLAYERS_UNSUPPORTED_MESSAGE);
  }
  if (Array.isArray(params.placePrizes) && params.placePrizes.length > 0) {
    throw new RewardTermsError(REWARD_PLACE_PRIZES_NOT_RANKED_MESSAGE);
  }
  const squaresMoments = normalizeSquaresMoments(params.squaresMoments ?? null);
  if (!squaresMoments) throw new RewardTermsError(SQUARES_PRIZE_MOMENTS_MESSAGE);
  const prize = normalizeRewardPrize(params.prize);
  const endDate = SEASONAL_GAME_WINDOWS.squares.closesAfter;

  return createChallengeCampaign({
    name: definition.name,
    // The frozen fallback wording (every reader composes it fresh — attachRewardDescriptions).
    rules: describeReward(
      {
        rules: "",
        recurringType: "none",
        activeDays: [],
        winnerQuota: squaresMoments.length,
        pointsRequiredToWin: 1,
        winCondition: "game_winner",
        rewardDefinitionId: definition.id,
        squaresMoments,
        ...prize,
      },
      new Date(),
    ).summary,
    winCondition: "game_winner",
    venueIds: [venueId],
    gameTypes: [definition.gameType],
    challengeMode: definition.challengeMode,
    pointsRequiredToWin: 1,
    scheduleType: "single_day",
    recurringType: "none",
    activeDays: [],
    winnerQuota: squaresMoments.length,
    endDate,
    gameWinnerSlots: null,
    nflWeekScope: null,
    rewardDefinitionId: definition.id,
    prizeKind: prize.prizeKind,
    prizeMenuItem: prize.prizeMenuItem,
    prizeMenuItemName: prize.prizeMenuItemName,
    prizeDiscountKind: prize.prizeDiscountKind,
    prizeDiscountValue: prize.prizeDiscountValue,
    prizeGiftCertificateAmount: prize.prizeGiftCertificateAmount,
    prizePosValueCents: prize.prizePosValueCents,
    prizePosDelivery: prize.prizePosDelivery,
    placePrizes: null,
    minPlayers: null,
    squaresMoments,
    createdByOwnerId: params.createdByOwnerId ?? null,
  });
}

/**
 * A Crowd Sourced game night Prize (docs/crowd-sourced-plan.md Phase 14). The partner picks one night, the most winners
 * (winner_quota) and a minimum, required (CR2.2); how it is won and how it repeats follow from the night. Anything else is refused.
 */
async function createNightReward(
  definition: NonNullable<ReturnType<typeof getRewardDefinition>>,
  params: CreateRewardParams,
  venueId: string,
  gameSlots: readonly RewardGameSlot[],
): Promise<ChallengeCampaign> {
  if (params.winCondition !== "game_winner") throw new RewardTermsError(NIGHT_PRIZE_WIN_CONDITION_MESSAGE);
  if (Array.isArray(params.placePrizes) && params.placePrizes.length > 0) {
    throw new RewardTermsError(REWARD_PLACE_PRIZES_NOT_RANKED_MESSAGE);
  }
  if (params.gameWinnerSlots?.length !== 1) throw new RewardTermsError(NIGHT_PRIZE_ONE_NIGHT_MESSAGE);
  const picked = validateGameWinnerSlots(gameSlots, params.gameWinnerSlots);
  if (!picked.ok) throw new RewardTermsError(picked.message);
  if (!isNightPrizeWinnerCount(params.winnerQuota)) throw new RewardTermsError(NIGHT_PRIZE_WINNERS_MESSAGE);
  // Required, two a side at the least: without it one person with two phones wins every week (F18).
  const minPlayers = normalizeMinPlayersInput(params.minPlayers, "game_winner");
  if (minPlayers === null || minPlayers < NIGHT_PRIZE_LEAST_MIN_PLAYERS) throw new RewardTermsError(NIGHT_PRIZE_MIN_PLAYERS_MESSAGE);
  const prize = normalizeRewardPrize(params.prize);
  const { slots, terms } = picked.value;

  return createChallengeCampaign({
    name: definition.name,
    // The frozen fallback wording (every reader composes it fresh — attachRewardDescriptions).
    rules: describeReward(
      {
        rules: "",
        recurringType: terms.cadence,
        activeDays: terms.weekdays,
        winnerQuota: params.winnerQuota,
        pointsRequiredToWin: 1,
        winCondition: "game_winner",
        rewardDefinitionId: definition.id,
        gameWinnerSlots: slots,
        minPlayers,
        ...prize,
        schedule: { slots: gameSlots },
      },
      new Date(),
    ).summary,
    winCondition: "game_winner",
    venueIds: [venueId],
    gameTypes: [definition.gameType],
    challengeMode: definition.challengeMode,
    pointsRequiredToWin: 1,
    scheduleType: "single_day",
    recurringType: terms.cadence,
    // The week of a repeating night starts on its day: one night, one quota.
    activeDays: terms.weekdays,
    winnerQuota: params.winnerQuota,
    gameWinnerSlots: slots,
    nflWeekScope: null,
    rewardDefinitionId: definition.id,
    prizeKind: prize.prizeKind,
    prizeMenuItem: prize.prizeMenuItem,
    prizeMenuItemName: prize.prizeMenuItemName,
    prizeDiscountKind: prize.prizeDiscountKind,
    prizeDiscountValue: prize.prizeDiscountValue,
    prizeGiftCertificateAmount: prize.prizeGiftCertificateAmount,
    prizePosValueCents: prize.prizePosValueCents,
    prizePosDelivery: prize.prizePosDelivery,
    placePrizes: null,
    minPlayers,
    createdByOwnerId: params.createdByOwnerId ?? null,
  });
}

/**
 * A March Madness prize (docs/squares-and-brackets-plan.md Phase 9a). The partner picks the brackets,
 * the places (1–3, one prize each) and an optional minimum; everything else is fixed here:
 *   - won by "ranked_places": 1st / 2nd / 3rd among the venue's entries in each chosen bracket, ranked
 *     by the bracket's own standings (points, tiebreaker, earliest save), paid once after that
 *     tournament's championship is graded (lib/bracketPrizeAwards.ts, through award_ranked_cycle_places);
 *   - one-off ("none"), winner_quota = brackets × places, no active days, no points target (the NOT
 *     NULL sentinel 1, never read), never pinned to games;
 *   - end_date = the bracket card window's last day, so an old season's prize never pays a new one.
 * A bracket that has already locked is refused (409), never dropped. Anything else the client sends
 * for those is refused, never silently changed.
 */
async function createBracketReward(
  definition: NonNullable<ReturnType<typeof getRewardDefinition>>,
  params: CreateRewardParams,
  venueId: string,
  context: RewardBracketContext | null,
): Promise<ChallengeCampaign> {
  if (params.winCondition !== "ranked_places") throw new RewardTermsError(REWARD_BRACKET_WIN_CONDITION_MESSAGE);
  if (Array.isArray(params.gameWinnerSlots) && params.gameWinnerSlots.length > 0) {
    throw new RewardTermsError(REWARD_BRACKET_WIN_CONDITION_MESSAGE);
  }
  const bracketKeys = normalizeBracketPrizeKeys(params.bracketKeys ?? null);
  if (!bracketKeys) throw new RewardTermsError(BRACKET_PRIZE_KEYS_MESSAGE);
  const lockedKeys = new Set((context?.brackets ?? []).filter((bracket) => bracket.locked).map((bracket) => bracket.key));
  if (!context || bracketKeys.some((key) => lockedKeys.has(key))) throw new Error(REWARD_BRACKET_LOCKED_MESSAGE);
  const placePrizes = normalizePlacePrizeInputs(params.placePrizes);
  const minPlayers = normalizeMinPlayersInput(params.minPlayers, "ranked_places");
  const winnerQuota = bracketKeys.length * placePrizes.length;
  const endDate = SEASONAL_GAME_WINDOWS.bracket.closesAfter;

  return createChallengeCampaign({
    name: definition.name,
    // The frozen fallback wording (every reader composes it fresh — attachRewardDescriptions).
    rules: describeReward(
      {
        rules: "",
        recurringType: "none",
        activeDays: [],
        winnerQuota,
        pointsRequiredToWin: 1,
        winCondition: "ranked_places",
        rewardDefinitionId: definition.id,
        bracketKeys,
        placePrizes,
        minPlayers,
      },
      new Date(),
    ).summary,
    winCondition: "ranked_places",
    venueIds: [venueId],
    gameTypes: [definition.gameType],
    challengeMode: definition.challengeMode,
    pointsRequiredToWin: 1,
    scheduleType: "single_day",
    recurringType: "none",
    activeDays: [],
    winnerQuota,
    endDate,
    gameWinnerSlots: null,
    nflWeekScope: null,
    rewardDefinitionId: definition.id,
    // A places prize keeps its prizes in the ladder; its own prize columns stay empty.
    prizeKind: null,
    prizeMenuItem: null,
    prizeMenuItemName: null,
    prizeDiscountKind: null,
    prizeDiscountValue: null,
    prizeGiftCertificateAmount: null,
    prizePosValueCents: null,
    prizePosDelivery: null,
    placePrizes,
    minPlayers,
    bracketKeys,
    createdByOwnerId: params.createdByOwnerId ?? null,
  });
}

/** A number the client sent, or null when it sent nothing (NaN stays NaN and is refused). */
const sentNumber = (value: unknown): number | null =>
  value === null || value === undefined || value === "" ? null : Number(value);

/**
 * A Pick 'Em Prize (docs/pickem-college-football-and-prize-plan.md Phase 4a). The partner picks the
 * games, the window and how it's won; everything else is derived here:
 *   - most right: "game_winner", one winner per period, the partner's optional minimum players;
 *   - get N right: "points_threshold", N = points_required_to_win (correct picks, not points),
 *     winner_quota = prizes per period;
 *   - X out of N: "points_threshold", N = pickem_pick_limit, points_required_to_win = the lowest
 *     tier, winner_quota = all tiers' quantities; each tier's prize is in pickem_tiers and the
 *     campaign's own prize columns stay empty (like a places prize's);
 *   - the calendar from the window (pickemPrizeCampaignCalendar), so generic cycle math agrees with
 *     pickemPrizeCycleStart; game_types ['pickem'], which the 10-points-a-pick accrual skips.
 * Every window is judged in the VENUE's time zone. Last, the overlap rule (D6) against the venue's
 * active Pick 'Em Prizes: a clash is a 409 naming the other prize; a failed read refuses (never a
 * guess). The check and the insert run under the bar's save lease (lib/pickemPrizeSaveLease.ts): a
 * save already in progress is a 409, a lease that can't be taken refuses like a failed read. Anything the client sends that this prize can't have is refused, never silently changed.
 */
async function createPickEmReward(
  definition: NonNullable<ReturnType<typeof getRewardDefinition>>,
  params: CreateRewardParams,
  venueId: string,
  context: RewardPickEmContext | null,
): Promise<ChallengeCampaign> {
  const timezone = context?.timezone ?? (await getVenueTimezone(venueId));
  const today = context?.today ?? getLocalDateKey(new Date(), timezone);

  if (params.winCondition === "ranked_places") throw new RewardTermsError(REWARD_PICKEM_RANKED_PLACES_MESSAGE);
  if (Array.isArray(params.placePrizes) && params.placePrizes.length > 0) {
    throw new RewardTermsError(REWARD_PLACE_PRIZES_NOT_RANKED_MESSAGE);
  }
  if ((Array.isArray(params.gameWinnerSlots) && params.gameWinnerSlots.length > 0) || params.nflWeekScope) {
    throw new RewardTermsError(PICKEM_PRIZE_TERMS_MISMATCH_MESSAGE);
  }
  const scope = normalizePickEmPrizeScope(params.pickemScope);
  if (!scope) throw new RewardTermsError(PICKEM_PRIZE_SCOPE_MESSAGE);
  const window = normalizePickEmPrizeWindow(params.pickemWindow);
  if (!window) throw new RewardTermsError(PICKEM_PRIZE_WINDOW_MESSAGE);

  const tierInputs = Array.isArray(params.pickemTiers) ? params.pickemTiers : null;
  const winKind: PickEmPrizeWinKind =
    params.winCondition === "game_winner" ? "most_right" : tierInputs && tierInputs.length > 0 ? "tiers" : "target";
  const minPicks = sentNumber(params.pickemMinPicks);
  const pickLimit = sentNumber(params.pickemPickLimit);
  const target = winKind === "target" ? sentNumber(params.threshold) : null;
  const quantity = winKind === "target" ? sentNumber(params.winnerQuota) : null;
  const tierRules = tierInputs?.map((tier) => ({
    correct: Number((tier as { correct?: unknown } | null)?.correct),
    quantity: Number((tier as { quantity?: unknown } | null)?.quantity),
  }));
  const termsError = validatePickEmPrizeTerms(
    { winKind, scope, window, minPicks, target, quantity, pickLimit, tiers: tierRules ?? null },
    today,
  );
  if (termsError) throw new RewardTermsError(termsError);
  const minPlayers = normalizeMinPlayersInput(
    params.minPlayers,
    winKind === "most_right" ? "game_winner" : "points_threshold",
  );

  // Prizes: one for most right / get N right; one per tier (tier 1 = the lowest) for X out of N.
  const prize = winKind === "tiers" ? null : normalizeRewardPrize(params.prize);
  const tiers =
    winKind === "tiers" && tierInputs && tierRules
      ? tierInputs.map((tier, index) => ({
          ...normalizePlacePrizeInputs([tier?.prize as RewardPrizeInput])[0],
          place: index + 1,
          correct: tierRules[index].correct,
          quantity: tierRules[index].quantity,
        }))
      : null;

  // One Pick 'Em Prize save at a time per bar (7.5.3, F17): the lease is held from before the overlap
  // read until after the insert, so two saves can't both read "no clash". Any future path that
  // changes a Pick 'Em Prize's scope, window or pick limit must take the same lease.
  const lease = await claimPickEmPrizeSave(venueId);
  if (lease.status === "busy") throw new RewardConflictError(REWARD_PICKEM_SAVE_BUSY_MESSAGE);
  if (lease.status === "failed") throw new Error(REWARD_PICKEM_OVERLAP_UNCHECKED_MESSAGE);
  try {
    // D6 against the bar's other active Pick 'Em Prizes, judged from the venue's today on.
    let existing: Awaited<ReturnType<typeof listActivePickEmPrizeCampaigns>>;
    try {
      existing = await listActivePickEmPrizeCampaigns(venueId);
    } catch (error) {
      console.error("[PickEmPrize] overlap-read-failed", { venueId, message: error instanceof Error ? error.message : String(error) });
      throw new Error(REWARD_PICKEM_OVERLAP_UNCHECKED_MESSAGE);
    }
    const conflict = findPickEmPrizeConflict(
      { scope, window, pickLimit: winKind === "tiers" ? pickLimit : null, minPicks: winKind === "most_right" ? minPicks : null },
      existing.map((other) => ({
        id: other.id,
        scope: other.pickemScope,
        window: other.pickemWindow,
        pickLimit: other.pickemPickLimit,
        minPicks: other.pickemMinPicks,
      })),
      today,
    );
    if (conflict) throw new RewardConflictError(conflict.message);

    const calendar = pickemPrizeCampaignCalendar(window);
    const winCondition: ChallengeWinCondition = winKind === "most_right" ? "game_winner" : "points_threshold";
    const pointsRequiredToWin = winKind === "target" ? (target as number) : winKind === "tiers" && tiers ? tiers[0].correct : 1;
    const winnerQuota =
      winKind === "target" ? (quantity as number) : winKind === "tiers" && tiers ? tiers.reduce((sum, tier) => sum + tier.quantity, 0) : 1;
    const pickemTerms: PickEmPrizeTerms = {
      pickemScope: scope,
      pickemWindow: window,
      pickemPickLimit: winKind === "tiers" ? pickLimit : null,
      pickemTiers: tiers,
      pickemMinPicks: winKind === "most_right" ? minPicks : null,
    };

    return await createChallengeCampaign({
      name: definition.name,
      // The frozen fallback wording (every reader composes it fresh — attachRewardDescriptions).
      rules: describeReward(
        {
          rules: "",
          recurringType: calendar.recurringType,
          activeDays: calendar.activeDays,
          winnerQuota,
          pointsRequiredToWin,
          winCondition,
          rewardDefinitionId: definition.id,
          minPlayers,
          ...pickemTerms,
          ...(prize ?? {}),
        },
        new Date(),
      ).summary,
      winCondition,
      venueIds: [venueId],
      gameTypes: [definition.gameType],
      challengeMode: definition.challengeMode,
      pointsRequiredToWin,
      scheduleType: "single_day",
      recurringType: calendar.recurringType,
      activeDays: calendar.activeDays,
      winnerQuota,
      ...(calendar.startDate ? { startDate: calendar.startDate } : {}),
      ...(calendar.endDate ? { endDate: calendar.endDate } : {}),
      gameWinnerSlots: null,
      nflWeekScope: null,
      rewardDefinitionId: definition.id,
      prizeKind: prize?.prizeKind ?? null,
      prizeMenuItem: prize?.prizeMenuItem ?? null,
      prizeMenuItemName: prize?.prizeMenuItemName ?? null,
      prizeDiscountKind: prize?.prizeDiscountKind ?? null,
      prizeDiscountValue: prize?.prizeDiscountValue ?? null,
      prizeGiftCertificateAmount: prize?.prizeGiftCertificateAmount ?? null,
      prizePosValueCents: prize?.prizePosValueCents ?? null,
      prizePosDelivery: prize?.prizePosDelivery ?? null,
      placePrizes: null,
      minPlayers,
      ...pickemTerms,
      createdByOwnerId: params.createdByOwnerId ?? null,
    });
  } finally {
    await releasePickEmPrizeSave(venueId, lease.token);
  }
}
