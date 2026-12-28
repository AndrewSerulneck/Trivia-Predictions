// Client-safe reward description composer (docs/reward-descriptions-plan.md).
//
// Every reward card answers four questions — when, how often, what to do, what
// you win — in sentences composed at READ time from the campaign's structured
// fields, not from the `rules` string frozen at creation. Reading them fresh
// means existing rewards get the new wording with no data migration, a retimed
// schedule never leaves a stale time on a card, and relative words ("this week")
// are computed when the guest looks.
//
// No "server-only" import, no Supabase, no I/O: the server (Phase 2) resolves the
// venue's schedule and the NFL calendar into the fact blocks below, and the
// Create Reward wizard (Phase 3) feeds the same function its in-progress answers,
// so a partner previews exactly what guests will read.
//
// The definition-specific sentences live in the registry
// (RewardDefinition.description, lib/rewardDefinitions.ts) so adding a reward is
// still one registry entry; this module owns only the structural copy around
// them. A campaign with no reward definition (legacy, hand-written by an admin)
// keeps its stored `rules` verbatim.

import type { ChallengeCampaign, ChallengeWinCondition, RewardDescription } from "@/types";
import type { VenueState } from "@/lib/alcoholRules";
import { prizeAlcoholNote } from "@/lib/promo/drinkPrizes";
import {
  describeRewardPrizeInSentence,
  getRewardDefinition,
  type RewardDefinition,
  type RewardPrizeSummaryInput,
} from "@/lib/rewardDefinitions";
import {
  normalizeGameWinnerSlots,
  REWARD_WEEKDAY_KEYS,
  REWARD_WEEKDAY_LABEL,
  isRewardWeekday,
  slotKey,
  type RewardGameSlot,
  type RewardWeekday,
} from "@/lib/rewardGameSlots";
import { normalizeNFLWeekScope } from "@/lib/nflPickEmRewardWeeks";
import { describePlacePrizeLadder, placeOrdinal, rankedWeekNights } from "@/lib/rankedPlaceRewards";
import {
  bracketPrizeKeyLabel,
  bracketPrizeKeyOfCycle,
  bracketPrizeTop,
  describeBracketPrizeKeys,
  normalizeBracketPrizeKeys,
} from "@/lib/bracketPrizes";
import { SQUARES_LOCK_BEFORE_KICKOFF_MS } from "@/lib/squares";
import {
  SQUARES_PRIZE_MOMENT_PHRASES,
  describeSquaresPrizeMoments,
  normalizeSquaresMoments,
  squaresPrizeMomentOf,
} from "@/lib/squaresPrizes";
import { PRIZE_MEMBER_GAMES, PRIZE_TEAM_FINISHED, PRIZE_TEAM_GAMES } from "@/lib/crowdSourcedPrizes";
import { SQUARES_PER_PLAYER_CAP } from "@/lib/seasonalGames";
import {
  describePickEmPrizePeriodWon,
  describePickEmPrizeScope,
  describePickEmPrizeWindow,
  normalizePickEmPrizeScope,
  normalizePickEmPrizeWindow,
  pickemPrizeCycleDate,
  pickemPrizeTierOfCycle,
  pickemPrizeWinKind,
} from "@/lib/pickemPrizes";
import { BRACKET_GAME_NAME, SQUARES_GAME_NAME } from "@/lib/venueGameCards";

// ── Types ───────────────────────────────────────────────────────────────────

// The output shape lives in types/index.ts so ChallengeCampaign can carry it.
export type { RewardDescription };

/**
 * One scheduled Live Trivia game, already formatted in the SCHEDULE's timezone.
 * Exactly the fields of RewardGameSlot (lib/rewardGameSlots.ts) the composer
 * reads, so `enumerateGameSlots(toGameScheduleShapes(schedules))` — the server
 * path — and the wizard's `context.gameSlots` both pass straight in.
 */
export type RewardScheduleSlotFact = Pick<
  RewardGameSlot,
  "scheduleId" | "weekday" | "recurring" | "timeLabel" | "dateLabel"
>;

/**
 * The venue's live-or-upcoming games for the reward's game. Pass `null` when the
 * schedule couldn't be read; the composer then never states a time (it says
 * "Check the … schedule for the next game." instead).
 */
export type RewardDescriptionSchedule = {
  slots: readonly RewardScheduleSlotFact[];
};

/** NFL calendar facts, resolved from `nfl_pickem_weeks` by the caller. */
export type RewardDescriptionNFLFacts = {
  /**
   * YYYY-MM-DD the reward's first covered NFL week begins, present ONLY while it
   * is still in the future — exactly nflRewardUpcomingStartDate's value
   * (lib/nflPickEmRewardWeeks.ts), which the server and the wizard preview share.
   */
  upcomingStartDate?: string | null;
  /** YYYY-MM-DD `week_end_date` of the scope season's last week. Drives the off-season line. */
  seasonEndDate?: string | null;
};

/**
 * The campaign fields the composer reads (a ChallengeCampaign spreads straight
 * in) plus the pre-resolved facts. Everything optional is optional so the wizard
 * can describe a reward that doesn't exist yet.
 */
export type RewardDescriptionInput = Pick<
  ChallengeCampaign,
  "rules" | "recurringType" | "activeDays" | "winnerQuota" | "pointsRequiredToWin"
> &
  Partial<
    Pick<
      ChallengeCampaign,
      | "rewardDefinitionId"
      | "gameWinnerSlots"
      | "nflWeekScope"
      | "quotaRemaining"
      | "isActive"
      | "endDate"
      | "placePrizes"
      | "minPlayers"
      | "squaresMoments"
      | "bracketKeys"
      | "pickemScope"
      | "pickemWindow"
      | "pickemPickLimit"
      | "pickemTiers"
      | "pickemMinPicks"
    >
  > &
  RewardPrizeSummaryInput & {
    winCondition?: ChallengeWinCondition | null;
    /** The venue's IANA timezone — formats instants (next cycle start). Schedule times arrive pre-formatted. */
    timezone?: string | null;
    /** Live-Trivia-calendar rewards. Omitted/null = schedule unknown. */
    schedule?: RewardDescriptionSchedule | null;
    /** NFL-calendar rewards. */
    nfl?: RewardDescriptionNFLFacts | null;
    /**
     * ISO instant the next cycle starts. Read only when this cycle's quota is
     * filled (`quotaRemaining === 0`) on a recurring reward.
     */
    nextCycleStart?: string | null;
    /** `venues.state`: some states make a prize gift card say it isn't for alcohol (lib/alcoholRules.ts). */
    venueState?: VenueState;
  };

