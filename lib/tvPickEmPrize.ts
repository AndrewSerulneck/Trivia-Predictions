import "server-only";

// The prize on the venue TV's Pick 'Em screen (docs/tv-pickem-channel-plan.md P7): a real prize that counts the games on
// screen, in words, with how to win it. Pure: the reads are in lib/tvPickEmReads.ts.
//
// Never a prize nobody can still win. A prize is left out when:
//   - every prize of the game's own week or period is won (the same cycle keys its award step writes);
//   - it was created after its contest began, so the award step won't pay this one;
//   - no game it counts is still to finish.

import type { listActivePickEmGamePrizes, PrizeCycleWin } from "@/lib/challengeCampaigns";
import { formatZonedDate } from "@/lib/categoryBlitzScheduleTime";
import { nflWinnerCycleStart } from "@/lib/nflPickEmWinnerRewards";
import type { NFLWeek } from "@/lib/nflPickEm";
import { pickemPrizeTvText } from "@/lib/pickemPrizeLine";
import {
  describePickEmPrizePeriodPhrase,
  pickemPrizeCycleStart,
  pickemPrizePeriodForDate,
  pickemPrizeWinKind,
  pickemScopeCovers,
  type PickEmPrizePeriod,
} from "@/lib/pickemPrizes";
import { NFL_SPORT_KEY, pickEmSportOfLeague } from "@/lib/pickemSports";
import { discountLabel, formatPrizeDollars, menuItemLabel } from "@/lib/prizeCardFace";
import { nflWeekOfKickoff } from "@/lib/tvPickEmPickable";
import type { TvSportsGameInput } from "@/lib/tvSportsRelevance";
import type { ChallengeCampaign } from "@/types";

export type TvPrizeCampaign = Awaited<ReturnType<typeof listActivePickEmGamePrizes>>[number];

/** A prize a player can still win, and the games on the TV that count for it. */
export type TvOpenPrize = { headline: string; how: string; gameKeys: Set<string> };

type PrizeFace = Pick<
  ChallengeCampaign,
  "prizeKind" | "prizeMenuItem" | "prizeMenuItemName" | "prizeDiscountKind" | "prizeDiscountValue" | "prizeGiftCertificateAmount"
>;

/** The prize's headline, as its gift card says it ("Free Appetizer", "$25 Gift Card"); null without a prize. */
export const tvPrizeHeadlineOf = (prize: PrizeFace): string | null => {
  if (prize.prizeKind === "gift_card") {
    const dollars = Number(prize.prizeGiftCertificateAmount);
    return Number.isFinite(dollars) && dollars > 0 ? `${formatPrizeDollars(dollars)} Gift Card` : "Gift Card";
  }
  if (prize.prizeKind !== "menu_item") return null;
  const face = {
    prizeMenuItem: prize.prizeMenuItem ?? null,
    prizeMenuItemName: prize.prizeMenuItemName ?? null,
    prizeDiscountKind: prize.prizeDiscountKind ?? null,
    prizeDiscountValue: prize.prizeDiscountValue ?? null,
  };
  const item = menuItemLabel(face);
  const discount = discountLabel(face);
  return discount ? `${discount} ${item}` : item;
};

type Context = {
  wins: readonly PrizeCycleWin[];
  /** Shown games that aren't over: the ones still to start first, so a week or day just opened beats last night's. */
  games: ReadonlyArray<{ key: string; sportKey: string; startMs: number; isPostseason: boolean | null }>;
  nflWeeks: readonly NFLWeek[] | null;
  timeZone: string;
  nowMs: number;
};

const winsOf = (campaign: TvPrizeCampaign, wins: readonly PrizeCycleWin[], key?: Date | null): number =>
  wins.filter(
    (win) => win.challengeId === campaign.id && (!key || Date.parse(win.cycleStart) === key.getTime()),
  ).length;

/** An NFL Pick 'Em prize: its week scope, and the week the games on screen belong to (one: the open week). */
const openNflPrize = (campaign: TvPrizeCampaign, context: Context): TvOpenPrize | null => {
  const scope = campaign.nflWeekScope;
  const mostRight = campaign.winCondition === "game_winner";
  if (!scope || !context.nflWeeks || (!mostRight && campaign.winCondition !== "points_threshold")) return null;
  const createdMs = Date.parse(campaign.createdAt);
  if (!Number.isFinite(createdMs)) return null;
  const weeks = context.nflWeeks;
  const inScope = (week: NFLWeek): boolean =>
    week.season === scope.season &&
    (scope.kind === "weekly" ||
      (scope.kind === "single_week" ? week.weekNumber === scope.week : week.weekNumber >= scope.fromWeek));

  let week: NFLWeek | null = null;
  const gameKeys = new Set<string>();
  for (const game of context.games) {
    if (game.sportKey !== NFL_SPORT_KEY || game.isPostseason === true) continue;
    const gameWeek = nflWeekOfKickoff(weeks, game.startMs);
    if (!gameWeek || !inScope(gameWeek) || (week && week.id !== gameWeek.id)) continue;
    // "Get N right" counts games that start after the prize was made (the accrual step's rule).
    if (!mostRight && game.startMs < createdMs) continue;
    week = gameWeek;
    gameKeys.add(game.key);
  }
  if (!week) return null;
  const shownWeek = week;

  // "Most picks right" is paid only when the prize existed before the deciding week's first kickoff. For a season prize
  // that is the last week, which this is when no later one is stored (the near weeks reach past the next one).
  const decidedNow =
    scope.kind !== "season" || !weeks.some((other) => other.season === shownWeek.season && other.weekNumber > shownWeek.weekNumber);
  const firstKickoffMs = Date.parse(shownWeek.thursdayKickoff ?? "");
  if (mostRight && decidedNow && !(createdMs <= firstKickoffMs)) return null;

  // A one-off prize has one contest, whatever key it was paid under; a weekly one is counted for this week only.
  const key = scope.kind === "weekly" ? nflWinnerCycleStart(campaign, shownWeek, context.timeZone) : null;
  if (winsOf(campaign, context.wins, key) >= (mostRight ? 1 : Math.max(1, campaign.winnerQuota))) return null;

  const headline = tvPrizeHeadlineOf(campaign);
  if (!headline) return null;
  return {
    headline,
    how: pickemPrizeTvText({
      kind: mostRight ? "most_right" : "target",
      when: scope.kind === "weekly" ? "this week" : scope.kind === "single_week" ? `in Week ${scope.week}` : "this season",
      target: mostRight ? null : campaign.pointsRequiredToWin,
      minPicks: null,
      limit: null,
      tierCorrects: [],
    }),
    gameKeys,
  };
};

