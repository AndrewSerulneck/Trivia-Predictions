"use client";

// Shared Create Reward wizard — ONE component that drives the canonical linear
// flow, used by BOTH the admin Rewards section
// (components/admin/sections/ChallengesSection.tsx) and the Partner Dashboard
// Rewards sheet (components/owner/rewards/RewardsFlow.tsx).
//
// Flow (docs/rewards-terms-sentence-plan.md §1, superseding the original
// definition → cadence → prize → quantity → confirm order):
//
//   definition → how it's won → points target → TERMS SENTENCE → prize → confirm
//
// Super Bowl Squares (docs/squares-and-brackets-plan.md Phase 4) skips "how it's won" (it is only
// ever won by holding the winning square) and asks "Which moments pay a prize?" as its terms step.
// Its tile shows only in season (offeredRewardDefinitions). Every Squares branch is gated on its id.
//
// The Pick 'Em Prize (docs/pickem-college-football-and-prize-plan.md Phase 5) asks its own Games and
// When steps before "How to win" (most right / get N right / X out of N with 1-3 tiers), then the
// usual minimum players (most right only) and one prize per tier. Its rules are in
// lib/pickemPrizeWizard.ts. Every Pick 'Em branch is gated on its id.
//
// March Madness (Phase 9a) is always won by places: it skips "how it's won", asks "Which brackets
// pay a prize?" and "How many places?" as its terms step, then the usual minimum-players step and one
// prize per place. Every bracket branch is gated on its id.
//
// "How is this reward won?" is asked FIRST because it decides whether the rest of
// the questions even make sense, and the old Single Game / Recurring chips plus
// the trailing Quantity step are replaced by one plain-English contract:
//
//   I want to make [number] of these rewards available every
//   [day/week/month/year].
//
// That sentence (lib/rewardTerms.ts) is what a points-target reward always
// shows. A game-winner reward shows it too UNLESS the game picker is enabled
// (NEXT_PUBLIC_REWARD_GAME_PICKER_ENABLED, read via isGamePickerEnabled in
// lib/rewardGameSlots.ts) — flag on replaces "how many, how often" with a
// picker over the venue's actual scheduled games, because a game-winner's
// count should be the games the partner actually picked, not a period's worth
// of them (docs/rewards-game-winner-picker-plan.md). Flag off is the legacy
// sentence, byte-for-byte, fully inert.
//
// Every option in either mode comes from a shared lib (rewardTerms.ts /
// rewardGameSlots.ts), driven by the venue's REAL Live Trivia schedule — this
// component computes none of those rules itself, so it cannot drift from the
// server that re-validates them.
//
// This component owns the step flow and prize-shape branching. It does NOT know
// about /api/admin vs /api/owner/rewards — the host page supplies `fetchContext`
// (resolveRewardCreationContext over its own auth) and `onSubmit` (POSTs to its
// own route). The two hosts have different visual systems (admin = plain
// slate/white Tailwind, owner/Partner Dashboard = dark ht-* design tokens), so
// `variant` swaps a small class-token map rather than forking the component.

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { alcoholPrizeCheck, type VenueState } from "@/lib/alcoholRules";
import { isDrinkPrize } from "@/lib/promo/drinkPrizes";
import type { NavTone } from "@/components/navigation/StepBackButton";
import { WizardFooter } from "@/components/navigation/WizardFooter";
import { SlideSteps } from "@/components/owner/sheet/SlideSteps";
import { describeReward } from "@/lib/rewardDescription";
import {
  offeredRewardDefinitions,
  isValidRewardThreshold,
  renderRewardRequirement,
  rewardThresholdStepMessage,
  type RewardDefinition,
} from "@/lib/rewardDefinitions";
import {
  REWARD_PERIOD_NOUN,
  REWARD_QUANTITY_OPTIONS,
  REWARD_TERMS_NOT_SCHEDULED_MESSAGE,
  allowedPeriodsFor,
  cadenceForPeriod,
  deriveRewardTerms,
  lockedQuantityFor,
  renderTermsSentence,
  summarizeRewardSchedules,
  validateRewardTerms,
  type RewardPeriod,
  type RewardScheduleShape,
} from "@/lib/rewardTerms";
import {
  REWARD_WEEKDAY_KEYS,
  REWARD_WEEKDAY_LABEL,
  deriveGameWinnerTerms,
  describeGameWinnerSlots,
  isGamePickerEnabled,
  selectAllRecurringSlots,
  slotKey,
  type RewardGameSlot,
} from "@/lib/rewardGameSlots";
import { isPosIntegrationsEnabled } from "@/lib/pos/providers";
import {
  DEFAULT_PRIZE_DRAFT,
  derivePrizeFromDraft,
  parseMinPlayersInput,
  placePrizeFromInput,
  type PrizeDraft,
} from "@/lib/rewardPrizeDraft";
import {
  MAX_RANKED_PLACES,
  REWARD_MIN_PLAYERS_DEFAULT,
  REWARD_MIN_PLAYERS_MAX,
  REWARD_MIN_PLAYERS_MIN,
  describeRankedTerms,
  placeOrdinal,
  rankedNightsForVenue,
} from "@/lib/rankedPlaceRewards";
import {
  SCANNABLE_CHOICE_DISCOUNT,
  SCANNABLE_CHOICE_GIFT_CARD,
  SCANNABLE_CHOICE_QUESTION,
} from "@/lib/posStaffInstructions";
import type { RewardBracketContext, RewardPickEmContext, RewardPrizeInput, RewardSquaresContext } from "@/lib/rewards";
import {
  PICKEM_PRIZE_DEFINITION_ID,
  PICKEM_PRIZE_MAX_TIERS,
  PICKEM_PRIZE_MOST_RIGHT_SCORES_MESSAGE,
  PICKEM_PRIZE_SCOPE_MESSAGE,
  PICKEM_PRIZE_SPORTS,
  describePickEmPrizeScope,
  describePickEmPrizeWindow,
  formatPickEmPrizeDate,
  pickemScopeHasScoreGames,
} from "@/lib/pickemPrizes";
import {
  DEFAULT_PICKEM_TERMS_DRAFT,
  EMPTY_PICKEM_SCOPE_DRAFT,
  PICKEM_WEEKDAY_CHIPS,
  PICKEM_WINDOW_KINDS,
  PICKEM_WIN_KINDS,
  describePickEmPrizeTermsForPartner,
  isPickEmScopeLeagueOn,
  nextPickEmTierDraft,
  pickemEngineTerms,
  pickemPickLimitNotice,
  pickemPrizePickWindowNotice,
  pickemScopeFromDraft,
  pickemTermsFromDraft,
  pickemWindowDraftFor,
  pickemWindowFromDraft,
  togglePickEmScopeLeague,
  togglePickEmScopeSport,
  type PickEmScopeDraft,
  type PickEmTermsDraft,
  type PickEmWindowDraft,
} from "@/lib/pickemPrizeWizard";
import { SNATCHPHRASE_PRIZE_DEFINITION_ID, SNATCHPHRASE_PRIZE_UNAVAILABLE_MESSAGE } from "@/lib/snatchphrasePrizes";
import {
  BRACKET_PRIZE_DEFINITION_ID,
  BRACKET_PRIZE_KEYS,
  BRACKET_PRIZE_KEYS_MESSAGE,
  BRACKET_PRIZE_UNAVAILABLE_MESSAGE,
  bracketPrizeKeyLabel,
  type BracketPrizeKey,
} from "@/lib/bracketPrizes";
import { describeBracketPrizeTerms } from "@/lib/bracketPrizeTerms";
import {
  CROWD_SOURCED_PRIZE_DEFINITION_ID,
  NIGHT_PRIZE_CONTENT_NOTE,
  NIGHT_PRIZE_DEFAULT_MIN_PLAYERS,
  NIGHT_PRIZE_DEFAULT_WINNERS,
  NIGHT_PRIZE_LEAST_MIN_PLAYERS,
  NIGHT_PRIZE_MIN_PLAYERS_MESSAGE,
  NIGHT_PRIZE_MAX_WINNERS,
  NIGHT_PRIZE_ONE_NIGHT_MESSAGE,
  NIGHT_PRIZE_UNAVAILABLE_MESSAGE,
  describeNightPrizeTerms,
} from "@/lib/crowdSourcedPrizes";
import { SQUARES_MOMENTS, type SquaresMoment } from "@/lib/seasonalPoints";
import {
  SQUARES_PRIZE_DEFINITION_ID,
  SQUARES_PRIZE_MOMENTS_MESSAGE,
  SQUARES_PRIZE_UNAVAILABLE_MESSAGE,
  describeSquaresPrizeTerms,
} from "@/lib/squaresPrizes";
import { SQUARES_MOMENT_LABELS } from "@/lib/squaresView";
import {
  REWARD_WIZARD_STEPS,
  guardRewardWizardStep,
  type RewardWizardStep,
  type RewardWizardStepChange,
} from "@/lib/rewardWizardSteps";
import {
  NFL_WEEK_SCOPE_INVALID_MESSAGE,
  REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE,
  deriveNFLWeekScopeTerms,
  describeNFLWeekScope,
  nflRewardUpcomingStartDate,
  type NFLRewardSeasonContext,
  type NFLRewardSelectableWeek,
  type NFLRewardWeekScope,
  type NFLRewardWeekScopeKind,
} from "@/lib/nflPickEmRewardWeeks";
import type {
  CampaignRecurringType,
  ChallengeGameWinnerSlot,
  PickEmPrizeScope,
  PickEmPrizeSportSlug,
  PickEmPrizeWindow,
  ChallengeWinCondition,
  RewardDiscountKind,
  RewardMenuItem,
} from "@/types";

export type RewardCreationContextDTO = {
  scheduled: boolean;
  hasRecurringSchedule: boolean;
  scheduleDays: string[];
  timezone: string | null;
  allowedCadences: CampaignRecurringType[];
  /** The venue's schedules reduced to what lib/rewardTerms.ts needs. */
  scheduleShapes: RewardScheduleShape[];
  /** The individual games a game-winner reward can be pinned to (Phase 5's picker). */
  gameSlots: RewardGameSlot[];
  /**
   * NFL Pick 'Em rewards only: the season the reward would run in and how much of
   * it is left. null for every schedule-gated definition. Optional so an older
   * cached context response still type-checks.
   */
  nflSeason?: NFLRewardSeasonContext | null;
  /** Super Bowl Squares prizes only: when the numbers are drawn, once the game is known. */
  squares?: RewardSquaresContext | null;
  /** March Madness prizes only: which brackets have locked (a locked one can't be chosen). */
  bracket?: RewardBracketContext | null;
  /** Pick 'Em Prizes only: the venue's today and time zone, which every window is judged in. */
  pickem?: RewardPickEmContext | null;
  /**
   * POS plan Phase 1: the venue has a live POS connection, so a percent-off prize also
   * needs its value at the register (lib/pos/prizeValue.ts). Optional: absent = false.
   */
  posConnected?: boolean;
  /** `venues.state`, for the state's alcohol rules (lib/alcoholRules.ts). Undefined = not read; the server still checks. */
  venueState?: VenueState;
};

export type CreateRewardSubmission = {
  venueId: string;
  definitionId: string;
  cadence: CampaignRecurringType;
  winCondition: ChallengeWinCondition;
  threshold: number;
  winnerQuota: number;
  prize: RewardPrizeInput;
  /** Game-winner picker (Phase 5), gated behind NEXT_PUBLIC_REWARD_GAME_PICKER_ENABLED. */
  gameWinnerSlots?: ChallengeGameWinnerSlot[] | null;
  /** NFL rewards: the chosen week scope. The server honors only its `kind`. */
  nflWeekScope?: NFLRewardWeekScope | null;
  /** Weekly places ("ranked_places"): one prize per place, 1st first (1-3). `prize` repeats the 1st. */
  placePrizes?: RewardPrizeInput[];
  /** "Only pay out if at least N players took part" (2-100). Sent only when the partner set one. */
  minPlayers?: number;
  /** Super Bowl Squares prizes: the moments that each pay one prize, in game order. */
  squaresMoments?: SquaresMoment[];
  /** March Madness prizes: the brackets that each pay the place ladder. */
  bracketKeys?: BracketPrizeKey[];
  /** Pick 'Em Prizes (lib/pickemPrizes.ts): which games, when, and the numbers for how it's won. */
  pickemScope?: PickEmPrizeScope;
  pickemWindow?: PickEmPrizeWindow;
  /** "X out of N": N, and one prize per tier, lowest first. */
  pickemPickLimit?: number;
  pickemTiers?: Array<{ correct: number; quantity: number; prize: RewardPrizeInput }>;
  /** "Most picks right": picks a player must make to be ranked. */
  pickemMinPicks?: number;
};

export type CreateRewardWizardVenue = { id: string; name: string };

type CreateRewardWizardProps = {
  variant: "admin" | "owner";
  venues: CreateRewardWizardVenue[];
  /** Pre-selected venue (e.g. the host page's own venue filter). Skips the venue step when it's the only option. */
  defaultVenueId?: string;
  /** Where the "schedule it first" message sends the user. */
  scheduleLinkHref: string;
  fetchContext: (venueId: string, definitionId: string) => Promise<RewardCreationContextDTO>;
  onSubmit: (submission: CreateRewardSubmission) => Promise<{ ok: true } | { ok: false; error: string }>;
  onCreated: () => void;
  onCancel: () => void;
  /**
   * OPT-IN, for the Partner Dashboard's Rewards sheet (docs/partner-dashboard-app-redesign-plan.md
   * §4f). Sheet presentation: steps slide sideways (SlideSteps), every step has a
   * `[data-step-heading]` for focus, and the card chrome is dropped because the
   * sheet is already the card. Left out (the admin host), the markup is exactly
   * what it was before — pinned by tests/components.create-reward-wizard.test.ts.
   */
  animateSteps?: boolean;
  /**
   * OPT-IN. When set, "Schedule Live Trivia" calls this instead of following
   * `scheduleLinkHref`, so the dashboard can swap sheets without a page load.
   */
  onRequestSchedule?: () => void;
  /**
   * OPT-IN controlled step. The host (the Rewards sheet) mirrors it into the URL so
   * the phone's Back gesture is the same thing as the wizard's Back button. The
   * wizard still owns the answers; it only reports moves through `onStepChange`
   * ("replace" = it corrected a step whose data a reload lost) and never leaves
   * `step` pointing at a screen it cannot render.
   */
  step?: RewardWizardStep;
  onStepChange?: (step: RewardWizardStep, change: RewardWizardStepChange) => void;
  /**
   * OPT-IN. Shown on the Confirm step above the Create button — the Partner Dashboard passes its
   * "On shared pictures" panel (docs/native-app-store-plan.md Phase 9e). Left out (the admin
   * host), the Confirm markup is unchanged.
   */
  confirmExtra?: ReactNode;
};