/** What the prize-wallet coupon needs to say what a guest won a reward FOR. */
export type RewardWinFacts = {
  /** The redemption's `cycle_start` (for a Live Trivia game winner, the game's start instant). */
  cycleStart: string | null;
  /**
   * IANA timezone for turning `cycleStart` into a local date: the game's own
   * schedule zone for a Live Trivia game win, else the venue's. Missing →
   * America/New_York (the venue default), never UTC.
   */
  timezone?: string | null;
  /** The NFL week the win belongs to, resolved by the caller from `nfl_pickem_weeks`. */
  nflWeekNumber?: number | null;
  /** Weekly places coupons: the place won (1-3), from the coupon's own row. */
  place?: number | null;
};

/** lib/timezone.ts getVenueTimezone's default — the zone a date falls back to, so never UTC. */
const DEFAULT_VENUE_TIMEZONE = "America/New_York";

/**
 * May a coupon still describe its win from the reward's CURRENT terms?
 *
 * `termsUpdatedAt` is `challenge_campaigns.terms_updated_at`, stamped by a
 * trigger only when a column the "You won …" sentence reads changes
 * (supabase/migrations/20261004170244_challenge_campaigns_terms_updated_at.sql).
 * `wonAt` is the coupon's award time (`challenge_campaign_redemptions.created_at`).
 *
 * No stamp → never edited since the column existed → true (earlier edits are
 * unknowable; that is today's behaviour). A stamp we can't compare against the
 * win → false, so the coupon says "Won from: {name}" rather than risk describing
 * terms the guest never played under.
 */
export function rewardTermsUnchangedSinceWin(
  termsUpdatedAt: string | null | undefined,
  wonAt: string | null | undefined,
): boolean {
  if (!termsUpdatedAt) return true;
  const editedMs = Date.parse(termsUpdatedAt);
  const wonMs = Date.parse(String(wonAt ?? ""));
  if (!Number.isFinite(editedMs) || !Number.isFinite(wonMs)) return false;
  return editedMs <= wonMs;
}

// ── Shared copy ─────────────────────────────────────────────────────────────

/** The NFL calendar is published in US Eastern time (lib/rewards.ts NFL_SEASON_TIMEZONE). */
const NFL_TIMEZONE = "America/New_York";

const checkScheduleLine = (gameName: string): string => `Check the ${gameName} schedule for the next game.`;

const PERIOD_WORD: Record<"daily" | "weekly" | "monthly" | "yearly", { thisPeriod: string; eachPeriod: string }> = {
  daily: { thisPeriod: "today", eachPeriod: "each day" },
  weekly: { thisPeriod: "this week", eachPeriod: "each week" },
  monthly: { thisPeriod: "this month", eachPeriod: "each month" },
  yearly: { thisPeriod: "this year", eachPeriod: "each year" },
};

// ── Small helpers ───────────────────────────────────────────────────────────

/** Substitute `{key}` placeholders. Unknown keys are left untouched (and caught by the tests). */
const fill = (template: string, vars: Record<string, string>): string =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? vars[key] : match));

/** "A", "A and B", "A, B and C". */
const listAnd = (items: readonly string[]): string =>
  items.length <= 1 ? items[0] ?? "" : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** "A", "A or B", "A, B or C". */
const listOr = (items: readonly string[]): string =>
  items.length <= 1 ? items[0] ?? "" : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;

const formatCount = (value: number): string =>
  Math.max(1, Math.round(Number(value) || 1)).toLocaleString("en-US");

const weekdayIndex = (weekday: string): number =>
  REWARD_WEEKDAY_KEYS.indexOf(String(weekday).trim().toLowerCase() as RewardWeekday);

/** Week order (Sunday first), stable within a day so a 6 PM game stays ahead of a 9 PM one. */
const sortByWeekday = <T extends { weekday: string }>(slots: readonly T[]): T[] =>
  slots
    .map((slot, index) => ({ slot, index }))
    .sort((a, b) => weekdayIndex(a.slot.weekday) - weekdayIndex(b.slot.weekday) || a.index - b.index)
    .map(({ slot }) => slot);

/** Minutes past midnight from a "8:00 PM" label, or null when it doesn't parse. */
const minutesFromTimeLabel = (label: string): number | null => {
  const match = /^(\d{1,2}):(\d{2})\s*([AP])M$/i.exec(label.trim());
  if (!match) return null;
  const hour = Number(match[1]) % 12 + (match[3].toUpperCase() === "P" ? 12 : 0);
  return hour * 60 + Number(match[2]);
};

/** "Tue, Oct 7" for an instant, in `timezone` (falling back to the runtime zone on a bad zone). */
const formatInstantDate = (iso: string | null | undefined, timezone: string | null | undefined): string | null => {
  const ms = Date.parse(String(iso ?? ""));
  if (!Number.isFinite(ms)) return null;
  const options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" };
  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone: timezone || "UTC" }).format(new Date(ms));
  } catch {
    return new Intl.DateTimeFormat("en-US", options).format(new Date(ms));
  }
};

/** Local calendar parts of an instant in `timezone`. */
const zonedParts = (
  iso: string | null | undefined,
  timezone: string | null | undefined,
): { year: number; month: number; day: number } | null => {
  const ms = Date.parse(String(iso ?? ""));
  if (!Number.isFinite(ms)) return null;
  const options: Intl.DateTimeFormatOptions = { year: "numeric", month: "numeric", day: "numeric" };
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", { ...options, timeZone: timezone || "UTC" }).formatToParts(new Date(ms));
  } catch {
    parts = new Intl.DateTimeFormat("en-US", options).formatToParts(new Date(ms));
  }
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const year = get("year");
  const month = get("month");
  const day = get("day");
  return Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day) ? { year, month, day } : null;
};