/** A Pick 'Em Prize: its scope and window, and the next period of it the games on screen fall in. */
const openPickEmPrize = (campaign: TvPrizeCampaign, context: Context): TvOpenPrize | null => {
  const terms = campaign.pickemTerms;
  const createdMs = Date.parse(campaign.createdAt);
  // A prize for more than one bar is never paid (lib/pickemPrizeAwards.ts).
  if (!terms || !Number.isFinite(createdMs) || campaign.venueIds.length !== 1) return null;

  let period: PickEmPrizePeriod | null = null;
  const gameKeys = new Set<string>();
  for (const game of context.games) {
    const sportSlug = pickEmSportOfLeague(game.sportKey)?.slug;
    if (!sportSlug || !pickemScopeCovers(terms.pickemScope, { sportSlug, sportKey: game.sportKey })) continue;
    const found = pickemPrizePeriodForDate(terms.pickemWindow, formatZonedDate(game.startMs, context.timeZone), context.timeZone);
    if (!found || found.endMsExclusive <= createdMs || (period && period.startMs !== found.startMs)) continue;
    period = found;
    gameKeys.add(game.key);
  }
  if (!period) return null;
  const shown = period;

  const kind = pickemPrizeWinKind({ winCondition: campaign.winCondition, pickemTiers: terms.pickemTiers });
  const wonAt = (tier: number): number => winsOf(campaign, context.wins, pickemPrizeCycleStart(shown, tier));
  const when = describePickEmPrizePeriodPhrase(terms.pickemWindow, shown, formatZonedDate(context.nowMs, context.timeZone));
  const task = { kind, when, target: null, minPicks: null, limit: null, tierCorrects: [] };

  if (kind === "tiers") {
    // The best tier with a prize left, and what that one takes: the headline and the task always match.
    const tier = [...(terms.pickemTiers ?? [])]
      .sort((a, b) => b.place - a.place)
      .find((entry) => wonAt(entry.place) < entry.quantity);
    const headline = tier ? tvPrizeHeadlineOf(tier) : null;
    return tier && headline
      ? { headline, how: pickemPrizeTvText({ ...task, limit: terms.pickemPickLimit, tierCorrects: [tier.correct] }), gameKeys }
      : null;
  }
  const headline = tvPrizeHeadlineOf(campaign);
  if (!headline || wonAt(0) >= (kind === "most_right" ? 1 : Math.max(1, campaign.winnerQuota))) return null;
  return {
    headline,
    how: pickemPrizeTvText({
      ...task,
      target: kind === "target" ? campaign.pointsRequiredToWin : null,
      minPicks: kind === "most_right" ? terms.pickemMinPicks : null,
    }),
    gameKeys,
  };
};

/** The prizes a player can still win on these games, in the partner's order. */
export const openTvPrizes = (params: {
  campaigns: readonly TvPrizeCampaign[];
  wins: readonly PrizeCycleWin[];
  games: readonly TvSportsGameInput[];
  nflWeeks: readonly NFLWeek[] | null;
  timeZone: string;
  nowMs: number;
}): TvOpenPrize[] => {
  const context: Context = {
    ...params,
    games: params.games.flatMap((game) => {
      const startMs = Date.parse(game.startsAt);
      return game.isFinal || game.feedState === "final" || !Number.isFinite(startMs)
        ? []
        : [{ key: game.key, sportKey: game.sportKey, startMs, isPostseason: game.isPostseason }];
    }).sort((a, b) => Number(a.startMs <= params.nowMs) - Number(b.startMs <= params.nowMs) || a.startMs - b.startMs),
  };
  return params.campaigns.flatMap((campaign) => {
    const prize =
      campaign.rewardDefinitionId === "nfl_pickem_challenge" ? openNflPrize(campaign, context) : openPickEmPrize(campaign, context);
    return prize && prize.gameKeys.size > 0 ? [prize] : [];
  });
};

/** The prize for the games on the board: one that counts a game to pick first, else one that counts any of them. */
export const tvPrizeForBoard = (
  prizes: readonly TvOpenPrize[],
  board: ReadonlyArray<{ key: string; pickable?: boolean }>,
): TvOpenPrize | null =>
  prizes.find((prize) => board.some((game) => game.pickable && prize.gameKeys.has(game.key))) ??
  prizes.find((prize) => board.some((game) => prize.gameKeys.has(game.key))) ??
  null;