/** The one definition whose terms step replaces the period sentence with a
 *  week-scope picker. Every NFL-specific branch below is gated on this id. */
const NFL_PICKEM_DEFINITION_ID = "nfl_pickem_challenge";

const POS_VALUE_INVALID_MESSAGE = "Enter a dollar amount, like 12 or 12.50, or leave it blank for no limit.";

const MENU_ITEM_OPTIONS: Array<{ value: RewardMenuItem; label: string }> = [
  { value: "whole_order", label: "Whole Order" },
  { value: "appetizer", label: "Appetizer" },
  { value: "entree", label: "Entrée" },
  { value: "dessert", label: "Dessert" },
  { value: "wine_bottle", label: "Bottle of Wine" },
  { value: "other", label: "Other" },
];

/** "$30.00 gift card" / "50% off Appetizer" — one prize in the Confirm summary. */
const summarizePrize = (prize: RewardPrizeInput): string => {
  if (prize.prizeKind === "gift_card") return `$${prize.amount.toFixed(2)} gift card`;
  const itemLabel =
    prize.menuItem === "other"
      ? prize.menuItemName || "Item"
      : MENU_ITEM_OPTIONS.find((o) => o.value === prize.menuItem)?.label ?? prize.menuItem;
  const discountLabel = prize.discountKind === "percent" ? `${prize.discountValue}% off` : `$${prize.discountValue.toFixed(2)} off`;
  return `${discountLabel} ${itemLabel}${prize.posDelivery === "gift_card" ? " (Square gift card)" : ""}`;
};

/** "Tier 1" — how the wizard names one "X out of N" tier, lowest first. */
const pickemTierLabel = (index: number): string => `Tier ${index + 1}`;

type Styles = {
  card: string;
  heading: string;
  label: string;
  input: string;
  /** Dropdown sized to sit inside a sentence rather than fill a row. */
  inlineSelect: string;
  /** A locked, non-editable value in the sentence (game-winner quantity). */
  inlineLocked: string;
  sentence: string;
  helpText: string;
  optionCard: string;
  optionCardActive: string;
  chip: string;
  chipActive: string;
  secondaryButton: string;
  error: string;
  block: string;
  /** An informational callout — states a rule (e.g. the 3-player minimum),
   *  not a warning about a disabled/impossible option. */
  notice: string;
  summaryRow: string;
};

const VARIANT_STYLES: Record<"admin" | "owner", Styles> = {
  admin: {
    card: "space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm",
    heading: "text-base font-semibold text-slate-900",
    label: "mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600",
    input:
      "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200",
    inlineSelect:
      "mx-1 inline-block rounded-lg border border-indigo-300 bg-indigo-50 px-2 py-1 text-sm font-bold text-indigo-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200",
    inlineLocked:
      "mx-1 inline-block rounded-lg border border-slate-300 bg-slate-100 px-2 py-1 text-sm font-bold text-slate-700",
    sentence: "text-base leading-8 text-slate-900",
    helpText: "text-xs text-slate-500",
    optionCard:
      "flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-indigo-400",
    optionCardActive: "border-indigo-500 bg-indigo-50",
    chip: "rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600",
    chipActive: "border-indigo-500 bg-indigo-50 text-indigo-700",
    secondaryButton: "text-sm font-medium text-slate-500 hover:text-slate-700",
    error: "rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700",
    block: "rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-800",
    notice: "rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs font-medium text-sky-800",
    summaryRow: "flex items-center justify-between gap-4 border-b border-slate-100 py-2 text-sm",
  },
  owner: {
    card: "space-y-4 rounded-2xl border border-ht-hairline bg-ht-surface p-4 shadow-ht-card",
    heading: "text-xs font-black uppercase tracking-[0.14em] text-ht-cyan-300",
    label: "mb-1 block text-xs font-semibold text-ht-muted",
    input:
      "w-full rounded-xl border border-ht-elevated-2 bg-ht-elevated px-3 py-2.5 text-base font-bold text-ht-primary outline-none focus:border-ht-cyan-400",
    inlineSelect:
      "mx-1 inline-block rounded-xl border border-ht-cyan-400 bg-ht-elevated px-2 py-1 text-base font-black text-ht-cyan-300 outline-none focus:border-ht-cyan-300",
    inlineLocked:
      "mx-1 inline-block rounded-xl border border-ht-hairline bg-ht-elevated/60 px-2 py-1 text-base font-black text-ht-primary",
    sentence: "text-base font-bold leading-9 text-ht-primary",
    helpText: "text-xs font-semibold text-ht-muted",
    optionCard:
      "flex items-start gap-3 rounded-xl border border-ht-hairline bg-ht-elevated/50 p-3 text-left transition hover:border-ht-cyan-400",
    optionCardActive: "border-ht-cyan-400 bg-ht-elevated",
    chip: "rounded-xl border border-ht-hairline bg-ht-elevated/50 px-3 py-2 text-xs font-black text-ht-muted",
    chipActive: "border-ht-cyan-400 bg-ht-elevated text-ht-primary",
    secondaryButton: "text-sm font-bold text-ht-muted",
    error: "rounded-xl border border-ht-rose-500/30 bg-ht-rose-500/10 px-3 py-2 text-xs font-bold text-ht-rose-300",
    block: "rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs font-bold text-amber-300",
    notice: "rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2.5 text-xs font-bold text-sky-200",
    summaryRow: "flex items-center justify-between gap-4 border-b border-ht-hairline/60 py-2 text-sm",
  },
};

const EMPTY_SHAPES: RewardScheduleShape[] = [];
const EMPTY_GAME_SLOTS: RewardGameSlot[] = [];
const EMPTY_SCHEDULE_DAYS: string[] = [];
const EMPTY_SELECTABLE_WEEKS: NFLRewardSelectableWeek[] = [];