/** "Fri, Sep 4" for a YYYY-MM-DD calendar date — no timezone shift, it already IS a local date. */
const formatCalendarDate = (date: string | null | undefined): string | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date ?? "").trim());
  if (!match) return null;
  const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
};

const calendarDateKey = (now: Date, timezone: string): string | null => {
  const parts = zonedParts(now.toISOString(), timezone);
  if (!parts) return null;
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
};

const isRecurringCadence = (
  recurringType: string,
): recurringType is "daily" | "weekly" | "monthly" | "yearly" =>
  recurringType === "daily" || recurringType === "weekly" || recurringType === "monthly" || recurringType === "yearly";

/** "The first player to hit 500 each week wins." / "The first 3 players … win." */
const firstPlayersLine = (quota: number, goal: string, tail: string): string => {
  const count = Math.max(1, Math.round(Number(quota) || 1));
  const subject = count === 1 ? "The first player" : `The first ${count} players`;
  const verb = count === 1 ? "wins" : "win";
  return `${subject} ${goal}${tail ? ` ${tail}` : ""} ${verb}.`;
};

// ── Schedule phrasing ───────────────────────────────────────────────────────

type TimeGroup = { timeLabel: string; weekdays: RewardWeekday[] };

/** Group recurring slots by start time, days in week order: 8 PM → [Tue, Thu]. */
const groupByTime = (slots: readonly RewardScheduleSlotFact[]): TimeGroup[] => {
  const groups: TimeGroup[] = [];
  for (const slot of sortByWeekday(slots)) {
    if (!isRewardWeekday(slot.weekday)) continue;
    const weekday = slot.weekday;
    const timeLabel = slot.timeLabel.trim();
    const group = groups.find((entry) => entry.timeLabel === timeLabel);
    if (!group) groups.push({ timeLabel, weekdays: [weekday] });
    else if (!group.weekdays.includes(weekday)) group.weekdays.push(weekday);
  }
  return groups;
};

const timeSuffix = (timeLabel: string): string => (timeLabel ? ` at ${timeLabel}` : "");

/** "Tuesdays and Thursdays at 8:00 PM and Saturdays at 9:00 PM" / "every day at 8:00 PM". */
const describeRunsOn = (slots: readonly RewardScheduleSlotFact[]): string =>
  listAnd(
    groupByTime(slots).map(({ timeLabel, weekdays }) =>
      weekdays.length === 7
        ? `every day${timeSuffix(timeLabel)}`
        : `${listAnd(weekdays.map((day) => `${REWARD_WEEKDAY_LABEL[day]}s`))}${timeSuffix(timeLabel)}`,
    ),
  );

/** "8:00 PM every Tuesday and Thursday and 9:00 PM every Saturday". */
const describeStartsAt = (slots: readonly RewardScheduleSlotFact[]): string =>
  listAnd(
    groupByTime(slots).map(({ timeLabel, weekdays }) => {
      const days = weekdays.length === 7 ? "day" : listAnd(weekdays.map((day) => REWARD_WEEKDAY_LABEL[day]));
      return `${timeLabel ? `${timeLabel} ` : ""}every ${days}`;
    }),
  );

/**
 * "Tuesday night" / "Tuesday and Thursday nights" / "any night". "night" is
 * dropped only when a game is KNOWN to start before 4 PM; an unknown time keeps
 * the approved wording.
 */
const describeNights = (weekdays: readonly RewardWeekday[], timeLabels: readonly string[]): string => {
  const daytime = timeLabels.some((label) => {
    const minutes = minutesFromTimeLabel(label);
    return minutes !== null && minutes < 16 * 60;
  });
  if (weekdays.length === 7) return daytime ? "any day" : "any night";
  const days = listAnd(weekdays.map((day) => REWARD_WEEKDAY_LABEL[day]));
  if (daytime) return days;
  return `${days} ${weekdays.length === 1 ? "night" : "nights"}`;
};

// ── Venue-schedule rewards (Live Trivia) ────────────────────────────────────

type ScheduleTemplates = Extract<RewardDefinition["description"], { calendar: "venue_schedule" }>;

