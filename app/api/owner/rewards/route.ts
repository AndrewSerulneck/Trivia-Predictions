import { AlcoholPrizeError } from "@/lib/alcoholRules";
import { NextResponse } from "next/server";
import { announceAfterResponse, announceNewPrize } from "@/lib/push/venueNews";
import { requireOwnerAuth } from "@/lib/requireOwnerAuth";
import {
  REWARD_GAME_WINNER_UNSUPPORTED_MESSAGE,
  REWARD_INVALID_PRIZE_MESSAGE,
  REWARD_INVALID_QUANTITY_MESSAGE,
  REWARD_INVALID_THRESHOLD_MESSAGE,
  REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE,
  REWARD_REQUIRES_SCHEDULED_GAME_MESSAGE,
  REWARD_SQUARES_UNAVAILABLE_MESSAGE,
  REWARD_BRACKET_UNAVAILABLE_MESSAGE,
  REWARD_BRACKET_LOCKED_MESSAGE,
  REWARD_NIGHT_UNAVAILABLE_MESSAGE,
  REWARD_SNATCHPHRASE_UNAVAILABLE_MESSAGE,
  REWARD_UNKNOWN_DEFINITION_MESSAGE,
  REWARD_UNSUPPORTED_CADENCE_MESSAGE,
  RewardConflictError,
  RewardTermsError,
  createReward,
  type RewardPrizeInput,
} from "@/lib/rewards";
import type { NFLRewardWeekScope } from "@/lib/nflPickEmRewardWeeks";
import type {
  CampaignRecurringType,
  ChallengeGameWinnerSlot,
  ChallengeWinCondition,
} from "@/types";

/** POST /api/owner/rewards — create a Reward for a venue the owner controls. */
export async function POST(request: Request) {
  let auth;
  try {
    auth = await requireOwnerAuth(request);
  } catch (response) {
    return response as Response;
  }

  const body = (await request.json().catch(() => ({}))) as {
    venueId?: string;
    definitionId?: string;
    cadence?: CampaignRecurringType;
    winCondition?: ChallengeWinCondition;
    threshold?: number;
    winnerQuota?: number;
    /**
     * Game-winner rewards: the games the partner picked. When present it
     * overrides `cadence`/`winnerQuota` — createReward derives both from the
     * selection after re-validating it against the venue's real schedule.
     */
    gameWinnerSlots?: ChallengeGameWinnerSlot[] | null;
    /**
     * NFL Pick 'Em rewards: "every week" vs "the rest of the season". Only the
     * kind is honored — createReward re-derives the season and starting week from
     * nfl_pickem_weeks so a stale or hand-edited body can't backdate the reward.
     */
    nflWeekScope?: NFLRewardWeekScope | null;
    prize?: RewardPrizeInput;
    /** Weekly places ("ranked_places"): one prize per place, 1st first (1-3). */
    placePrizes?: RewardPrizeInput[] | null;
    /** Optional "at least N players took part" (2-100) on game-winner / weekly places rewards. */
    minPlayers?: number | null;
    /** Super Bowl Squares prizes: the moments that pay (q1 / half / q3 / final). */
    squaresMoments?: unknown;
    /** March Madness prizes: the brackets that pay (men_main / women_main / men_second / women_second). */
    bracketKeys?: unknown;
    /** Pick 'Em Prizes: which games, when, and the numbers for how it's won (lib/pickemPrizes.ts). */
    pickemScope?: unknown;
    pickemWindow?: unknown;
    pickemPickLimit?: number | null;
    pickemTiers?: Array<{ correct: number; quantity: number; prize: RewardPrizeInput }> | null;
    pickemMinPicks?: number | null;
  };

  const venueId = String(body.venueId ?? "").trim();
  if (!venueId) return NextResponse.json({ ok: false, error: "venueId is required." }, { status: 400 });

  // Venue ownership is enforced before anything touches the engine.
  if (!auth.venueIds.includes(venueId)) {
    return NextResponse.json(
      { ok: false, error: "You do not have access to this venue." },
      { status: 403 },
    );
  }

  try {
    const reward = await createReward({
      venueId,
      definitionId: String(body.definitionId ?? "").trim(),
      cadence: body.cadence ?? "none",
      winCondition: body.winCondition ?? "points_threshold",
      threshold: Number(body.threshold),
      winnerQuota: Number(body.winnerQuota),
      gameWinnerSlots: Array.isArray(body.gameWinnerSlots) ? body.gameWinnerSlots : undefined,
      nflWeekScope: body.nflWeekScope ?? null,
      prize: body.prize as RewardPrizeInput,
      placePrizes: Array.isArray(body.placePrizes) ? body.placePrizes : null,
      minPlayers: body.minPlayers ?? null,
      squaresMoments: Array.isArray(body.squaresMoments) ? body.squaresMoments : null,
      bracketKeys: Array.isArray(body.bracketKeys) ? body.bracketKeys : null,
      pickemScope: body.pickemScope ?? null,
      pickemWindow: body.pickemWindow ?? null,
      pickemPickLimit: body.pickemPickLimit ?? null,
      pickemTiers: Array.isArray(body.pickemTiers) ? body.pickemTiers : null,
      pickemMinPicks: body.pickemMinPicks ?? null,
      createdByOwnerId: auth.ownerId,
    });
    // "News from your bars" (Phase 5.4): one push to this bar's players, after the reply is sent.
    announceAfterResponse(() => announceNewPrize(venueId, reward));
    return NextResponse.json({ ok: true, reward });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create prize.";
    // A terms violation is always the partner's input, never a server fault.
    if (error instanceof RewardTermsError || error instanceof AlcoholPrizeError) {
      return NextResponse.json({ ok: false, error: message }, { status: 400 });
    }
    // A clash with one of the venue's other prizes (Pick 'Em overlap rule): the message names it.
    if (error instanceof RewardConflictError) {
      return NextResponse.json({ ok: false, error: message }, { status: 409 });
    }
    // The NFL season not being loaded (or Squares numbers already drawn) is a state conflict,
    // not bad input — there is nothing the partner could have sent that would have worked.
    if (message === REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE ||
      message === REWARD_SQUARES_UNAVAILABLE_MESSAGE ||
      message === REWARD_BRACKET_UNAVAILABLE_MESSAGE ||
      message === REWARD_BRACKET_LOCKED_MESSAGE ||
      message === REWARD_SNATCHPHRASE_UNAVAILABLE_MESSAGE ||
      message === REWARD_NIGHT_UNAVAILABLE_MESSAGE) {
      return NextResponse.json({ ok: false, error: message }, { status: 409 });
    }
    const status =
      message === REWARD_UNKNOWN_DEFINITION_MESSAGE ||
      message === REWARD_UNSUPPORTED_CADENCE_MESSAGE ||
      message === REWARD_INVALID_THRESHOLD_MESSAGE ||
      message === REWARD_INVALID_QUANTITY_MESSAGE ||
      message === REWARD_INVALID_PRIZE_MESSAGE ||
      message === REWARD_REQUIRES_SCHEDULED_GAME_MESSAGE ||
      message === REWARD_GAME_WINNER_UNSUPPORTED_MESSAGE
        ? 400
        : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