export function CreateRewardWizard({
  variant,
  venues,
  defaultVenueId,
  scheduleLinkHref,
  fetchContext,
  onSubmit,
  onCreated,
  onCancel,
  animateSteps = false,
  onRequestSchedule,
  step: controlledStep,
  onStepChange,
  confirmExtra,
}: CreateRewardWizardProps) {
  const s = VARIANT_STYLES[variant];
  // The admin host is a light, non-player surface (navigation-unification-plan
  // §4 Phase 6); the owner host is dark-native. Same footer, same positions,
  // the palette each card already uses.
  const footerTone: NavTone = variant === "admin" ? "light" : "dark";

  const [venueId, setVenueId] = useState(defaultVenueId ?? venues[0]?.id ?? "");
  const [definition, setDefinition] = useState<RewardDefinition | null>(null);
  const [context, setContext] = useState<RewardCreationContextDTO | null>(null);
  const [contextLoading, setContextLoading] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);
  /** Shown under the definition tiles when the picked reward's game isn't scheduled. */
  const [notScheduledError, setNotScheduledError] = useState<string | null>(null);
  /** True when notScheduledError is the NFL season or Squares message — that block has no
   *  "schedule it" link, since there's nothing the partner can schedule. */
  const [notScheduledHasNoLink, setNotScheduledHasNoLink] = useState(false);

  // ── Definition-step prefetch ────────────────────────────────────────────────
  // Resolved once the venue is known so picking a definition is instant. It no
  // longer disables tiles: an unscheduled reward stays clickable and answers with
  // the "schedule it first" message ON CLICK, rather than the wizard permanently
  // displaying a block the partner never asked about.
  const [definitionContexts, setDefinitionContexts] = useState<
    Record<string, RewardCreationContextDTO>
  >({});
  const [definitionContextsLoading, setDefinitionContextsLoading] = useState(false);

  const [winCondition, setWinCondition] = useState<ChallengeWinCondition>("points_threshold");
  const [threshold, setThreshold] = useState<number>(0);
  const [customThreshold, setCustomThreshold] = useState("");
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  // ── The terms sentence ──────────────────────────────────────────────────────
  // `period` null means the one-off form ("at my next Live Trivia game"), which
  // maps to cadence "none". `quantity` is only consulted when the partner chooses
  // it — a game-winner reward's number is locked to the venue's game count.
  const [period, setPeriod] = useState<RewardPeriod | null>(null);
  const [quantity, setQuantity] = useState(1);

  // ── NFL week scope (Phase 5) ─────────────────────────────────────────────
  // Replaces `period` entirely for the NFL definition: gated on the NFL season
  // calendar rather than a venue schedule, it offers exactly two shapes — see
  // lib/nflPickEmRewardWeeks.ts.
  const [nflScopeKind, setNflScopeKind] = useState<NFLRewardWeekScopeKind>("weekly");
  // Which week a "Single week" reward runs. null = the first selectable week.
  const [nflWeekNumber, setNflWeekNumber] = useState<number | null>(null);

  // ── Super Bowl Squares: which moments pay a prize ──────────────────────────
  // Nothing pre-selected: Next stays off until the partner picks at least one.
  const [squaresMoments, setSquaresMoments] = useState<SquaresMoment[]>([]);

  // ── March Madness: which brackets pay a prize ──────────────────────────────
  // Nothing pre-selected: Next stays off until the partner picks at least one open bracket.
  const [bracketKeys, setBracketKeys] = useState<BracketPrizeKey[]>([]);

  // ── Crowd Sourced: which game night, and the most winners ──────────────────
  // No night pre-selected: Next stays off until the partner picks one.
  const [nightKey, setNightKey] = useState<string | null>(null);
  const [nightWinners, setNightWinners] = useState<number>(NIGHT_PRIZE_DEFAULT_WINNERS);

  // ── The Pick 'Em Prize: which games, when, how it's won (lib/pickemPrizeWizard.ts) ─────────
  // Nothing chosen to start: each step's Next stays off until it's answered.
  const [pickemScopeDraft, setPickemScopeDraft] = useState<PickEmScopeDraft>(EMPTY_PICKEM_SCOPE_DRAFT);
  const [pickemOpenSports, setPickemOpenSports] = useState<string[]>([]);
  const [pickemWindowDraft, setPickemWindowDraft] = useState<PickEmWindowDraft>(() => pickemWindowDraftFor(""));
  const [pickemTermsDraft, setPickemTermsDraft] = useState<PickEmTermsDraft>(DEFAULT_PICKEM_TERMS_DRAFT);

  // ── The game picker (Phase 5, flag-gated) ───────────────────────────────────
  // Replaces the period-based sentence for game-winner rewards: the partner
  // picks exact scheduled games instead of a count. Selection is a set of
  // `scheduleId:weekday` keys — the same identity lib/rewardGameSlots.ts uses
  // everywhere else.
  const [selectedSlotKeys, setSelectedSlotKeys] = useState<Set<string>>(new Set());

  // ── Weekly places (Phase 6) ─────────────────────────────────────────────────
  // How many places pay (1-3), the optional "at least N players took part" minimum, and
  // which place's prize the prize step is editing. Only read when the reward is won by
  // weekly places (or, for the minimum, by "winner of the game").
  const [placeCount, setPlaceCount] = useState(MAX_RANKED_PLACES);
  // null until the partner answers the "How many players must play?" step (plan D1): nothing is
  // pre-selected, so the question can't be skipped past.
  const [minPlayersOn, setMinPlayersOn] = useState<boolean | null>(null);
  const [minPlayersText, setMinPlayersText] = useState(String(REWARD_MIN_PLAYERS_DEFAULT));
  const [activePlace, setActivePlace] = useState(0);

  // One prize draft per place. A reward that isn't won by places only ever uses index 0, which
  // is the single prize the wizard always had; the other two sit untouched.
  const [drafts, setDrafts] = useState<PrizeDraft[]>(() =>
    Array.from({ length: MAX_RANKED_PLACES }, () => ({ ...DEFAULT_PRIZE_DRAFT })),
  );
  const patchDraft = (index: number, patch: Partial<PrizeDraft>) =>
    setDrafts((prev) => prev.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
  // "Most it takes off at the register ($, optional)" — asked only when the venue has a POS and the prize is % off.
  const [posValueError, setPosValueError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const needsVenueStep = venues.length > 1 && !defaultVenueId;
  const [internalStep, setInternalStep] = useState<RewardWizardStep>(needsVenueStep ? "venue" : "definition");
  // A controlled step is guarded against data a reload lost; uncontrolled, the
  // flow itself guarantees it, so the guard is only applied to a host's request.
  const requestedStep = controlledStep ?? internalStep;
  // Minimum players (D7): asked where the reward is a contest between players — weekly places, Live
  // Trivia's "winner of the game" and NFL "most picks right". Never a points target (a personal goal).
  // A Squares prize is "game_winner" in the engine, but its winner holds a square, not a top score:
  // there is nothing for a minimum to protect.
  const isSquaresDefinition = definition?.id === SQUARES_PRIZE_DEFINITION_ID;
  // March Madness is always won by places, so it always offers the minimum.
  const isBracketDefinition = definition?.id === BRACKET_PRIZE_DEFINITION_ID;

  // The Pick 'Em Prize's answers, judged in the VENUE's today exactly as createReward judges them.
  const isPickEmDefinition = definition?.id === PICKEM_PRIZE_DEFINITION_ID;
  const pickemToday = context?.pickem?.today ?? "";
  const pickemScope = useMemo(() => pickemScopeFromDraft(pickemScopeDraft), [pickemScopeDraft]);
  const pickemWindowResult = useMemo(
    () => pickemWindowFromDraft(pickemWindowDraft, pickemToday),
    [pickemWindowDraft, pickemToday],
  );
  const pickemWindow = pickemWindowResult.ok ? pickemWindowResult.window : null;
  // Away-mode plan B4: one line (no block) when the prize's days miss a scoped sport's pick window.
  const pickemPickWindowNotice = useMemo(
    () =>
      pickemScope && pickemWindow && context?.pickem?.pickWindows
        ? pickemPrizePickWindowNotice({
            scope: pickemScope,
            prizeWindow: pickemWindow,
            pickWindows: context.pickem.pickWindows,
            today: context.pickem.today,
            timeZone: context.pickem.timezone,
            nowMs: Date.now(),
          })
        : null,
    [pickemScope, pickemWindow, context?.pickem],
  );
  const pickemTermsResult = useMemo(
    () =>
      pickemScope && pickemWindow ? pickemTermsFromDraft(pickemTermsDraft, pickemScope, pickemWindow, pickemToday) : null,
    [pickemTermsDraft, pickemScope, pickemWindow, pickemToday],
  );
  const pickemTerms = pickemTermsResult?.ok ? pickemTermsResult.terms : null;
  const pickemEngine = useMemo(() => (pickemTerms ? pickemEngineTerms(pickemTerms) : null), [pickemTerms]);
  const isPickEmTiers = isPickEmDefinition && pickemTermsDraft.winKind === "tiers";
  const pickemTierCount = Math.min(pickemTermsDraft.tiers.length, PICKEM_PRIZE_MAX_TIERS);
  const pickemMostRightOffered = pickemScope ? pickemScopeHasScoreGames(pickemScope) : true;

  // Crowd Sourced is only ever won by the winning team of one game night.
  const isNightDefinition = definition?.id === CROWD_SOURCED_PRIZE_DEFINITION_ID;
  const offersMinPlayers = !isSquaresDefinition && (winCondition === "game_winner" || winCondition === "ranked_places");
  const step =
    controlledStep === undefined
      ? requestedStep
      : guardRewardWizardStep(requestedStep, {
          definition: definition !== null,
          context: context !== null,
          offersMinimum: offersMinPlayers,
          pickem: isPickEmDefinition
            ? { scope: pickemScope !== null, window: pickemWindow !== null, terms: pickemTerms !== null }
            : null,
        });

  const goTo = (next: RewardWizardStep, change: RewardWizardStepChange) => {
    setInternalStep(next);
    onStepChange?.(next, change);
  };

  // The host asked for a step this wizard can't show (a reload, a hand-edited URL): say where it landed.
  useEffect(() => {
    if (controlledStep !== undefined && step !== controlledStep) onStepChange?.(step, "replace");
  }, [controlledStep, step, onStepChange]);

  useEffect(() => {
    if (step !== "definition" || !venueId) return;
    let cancelled = false;
    setDefinitionContextsLoading(true);
    Promise.all(
      offeredRewardDefinitions().map(async (def) => {
        try {
          return [def.id, await fetchContext(venueId, def.id)] as const;
        } catch {
          // Unknown status — the post-click check still guards it.
          return null;
        }
      }),
    ).then((results) => {
      if (cancelled) return;
      const next: Record<string, RewardCreationContextDTO> = {};
      for (const result of results) {
        if (result) next[result[0]] = result[1];
      }
      setDefinitionContexts(next);
      setDefinitionContextsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [step, venueId, fetchContext]);

  // ── Terms rules, all derived from the venue's real schedule ─────────────────
  const facts = useMemo(
    () => summarizeRewardSchedules(context?.scheduleShapes ?? EMPTY_SHAPES),
    [context],
  );
  const allowedPeriods = useMemo(
    () => allowedPeriodsFor(facts, winCondition),
    [facts, winCondition],
  );
  const lockedQuantity = useMemo(
    () => lockedQuantityFor(facts, winCondition, period),
    [facts, winCondition, period],
  );
  const effectiveQuantity = lockedQuantity ?? quantity;
  const isGameWinner = winCondition === "game_winner";
  // A venue with only a one-off game has no period to offer — the sentence
  // collapses to "at my next Live Trivia game".
  const isOneOffOnly = facts.isOneOffOnly;

  const isNFLDefinition = definition?.id === NFL_PICKEM_DEFINITION_ID;
  const nflSeason = context?.nflSeason ?? null;

  // Weekly places (Phase 6): offered for every definition that supports it, whenever the venue has a
  // Live Trivia game — even a single one-off game (Andrew, 2026-10-14). The nights are the repeating
  // games, else the one-off games, in week order, first night first (the week's anchor):
  // rankedNightsForVenue, the same rule createReward stores.
  const rankedNights = useMemo(
    () =>
      rankedNightsForVenue({
        gameSlots: context?.gameSlots ?? EMPTY_GAME_SLOTS,
        scheduleDays: context?.scheduleDays ?? EMPTY_SCHEDULE_DAYS,
      }),
    [context],
  );
  // Matches rankedNightsForVenue's fallback chain: repeating slots → yes; only one-off slots → no;
  // no slots at all (nights from the schedule's days) → whether the venue has a repeating schedule.
  const rankedSlots = context?.gameSlots ?? EMPTY_GAME_SLOTS;
  const rankedHasRepeatingGame =
    rankedSlots.some((slot) => slot.recurring) || (rankedSlots.length === 0 && Boolean(context?.hasRecurringSchedule));
  const rankedOffered = Boolean(definition?.supportsRankedPlaces) && rankedNights.length > 0;
  const rankedNightLabels = rankedNights.map((day) => REWARD_WEEKDAY_LABEL[day]);
  const rankedNightsText =
    rankedNightLabels.length > 1
      ? `${rankedNightLabels.slice(0, -1).join(", ")} and ${rankedNightLabels[rankedNightLabels.length - 1]}`
      : rankedNightLabels[0] ?? "";
  const effectiveThreshold = useMemo(() => {
    const custom = parseInt(customThreshold, 10);
    return Number.isFinite(custom) && custom > 0 ? custom : threshold;
  }, [customThreshold, threshold]);

  // "Sun, Feb 14, 6:00 PM" in the partner's own clock: the moment Squares prizes close.
  const squaresLockAt = context?.squares?.lockAt ?? null;
  const squaresDrawLabel = useMemo(() => {
    const ms = squaresLockAt ? Date.parse(squaresLockAt) : Number.NaN;
    return Number.isFinite(ms)
      ? new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(
          new Date(ms),
        )
      : null;
  }, [squaresLockAt]);

  // March Madness: the brackets that have locked (greyed out; the server refuses them too).
  const bracketLocks = useMemo(
    () => new Map((context?.bracket?.brackets ?? []).map((bracket) => [bracket.key, bracket.locked] as const)),
    [context],
  );

  // Weeks the server offers for a "Single week" reward (never a started week).
  const selectableWeeks = nflSeason?.selectableWeeks ?? EMPTY_SELECTABLE_WEEKS;
  const selectedWeek = useMemo(
    () => selectableWeeks.find((week) => week.weekNumber === nflWeekNumber) ?? selectableWeeks[0] ?? null,
    [selectableWeeks, nflWeekNumber],
  );
  const isSingleWeek = nflScopeKind === "single_week";
  // The week's game count, only where it caps a picks target (D3).
  const singleWeekGames = isSingleWeek && selectedWeek ? selectedWeek.gamesCount : null;

  // The partner only ever picks the SHAPE ("weekly" vs "season") — the season
  // number and starting week are read back from the server's own context, never
  // authored by the client (a stale/backdated fromWeek would let a partner mint
  // prizes for weeks that already played; see lib/rewards.ts).
  const nflScope: NFLRewardWeekScope | null = useMemo(() => {
    if (!isNFLDefinition || !nflSeason) return null;
    // Only the week NUMBER is sent; the server re-reads the week's dates itself.
    if (nflScopeKind === "single_week") {
      return selectedWeek ? { kind: "single_week", season: nflSeason.season, week: selectedWeek.weekNumber } : null;
    }
    return nflScopeKind === "weekly"
      ? { kind: "weekly", season: nflSeason.season }
      : { kind: "season", season: nflSeason.season, fromWeek: nflSeason.fromWeek };
  }, [isNFLDefinition, nflSeason, nflScopeKind, selectedWeek]);

  // The engine mapping — cadence/quota/activeDays/dates — mirrors what the
  // server re-derives in createReward. Computed here only to gate the "Next"
  // button and to send a sane cadence/winnerQuota; the server recomputes its
  // own copy from its own dates and never trusts these values.
  const nflTermsResult = useMemo(() => {
    if (!isNFLDefinition || !nflScope) return null;
    return deriveNFLWeekScopeTerms(nflScope, {
      winCondition,
      // A week winner is always exactly 1 — there's no quantity control to read.
      quantity: isGameWinner ? 1 : quantity,
      startDate: isSingleWeek ? selectedWeek?.weekStartDate ?? null : nflSeason?.fromWeekStartDate ?? null,
      endDate: isSingleWeek ? selectedWeek?.weekEndDate ?? null : nflSeason?.seasonEndDate ?? null,
      gamesCount: isSingleWeek ? selectedWeek?.gamesCount ?? null : null,
      threshold: effectiveThreshold,
    });
  }, [isNFLDefinition, nflScope, winCondition, isGameWinner, quantity, nflSeason, isSingleWeek, selectedWeek, effectiveThreshold]);

  // Game picker (Phase 5): flag-gated replacement for the game-winner sentence.
  // Never for NFL — it has no venue-scheduled games to pin to; its own
  // week-scope picker replaces the sentence instead.
  const useGamePicker = !isNFLDefinition && !isPickEmDefinition && !isNightDefinition && isGamePickerEnabled() && isGameWinner;
  const gameSlots = context?.gameSlots ?? EMPTY_GAME_SLOTS;
  const nightSlot = isNightDefinition ? gameSlots.find((slot) => slotKey(slot) === nightKey) ?? null : null;
  const recurringSlots = useMemo(() => gameSlots.filter((slot) => slot.recurring), [gameSlots]);
  const oneOffSlots = useMemo(() => gameSlots.filter((slot) => !slot.recurring), [gameSlots]);
  const recurringKeySet = useMemo(() => new Set(recurringSlots.map(slotKey)), [recurringSlots]);
  const anyGameKeySet = useMemo(
    () => new Set(selectAllRecurringSlots(gameSlots).map(slotKey)),
    [gameSlots],
  );
  const isAnyGameSelected =
    selectedSlotKeys.size > 0 &&
    selectedSlotKeys.size === anyGameKeySet.size &&
    Array.from(selectedSlotKeys).every((key) => anyGameKeySet.has(key));
  const selectedSlots = useMemo(
    () => gameSlots.filter((slot) => selectedSlotKeys.has(slotKey(slot))),
    [gameSlots, selectedSlotKeys],
  );
  const gameWinnerTerms = useMemo(() => deriveGameWinnerTerms(selectedSlots), [selectedSlots]);

  // A stale selection from a different venue/definition/schedule fetch — or from
  // the partner switching win conditions — must not silently carry forward.
  useEffect(() => {
    setSelectedSlotKeys(new Set());
  }, [context, isGameWinner]);

  const toggleGameSlot = (slot: RewardGameSlot) => {
    const key = slotKey(slot);
    setSelectedSlotKeys((prev) => {
      if (slot.recurring) {
        // Recurring and one-off are mutually exclusive (deriveGameWinnerTerms
        // refuses a mix), so picking a recurring slot drops any one-off pick.
        const next = new Set(Array.from(prev).filter((k) => recurringKeySet.has(k)));
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      }
      // One-off games: only one at a time.
      return prev.has(key) && prev.size === 1 ? new Set<string>() : new Set([key]);
    });
  };

  const toggleAnyGame = () => {
    setSelectedSlotKeys(isAnyGameSelected ? new Set<string>() : new Set(anyGameKeySet));
  };

  const termsError = useMemo(
    () =>
      context
        ? validateRewardTerms(facts, { winCondition, period, quantity: effectiveQuantity })
        : null,
    [context, facts, winCondition, period, effectiveQuantity],
  );

  // Switching the win condition can invalidate the chosen period — a weekly venue
  // may offer month/year for a points target but only "week" for a game-winner
  // reward. Snap to the first period that's still on offer rather than leaving a
  // stale selection the partner can't see is stale.
  useEffect(() => {
    if (!context) return;
    if (isOneOffOnly || allowedPeriods.length === 0) {
      setPeriod(null);
      return;
    }
    setPeriod((current) =>
      current !== null && allowedPeriods.includes(current)
        ? current
        : allowedPeriods.includes("weekly")
          ? "weekly"
          : allowedPeriods[0],
    );
  }, [context, allowedPeriods, isOneOffOnly]);

  // A game-winner quantity is dictated by the schedule, so keep the partner's own
  // number in sync — it becomes theirs again the moment they switch back.
  useEffect(() => {
    if (lockedQuantity !== null) setQuantity(lockedQuantity);
  }, [lockedQuantity]);

  // When a lock lifts (e.g. switching game_winner → points target), `quantity`
  // can be left holding a locked value like 14 that isn't one of
  // REWARD_QUANTITY_OPTIONS — the <select> would render blank while still
  // submitting the stale number. Snap to the closest real option instead.
  useEffect(() => {
    if (lockedQuantity !== null) return;
    if ((REWARD_QUANTITY_OPTIONS as readonly number[]).includes(quantity)) return;
    setQuantity(
      REWARD_QUANTITY_OPTIONS.reduce((closest, option) =>
        Math.abs(option - quantity) < Math.abs(closest - quantity) ? option : closest,
      ),
    );
  }, [lockedQuantity, quantity]);

  // ── Step: definition pick → resolve schedule context ────────────────────────
  const handlePickDefinition = async (picked: RewardDefinition) => {
    const isNFLPick = picked.id === NFL_PICKEM_DEFINITION_ID;
    const isSquaresPick = picked.id === SQUARES_PRIZE_DEFINITION_ID;
    const isBracketPick = picked.id === BRACKET_PRIZE_DEFINITION_ID;
    const isPickEmPick = picked.id === PICKEM_PRIZE_DEFINITION_ID;
    const isNightPick = picked.id === CROWD_SOURCED_PRIZE_DEFINITION_ID;
    const isSnatchphrasePick = picked.id === SNATCHPHRASE_PRIZE_DEFINITION_ID;
    // The Pick 'Em Prize asks which games first; every other prize starts with its terms.
    const firstStep: RewardWizardStep = isPickEmPick ? "games" : "terms";
    // requiresScheduledGame is null for the NFL and Squares definitions (they gate on a
    // season, not anything a venue schedules), so the "not available" copy — and whether a
    // "schedule it" link even makes sense — differs.
    const unavailableMessage = isNFLPick
      ? REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE
      : isSquaresPick
        ? SQUARES_PRIZE_UNAVAILABLE_MESSAGE
        : isBracketPick
          ? BRACKET_PRIZE_UNAVAILABLE_MESSAGE
          : isNightPick
            ? NIGHT_PRIZE_UNAVAILABLE_MESSAGE
            : isSnatchphrasePick
              ? SNATCHPHRASE_PRIZE_UNAVAILABLE_MESSAGE
              : REWARD_TERMS_NOT_SCHEDULED_MESSAGE;

    setDefinition(picked);
    setThreshold(picked.defaultThreshold);
    setCustomThreshold("");
    // Squares is only ever won by holding the winning square; March Madness only by places.
    setWinCondition(isSquaresPick || isNightPick ? "game_winner" : isBracketPick ? "ranked_places" : "points_threshold");
    setNflScopeKind("weekly");
    setNflWeekNumber(null);
    setSquaresMoments([]);
    setBracketKeys([]);
    setNightKey(null);
    setNightWinners(NIGHT_PRIZE_DEFAULT_WINNERS);
    setMinPlayersText(String(isNightPick ? NIGHT_PRIZE_DEFAULT_MIN_PLAYERS : REWARD_MIN_PLAYERS_DEFAULT));
    setPickemScopeDraft(EMPTY_PICKEM_SCOPE_DRAFT);
    setPickemOpenSports([]);
    setPickemTermsDraft(DEFAULT_PICKEM_TERMS_DRAFT);
    setContextError(null);
    setNotScheduledError(null);
    setNotScheduledHasNoLink(isNFLPick || isSquaresPick || isBracketPick || isSnatchphrasePick);

    const cached = definitionContexts[picked.id];
    if (cached) {
      if (!cached.scheduled) {
        // Drop the previous pick's context too, or a controlled `?step=terms` (browser
        // Forward) would pass the guard and render this definition with that one's schedule.
        setContext(null);
        setNotScheduledError(unavailableMessage);
        return;
      }
      setContext(cached);
      if (isPickEmPick) setPickemWindowDraft(pickemWindowDraftFor(cached.pickem?.today ?? ""));
      goTo(firstStep, "forward");
      return;
    }

    setContext(null);
    setContextLoading(true);
    try {
      const ctx = await fetchContext(venueId, picked.id);
      setDefinitionContexts((prev) => ({ ...prev, [picked.id]: ctx }));
      if (!ctx.scheduled) {
        setNotScheduledError(unavailableMessage);
        return;
      }
      setContext(ctx);
      if (isPickEmPick) setPickemWindowDraft(pickemWindowDraftFor(ctx.pickem?.today ?? ""));
      goTo(firstStep, "forward");
    } catch (err) {
      setContextError(err instanceof Error ? err.message : "Couldn't check that game's schedule.");
    } finally {
      setContextLoading(false);
    }
  };

  // ── Prizes ──────────────────────────────────────────────────────────────────
  // Each draft becomes the prize the server validates by the same derivation the wizard always
  // used (lib/rewardPrizeDraft.ts). Index 0 is THE prize of every reward that isn't won by places.
  const prizeEnvironment = {
    posConnected: Boolean(context?.posConnected),
    posIntegrations: isPosIntegrationsEnabled(),
  };
  const posConnected = prizeEnvironment.posConnected;
  const derivedPrizes = useMemo(
    () => drafts.map((draft) => derivePrizeFromDraft(draft, { posConnected, posIntegrations: isPosIntegrationsEnabled() })),
    [drafts, posConnected],
  );
  const isRanked = winCondition === "ranked_places";
  // How many prizes the prize step edits: one per place, one per Pick 'Em tier, else one.
  const prizeSlotCount = isRanked ? placeCount : isPickEmTiers ? pickemTierCount : 1;
  // The draft the prize step is editing right now: always the first unless places or tiers are on.
  const editIndex = Math.min(activePlace, prizeSlotCount - 1);
  const editDraft = drafts[editIndex];
  const { asksPosValue, asksPosDelivery, posValueCents, posValueInvalid, prize } = derivedPrizes[editIndex];
  // Every place that pays, 1st first. Empty unless the reward is won by places.
  const placePrizeInputs = useMemo(
    () => (isRanked ? derivedPrizes.slice(0, placeCount).map((derived) => derived.prize) : []),
    [isRanked, derivedPrizes, placeCount],
  );
  const placePrizes = useMemo(
    () => placePrizeInputs.map((input, index) => placePrizeFromInput(index + 1, input)),
    [placePrizeInputs],
  );
  // Every Pick 'Em tier's prize, lowest tier first. Empty unless the prize is "X out of N".
  const tierPrizeInputs = useMemo(
    () => (isPickEmTiers ? derivedPrizes.slice(0, pickemTierCount).map((derived) => derived.prize) : []),
    [isPickEmTiers, derivedPrizes, pickemTierCount],
  );
  // An alcoholic prize the state doesn't allow, in any place or tier. The server refuses the same ones with the same words.
  const refusedDrinks = derivedPrizes
    .slice(0, prizeSlotCount)
    .flatMap(({ prize: derived }, index) => (isDrinkPrize(placePrizeFromInput(index + 1, derived)) ? [index] : []));
  const venueState = context?.venueState;
  const alcoholCheck = refusedDrinks.length > 0 && venueState !== undefined ? alcoholPrizeCheck([venueState], "offer") : null;
  const alcoholMessage = alcoholCheck && !alcoholCheck.ok ? alcoholCheck.message : null;
  const refusedHere = Boolean(alcoholMessage) && refusedDrinks.includes(editIndex);
  const refusedElsewhere = alcoholMessage && !refusedHere ? refusedDrinks[0] : null;
  const firstInvalidPosPlace = derivedPrizes.slice(0, prizeSlotCount).findIndex((derived) => derived.posValueInvalid);

  // ── Minimum players (D7) ─────────────────────────────────────────────────────
  // `offersMinPlayers` is defined above the step guard. The partner's answer (docs/reward-minimum-players-plan.md
  // A2) is sent for NFL most picks too: null = "No minimum", even one player can win.
  // A Crowd Sourced Prize always has one, two a side at the least (CR2.2): no "No minimum".
  const minPlayersRequired = isNightDefinition;
  const minPlayersParsed =
    offersMinPlayers && (minPlayersRequired || minPlayersOn === true) ? parseMinPlayersInput(minPlayersText) : null;
  const minPlayersError = !minPlayersParsed
    ? null
    : minPlayersRequired && (!minPlayersParsed.ok || minPlayersParsed.value < NIGHT_PRIZE_LEAST_MIN_PLAYERS)
      ? NIGHT_PRIZE_MIN_PLAYERS_MESSAGE
      : minPlayersParsed.ok
        ? null
        : minPlayersParsed.message;
  const minPlayers = minPlayersParsed?.ok && !minPlayersError ? minPlayersParsed.value : null;
  // The minimum this reward is created with — and the one every preview line states.
  const sentMinPlayers = offersMinPlayers ? minPlayers : null;
  // The question has been answered with a usable value (a points target has nothing to answer).
  const minPlayersAnswered =
    !offersMinPlayers || ((minPlayersRequired || minPlayersOn !== null) && !minPlayersError);

  // cadence / activeDays / winnerQuota for the preview AND the submission — the
  // same deriveRewardTerms (lib/rewardTerms.ts) createReward runs, so what the
  // partner previews is what the server stores. null while an NFL scope is
  // invalid; the server re-derives its own copy and never trusts these.
  const nflTerms = isNFLDefinition && nflTermsResult?.ok ? nflTermsResult.terms : null;
  const pickedSlotTerms = useGamePicker && gameWinnerTerms.ok ? gameWinnerTerms.terms : null;
  const derivedTerms = useMemo(
    () =>
      isPickEmDefinition
        ? // The calendar and quota createPickEmReward derives from the window and the terms.
          pickemEngine
          ? { cadence: pickemEngine.cadence, activeDays: pickemEngine.activeDays, winnerQuota: pickemEngine.winnerQuota }
          : null
        : isNightDefinition
        ? // One night, up to the partner's number of winners: what createNightReward derives.
          nightSlot
          ? { cadence: nightSlot.recurring ? ("weekly" as const) : ("none" as const), activeDays: [nightSlot.weekday] as string[], winnerQuota: nightWinners }
          : null
        : isSquaresDefinition
        ? // One-off, one prize per chosen moment — the facts createReward fixes for Squares.
          squaresMoments.length > 0
          ? { cadence: "none" as const, activeDays: [] as string[], winnerQuota: squaresMoments.length }
          : null
        : isBracketDefinition
        ? // One-off, each chosen bracket pays its places — the facts createReward fixes for March Madness.
          bracketKeys.length > 0
          ? { cadence: "none" as const, activeDays: [] as string[], winnerQuota: bracketKeys.length * placeCount }
          : null
        : isRanked
        ? // Weekly by definition; its quota is its place count; its nights are the counted games
          // (the same three facts createReward derives for a ranked reward).
          { cadence: "weekly" as const, activeDays: rankedNights as string[], winnerQuota: placeCount }
        : isNFLDefinition && !nflTerms
          ? null
          : deriveRewardTerms({
              nflTerms,
              pickedSlots: pickedSlotTerms,
              sentenceCadence: cadenceForPeriod(period),
              sentenceQuantity: effectiveQuantity,
              scheduleDays: context?.scheduleDays ?? EMPTY_SCHEDULE_DAYS,
            }),
    [
      isPickEmDefinition,
      pickemEngine,
      isNightDefinition,
      nightSlot,
      nightWinners,
      isSquaresDefinition,
      squaresMoments,
      isBracketDefinition,
      bracketKeys,
      isRanked,
      rankedNights,
      placeCount,
      isNFLDefinition,
      nflTerms,
      pickedSlotTerms,
      period,
      effectiveQuantity,
      context,
    ],
  );

  // "What guests will see" — the same composer the server runs for the venue
  // page, fed this wizard's in-progress answers (never an authored string), so the
  // partner previews exactly the words guests will read. The server stays the authority.
  const guestPreview = useMemo(() => {
    if (!definition || !context || !derivedTerms) return null;
    // A one-off-only venue has no period, but its reward still submits (cadence
    // "none") and describeReward words it, so the preview shows there too.
    if (!isPickEmDefinition && !isNightDefinition && !isSquaresDefinition && !isRanked && !isNFLDefinition && !pickedSlotTerms && !period && !isOneOffOnly) {
      return null;
    }
    if (isPickEmDefinition && !(pickemTerms && pickemEngine)) return null;
    // A Pick 'Em "X out of N" prize keeps its prizes in its tiers; its own prize columns stay empty.
    const pickemTierPrizes = isPickEmTiers
      ? (pickemTerms?.tiers ?? []).map((tier, index) => ({
          ...placePrizeFromInput(index + 1, tierPrizeInputs[index] ?? derivedPrizes[0].prize),
          correct: tier.correct,
          quantity: tier.quantity,
        }))
      : null;
    const noOwnPrize = isRanked || isPickEmTiers;
    // isRanked covers March Madness too (it is always won by places).
    const now = new Date();
    // "Starts Thu, Sep 10" until the reward's first covered NFL week begins — the
    // exact rule the venue page uses (nflRewardUpcomingStartDate), fed the dates
    // the server would store: a season scope's own start, else the season's first
    // week. A weekly reward created mid-season is already running.
    const upcomingStartDate =
      isNFLDefinition && nflTerms && nflSeason
        ? nflRewardUpcomingStartDate(
            nflScope,
            {
              campaignStartDate: nflTerms.startDate,
              seasonFirstWeekStartDate: nflSeason.seasonFirstWeekStartDate,
            },
            now,
          )
        : null;
    return describeReward(
      {
        rules: "",
        recurringType: derivedTerms.cadence,
        activeDays: derivedTerms.activeDays,
        winnerQuota: derivedTerms.winnerQuota,
        pointsRequiredToWin: isPickEmDefinition && pickemEngine ? pickemEngine.threshold : effectiveThreshold,
        winCondition,
        rewardDefinitionId: definition.id,
        ...(isPickEmDefinition && pickemTerms
          ? {
              pickemScope: pickemTerms.scope,
              pickemWindow: pickemTerms.window,
              pickemPickLimit: pickemTerms.winKind === "tiers" ? pickemTerms.pickLimit ?? null : null,
              pickemTiers: pickemTierPrizes,
              pickemMinPicks: pickemTerms.winKind === "most_right" ? pickemTerms.minPicks ?? null : null,
            }
          : {}),
        gameWinnerSlots: nightSlot
          ? [{ scheduleId: nightSlot.scheduleId, weekday: nightSlot.weekday }]
          : pickedSlotTerms
          ? selectedSlots.map((slot) => ({ scheduleId: slot.scheduleId, weekday: slot.weekday }))
          : null,
        nflWeekScope: isNFLDefinition ? nflScope : null,
        // A weekly places reward keeps its prizes in the ladder; its own prize columns stay empty.
        placePrizes: isRanked ? placePrizes : null,
        minPlayers: sentMinPlayers,
        squaresMoments: isSquaresDefinition ? squaresMoments : null,
        bracketKeys: isBracketDefinition ? bracketKeys : null,
        prizeKind: noOwnPrize ? null : prize.prizeKind,
        prizeMenuItem: !noOwnPrize && prize.prizeKind === "menu_item" ? prize.menuItem : null,
        prizeMenuItemName: !noOwnPrize && prize.prizeKind === "menu_item" ? prize.menuItemName : null,
        prizeDiscountKind: !noOwnPrize && prize.prizeKind === "menu_item" ? prize.discountKind : null,
        prizeDiscountValue: !noOwnPrize && prize.prizeKind === "menu_item" ? prize.discountValue : null,
        prizeGiftCertificateAmount: !noOwnPrize && prize.prizeKind === "gift_card" ? prize.amount : null,
        schedule: { slots: context.gameSlots },
        nfl: isNFLDefinition ? { upcomingStartDate, seasonEndDate: nflSeason?.seasonEndDate ?? null } : null,
        timezone: context.timezone ?? context.pickem?.timezone ?? null,
        venueState: context.venueState,
      },
      now,
    );
  }, [
    definition,
    isPickEmDefinition,
    isPickEmTiers,
    pickemTerms,
    pickemEngine,
    tierPrizeInputs,
    derivedPrizes,
    context,
    derivedTerms,
    isNFLDefinition,
    nflTerms,
    nflScope,
    nflSeason,
    pickedSlotTerms,
    selectedSlots,
    period,
    isOneOffOnly,
    effectiveThreshold,
    winCondition,
    prize,
    isRanked,
    placePrizes,
    sentMinPlayers,
    isNightDefinition,
    nightSlot,
    isSquaresDefinition,
    squaresMoments,
    isBracketDefinition,
    bracketKeys,
  ]);

  const handleSubmit = async () => {
    if (!definition) return;
    if (isPickEmDefinition) {
      if (!pickemTerms) {
        setSubmitError(pickemTermsResult && !pickemTermsResult.ok ? pickemTermsResult.message : PICKEM_PRIZE_SCOPE_MESSAGE);
        return;
      }
    } else if (isNightDefinition) {
      if (!nightSlot) {
        setSubmitError(NIGHT_PRIZE_ONE_NIGHT_MESSAGE);
        return;
      }
    } else if (isSquaresDefinition) {
      if (squaresMoments.length === 0) {
        setSubmitError(SQUARES_PRIZE_MOMENTS_MESSAGE);
        return;
      }
    } else if (isBracketDefinition) {
      if (bracketKeys.length === 0) {
        setSubmitError(BRACKET_PRIZE_KEYS_MESSAGE);
        return;
      }
    } else if (isRanked) {
      if (!rankedOffered) {
        setSubmitError("Top players this week needs a scheduled Live Trivia game.");
        return;
      }
    } else if (isNFLDefinition) {
      if (!nflTermsResult || !nflTermsResult.ok) {
        setSubmitError(nflTermsResult?.message ?? NFL_WEEK_SCOPE_INVALID_MESSAGE);
        return;
      }
    } else if (useGamePicker) {
      if (!gameWinnerTerms.ok) {
        setSubmitError(gameWinnerTerms.message);
        return;
      }
    } else if (termsError) {
      setSubmitError(termsError);
      return;
    }
    if (offersMinPlayers && !minPlayersRequired && minPlayersOn === null) {
      setSubmitError("Say how many players must play.");
      return;
    }
    if (minPlayersError) {
      setSubmitError(minPlayersError);
      return;
    }
    const prizesToCheck = isRanked ? placePrizeInputs : isPickEmTiers ? tierPrizeInputs : [derivedPrizes[0].prize];
    for (const [index, input] of prizesToCheck.entries()) {
      if (input.prizeKind === "menu_item" && input.menuItem === "other" && !input.menuItemName) {
        setSubmitError(
          isRanked
            ? `${placeOrdinal(index + 1)} place: enter a name for the menu item.`
            : isPickEmTiers
              ? `${pickemTierLabel(index)}: enter a name for the menu item.`
              : "Enter a name for the menu item.",
        );
        return;
      }
    }
    if (firstInvalidPosPlace >= 0) {
      setSubmitError(POS_VALUE_INVALID_MESSAGE);
      return;
    }
    // Only null for an invalid NFL scope, which returned above.
    if (!derivedTerms) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await onSubmit({
        venueId,
        definitionId: definition.id,
        cadence: derivedTerms.cadence,
        winCondition: isPickEmDefinition && pickemEngine ? pickemEngine.winCondition : winCondition,
        threshold: isPickEmDefinition && pickemEngine ? pickemEngine.threshold : effectiveThreshold,
        winnerQuota: derivedTerms.winnerQuota,
        prize: isRanked ? placePrizeInputs[0] : isPickEmTiers ? tierPrizeInputs[0] : derivedPrizes[0].prize,
        gameWinnerSlots: nightSlot
          ? [{ scheduleId: nightSlot.scheduleId, weekday: nightSlot.weekday }]
          : pickedSlotTerms
            ? selectedSlots.map((slot) => ({ scheduleId: slot.scheduleId, weekday: slot.weekday }))
            : undefined,
        // The server only honors `kind` — season/fromWeek are re-derived from
        // its own reading of nfl_pickem_weeks (see lib/rewards.ts).
        nflWeekScope: isNFLDefinition ? nflScope : undefined,
        // Only when set, so every other reward submits exactly what it always did.
        ...(isRanked ? { placePrizes: placePrizeInputs } : {}),
        ...(sentMinPlayers !== null ? { minPlayers: sentMinPlayers } : {}),
        ...(isSquaresDefinition ? { squaresMoments } : {}),
        ...(isBracketDefinition ? { bracketKeys } : {}),
        ...(isPickEmDefinition && pickemTerms
          ? {
              pickemScope: pickemTerms.scope,
              pickemWindow: pickemTerms.window,
              ...(pickemTerms.winKind === "tiers"
                ? {
                    pickemPickLimit: pickemTerms.pickLimit as number,
                    pickemTiers: (pickemTerms.tiers ?? []).map((tier, index) => ({
                      correct: tier.correct,
                      quantity: tier.quantity,
                      prize: tierPrizeInputs[index],
                    })),
                  }
                : {}),
              ...(pickemTerms.winKind === "most_right" ? { pickemMinPicks: pickemTerms.minPicks as number } : {}),
            }
          : {}),
      });
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }
      onCreated();
    } finally {
      setSubmitting(false);
    }
  };

  const scheduleLinkLabel = isNightDefinition ? "Schedule a game night" : "Schedule Live Trivia";
  const scheduleLink = onRequestSchedule ? (
    <button
      type="button"
      onClick={onRequestSchedule}
      className="inline !min-h-0 !border-0 bg-transparent p-0 font-bold underline"
    >
      {scheduleLinkLabel}
    </button>
  ) : (
    <a href={scheduleLinkHref} className="underline">
      {scheduleLinkLabel}
    </a>
  );

  // Sheet mode only: SlideSteps moves focus to the new step's heading.
  const headingFocus = animateSteps ? { "data-step-heading": "" } : {};

  const renderStep = (id: RewardWizardStep): ReactNode => (
    <>

      {id === "venue" ? (
        <div className="space-y-2">
          <p className={s.heading} {...headingFocus}>
            Which venue?
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {venues.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setVenueId(v.id);
                  goTo("definition", "forward");
                }}
                className={`${s.optionCard} ${venueId === v.id ? s.optionCardActive : ""}`}
              >
                <span className="font-bold">{v.name}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={onCancel} className={s.secondaryButton}>
            Cancel
          </button>
        </div>
      ) : null}

      {id === "definition" ? (
        <div className="space-y-3">
          <p className={s.heading} {...headingFocus}>
            {animateSteps ? "Which game is this prize for?" : "Create Prize"}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {offeredRewardDefinitions().map((def) => (
              <button
                key={def.id}
                type="button"
                onClick={() => void handlePickDefinition(def)}
                disabled={contextLoading || definitionContextsLoading}
                className={`${s.optionCard} ${definition?.id === def.id ? s.optionCardActive : ""} disabled:opacity-60`}
              >
                <span className="text-lg">{def.glyph}</span>
                <span className="min-w-0">
                  <span className="block font-black">{def.gameName}</span>
                </span>
              </button>
            ))}
          </div>
          {definitionContextsLoading || contextLoading ? (
            <p className={s.helpText}>Checking the venue&apos;s schedule…</p>
          ) : null}
          {contextError ? <div className={s.error}>{contextError}</div> : null}
          {/* Only after the partner picks a reward whose game isn't scheduled.
              The NFL and Squares messages have nowhere to send a link — there's
              nothing the partner can schedule to fix them. */}
          {notScheduledError ? (
            <div className={s.block}>
              {notScheduledError}
              {notScheduledHasNoLink ? null : <> {scheduleLink}.</>}
            </div>
          ) : null}
          <button type="button" onClick={onCancel} className={s.secondaryButton}>
            Cancel
          </button>
        </div>
      ) : null}

      {id === "games" && definition && context && isPickEmDefinition ? (
        <div className="space-y-4">
          <p className={s.heading} {...headingFocus}>
            Which games count?
          </p>
          <div className="space-y-2">
            {PICKEM_PRIZE_SPORTS.map((sport) => {
              const slug = sport.slug as PickEmPrizeSportSlug;
              const whole = pickemScopeDraft.sports.includes(slug);
              const someLeagues = sport.leagues.some((league) => pickemScopeDraft.leagues.includes(league.sportKey));
              const hasLeagues = sport.leagues.length > 1;
              const open = hasLeagues && (pickemOpenSports.includes(sport.slug) || (someLeagues && !whole));
              return (
                <div key={sport.slug} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={whole}
                      onClick={() => setPickemScopeDraft((prev) => togglePickEmScopeSport(prev, slug))}
                      className={`${s.chip} flex-1 text-left ${whole ? s.chipActive : ""}`}
                    >
                      {hasLeagues ? `All ${sport.label}` : sport.label}
                    </button>
                    {hasLeagues ? (
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() =>
                          setPickemOpenSports((prev) =>
                            prev.includes(sport.slug) ? prev.filter((s2) => s2 !== sport.slug) : [...prev, sport.slug],
                          )
                        }
                        className={s.secondaryButton}
                      >
                        {open ? "Hide leagues" : "Leagues"}
                      </button>
                    ) : null}
                  </div>
                  {open ? (
                    <div className="grid grid-cols-2 gap-2 pl-3">
                      {sport.leagues.map((league) => {
                        const on = isPickEmScopeLeagueOn(pickemScopeDraft, league.sportKey);
                        return (
                          <button
                            key={league.sportKey}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setPickemScopeDraft((prev) => togglePickEmScopeLeague(prev, league.sportKey))}
                            className={`${s.chip} ${on ? s.chipActive : ""}`}
                          >
                            {league.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <p className={s.helpText}>
            {pickemScope
              ? `Counts ${describePickEmPrizeScope(pickemScope)} picks. A whole sport includes leagues added later. NFL Pick 'Em has its own prize.`
              : "Choose a whole sport, or open it to choose single leagues. NFL Pick 'Em has its own prize."}
          </p>
          <WizardFooter
            variant="inline"
            tone={footerTone}
            onBack={() => goTo("definition", "back")}
            backLabel={definition.name}
            nextLabel="Next: When"
            nextDisabled={pickemScope === null}
            onNext={() => goTo("when", "forward")}
          />
        </div>
      ) : null}

      {id === "when" && definition && context && isPickEmDefinition ? (
        <div className="space-y-4">
          <p className={s.heading} {...headingFocus}>
            When does it run?
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PICKEM_WINDOW_KINDS.map((option) => (
              <button
                key={option.kind}
                type="button"
                aria-pressed={pickemWindowDraft.kind === option.kind}
                onClick={() => setPickemWindowDraft((prev) => ({ ...prev, kind: option.kind }))}
                className={`${s.optionCard} ${pickemWindowDraft.kind === option.kind ? s.optionCardActive : ""}`}
              >
                <span className="min-w-0">
                  <span className="block font-black">{option.label}</span>
                  <span className={`block ${s.helpText}`}>{option.help}</span>
                </span>
              </button>
            ))}
          </div>
          {pickemWindowDraft.kind === "day" ? (
            <div>
              <label className={s.label} htmlFor="pickem-prize-day">
                Which day?
              </label>
              <input
                id="pickem-prize-day"
                type="date"
                min={pickemToday || undefined}
                value={pickemWindowDraft.date}
                onChange={(e) => setPickemWindowDraft((prev) => ({ ...prev, date: e.target.value }))}
                className={s.input}
              />
            </div>
          ) : pickemWindowDraft.kind === "weekday" ? (
            <div>
              <p className={s.label}>Which day each week?</p>
              <div className="grid grid-cols-7 gap-1">
                {PICKEM_WEEKDAY_CHIPS.map((chip) => (
                  <button
                    key={chip.weekday}
                    type="button"
                    aria-pressed={pickemWindowDraft.weekday === chip.weekday}
                    onClick={() => setPickemWindowDraft((prev) => ({ ...prev, weekday: chip.weekday }))}
                    className={`${s.chip} !px-1 ${pickemWindowDraft.weekday === chip.weekday ? s.chipActive : ""}`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          ) : pickemWindowDraft.kind === "range" ? (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={s.label} htmlFor="pickem-prize-from">
                  First day
                </label>
                <input
                  id="pickem-prize-from"
                  type="date"
                  min={pickemToday || undefined}
                  value={pickemWindowDraft.from}
                  onChange={(e) => setPickemWindowDraft((prev) => ({ ...prev, from: e.target.value }))}
                  className={s.input}
                />
              </div>
              <div>
                <label className={s.label} htmlFor="pickem-prize-to">
                  Last day
                </label>
                <input
                  id="pickem-prize-to"
                  type="date"
                  min={pickemWindowDraft.from || pickemToday || undefined}
                  value={pickemWindowDraft.to}
                  onChange={(e) => setPickemWindowDraft((prev) => ({ ...prev, to: e.target.value }))}
                  className={s.input}
                />
              </div>
            </div>
          ) : null}
          {pickemWindow ? (
            <p className={s.helpText}>
              Runs {describePickEmPrizeWindow(pickemWindow)}, by your venue&apos;s clock. A pick counts on the day its game starts.
            </p>
          ) : pickemWindowDraft.kind !== null && !pickemWindowResult.ok ? (
            <div className={s.error}>{pickemWindowResult.message}</div>
          ) : null}
          {pickemPickWindowNotice ? (
            <p className={s.helpText} data-testid="pickem-pick-window-notice">
              {pickemPickWindowNotice}
            </p>
          ) : null}
          <WizardFooter
            variant="inline"
            tone={footerTone}
            onBack={() => goTo("games", "back")}
            backLabel="Games"
            nextLabel="Next: How to Win"
            nextDisabled={pickemWindow === null}
            onNext={() => goTo("terms", "forward")}
          />
        </div>
      ) : null}

      {id === "terms" && definition && context ? (
        <div className="space-y-4">
          {animateSteps ? (
            <p className={s.heading} {...headingFocus}>
              {definition.name}
            </p>
          ) : null}
          {/* 1. The question that decides everything below it. Squares has only one answer. */}
          {definition.supportsGameWinner && !isSquaresDefinition && !isPickEmDefinition && !isNightDefinition ? (
            <div>
              <p className={s.label}>How is this prize won?</p>
              <div className={rankedOffered ? "grid grid-cols-1 gap-2 sm:grid-cols-3" : "grid grid-cols-2 gap-2"}>
                <button
                  type="button"
                  onClick={() => setWinCondition("points_threshold")}
                  className={`${s.chip} ${!isGameWinner && !isRanked ? s.chipActive : ""}`}
                >
                  Points target
                </button>
                <button
                  type="button"
                  onClick={() => setWinCondition("game_winner")}
                  className={`${s.chip} ${isGameWinner ? s.chipActive : ""}`}
                >
                  {isNFLDefinition ? "Most picks right" : "Winner of the game"}
                </button>
                {rankedOffered ? (
                  <button
                    type="button"
                    onClick={() => setWinCondition("ranked_places")}
                    className={`${s.chip} ${isRanked ? s.chipActive : ""}`}
                  >
                    Top players this week (1st, 2nd, 3rd)
                  </button>
                ) : null}
              </div>
              <p className={`mt-1.5 ${s.helpText}`}>
                {isRanked
                  ? "Players' points from every game in the week add up. The top scorers each win a prize."
                  : isNFLDefinition
                  ? isGameWinner
                    ? "The guest with the most correct picks wins."
                    : "Guests win by getting a set number of picks right."
                  : isGameWinner
                    ? "Whoever wins the Live Trivia game gets this prize, whatever their score."
                    : "Anyone who reaches the points target gets this prize."}
              </p>
            </div>
          ) : null}

          {/* 2. Points target — only meaningful when that's how it's won. NFL
              renders its own copy of this below the week-scope picker (§3),
              matching the phase doc's win-condition → scope → target order. */}
          {isGameWinner || isRanked || isNFLDefinition || isSquaresDefinition || isPickEmDefinition || isNightDefinition ? null : (
            <div>
              <p className={s.label}>Points target</p>
              <div className="grid grid-cols-4 gap-2">
                {definition.thresholdOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setThreshold(opt);
                      setCustomThreshold("");
                    }}
                    className={`${s.chip} ${!customThreshold && threshold === opt ? s.chipActive : ""}`}
                  >
                    {opt.toLocaleString("en-US")}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={1}
                placeholder="Custom target"
                value={customThreshold}
                onChange={(e) => {
                  setCustomThreshold(e.target.value);
                  setThresholdError(null);
                }}
                className={`mt-2 ${s.input}`}
              />
              <p className={`mt-1.5 ${s.helpText}`}>{renderRewardRequirement(definition, effectiveThreshold)}</p>
              {thresholdError ? <div className={`mt-1.5 ${s.error}`}>{thresholdError}</div> : null}
            </div>
          )}

          {/* 3. The contract — the NFL week-scope picker, the game picker
              (Phase 5, flag-gated), or the period-based sentence the game
              picker replaces for game-winner rewards. */}
          {isPickEmDefinition ? (
            <div className="space-y-4">
              <div>
                <p className={s.label}>How is this prize won?</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {PICKEM_WIN_KINDS.map((option) => {
                    const blocked = option.kind === "most_right" && !pickemMostRightOffered;
                    const picked = pickemTermsDraft.winKind === option.kind;
                    return (
                      <button
                        key={option.kind}
                        type="button"
                        aria-pressed={picked}
                        disabled={blocked}
                        onClick={() => {
                          setPickemTermsDraft((prev) => ({ ...prev, winKind: option.kind }));
                          setWinCondition(option.kind === "most_right" ? "game_winner" : "points_threshold");
                          setActivePlace(0);
                        }}
                        className={`${s.optionCard} ${picked ? s.optionCardActive : ""} disabled:opacity-40`}
                      >
                        <span className="min-w-0">
                          <span className="block font-black">{option.label}</span>
                          <span className={`block ${s.helpText}`}>{option.help}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {!pickemMostRightOffered ? (
                  <p className={`mt-1.5 ${s.helpText}`}>{PICKEM_PRIZE_MOST_RIGHT_SCORES_MESSAGE}</p>
                ) : null}
              </div>

              {pickemTermsDraft.winKind === "most_right" ? (
                <div>
                  <label className={s.label} htmlFor="pickem-min-picks">
                    Picks needed to be ranked
                  </label>
                  <input
                    id="pickem-min-picks"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={pickemTermsDraft.minPicks}
                    onChange={(e) => setPickemTermsDraft((prev) => ({ ...prev, minPicks: e.target.value }))}
                    className={s.input}
                  />
                  <p className={`mt-1.5 ${s.helpText}`}>
                    Ties go to a guess of the total points in the last game.
                  </p>
                </div>
              ) : pickemTermsDraft.winKind === "target" ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={s.label} htmlFor="pickem-target">
                      Picks right to win
                    </label>
                    <input
                      id="pickem-target"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={pickemTermsDraft.target}
                      onChange={(e) => setPickemTermsDraft((prev) => ({ ...prev, target: e.target.value }))}
                      className={s.input}
                    />
                  </div>
                  <div>
                    <label className={s.label} htmlFor="pickem-quantity">
                      How many winners?
                    </label>
                    <input
                      id="pickem-quantity"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={pickemTermsDraft.quantity}
                      onChange={(e) => setPickemTermsDraft((prev) => ({ ...prev, quantity: e.target.value }))}
                      className={s.input}
                    />
                  </div>
                </div>
              ) : pickemTermsDraft.winKind === "tiers" ? (
                <div className="space-y-3">
                  <div>
                    <label className={s.label} htmlFor="pickem-pick-limit">
                      Picks each player gets (N)
                    </label>
                    <input
                      id="pickem-pick-limit"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={pickemTermsDraft.pickLimit}
                      onChange={(e) => setPickemTermsDraft((prev) => ({ ...prev, pickLimit: e.target.value }))}
                      className={s.input}
                    />
                  </div>
                  {pickemTermsDraft.tiers.map((tier, index) => (
                    <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                      <div>
                        <label className={s.label} htmlFor={`pickem-tier-${index}-correct`}>
                          {pickemTierLabel(index)}: picks right
                        </label>
                        <input
                          id={`pickem-tier-${index}-correct`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          value={tier.correct}
                          onChange={(e) =>
                            setPickemTermsDraft((prev) => ({
                              ...prev,
                              tiers: prev.tiers.map((t, i) => (i === index ? { ...t, correct: e.target.value } : t)),
                            }))
                          }
                          className={s.input}
                        />
                      </div>
                      <div>
                        <label className={s.label} htmlFor={`pickem-tier-${index}-quantity`}>
                          How many prizes
                        </label>
                        <input
                          id={`pickem-tier-${index}-quantity`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          value={tier.quantity}
                          onChange={(e) =>
                            setPickemTermsDraft((prev) => ({
                              ...prev,
                              tiers: prev.tiers.map((t, i) => (i === index ? { ...t, quantity: e.target.value } : t)),
                            }))
                          }
                          className={s.input}
                        />
                      </div>
                      {index > 0 ? (
                        <button
                          type="button"
                          aria-label={`Remove ${pickemTierLabel(index)}`}
                          onClick={() => {
                            setPickemTermsDraft((prev) => ({ ...prev, tiers: prev.tiers.filter((_, i) => i !== index) }));
                            setActivePlace(0);
                          }}
                          className={`${s.secondaryButton} pb-2.5`}
                        >
                          Remove
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>
                  ))}
                  {pickemTermsDraft.tiers.length < PICKEM_PRIZE_MAX_TIERS ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPickemTermsDraft((prev) => {
                          const next = nextPickEmTierDraft(prev);
                          return next ? { ...prev, tiers: [...prev.tiers, next] } : prev;
                        })
                      }
                      className={s.secondaryButton}
                    >
                      Add a tier
                    </button>
                  ) : null}
                  <p className={s.helpText}>A player wins only the highest tier they reach.</p>
                  {pickemScope && pickemWindow ? (
                    <div className={s.notice}>
                      {pickemPickLimitNotice(parseInt(pickemTermsDraft.pickLimit, 10), pickemScope, pickemWindow) ??
                        "Every player gets the same number of picks."}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {pickemTermsDraft.winKind && pickemTermsResult && !pickemTermsResult.ok ? (
                <div className={s.error}>{pickemTermsResult.message}</div>
              ) : null}
            </div>
          ) : isNightDefinition ? (
            <div className="space-y-4">
              <div>
                <p className={s.label}>Which game night?</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {gameSlots.map((slot) => (
                    <button
                      key={slotKey(slot)}
                      type="button"
                      aria-pressed={nightKey === slotKey(slot)}
                      onClick={() => setNightKey(slotKey(slot))}
                      className={`${s.chip} text-left ${nightKey === slotKey(slot) ? s.chipActive : ""}`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className={s.sentence}>
                  Everyone on the winning team gets this prize, up to{" "}
                  <select
                    aria-label="Most winners"
                    value={String(nightWinners)}
                    onChange={(e) => setNightWinners(parseInt(e.target.value, 10))}
                    className={s.inlineSelect}
                  >
                    {Array.from({ length: NIGHT_PRIZE_MAX_WINNERS }, (_, index) => index + 1).map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                  {"."}
                </p>
                <p className={`mt-1.5 ${s.helpText}`}>A tie can have two winning teams. {NIGHT_PRIZE_CONTENT_NOTE}</p>
              </div>
            </div>
          ) : isSquaresDefinition ? (
            <div>
              <p className={s.label}>Which moments pay a prize?</p>
              <div className="grid grid-cols-2 gap-2">
                {SQUARES_MOMENTS.map((moment) => {
                  const picked = squaresMoments.includes(moment);
                  return (
                    <button
                      key={moment}
                      type="button"
                      aria-pressed={picked}
                      onClick={() =>
                        setSquaresMoments((prev) =>
                          SQUARES_MOMENTS.filter((m) => (m === moment ? !picked : prev.includes(m))),
                        )
                      }
                      className={`${s.chip} ${picked ? s.chipActive : ""}`}
                    >
                      {SQUARES_MOMENT_LABELS[moment]}
                    </button>
                  );
                })}
              </div>
              <p className={`mt-1.5 ${s.helpText}`}>
                At each moment you pick, whoever holds your venue&apos;s winning square wins this prize. If nobody holds
                it, nobody wins that one.
                {squaresDrawLabel ? ` Set it up before the numbers are drawn, ${squaresDrawLabel}.` : ""}
              </p>
            </div>
          ) : isBracketDefinition ? (
            <div className="space-y-3">
              <div>
                <p className={s.label}>Which brackets pay a prize?</p>
                <div className="grid grid-cols-2 gap-2">
                  {BRACKET_PRIZE_KEYS.map((key) => {
                    const picked = bracketKeys.includes(key);
                    const locked = Boolean(bracketLocks.get(key));
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={picked}
                        disabled={locked}
                        onClick={() =>
                          setBracketKeys((prev) => BRACKET_PRIZE_KEYS.filter((k) => (k === key ? !picked : prev.includes(k))))
                        }
                        className={`${s.chip} ${picked ? s.chipActive : ""} disabled:opacity-40`}
                      >
                        {bracketPrizeKeyLabel(key)}
                        {locked ? " (locked)" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className={s.label}>How many places?</p>
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: MAX_RANKED_PLACES }, (_, index) => index + 1).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setPlaceCount(count)}
                      className={`${s.chip} ${placeCount === count ? s.chipActive : ""}`}
                    >
                      {count === 1 ? "1st only" : `Top ${count}`}
                    </button>
                  ))}
                </div>
                <p className={`mt-1.5 ${s.helpText}`}>
                  {placeCount === 1
                    ? "The top bracket at your venue wins."
                    : `The top ${placeCount} brackets at your venue each win a prize, one place each.`}{" "}
                  {bracketKeys.length > 1 ? "Each bracket you pick pays its own places. " : ""}
                  Winners are named after the championship game. Set it up before a bracket locks.
                </p>
              </div>
            </div>
          ) : isNFLDefinition ? (
            <div className="space-y-4">
              {nflSeason ? (
                <div>
                  <p className={s.label}>How long it runs</p>
                  <div className={`grid grid-cols-1 gap-2 ${selectableWeeks.length > 0 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                    <button
                      type="button"
                      onClick={() => setNflScopeKind("weekly")}
                      className={`${s.optionCard} ${nflScopeKind === "weekly" ? s.optionCardActive : ""}`}
                    >
                      <span className="min-w-0">
                        <span className="block font-black">Every week</span>
                        <span className={`block ${s.helpText}`}>
                          A new contest every NFL week. {nflSeason.weeksRemaining}{" "}
                          {nflSeason.weeksRemaining === 1 ? "week" : "weeks"} left this season.
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNflScopeKind("season")}
                      className={`${s.optionCard} ${nflScopeKind === "season" ? s.optionCardActive : ""}`}
                    >
                      <span className="min-w-0">
                        <span className="block font-black">Whole season</span>
                        <span className={`block ${s.helpText}`}>
                          One contest, decided at the end of the season. Runs Week {nflSeason.fromWeek}{" "}
                          through the end of the season.
                        </span>
                      </span>
                    </button>
                    {selectableWeeks.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setNflScopeKind("single_week")}
                        className={`${s.optionCard} ${isSingleWeek ? s.optionCardActive : ""}`}
                      >
                        <span className="min-w-0">
                          <span className="block font-black">Single week</span>
                          <span className={`block ${s.helpText}`}>One contest for the NFL week you choose.</span>
                        </span>
                      </button>
                    ) : null}
                  </div>
                  {isSingleWeek && selectedWeek ? (
                    <div className="mt-3">
                      <label className={s.label} htmlFor="nfl-single-week">
                        Which week?
                      </label>
                      <select
                        id="nfl-single-week"
                        value={String(selectedWeek.weekNumber)}
                        onChange={(e) => setNflWeekNumber(parseInt(e.target.value, 10))}
                        className={`${s.input}`}
                      >
                        {selectableWeeks.map((week) => (
                          <option key={week.weekNumber} value={week.weekNumber}>
                            {week.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {isGameWinner ? (
                <div>
                  <p className={s.label}>Winners</p>
                  <p className={s.sentence}>
                    1 winner{" "}
                    {nflScopeKind === "weekly"
                      ? "per week"
                      : nflScopeKind === "season"
                        ? "for the season"
                        : selectedWeek
                          ? `for Week ${selectedWeek.weekNumber}`
                          : "for that week"}
                    .
                  </p>
                </div>
              ) : (
                <>
                  <div>
                    <p className={s.label}>Points target</p>
                    <div className="grid grid-cols-4 gap-2">
                      {definition.thresholdOptions.map((opt) => {
                        const tooHigh = singleWeekGames !== null && opt > singleWeekGames;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={tooHigh}
                            onClick={() => {
                              setThreshold(opt);
                              setCustomThreshold("");
                            }}
                            className={`${s.chip} ${!customThreshold && threshold === opt ? s.chipActive : ""} disabled:opacity-40`}
                          >
                            {opt.toLocaleString("en-US")}
                          </button>
                        );
                      })}
                    </div>
                    {singleWeekGames !== null && selectedWeek ? (
                      <p className={`mt-1.5 ${s.helpText}`}>
                        Week {selectedWeek.weekNumber} has {singleWeekGames} {singleWeekGames === 1 ? "game" : "games"}, so
                        targets above {singleWeekGames} can&apos;t be reached.
                      </p>
                    ) : null}
                    <input
                      type="number"
                      min={1}
                      placeholder="Custom target"
                      value={customThreshold}
                      onChange={(e) => {
                        setCustomThreshold(e.target.value);
                        setThresholdError(null);
                      }}
                      className={`mt-2 ${s.input}`}
                    />
                    <p className={`mt-1.5 ${s.helpText}`}>
                      {renderRewardRequirement(definition, effectiveThreshold)}
                    </p>
                    {thresholdError ? <div className={`mt-1.5 ${s.error}`}>{thresholdError}</div> : null}
                  </div>
                  <div>
                    <p className={s.label}>How many winners?</p>
                    <select
                      aria-label="Number of winners"
                      value={String(quantity)}
                      onChange={(e) => setQuantity(parseInt(e.target.value, 10))}
                      className={s.inlineSelect}
                    >
                      {REWARD_QUANTITY_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {nflTermsResult && !nflTermsResult.ok ? (
                <div className={s.error}>{nflTermsResult.message}</div>
              ) : null}
            </div>
          ) : isRanked ? (
            <div className="space-y-3">
              <div>
                <p className={s.label}>How many places?</p>
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: MAX_RANKED_PLACES }, (_, index) => index + 1).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setPlaceCount(count)}
                      className={`${s.chip} ${placeCount === count ? s.chipActive : ""}`}
                    >
                      {count === 1 ? "1st only" : `Top ${count}`}
                    </button>
                  ))}
                </div>
                <p className={`mt-1.5 ${s.helpText}`}>
                  {rankedHasRepeatingGame
                    ? `Every week, points from all ${rankedNightsText} games add up. `
                    : "Points from every Live Trivia game in the same week add up, so a single game decides its week. "}
                  {placeCount === 1
                    ? "The top scorer wins."
                    : `The top ${placeCount} scorers each win a prize, one place each.`}{" "}
                  A tie goes to whoever reached their score first.
                </p>
              </div>
              <div className={s.notice}>
                <strong>Starts right away.</strong> Created mid-week, this week still counts, including nights already
                played, as long as this week&apos;s last game hasn&apos;t finished. If it has, it starts next week.
              </div>
            </div>
          ) : useGamePicker ? (
            <div>
              <p className={s.label}>Which games?</p>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={isAnyGameSelected}
                  onChange={toggleAnyGame}
                  className="h-4 w-4"
                />
                Offer this prize to the winner of any Live Trivia game
              </label>

              {recurringSlots.length === 0 && oneOffSlots.length === 0 ? (
                <div className={`mt-2 ${s.block}`}>
                  You don&apos;t have any Live Trivia games scheduled. {scheduleLink} to pick
                  games for this prize.
                </div>
              ) : null}

              {recurringSlots.length > 0 ? (
                <div className="mt-2 grid grid-cols-7 gap-1">
                  {REWARD_WEEKDAY_KEYS.map((day) => {
                    const daySlots = recurringSlots.filter((slot) => slot.weekday === day);
                    return (
                      <div key={day} className="space-y-1 text-center">
                        <p className={`${s.helpText} uppercase`}>{day}</p>
                        {daySlots.map((slot) => (
                          <button
                            key={slotKey(slot)}
                            type="button"
                            onClick={() => toggleGameSlot(slot)}
                            className={`${s.chip} block w-full ${selectedSlotKeys.has(slotKey(slot)) ? s.chipActive : ""}`}
                          >
                            {slot.timeLabel}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {oneOffSlots.length > 0 ? (
                <div className="mt-2 space-y-2">
                  <p className={s.helpText}>One-off game{oneOffSlots.length > 1 ? "s" : ""}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {oneOffSlots.map((slot) => (
                      <button
                        key={slotKey(slot)}
                        type="button"
                        onClick={() => toggleGameSlot(slot)}
                        className={`${s.chip} text-left ${selectedSlotKeys.has(slotKey(slot)) ? s.chipActive : ""}`}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {gameWinnerTerms.ok ? (
                <p className={`mt-2 ${s.helpText}`}>{describeGameWinnerSlots(selectedSlots)}</p>
              ) : (
                <div className={`mt-2 ${s.error}`}>{gameWinnerTerms.message}</div>
              )}
            </div>
          ) : (
            <div>
              <p className={s.label}>How many, how often?</p>
              {/* Explicit {" "} between the words and the controls: JSX strips the
                  whitespace around an expression that sits on its own line, so
                  without them the sentence reads "give out1of these prizes".
                  Points-target rewards use "make ... available" — a promotion the
                  partner is offering, not something being given away — while
                  game-winner keeps "give out" here (this branch only renders when
                  the game picker flag is off; see
                  docs/rewards-game-winner-picker-plan.md). */}
              <p className={s.sentence}>
                {isGameWinner ? "I want to give out" : "I want to make"}{" "}
                {lockedQuantity !== null ? (
                  <span className={s.inlineLocked}>{lockedQuantity}</span>
                ) : (
                  <select
                    aria-label="Number of prizes"
                    value={String(quantity)}
                    onChange={(e) => setQuantity(parseInt(e.target.value, 10))}
                    className={s.inlineSelect}
                  >
                    {REWARD_QUANTITY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                )}{" "}
                {isOneOffOnly || allowedPeriods.length === 0 ? (
                  <span>
                    {isGameWinner
                      ? "of these prizes at my next Live Trivia game."
                      : "of these prizes available at my next Live Trivia game."}
                  </span>
                ) : (
                  <>
                    {isGameWinner ? "of these prizes every" : "of these prizes available every"}{" "}
                    <select
                      aria-label="How often"
                      value={period ?? allowedPeriods[0]}
                      onChange={(e) => setPeriod(e.target.value as RewardPeriod)}
                      className={s.inlineSelect}
                    >
                      {allowedPeriods.map((option) => (
                        <option key={option} value={option}>
                          {REWARD_PERIOD_NOUN[option]}
                        </option>
                      ))}
                    </select>
                    {"."}
                  </>
                )}
              </p>

              {isOneOffOnly ? (
                <div className={`mt-2 ${s.block}`}>
                  You only have a single Live Trivia game scheduled. {scheduleLink} on a
                  repeating schedule to offer a recurring prize.
                </div>
              ) : allowedPeriods.length === 0 ? (
                // Recurring games, but no period holds a FIXED number of them (e.g. a
                // weekly schedule plus a monthly one). A game-winner reward's count is
                // locked to the game count, so there's nothing honest to offer here.
                <div className={`mt-2 ${s.block}`}>
                  Your Live Trivia schedule doesn&apos;t run the same number of games in any
                  fixed period, so a &quot;winner of the game&quot; prize can only be offered
                  at your next game. Use a points target instead to offer it on a repeating
                  schedule.
                </div>
              ) : null}

              {lockedQuantity !== null && !isOneOffOnly && period ? (
                <p className={`mt-1.5 ${s.helpText}`}>
                  Each Live Trivia game has one winner, so this is set by how many games you
                  run each {REWARD_PERIOD_NOUN[period]}.
                </p>
              ) : null}

              {/* Terms messages already say what to do ("Schedule more Live Trivia
                  games to offer more"), so only the ones that are actually about
                  scheduling get the link appended. */}
              {termsError ? (
                <div className={`mt-2 ${s.error}`}>
                  {termsError}
                  {termsError.includes("Schedule") ? <> {scheduleLink}.</> : null}
                </div>
              ) : null}
            </div>
          )}

          <WizardFooter
            variant="inline"
            tone={footerTone}
            onBack={() => goTo(isPickEmDefinition ? "when" : "definition", "back")}
            backLabel={isPickEmDefinition ? "When" : definition.name}
            nextLabel={offersMinPlayers ? "Next: Minimum Players" : "Next: Offer a Prize"}
            nextDisabled={
              isPickEmDefinition
                ? pickemTerms === null
                : isNightDefinition
                ? nightSlot === null
                : isSquaresDefinition
                ? squaresMoments.length === 0
                : isBracketDefinition
                ? bracketKeys.length === 0
                : isRanked
                ? false
                : isNFLDefinition
                  ? !(nflTermsResult?.ok ?? false)
                  : useGamePicker
                    ? !gameWinnerTerms.ok
                    : Boolean(termsError)
            }
            onNext={() => {
              if (!isGameWinner && !isRanked && !isSquaresDefinition && !isPickEmDefinition) {
                // The step is the definition's, not a fixed 10: Live Trivia
                // targets are points (step 10), NFL targets are correct picks
                // (step 1). Same rule the server re-checks in createReward.
                const custom = parseInt(customThreshold, 10);
                if (
                  customThreshold.trim() &&
                  Number.isFinite(custom) &&
                  !isValidRewardThreshold(custom, definition)
                ) {
                  setThresholdError(rewardThresholdStepMessage(definition));
                  return;
                }
              }
              setThresholdError(null);
              goTo(offersMinPlayers ? "players" : "prize", "forward");
            }}
          />
        </div>
      ) : null}

      {/* D1: nothing is pre-selected and Next stays off until the partner answers, so it can't be skipped. */}
      {id === "players" && definition && context ? (
        <div className="space-y-4">
          <p className={s.heading} {...headingFocus}>
            How many players must play?
          </p>
          <div>
            {minPlayersRequired ? null : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={minPlayersOn === false}
                  onClick={() => setMinPlayersOn(false)}
                  className={`${s.chip} ${minPlayersOn === false ? s.chipActive : ""}`}
                >
                  No minimum
                </button>
                <button
                  type="button"
                  aria-pressed={minPlayersOn === true}
                  onClick={() => setMinPlayersOn(true)}
                  className={`${s.chip} ${minPlayersOn === true ? s.chipActive : ""}`}
                >
                  Set a minimum
                </button>
              </div>
            )}
            {minPlayersRequired || minPlayersOn === true ? (
              <input
                type="number"
                inputMode="numeric"
                min={minPlayersRequired ? NIGHT_PRIZE_LEAST_MIN_PLAYERS : REWARD_MIN_PLAYERS_MIN}
                max={REWARD_MIN_PLAYERS_MAX}
                aria-label="Minimum players"
                value={minPlayersText}
                onChange={(e) => setMinPlayersText(e.target.value)}
                className={`${minPlayersRequired ? "" : "mt-2 "}${s.input}`}
              />
            ) : null}
            <p className={`mt-1.5 ${s.helpText}`}>
              {isPickEmDefinition
                ? "Name a winner only if at least this many players make picks in these games. With no minimum, even one player can win."
                : isBracketDefinition
                ? "Pay out only if at least this many players fill out that bracket at your venue. Below it, nobody wins that bracket."
                : isRanked
                ? "Pay out only if at least this many players answered a question that week. Below it, nobody wins and the week is recorded."
                : isNFLDefinition
                  ? `Name a winner only if at least this many players make picks that ${nflScopeKind === "season" ? "season" : "week"}. With no minimum, even one player can win.`
                  : isNightDefinition
                    ? "Pay out only if at least this many players answer that night."
                    : "Name a winner only if at least this many players answered a question in that game."}
            </p>
            {minPlayersError ? <div className={`mt-1.5 ${s.error}`}>{minPlayersError}</div> : null}
          </div>
          <WizardFooter
            variant="inline"
            tone={footerTone}
            onBack={() => goTo("terms", "back")}
            backLabel={definition.name}
            nextLabel="Next: Offer a Prize"
            nextDisabled={!minPlayersAnswered}
            onNext={() => goTo("prize", "forward")}
          />
        </div>
      ) : null}

      {id === "prize" && definition ? (
        <div className="space-y-4">
          <p className={s.heading} {...headingFocus}>
            Prize
          </p>

          {/* Weekly places: one prize per place; Pick 'Em "X out of N": one per tier. Every other
              reward has exactly one prize, no tabs. */}
          {isRanked || isPickEmTiers ? (
            <div className="space-y-2">
              <p className={s.helpText}>{isPickEmTiers ? "Choose a prize for each tier." : "Choose a prize for each place."}</p>
              <div
                role="tablist"
                aria-label={isPickEmTiers ? "Prize for each tier" : "Prize for each place"}
                className={`grid gap-2 ${prizeSlotCount === 1 ? "grid-cols-1" : prizeSlotCount === 2 ? "grid-cols-2" : "grid-cols-3"}`}
              >
                {Array.from({ length: prizeSlotCount }, (_, index) => (
                  <button
                    key={index}
                    type="button"
                    role="tab"
                    aria-selected={editIndex === index}
                    onClick={() => {
                      setActivePlace(index);
                      setPosValueError(null);
                    }}
                    className={`${s.chip} ${editIndex === index ? s.chipActive : ""}`}
                  >
                    {isPickEmTiers
                      ? `${pickemTermsDraft.tiers[index]?.correct ?? ""} right`
                      : `${placeOrdinal(index + 1)} place`}
                  </button>
                ))}
              </div>
              {editIndex > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    setDrafts((prev) => prev.map((draft, index) => (index === editIndex ? { ...prev[0] } : draft)))
                  }
                  className={s.secondaryButton}
                >
                  {isPickEmTiers ? "Same prize as tier 1" : "Same prize as 1st place"}
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            {(["menu_item", "gift_card"] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => patchDraft(editIndex, { choice })}
                className={`${s.chip} ${editDraft.choice === choice ? s.chipActive : ""}`}
              >
                {choice === "menu_item" ? "Menu Item" : "Gift Card"}
              </button>
            ))}
          </div>

          {editDraft.choice === "menu_item" ? (
            <div className="space-y-3">
              <div>
                <p className={s.label}>Item</p>
                <div className="grid grid-cols-3 gap-2">
                  {MENU_ITEM_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => patchDraft(editIndex, { menuItem: opt.value })}
                      className={`${s.chip} ${editDraft.menuItem === opt.value ? s.chipActive : ""}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {editDraft.menuItem === "other" ? (
                <div>
                  <label className={s.label}>Item name</label>
                  <input
                    type="text"
                    value={editDraft.menuItemName}
                    onChange={(e) => patchDraft(editIndex, { menuItemName: e.target.value })}
                    placeholder="e.g. Loaded Nachos"
                    maxLength={60}
                    className={s.input}
                  />
                </div>
              ) : null}
              {refusedHere ? (
                <p role="alert" className={s.error}>
                  {alcoholMessage}
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => patchDraft(editIndex, { discountKind: "percent" })}
                  className={`${s.chip} ${editDraft.discountKind === "percent" ? s.chipActive : ""}`}
                >
                  Percentage off
                </button>
                <button
                  type="button"
                  onClick={() => patchDraft(editIndex, { discountKind: "dollar" })}
                  className={`${s.chip} ${editDraft.discountKind === "dollar" ? s.chipActive : ""}`}
                >
                  Dollar amount off
                </button>
              </div>
              <div>
                <label className={s.label}>{editDraft.discountKind === "percent" ? "Percent off" : "Dollar amount off"}</label>
                <input
                  type="number"
                  min={0.01}
                  max={editDraft.discountKind === "percent" ? 100 : undefined}
                  step={editDraft.discountKind === "percent" ? 1 : 0.01}
                  value={editDraft.discountValue}
                  onChange={(e) => patchDraft(editIndex, { discountValue: e.target.value })}
                  className={s.input}
                />
              </div>
              {asksPosDelivery ? (
                <div role="radiogroup" aria-label={SCANNABLE_CHOICE_QUESTION} className="space-y-2">
                  <p className={s.label}>{SCANNABLE_CHOICE_QUESTION}</p>
                  {[
                    { value: false, ...SCANNABLE_CHOICE_DISCOUNT },
                    { value: true, ...SCANNABLE_CHOICE_GIFT_CARD },
                  ].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      role="radio"
                      aria-checked={editDraft.scannableGiftCard === option.value}
                      onClick={() => patchDraft(editIndex, { scannableGiftCard: option.value })}
                      className={`${s.chip} w-full text-left ${editDraft.scannableGiftCard === option.value ? s.chipActive : ""}`}
                    >
                      <span className="block font-bold">{option.label}</span>
                      <span className="block text-xs font-normal opacity-80">{option.help}</span>
                    </button>
                  ))}
                </div>
              ) : null}
              {asksPosValue ? (
                <div>
                  <label className={s.label} htmlFor="reward-pos-value">
                    Most it takes off at the register ($, optional)
                  </label>
                  <input
                    id="reward-pos-value"
                    type="text"
                    inputMode="decimal"
                    value={editDraft.posValue}
                    onChange={(e) => {
                      patchDraft(editIndex, { posValue: e.target.value });
                      setPosValueError(null);
                    }}
                    placeholder="e.g. 12"
                    className={s.input}
                  />
                  <p className={`mt-1 ${s.helpText}`}>
                    Leave blank for no limit. With a limit, your register never takes off more than this.
                  </p>
                  {posValueError ? <p className={`mt-2 ${s.error}`}>{posValueError}</p> : null}
                </div>
              ) : null}
            </div>
          ) : (
            <div>
              <label className={s.label} htmlFor="reward-gift-card-amount">
                Gift card amount ($)
              </label>
              <input
                id="reward-gift-card-amount"
                type="number"
                min={0.01}
                step="0.01"
                value={editDraft.giftCardAmount}
                onChange={(e) => patchDraft(editIndex, { giftCardAmount: e.target.value })}
                className={s.input}
              />
            </div>
          )}

          {refusedElsewhere !== null ? (
            <p role="alert" className={s.error}>
              {isPickEmTiers ? pickemTierLabel(refusedElsewhere) : `${placeOrdinal(refusedElsewhere + 1)} place`}: {alcoholMessage}
            </p>
          ) : null}
          <WizardFooter
            variant="inline"
            tone={footerTone}
            onBack={() => goTo(offersMinPlayers ? "players" : "terms", "back")}
            onNext={() => {
              if (firstInvalidPosPlace >= 0) {
                setActivePlace(firstInvalidPosPlace);
                setPosValueError(POS_VALUE_INVALID_MESSAGE);
                return;
              }
              goTo("confirm", "forward");
            }}
            nextLabel="Next: Confirm"
            nextDisabled={alcoholMessage !== null}
          />
        </div>
      ) : null}

      {id === "confirm" && definition ? (
        <div className="space-y-4">
          <p className={s.heading} {...headingFocus}>
            Confirm
          </p>

          <div>
            <div className={s.summaryRow}>
              <span>Game</span>
              <span className="font-bold">{definition.name}</span>
            </div>
            {isPickEmDefinition && pickemTerms ? (
              <>
                <div className={s.summaryRow}>
                  <span>Games</span>
                  <span className="text-right font-bold">{describePickEmPrizeScope(pickemTerms.scope)}</span>
                </div>
                <div className={s.summaryRow}>
                  <span>When</span>
                  <span className="text-right font-bold">
                    {pickemTerms.window.kind === "day"
                      ? formatPickEmPrizeDate(pickemTerms.window.date)
                      : describePickEmPrizeWindow(pickemTerms.window).replace(/^./, (first) => first.toUpperCase())}
                  </span>
                </div>
                <div className={s.summaryRow}>
                  <span>Won by</span>
                  <span className="text-right font-bold">
                    {pickemTerms.winKind === "most_right"
                      ? `Most picks right (at least ${pickemTerms.minPicks} picks)`
                      : pickemTerms.winKind === "target"
                        ? `Get ${pickemTerms.target} right`
                        : `Picks right out of ${pickemTerms.pickLimit}`}
                  </span>
                </div>
              </>
            ) : null}
            {isPickEmTiers && pickemTerms ? (
              (pickemTerms.tiers ?? []).map((tier, index) => (
                <div key={index} className={s.summaryRow}>
                  <span>
                    {tier.correct} right{tier.quantity > 1 ? ` (${tier.quantity} prizes)` : ""}
                  </span>
                  <span className="font-bold">{tierPrizeInputs[index] ? summarizePrize(tierPrizeInputs[index]) : ""}</span>
                </div>
              ))
            ) : isRanked ? (
              <>
                <div className={s.summaryRow}>
                  <span>Won by</span>
                  <span className="font-bold">
                    {isBracketDefinition
                      ? placeCount === 1
                        ? "Top bracket"
                        : `Top ${placeCount} brackets`
                      : placeCount === 1
                        ? "Top scorer each week"
                        : `Top ${placeCount} each week`}
                  </span>
                </div>
                {placePrizeInputs.map((input, index) => (
                  <div key={index} className={s.summaryRow}>
                    <span>{placeOrdinal(index + 1)} place</span>
                    <span className="font-bold">{summarizePrize(input)}</span>
                  </div>
                ))}
              </>
            ) : (
              <div className={s.summaryRow}>
                <span>Prize</span>
                <span className="font-bold">{summarizePrize(derivedPrizes[0].prize)}</span>
              </div>
            )}
            {!isRanked && !isPickEmTiers && derivedPrizes[0].posValueCents !== null ? (
              <div className={s.summaryRow}>
                <span>Most off at the register</span>
                <span className="font-bold">${(derivedPrizes[0].posValueCents / 100).toFixed(2)}</span>
              </div>
            ) : null}
            {isBracketDefinition ? (
              <div className={s.summaryRow}>
                <span>Pays for</span>
                <span className="font-bold">{bracketKeys.map(bracketPrizeKeyLabel).join(", ")}</span>
              </div>
            ) : null}
            {nightSlot ? (
              <>
                <div className={s.summaryRow}>
                  <span>Game night</span>
                  <span className="font-bold">{nightSlot.label}</span>
                </div>
                <div className={s.summaryRow}>
                  <span>Most winners</span>
                  <span className="font-bold">{nightWinners}</span>
                </div>
              </>
            ) : null}
            {isSquaresDefinition ? (
              <div className={s.summaryRow}>
                <span>Pays at</span>
                <span className="font-bold">{squaresMoments.map((moment) => SQUARES_MOMENT_LABELS[moment]).join(", ")}</span>
              </div>
            ) : null}
            {offersMinPlayers ? (
              <div className={s.summaryRow}>
                <span>Minimum players</span>
                <span className="font-bold">{minPlayers !== null ? `At least ${minPlayers}` : "None"}</span>
              </div>
            ) : null}
          </div>

          {/* The guest-facing wording, composed by the same function the venue page uses. */}
          {guestPreview ? (
            <div className={`space-y-1.5 ${s.notice}`}>
              <p className="font-black uppercase tracking-wide">What guests will see</p>
              <p className="text-sm font-black">{guestPreview.summary}</p>
              {guestPreview.when ? <p>{guestPreview.when}</p> : null}
              {guestPreview.fineprint ? <p className="opacity-80">{guestPreview.fineprint}</p> : null}
            </div>
          ) : null}

          {/* The terms the partner just agreed to, restated verbatim. */}
          <p className={s.sentence}>
            {isPickEmDefinition
              ? pickemTerms
                ? describePickEmPrizeTermsForPartner(pickemTerms)
                : null
              : nightSlot
              ? describeNightPrizeTerms({
                  night: nightSlot.recurring ? REWARD_WEEKDAY_LABEL[nightSlot.weekday] : nightSlot.dateLabel,
                  recurring: nightSlot.recurring,
                  maxWinners: nightWinners,
                  minPlayers,
                })
              : isSquaresDefinition
              ? describeSquaresPrizeTerms(squaresMoments, squaresMoments.length)
              : isBracketDefinition
              ? describeBracketPrizeTerms(bracketKeys, placePrizes, minPlayers)
              : isRanked
              ? describeRankedTerms(placePrizes, minPlayers)
              : isNFLDefinition
              ? describeNFLWeekScope(nflScope, winCondition, {
                  quantity,
                  threshold: effectiveThreshold,
                  minPlayers: sentMinPlayers,
                })
              : useGamePicker && gameWinnerTerms.ok
                ? describeGameWinnerSlots(selectedSlots)
                : renderTermsSentence(effectiveQuantity, period, winCondition)}
          </p>

          {confirmExtra}

          {submitError ? <div className={s.error}>{submitError}</div> : null}

          <WizardFooter
            variant="inline"
            tone={footerTone}
            onBack={() => goTo("prize", "back")}
            onNext={() => void handleSubmit()}
            nextLabel="Create Prize"
            nextBusyLabel="Creating…"
            nextBusy={submitting}
            nextHideChevron
          />
        </div>
      ) : null}
    </>
  );

  return (
    <div className={animateSteps ? "" : s.card}>
      {animateSteps ? (
        <SlideSteps steps={REWARD_WIZARD_STEPS} current={step} renderStep={renderStep} />
      ) : (
        renderStep(step)
      )}
    </div>
  );
}