const describeScheduleReward = (
  definition: RewardDefinition,
  templates: ScheduleTemplates,
  input: RewardDescriptionInput,
  prize: string,
): RewardDescription => {
  const game = definition.gameName;
  const threshold = formatCount(input.pointsRequiredToWin);
  const quota = Math.max(1, Math.round(Number(input.winnerQuota) || 1));
  const allSlots = input.schedule?.slots ?? null;
  const recurringSlots = allSlots?.filter((slot) => slot.recurring) ?? [];
  const runsLine = recurringSlots.length > 0 ? `${game} runs ${describeRunsOn(recurringSlots)}.` : checkScheduleLine(game);

  if (input.winCondition === "ranked_places") {
    return describeRankedPlacesReward(templates, input, recurringSlots, runsLine, allSlots !== null);
  }

  if (input.winCondition === "game_winner") {
    const pinned = normalizeGameWinnerSlots(input.gameWinnerSlots ?? null);

    // Legacy "award at every game" (no pinned slots).
    if (pinned === null) {
      const period = isRecurringCadence(input.recurringType) ? PERIOD_WORD[input.recurringType].thisPeriod : "";
      return {
        summary: fill(templates.gameWinnerAnyGame, { prize, period }).replace(/\s{2,}/g, " "),
        when: runsLine,
        fineprint: "One winner per game.",
        isCustom: false,
      };
    }

    // Resolve every pinned game against the venue's real schedule. One missing
    // game (deleted, moved, or the schedule unreadable) and NO time is shown —
    // a stale time is worse than none.
    // A pinned game must also still be the KIND of game the reward was made for: a
    // weekly reward's game that has since become a one-off (same schedule id and
    // weekday, so the key still matches) would otherwise read "8:00 PM every
    // Thursday" for a game that no longer repeats — and the reverse for a one-off
    // reward. The weekday itself is covered by the key: enumerateGameSlots only
    // emits a slot for a weekday the schedule still runs on.
    const wantsRecurring = input.recurringType !== "none";
    const byKey = new Map((allSlots ?? []).map((slot) => [slotKey(slot), slot] as const));
    const matched = sortByWeekday(pinned).map((slot) => {
      const current = byKey.get(slotKey(slot)) ?? null;
      return current && current.recurring === wantsRecurring ? current : null;
    });
    const resolved = matched.every((slot): slot is RewardScheduleSlotFact => slot !== null)
      ? (matched as RewardScheduleSlotFact[])
      : null;

    if (input.recurringType === "none") {
      const only = resolved?.[0] ?? null;
      const date = only?.dateLabel ?? null;
      return {
        summary: date
          ? fill(templates.gameWinnerOneOff, { prize, date })
          : fill(templates.gameWinnerRecurring, {
              prize,
              nights: describeNights([sortByWeekday(pinned)[0].weekday], []),
            }),
        when: only && only.timeLabel ? `It starts at ${only.timeLabel}. One game only.` : checkScheduleLine(game),
        fineprint: "One winner.",
        isCustom: false,
      };
    }

    const weekdays = REWARD_WEEKDAY_KEYS.filter((day) => pinned.some((slot) => slot.weekday === day));
    const summary = fill(templates.gameWinnerRecurring, {
      prize,
      nights: describeNights(weekdays, resolved?.map((slot) => slot.timeLabel) ?? []),
    });
    if (!resolved) {
      return { summary, when: checkScheduleLine(game), fineprint: "One winner per game.", isCustom: false };
    }
    const anyOf =
      resolved.length > 1
        ? ` Win any of these games: ${listOr(
            resolved.map((slot) =>
              [REWARD_WEEKDAY_LABEL[slot.weekday], slot.timeLabel].filter(Boolean).join(" "),
            ),
          )}.`
        : "";
    return {
      summary,
      when: `${game} starts at ${describeStartsAt(resolved)}. Be here and signed in when it starts.`,
      fineprint: `One winner per game.${anyOf}`,
      isCustom: false,
    };
  }

  // ── Points target ──
  if (isRecurringCadence(input.recurringType)) {
    const words = PERIOD_WORD[input.recurringType];
    const anchor = String(input.activeDays?.[0] ?? "").trim().toLowerCase();
    const reset =
      input.recurringType === "weekly"
        ? isRewardWeekday(anchor)
          ? `every ${REWARD_WEEKDAY_LABEL[anchor]}`
          : null
        : input.recurringType === "daily"
          ? "every day"
          : input.recurringType === "monthly"
            ? "on the 1st of every month"
            : "every January 1";
    return {
      summary: fill(templates.pointsRecurring, { prize, threshold, period: words.thisPeriod }),
      when: reset ? `${runsLine} Your points reset ${reset}.` : runsLine,
      fineprint: firstPlayersLine(quota, `to hit ${threshold}`, words.eachPeriod),
      isCustom: false,
    };
  }

  // One-time points target. It has no date of its own (createReward writes no
  // startDate), so it names a game only when the venue has exactly one game and
  // that game is a dated one-off — otherwise any date would be a guess.
  const onlyGame = allSlots && allSlots.length === 1 && !allSlots[0].recurring ? allSlots[0] : null;
  if (onlyGame?.dateLabel) {
    return {
      summary: fill(templates.pointsOneOff, { prize, threshold, date: onlyGame.dateLabel }),
      when: onlyGame.timeLabel ? `It starts at ${onlyGame.timeLabel}.` : checkScheduleLine(game),
      fineprint: firstPlayersLine(quota, `to hit ${threshold}`, ""),
      isCustom: false,
    };
  }
  return {
    summary: fill(templates.pointsUndated, { prize, threshold }),
    when: runsLine,
    fineprint: firstPlayersLine(quota, `to hit ${threshold}`, ""),
    isCustom: false,
  };
};

// ── Any-time games (Snatchphrase) ────────────────────────────────────────────

type AnyTimeTemplates = Extract<RewardDefinition["description"], { calendar: "any_time" }>;

/** A points target with no game to name: what to earn, when it resets, how many win. */
const describeAnyTimeReward = (templates: AnyTimeTemplates, input: RewardDescriptionInput, prize: string): RewardDescription => {
  const threshold = formatCount(input.pointsRequiredToWin);
  const quota = Math.max(1, Math.round(Number(input.winnerQuota) || 1));
  if (!isRecurringCadence(input.recurringType)) {
    return {
      summary: fill(templates.pointsUndated, { prize, threshold }),
      when: "Play any time.",
      fineprint: firstPlayersLine(quota, `to hit ${threshold}`, ""),
      isCustom: false,
    };
  }
  const words = PERIOD_WORD[input.recurringType];
  const anchor = String(input.activeDays?.[0] ?? "").trim().toLowerCase();
  const reset =
    input.recurringType === "weekly"
      ? isRewardWeekday(anchor)
        ? `every ${REWARD_WEEKDAY_LABEL[anchor]}`
        : null
      : input.recurringType === "daily"
        ? "every day"
        : input.recurringType === "monthly"
          ? "on the 1st of every month"
          : "every January 1";
  return {
    summary: fill(templates.pointsRecurring, { prize, threshold, period: words.thisPeriod }),
    when: reset ? `Play any time. Your points reset ${reset}.` : "Play any time.",
    fineprint: firstPlayersLine(quota, `to hit ${threshold}`, words.eachPeriod),
    isCustom: false,
  };
};

// ── Weekly places (ranked_places) ───────────────────────────────────────────

/**
 * "Finish top 3 in Live Trivia across Wednesday, Thursday and Friday nights each week. 1st
 * place wins a $30 gift card, 2nd place wins a $20 gift card and 3rd place wins a $10 gift card."
 *
 * The nights are the games that count (lib/liveTriviaRankedRewards.ts): the pinned games when
 * the reward is pinned, else every recurring game the venue runs, else the reward's own
 * activeDays (schedule unknown). They read in week order from the week's first night.
 *
 * A venue with no repeating game (the option is offered even for a single one-off game — Andrew,
 * 2026-10-14) names no weekday: its activeDays are only the week's anchor, not a night that
 * repeats, so it reads "across all of the week's games" and "after the week's last game".
 */
const describeRankedPlacesReward = (
  templates: ScheduleTemplates,
  input: RewardDescriptionInput,
  recurringSlots: readonly RewardScheduleSlotFact[],
  runsLine: string,
  scheduleKnown: boolean,
): RewardDescription => {
  const ladder = [...(input.placePrizes ?? [])].sort((a, b) => a.place - b.place);
  const placeCount = ladder.length > 0 ? ladder.length : Math.max(1, Math.round(Number(input.winnerQuota) || 1));
  const top = placeCount === 1 ? "1st" : `top ${placeCount}`;

  const pinned = normalizeGameWinnerSlots(input.gameWinnerSlots ?? null);
  const pinnedKeys = pinned ? new Set(pinned.map(slotKey)) : null;
  const countedSlots = pinnedKeys ? recurringSlots.filter((slot) => pinnedKeys.has(slotKey(slot))) : recurringSlots;
  const sourceDays = pinned
    ? pinned.map((slot) => slot.weekday)
    : countedSlots.length > 0
      ? countedSlots.map((slot) => slot.weekday)
      : scheduleKnown
        ? []
        : input.activeDays ?? [];
  const nights = rankedWeekNights(sourceDays);
  const across =
    nights.length === 0 || nights.length === 7
      ? "across all of the week's games"
      : `${nights.length === 1 ? "on" : "across"} ${describeNights(nights, countedSlots.map((slot) => slot.timeLabel))}`;

  const lastNight = nights.length > 0 && nights.length < 7 ? REWARD_WEEKDAY_LABEL[nights[nights.length - 1]] : null;
  const settles = lastNight
    ? `Your points from every game that week add up. Winners are named after ${lastNight}'s game.`
    : "Your points from every game that week add up. Winners are named after the week's last game.";

  const minimum = minPlayersOf(input);
  return {
    summary: fill(templates.rankedPlacesWeekly, {
      top,
      across,
      ladder: describePlacePrizeLadder(ladder) || `Win ${describeRewardPrizeInSentence({})}.`,
    }).trim(),
    when: `${runsLine} ${settles}`,
    fineprint: [
      "Ties go to whoever reached their score first.",
      "One place per player each week.",
      minimum ? `At least ${minimum} players need to play that week for prizes to be awarded.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    isCustom: false,
  };
};

/** The partner's minimum, when it is a real one (2-100). */
const minPlayersOf = (input: Pick<RewardDescriptionInput, "minPlayers">): number | null => {
  const value = Number(input.minPlayers);
  return Number.isInteger(value) && value >= 2 ? value : null;
};

// ── NFL-season rewards ──────────────────────────────────────────────────────

type NFLTemplates = Extract<RewardDefinition["description"], { calendar: "nfl_season" }>;

/** The reward's own minimum (docs/reward-minimum-players-plan.md A2); no minimum, no line. */
const nflMinPickersLine = (input: RewardDescriptionInput): string => {
  const minimum = minPlayersOf(input);
  return minimum ? ` At least ${minimum} players need to make picks for a winner to be named.` : "";
};

const describeNFLReward = (
  templates: NFLTemplates,
  input: RewardDescriptionInput,
  prize: string,
  now: Date,
): RewardDescription | null => {
  const scope = normalizeNFLWeekScope(input.nflWeekScope ?? null);
  if (!scope) return null;

  const threshold = formatCount(input.pointsRequiredToWin);
  const quota = Math.max(1, Math.round(Number(input.winnerQuota) || 1));
  const mostPicks = input.winCondition === "game_winner";
  const fromWeek = scope.kind === "season" ? String(scope.fromWeek) : "";
  const week = scope.kind === "single_week" ? String(scope.week) : "";
  const minPickersLine = mostPicks ? nflMinPickersLine(input) : "";

  let summary: string;
  let when: string;
  let fineprint: string;
  if (mostPicks && scope.kind === "weekly") {
    summary = fill(templates.mostPicksWeekly, { prize });
    when = "A new contest starts every Thursday of the NFL season. Make your picks before each game kicks off.";
    fineprint = `Ties are broken by this week's tiebreaker question.${minPickersLine}`;
  } else if (mostPicks && scope.kind === "single_week") {
    summary = fill(templates.mostPicksSingleWeek, { prize, week });
    when = `One contest, Week ${week} only. Make your picks before each game kicks off.`;
    fineprint = `Ties are broken by Week ${week}'s tiebreaker question.${minPickersLine}`;
  } else if (mostPicks) {
    summary = fill(templates.mostPicksSeason, { prize, fromWeek });
    when = "One contest, all season long. Make your picks every week before kickoff.";
    fineprint = `Ties are broken by the final week's tiebreaker question.${minPickersLine}`;
  } else if (scope.kind === "weekly") {
    summary = fill(templates.picksTargetWeekly, { prize, threshold });
    when = "Resets every Thursday during the NFL season.";
    fineprint = firstPlayersLine(quota, "to get there", "each week");
  } else if (scope.kind === "single_week") {
    summary = fill(templates.picksTargetSingleWeek, { prize, threshold, week });
    when = `Counts picks from Week ${week} only.`;
    fineprint = firstPlayersLine(quota, "to get there", "");
  } else {
    summary = fill(templates.picksTargetSeason, { prize, threshold });
    when = `Counts from Week ${fromWeek} on.`;
    fineprint = firstPlayersLine(quota, "to get there", "");
  }

  // State overrides replace the When line only (plan §3), most specific first.
  const today = calendarDateKey(now, NFL_TIMEZONE);
  const seasonEnd = String(input.nfl?.seasonEndDate ?? "").trim();
  const upcoming = formatCalendarDate(input.nfl?.upcomingStartDate);
  if (scope.kind === "weekly" && today && /^\d{4}-\d{2}-\d{2}$/.test(seasonEnd) && today > seasonEnd) {
    when = "Back when the NFL season starts.";
  } else if (
    scope.kind === "single_week" &&
    today &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(input.endDate ?? "")) &&
    today > String(input.endDate)
  ) {
    when = `Week ${week} has ended.`;
  } else if (upcoming) {
    when = `Starts ${upcoming}. Get your picks in early.`;
  } else {
    when = nextContestLine(input, NFL_TIMEZONE) ?? when;
  }

  return { summary, when, fineprint, isCustom: false };
};

// ── Super Bowl Squares rewards ──────────────────────────────────────────────

type SquaresTemplates = Extract<RewardDefinition["description"], { calendar: "super_bowl_squares" }>;

/**
 * One prize per chosen moment (lib/squaresPrizes.ts). Null when the moments aren't known — a
 * caller that couldn't read them (attachRewardDescriptions) — and the stored `rules` stand in.
 */
const describeSquaresReward = (
  templates: SquaresTemplates,
  input: RewardDescriptionInput,
  prize: string,
): RewardDescription | null => {
  const moments = normalizeSquaresMoments(input.squaresMoments ?? null);
  if (!moments) return null;
  const lockMinutes = Math.round(SQUARES_LOCK_BEFORE_KICKOFF_MS / 60_000);
  return {
    summary: fill(templates.moments, { prize, moments: describeSquaresPrizeMoments(moments) }),
    when: `Claim up to ${SQUARES_PER_PLAYER_CAP} squares in ${SQUARES_GAME_NAME}. The numbers are drawn ${lockMinutes} minutes before kickoff.`,
    fineprint:
      moments.length === 1
        ? "One winner. If nobody holds the winning square, nobody wins."
        : `One winner at each of those ${moments.length} moments. If nobody holds a winning square, nobody wins that one.`,
    isCustom: false,
  };
};

// ── March Madness bracket rewards ───────────────────────────────────────────

type BracketTemplates = Extract<RewardDefinition["description"], { calendar: "march_madness" }>;

/**
 * 1st / 2nd / 3rd in each chosen bracket (lib/bracketPrizes.ts). Null when the brackets aren't known —
 * a caller that couldn't read them (attachRewardDescriptions) — and the stored `rules` stand in.
 */
const describeBracketReward = (templates: BracketTemplates, input: RewardDescriptionInput): RewardDescription | null => {
  const keys = normalizeBracketPrizeKeys(input.bracketKeys ?? null);
  if (!keys) return null;
  const ladder = [...(input.placePrizes ?? [])].sort((a, b) => a.place - b.place);
  const minimum = minPlayersOf(input);
  return {
    summary: fill(templates.places, {
      top: bracketPrizeTop(ladder.length),
      brackets: describeBracketPrizeKeys(keys),
      ladder: describePlacePrizeLadder(ladder) || `Win ${describeRewardPrizeInSentence({})}.`,
    }).trim(),
    when: `Fill out your bracket in ${BRACKET_GAME_NAME} before it locks. Winners are named after the championship game.`,
    fineprint: [
      keys.length > 1 ? "Each bracket pays its own places." : "",
      "Ties go to the closest guess of the championship game's total points, then the earliest bracket.",
      minimum ? `At least ${minimum} players need to fill out that bracket for prizes to be awarded.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    isCustom: false,
  };
};

// ── Pick 'Em Prizes ─────────────────────────────────────────────────────────

type PickEmTemplates = Extract<RewardDefinition["description"], { calendar: "pickem_window" }>;

/**
 * The Pick 'Em Prize (lib/pickemPrizes.ts): most right, get N right, or "X out of N" tiers. Null when
 * its scope, window or tiers aren't known — a caller that couldn't read them (attachRewardDescriptions)
 * — and the stored `rules` stand in.
 */
const describePickEmReward = (
  templates: PickEmTemplates,
  input: RewardDescriptionInput,
  prize: string,
): RewardDescription | null => {
  const scope = normalizePickEmPrizeScope(input.pickemScope ?? null);
  const window = normalizePickEmPrizeWindow(input.pickemWindow ?? null);
  if (!scope || !window) return null;
  const scopeText = describePickEmPrizeScope(scope);
  const windowText = describePickEmPrizeWindow(window);
  const onlyThese = `Make your picks in Pick 'Em. Only ${scopeText} games count.`;
  const kind = pickemPrizeWinKind({ winCondition: input.winCondition ?? "points_threshold", pickemTiers: input.pickemTiers });

  if (kind === "most_right") {
    const minPicks = Number(input.pickemMinPicks);
    const minimum = minPlayersOf(input);
    return {
      summary: fill(templates.mostRight, { scope: scopeText, window: windowText, prize }),
      when: onlyThese,
      fineprint: [
        Number.isInteger(minPicks) && minPicks > 0 ? `Make at least ${formatCount(minPicks)} picks to be ranked.` : "",
        "Ties go to the closest guess of the total points in the last game, then the earliest guess.",
        minimum ? `At least ${minimum} players need to play for a winner to be named.` : "",
      ]
        .filter(Boolean)
        .join(" "),
      isCustom: false,
    };
  }

  if (kind === "target") {
    const quota = Math.max(1, Math.round(Number(input.winnerQuota) || 1));
    return {
      summary: fill(templates.target, {
        threshold: formatCount(input.pointsRequiredToWin),
        scope: scopeText,
        window: windowText,
        prize,
      }),
      when: onlyThese,
      fineprint: quota === 1 ? "The first player to get there wins." : `The first ${quota} players to get there win.`,
      isCustom: false,
    };
  }

  const tiers = [...(input.pickemTiers ?? [])].sort((a, b) => a.place - b.place);
  const limit = Number(input.pickemPickLimit);
  if (tiers.length === 0 || !Number.isInteger(limit) || limit < 1) return null;
  const summary =
    tiers.length === 1
      ? fill(templates.tierOne, {
          correct: formatCount(tiers[0].correct),
          limit: formatCount(limit),
          scope: scopeText,
          window: windowText,
          prize: describeRewardPrizeInSentence(tiers[0]),
        })
      : fill(templates.tierMany, {
          correct: listOr(tiers.map((tier) => formatCount(tier.correct))),
          limit: formatCount(limit),
          scope: scopeText,
          window: windowText,
          ladder: `${listAnd(
            tiers.map((tier) =>
              fill(templates.tierLadderItem, {
                correct: formatCount(tier.correct),
                prize: describeRewardPrizeInSentence(tier),
              }),
            ),
          )}.`.replace(/^./, (first) => first.toUpperCase()),
        });
  return {
    summary,
    when: `You get ${formatCount(limit)} ${scopeText} picks ${windowText}. Only your first ${formatCount(limit)} count.`,
    fineprint: tiers.length > 1 ? "You win only the highest tier you reach." : null,
    isCustom: false,
  };
};

// ── Crowd Sourced game nights ───────────────────────────────────────────────

type NightTemplates = Extract<RewardDefinition["description"], { calendar: "game_night" }>;

/** Null without its night pinned: the stored `rules` stand in. A time is shown only if the night is still what it was. */
const describeNightReward = (
  definition: RewardDefinition,
  templates: NightTemplates,
  input: RewardDescriptionInput,
  prize: string,
): RewardDescription | null => {
  const pinned = normalizeGameWinnerSlots(input.gameWinnerSlots ?? null)?.[0];
  if (!pinned) return null;
  const recurring = input.recurringType !== "none";
  const current = input.schedule?.slots.find((slot) => slotKey(slot) === slotKey(pinned) && slot.recurring === recurring) ?? null;
  const time = current?.timeLabel ?? "";
  const quota = Math.max(1, Math.round(Number(input.winnerQuota) || 1));
  const minimum = minPlayersOf(input);
  return {
    summary:
      !recurring && current?.dateLabel
        ? fill(templates.oneOff, { prize, date: current.dateLabel })
        : fill(templates.recurring, { prize, nights: describeNights([pinned.weekday], time ? [time] : []) }),
    when: time
      ? `It starts at ${time}${recurring ? ` every ${REWARD_WEEKDAY_LABEL[pinned.weekday]}` : ""}. Be here and pick a team.`
      : checkScheduleLine(definition.gameName),
    fineprint: [
      `Up to ${formatCount(quota)} ${quota === 1 ? "prize" : "prizes"}, most games first, then first to sit down.`,
      `Answer in at least ${PRIZE_MEMBER_GAMES} of your team's ${PRIZE_TEAM_GAMES} games. The team must finish ${PRIZE_TEAM_FINISHED} of its ${PRIZE_TEAM_GAMES} games and leave none.`,
      minimum ? `At least ${minimum} players need to answer.` : "",
    ]
      .filter(Boolean)
      .join(" "),
    isCustom: false,
  };
};

/**
 * "Next contest starts Thu, Oct 9." — only when this cycle's quota is filled on a
 * recurring reward that will actually run again: never for a paused reward
 * (`isActive === false`), and never when the next cycle begins after its
 * `endDate` (a local calendar date, inclusive). `isActive` undefined = unknown =
 * active, so the wizard's not-yet-saved reward is unaffected.
 */
const nextContestLine = (input: RewardDescriptionInput, fallbackZone: string | null): string | null => {
  if (input.quotaRemaining !== 0 || !isRecurringCadence(input.recurringType)) return null;
  if (input.isActive === false) return null;
  const zone = input.timezone || fallbackZone;
  const endDate = String(input.endDate ?? "").trim();
  if (endDate) {
    const nextMs = Date.parse(String(input.nextCycleStart ?? ""));
    const nextDay = Number.isFinite(nextMs) ? calendarDateKey(new Date(nextMs), zone || "UTC") : null;
    if (nextDay && nextDay > endDate) return null;
  }
  const date = formatInstantDate(input.nextCycleStart, zone);
  return date ? `Next contest starts ${date}.` : null;
};

// ── Public API ──────────────────────────────────────────────────────────────

const legacyDescription = (input: RewardDescriptionInput): RewardDescription => ({
  summary: String(input.rules ?? ""),
  when: null,
  fineprint: null,
  isCustom: true,
});

/**
 * The guest-facing description of a reward, per docs/reward-descriptions-plan.md
 * §3. Pure: `now` is the only clock it reads (for the NFL off-season check).
 *
 * A campaign without a known reward definition — or a definition-based one whose
 * structured fields can't be read (a malformed NFL scope) — falls back to its
 * stored `rules`, verbatim, with `isCustom: true`.
 */
export function describeReward(input: RewardDescriptionInput, now: Date): RewardDescription {
  const description = composeReward(input, now);
  const note = prizeAlcoholNote(input.venueState, input);
  return note ? { ...description, fineprint: `${description.fineprint ?? ""} ${note}.`.trim() } : description;
}

function composeReward(input: RewardDescriptionInput, now: Date): RewardDescription {
  const definition = input.rewardDefinitionId ? getRewardDefinition(input.rewardDefinitionId) : null;
  if (!definition) return legacyDescription(input);

  const prize = describeRewardPrizeInSentence(input);
  const templates = definition.description;

  if (templates.calendar === "nfl_season") {
    return describeNFLReward(templates, input, prize, now) ?? legacyDescription(input);
  }
  if (templates.calendar === "super_bowl_squares") {
    return describeSquaresReward(templates, input, prize) ?? legacyDescription(input);
  }
  if (templates.calendar === "march_madness") {
    return describeBracketReward(templates, input) ?? legacyDescription(input);
  }
  if (templates.calendar === "pickem_window") {
    return describePickEmReward(templates, input, prize) ?? legacyDescription(input);
  }

  if (templates.calendar === "game_night") {
    return describeNightReward(definition, templates, input, prize) ?? legacyDescription(input);
  }

  if (templates.calendar === "any_time") {
    const anyTime = describeAnyTimeReward(templates, input, prize);
    const nextAnyTime = nextContestLine(input, null);
    return nextAnyTime ? { ...anyTime, when: nextAnyTime } : anyTime;
  }

  const scheduled = describeScheduleReward(definition, templates, input, prize);
  // A game-winner reward's optional minimum (D7). The ranked composer states its own.
  const minimum = input.winCondition === "game_winner" ? minPlayersOf(input) : null;
  const description = minimum
    ? {
        ...scheduled,
        fineprint: `${scheduled.fineprint ?? ""} At least ${minimum} players need to play for a winner to be named.`.trim(),
      }
    : scheduled;
  const next = nextContestLine(input, null);
  return next ? { ...description, when: next } : description;
}

/**
 * The past-tense "what you won it for" line on a prize-wallet coupon — "You got
 * the most NFL picks right in Week 5", "You won Live Trivia on Tue, Oct 7". No
 * trailing period (it replaces the "Won from: …" label).
 *
 * Returns null for a campaign with no known reward definition (the coupon keeps
 * "Won from: {name}") or when the win can't be dated where the sentence needs a
 * date.
 */
export function describeRewardWin(input: RewardDescriptionInput, win: RewardWinFacts): string | null {
  const definition = input.rewardDefinitionId ? getRewardDefinition(input.rewardDefinitionId) : null;
  if (!definition) return null;
  const templates = definition.description;
  const threshold = formatCount(input.pointsRequiredToWin);

  // A one-time reward's cycle_start is the epoch sentinel when it has no
  // startDate (computeCycleStart) — that is "no date", not 1 January 1970.
  const cycleMs = Date.parse(String(win.cycleStart ?? ""));
  const cycleStart = Number.isFinite(cycleMs) && cycleMs > 0 ? String(win.cycleStart) : null;

  if (templates.calendar === "nfl_season") {
    const scope = normalizeNFLWeekScope(input.nflWeekScope ?? null);
    if (!scope) return null;
    let when: string | null;
    if (scope.kind === "season") {
      when = `in the ${scope.season} season`;
    } else if (scope.kind === "single_week") {
      when = `in Week ${scope.week}`;
    } else if (win.nflWeekNumber && Number.isInteger(win.nflWeekNumber) && win.nflWeekNumber > 0) {
      when = `in Week ${win.nflWeekNumber}`;
    } else {
      const date = zonedParts(cycleStart, win.timezone || NFL_TIMEZONE);
      when = date ? `the week of ${monthDay(date)}` : null;
    }
    if (!when) return null;
    const template = input.winCondition === "game_winner" ? templates.wonMostPicks : templates.wonPicksTarget;
    return fill(template, { threshold, when });
  }

  if (templates.calendar === "super_bowl_squares") {
    // The moment is in the coupon's own cycle key (squaresPrizeCycleStart).
    const moment = squaresPrizeMomentOf(cycleStart);
    return moment ? fill(templates.wonMoment, { moment: SQUARES_PRIZE_MOMENT_PHRASES[moment] }) : null;
  }

  if (templates.calendar === "march_madness") {
    // The bracket is in the coupon's own cycle key (bracketPrizeCycleStart); the place is the coupon's.
    const key = bracketPrizeKeyOfCycle(cycleStart);
    const place = Number(win.place);
    if (!key || !Number.isInteger(place) || place < 1) return null;
    return fill(templates.wonPlace, { place: placeOrdinal(place), bracket: bracketPrizeKeyLabel(key).toLowerCase() });
  }

  const zone = win.timezone || DEFAULT_VENUE_TIMEZONE;
  if (templates.calendar === "pickem_window") {
    // The period is the coupon's cycle key (pickemPrizeCycleStart), read in the venue's zone; a
    // tier coupon's tier is in that key's seconds.
    const scope = normalizePickEmPrizeScope(input.pickemScope ?? null);
    const window = normalizePickEmPrizeWindow(input.pickemWindow ?? null);
    const startDate = pickemPrizeCycleDate(cycleStart, zone);
    if (!scope || !window || !startDate) return null;
    const vars = { scope: describePickEmPrizeScope(scope), when: describePickEmPrizePeriodWon(window, startDate) };
    const kind = pickemPrizeWinKind({ winCondition: input.winCondition ?? "points_threshold", pickemTiers: input.pickemTiers });
    if (kind === "most_right") return fill(templates.wonMostRight, vars);
    if (kind === "target") return fill(templates.wonTarget, { ...vars, threshold });
    const tier = (input.pickemTiers ?? []).find((entry) => entry.place === pickemPrizeTierOfCycle(cycleStart));
    const limit = Number(input.pickemPickLimit);
    if (!tier || !Number.isInteger(limit) || limit < 1) return null;
    return fill(templates.wonTier, { ...vars, correct: formatCount(tier.correct), limit: formatCount(limit) });
  }
  if (templates.calendar === "game_night") {
    const date = formatInstantDate(cycleStart, zone);
    return date ? fill(templates.won, { date }) : null;
  }
  if (templates.calendar === "any_time") {
    return fill(templates.wonPoints, { threshold, when: pointsWonPeriod(input.recurringType, cycleStart, zone) }).trim();
  }
  if (input.winCondition === "ranked_places") {
    // The coupon's own place; without it there is nothing true to say, so "Won from: …" stays.
    const place = Number(win.place);
    const parts = zonedParts(cycleStart, zone);
    if (!Number.isInteger(place) || place < 1 || !parts) return null;
    return fill(templates.wonRankedPlace, { place: placeOrdinal(place), when: `the week of ${monthDay(parts)}` });
  }
  if (input.winCondition === "game_winner") {
    const date = formatInstantDate(cycleStart, zone);
    return date ? fill(templates.wonGameWinner, { date }) : null;
  }

  return fill(templates.wonPoints, { threshold, when: pointsWonPeriod(input.recurringType, cycleStart, zone) }).trim();
}

/** "the week of Oct 6", "on Tue, Oct 7", "in October 2026", "in 2026", or "" for a one-time or undatable win. */
const pointsWonPeriod = (recurringType: string, cycleStart: string | null, zone: string): string => {
  const parts = zonedParts(cycleStart, zone);
  if (!parts) return "";
  if (recurringType === "weekly") return `the week of ${monthDay(parts)}`;
  if (recurringType === "daily") return `on ${formatInstantDate(cycleStart, zone)}`;
  if (recurringType === "monthly") return `in ${MONTH_NAMES[parts.month - 1]} ${parts.year}`;
  if (recurringType === "yearly") return `in ${parts.year}`;
  return "";
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** "Oct 6". */
const monthDay = (parts: { month: number; day: number }): string =>
  `${MONTH_NAMES[parts.month - 1].slice(0, 3)} ${parts.day}`;
