import "server-only";

// The prize on the venue TV's Pick 'Em screen (docs/tv-pickem-channel-plan.md P7): a real prize that counts the games on
// screen, in words, with how to win it. Pure: the reads are in lib/tvPickEmReads.ts.
//
// Never a prize nobody can still win. A prize is left out when:
//   - every prize of the game's own week or period is won (the same cycle keys its award step writes);
//   - it was created after its contest began, so the award step won't pay this one;
//   - no game it counts is still to finish;
//   - no player can still get there: their right picks, their picks still undecided and the open games they haven't
//     picked don't add up to it. Judged only when every game left is known (the NFL's open week; another sport's period
//     that ends tonight), and by the award step's own rules for which picks count. Otherwise it is taken as winnable.

import {
  computeCycleStart,
  isCampaignEligibleForAccrual,
  type listActivePickEmGamePrizes,
  type PrizeCycleWin,
} from "@/lib/challengeCampaigns";
import { formatZonedDate } from "@/lib/categoryBlitzScheduleTime";
import { nflWinnerCycleStart } from "@/lib/nflPickEmWinnerRewards";
import { NFL_PICKEM_SPORT_SLUG, nflWeekSpanMs, type NFLWeek } from "@/lib/nflPickEm";
import { nflSingleWeekAccrualWindow } from "@/lib/nflPickEmRewardAccrual";
import { selectableUntilMs } from "@/lib/nflPickEmRewardWeeks";
import { pickemPrizeTvText } from "@/lib/pickemPrizeLine";
import { picksForPickEmPrizePeriod, pickemPrizeTierStandings, type PickEmPrizePick } from "@/lib/pickemPrizeStandings";
import {
  describePickEmPrizePeriodPhrase,
  pickemPrizeCycleStart,
  pickemPrizePeriodForDate,
  pickemPrizeWinKind,
  pickemScopeCovers,
  pickemScopeLeagueKeys,
  type PickEmPrizePeriod,
} from "@/lib/pickemPrizes";
import { NFL_SPORT_KEY, pickEmSportOfLeague } from "@/lib/pickemSports";
import { discountLabel, formatPrizeDollars, menuItemLabel } from "@/lib/prizeCardFace";
import { nflWeekOfKickoff } from "@/lib/tvPickEmPickable";
import type { TvSportsGameInput } from "@/lib/tvSportsRelevance";
import type { ChallengeCampaign } from "@/types";

export type TvPrizeCampaign = Awaited<ReturnType<typeof listActivePickEmGamePrizes>>[number];

type PrizeWords = { headline: string; how: string };

/** A prize a player can still win, and the games on the TV that count for it. */
export type TvOpenPrize = PrizeWords & { gameKeys: Set<string> };

/** One of the bar's picks as the award step reads it, with the key of its game on the TV. */
export type TvPrizePick = PickEmPrizePick & { gameKey: string | null };

/** Game starts, from `fromMs` up to (not including) `toMs`. */
export type TvPrizePicksSpan = { fromMs: number; toMs: number };

/** A prize with one still to win. `span` = the picks that say whether anyone can; null = no need to ask. */
export type TvPrizeCandidate = {
  gameKeys: Set<string>;
  span: TvPrizePicksSpan | null;
  wordsFor: (picks: readonly TvPrizePick[]) => PrizeWords | null;
};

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
  games: ReadonlyArray<{
    key: string;
    sportKey: string;
    startMs: number;
    isPostseason: boolean | null;
    /** Not started, and its pick window hasn't shut: a player may still pick it. */
    open: boolean;
  }>;
  nflWeeks: readonly NFLWeek[] | null;
  timeZone: string;
  /** The venue's next local midnight: the TV has every game before it. */
  todayEndMs: number;
  nowMs: number;
};

/** A player's picks that count, and how many more open games they can still pick. */
type PlayerChance = { correct: number; pending: number; counted: number; more: number };

const mostRightPossible = (player: PlayerChance): number => player.correct + player.pending + player.more;

/** What a prize offers, best first, and whether a player can still win it (`players` = how many have a pick). */
type PrizeOffer = PrizeWords & { canWin: (player: PlayerChance, players: number) => boolean };

/** A prize whose games left aren't all known: taken as winnable. */
const unjudged = (gameKeys: Set<string>, words: PrizeWords): TvPrizeCandidate => ({
  gameKeys,
  span: null,
  wordsFor: () => words,
});

/** The best offer someone can still win. No picks are needed when a player with none can still win the best one. */
const judged = (params: {
  gameKeys: Set<string>;
  offers: readonly PrizeOffer[];
  /** The open games that count for the prize. */
  openKeys: ReadonlySet<string>;
  /** Picks each player gets ("X out of N"); null = no limit. */
  limit: number | null;
  span: TvPrizePicksSpan;
  counting: (picks: readonly TvPrizePick[]) => TvPrizePick[];
}): TvPrizeCandidate => {
  const { gameKeys, offers, openKeys } = params;
  const limit = params.limit ?? Number.POSITIVE_INFINITY;
  const newcomer: PlayerChance = { correct: 0, pending: 0, counted: 0, more: Math.min(limit, openKeys.size) };
  if (offers[0]?.canWin(newcomer, 0)) return unjudged(gameKeys, offers[0]);
  return {
    gameKeys,
    span: params.span,
    wordsFor: (picks) => {
      const counted = params.counting(picks);
      const openPicked = new Map<string, number>();
      for (const pick of counted) {
        if (pick.gameKey && openKeys.has(pick.gameKey)) openPicked.set(pick.userId, (openPicked.get(pick.userId) ?? 0) + 1);
      }
      const standings = pickemPrizeTierStandings(counted, limit);
      const players: PlayerChance[] = standings.map((player) => ({
        ...player,
        more: Math.max(0, Math.min(limit - player.counted, openKeys.size - (openPicked.get(player.userId) ?? 0))),
      }));
      return offers.find((offer) => [newcomer, ...players].some((player) => offer.canWin(player, players.length))) ?? null;
    },
  };
};

/** "Get N right". A player who has N has the prize already, or gets it within the minute: they can't win it again. */
const targetCanBeReached =
  (target: number) =>
  (player: PlayerChance): boolean =>
    player.correct < target && mostRightPossible(player) >= target;

/** "Most picks right": enough picks, at least one of them right, and the partner's minimum players. */
const mostRightCanBeWon =
  (rules: { minPicks: number | null; minPlayers: number | null | undefined; openGames: number }) =>
  (player: PlayerChance, players: number): boolean =>
    player.counted + player.more >= Math.max(1, rules.minPicks ?? 1) &&
    mostRightPossible(player) >= 1 &&
    (rules.openGames > 0 || players >= (rules.minPlayers ?? 0));

const winsOf = (campaign: TvPrizeCampaign, wins: readonly PrizeCycleWin[], key?: Date | null): number =>
  wins.filter(
    (win) => win.challengeId === campaign.id && (!key || Date.parse(win.cycleStart) === key.getTime()),
  ).length;

/** Does the accrual step (lib/nflPickEmRewardAccrual.ts) count a pick on a game starting then toward this week's prize? */
const nflTargetCounts = (campaign: TvPrizeCampaign, cycleKey: Date | null, timeZone: string) => {
  const createdMs = Date.parse(campaign.createdAt);
  const window = nflSingleWeekAccrualWindow(campaign);
  // Games share kickoffs, and the calendar math is slow.
  const known = new Map<number, boolean>();
  return (startMs: number): boolean => {
    const found = known.get(startMs);
    if (found !== undefined) return found;
    const startsAt = new Date(startMs);
    const counts =
      startMs >= createdMs &&
      isCampaignEligibleForAccrual(campaign, startsAt, "nfl-pickem", timeZone, window) &&
      (!cycleKey || computeCycleStart(campaign, startsAt, timeZone).getTime() === cycleKey.getTime());
    known.set(startMs, counts);
    return counts;
  };
};

/** An NFL Pick 'Em prize: its week scope, and the week the games on screen belong to (one: the open week). */
const nflPrizeCandidate = (campaign: TvPrizeCampaign, context: Context): TvPrizeCandidate | null => {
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

  // "Most picks right" is paid only when the prize existed before the deciding week's first kickoff. That can be earlier
  // than the stored one, so this is the wizard's own rule (`selectableUntilMs`). For a season prize the deciding week is
  // the last one, which this is when no later one is stored (the near weeks reach past the next one).
  const decidedNow =
    scope.kind !== "season" || !weeks.some((other) => other.season === shownWeek.season && other.weekNumber > shownWeek.weekNumber);
  const firstKickoffMs = Date.parse(shownWeek.thursdayKickoff ?? "");
  if (mostRight && decidedNow && !(createdMs <= selectableUntilMs(firstKickoffMs))) return null;

  // A one-off prize has one contest, whatever key it was paid under; a weekly one is counted for this week only.
  const key = scope.kind === "weekly" ? nflWinnerCycleStart(campaign, shownWeek, context.timeZone) : null;
  if (winsOf(campaign, context.wins, key) >= (mostRight ? 1 : Math.max(1, campaign.winnerQuota))) return null;

  const headline = tvPrizeHeadlineOf(campaign);
  if (!headline) return null;
  const words: PrizeWords = {
    headline,
    how: pickemPrizeTvText({
      kind: mostRight ? "most_right" : "target",
      when: scope.kind === "weekly" ? "this week" : scope.kind === "single_week" ? `in Week ${scope.week}` : "this season",
      target: mostRight ? null : campaign.pointsRequiredToWin,
      minPicks: null,
      limit: null,
      tierCorrects: [],
    }),
  };
  // A season has more games than the TV knows until its last week. Its "most right" is left alone even then: by that
  // time someone has a pick right.
  if (scope.kind === "season" && (mostRight || !decidedNow)) return unjudged(gameKeys, words);

  const weekSpan = nflWeekSpanMs(shownWeek);
  const counts = mostRight
    ? (startMs: number): boolean => startMs >= weekSpan.startMs && startMs < weekSpan.endMsExclusive
    : nflTargetCounts(campaign, key, context.timeZone);
  const openKeys = new Set(
    context.games
      .filter((game) => game.open && game.sportKey === NFL_SPORT_KEY && game.isPostseason !== true && counts(game.startMs))
      .map((game) => game.key),
  );
  return judged({
    gameKeys,
    offers: [
      {
        ...words,
        canWin: mostRight
          ? mostRightCanBeWon({ minPicks: null, minPlayers: campaign.minPlayers, openGames: openKeys.size })
          : targetCanBeReached(campaign.pointsRequiredToWin),
      },
    ],
    openKeys,
    limit: null,
    span: { fromMs: scope.kind === "season" ? createdMs : weekSpan.startMs, toMs: weekSpan.endMsExclusive },
    counting: (picks) =>
      picks.filter((pick) => pick.sportSlug === NFL_PICKEM_SPORT_SLUG && counts(Date.parse(pick.startsAt))),
  });
};

/** Sports whose feed can list a game with no start time, which the TV leaves out: their games left are never all known. */
const SPORTS_WITH_UNTIMED_GAMES: ReadonlySet<string> = new Set(["mma", "tennis"]);

/** A Pick 'Em Prize: its scope and window, and the next period of it the games on screen fall in. */
const pickEmPrizeCandidate = (campaign: TvPrizeCampaign, context: Context): TvPrizeCandidate | null => {
  const terms = campaign.pickemTerms;
  const createdMs = Date.parse(campaign.createdAt);
  // A prize for more than one bar is never paid (lib/pickemPrizeAwards.ts).
  if (!terms || !Number.isFinite(createdMs) || campaign.venueIds.length !== 1) return null;

  let period: PickEmPrizePeriod | null = null;
  const gameKeys = new Set<string>();
  const openKeys = new Set<string>();
  for (const game of context.games) {
    const sportSlug = pickEmSportOfLeague(game.sportKey)?.slug;
    if (!sportSlug || !pickemScopeCovers(terms.pickemScope, { sportSlug, sportKey: game.sportKey })) continue;
    const found = pickemPrizePeriodForDate(terms.pickemWindow, formatZonedDate(game.startMs, context.timeZone), context.timeZone);
    if (!found || found.endMsExclusive <= createdMs || (period && period.startMs !== found.startMs)) continue;
    period = found;
    gameKeys.add(game.key);
    if (game.open) openKeys.add(game.key);
  }
  if (!period) return null;
  const shown = period;

  const kind = pickemPrizeWinKind({ winCondition: campaign.winCondition, pickemTiers: terms.pickemTiers });
  const wonAt = (tier: number): number => winsOf(campaign, context.wins, pickemPrizeCycleStart(shown, tier));
  const when = describePickEmPrizePeriodPhrase(terms.pickemWindow, shown, formatZonedDate(context.nowMs, context.timeZone));
  const task = { kind, when, target: null, minPicks: null, limit: null, tierCorrects: [] };

  const candidate = (offers: readonly PrizeOffer[], limit: number | null): TvPrizeCandidate | null => {
    if (offers.length === 0) return null;
    const allGamesKnown =
      shown.endMsExclusive <= context.todayEndMs &&
      !pickemScopeLeagueKeys(terms.pickemScope).some((leagueKey) =>
        SPORTS_WITH_UNTIMED_GAMES.has(pickEmSportOfLeague(leagueKey)?.slug ?? ""),
      );
    if (!allGamesKnown) return unjudged(gameKeys, offers[0]);
    return judged({
      gameKeys,
      offers,
      openKeys,
      limit,
      span: { fromMs: shown.startMs, toMs: shown.endMsExclusive },
      counting: (picks) => picksForPickEmPrizePeriod(picks, terms.pickemScope, shown),
    });
  };

  if (kind === "tiers") {
    // The tiers with a prize left, best first, each with what it takes: the headline and the task always match.
    const limit = terms.pickemPickLimit;
    const offers = [...(terms.pickemTiers ?? [])]
      .sort((a, b) => b.place - a.place)
      .filter((tier) => wonAt(tier.place) < tier.quantity)
      .flatMap((tier): PrizeOffer[] => {
        const headline = tvPrizeHeadlineOf(tier);
        if (!headline) return [];
        return [
          {
            headline,
            how: pickemPrizeTvText({ ...task, limit, tierCorrects: [tier.correct] }),
            // A player whose picks are all used and graded is paid already: one prize each.
            canWin: (player) =>
              (player.pending > 0 || player.counted < (limit ?? Number.POSITIVE_INFINITY)) &&
              mostRightPossible(player) >= tier.correct,
          },
        ];
      });
    return candidate(offers, limit);
  }
  const headline = tvPrizeHeadlineOf(campaign);
  if (!headline || wonAt(0) >= (kind === "most_right" ? 1 : Math.max(1, campaign.winnerQuota))) return null;
  return candidate(
    [
      {
        headline,
        how: pickemPrizeTvText({
          ...task,
          target: kind === "target" ? campaign.pointsRequiredToWin : null,
          minPicks: kind === "most_right" ? terms.pickemMinPicks : null,
        }),
        canWin:
          kind === "target"
            ? targetCanBeReached(campaign.pointsRequiredToWin)
            : mostRightCanBeWon({
                minPicks: terms.pickemMinPicks,
                minPlayers: campaign.minPlayers,
                openGames: openKeys.size,
              }),
      },
    ],
    null,
  );
};

/** The bar's prizes with one still to win on these games, in the partner's order. `openTvPrizes` then judges them. */
export const tvPrizeCandidates = (params: {
  campaigns: readonly TvPrizeCampaign[];
  wins: readonly PrizeCycleWin[];
  games: readonly TvSportsGameInput[];
  /** Games whose pick window has shut (`tvPickStates`). */
  closedKeys: ReadonlySet<string>;
  nflWeeks: readonly NFLWeek[] | null;
  timeZone: string;
  todayEndMs: number;
  nowMs: number;
}): TvPrizeCandidate[] => {
  const context: Context = {
    ...params,
    games: params.games.flatMap((game) => {
      const startMs = Date.parse(game.startsAt);
      return game.isFinal || game.feedState === "final" || !Number.isFinite(startMs)
        ? []
        : [
            {
              key: game.key,
              sportKey: game.sportKey,
              startMs,
              isPostseason: game.isPostseason,
              open: startMs > params.nowMs && !params.closedKeys.has(game.key),
            },
          ];
    }).sort((a, b) => Number(a.startMs <= params.nowMs) - Number(b.startMs <= params.nowMs) || a.startMs - b.startMs),
  };
  return params.campaigns.flatMap((campaign) => {
    const prize =
      campaign.rewardDefinitionId === "nfl_pickem_challenge"
        ? nflPrizeCandidate(campaign, context)
        : pickEmPrizeCandidate(campaign, context);
    return prize && prize.gameKeys.size > 0 ? [prize] : [];
  });
};

/** The one read of picks that settles every prize that needs it; null = none does. */
export const tvPrizePicksSpan = (candidates: readonly TvPrizeCandidate[]): TvPrizePicksSpan | null => {
  const spans = candidates.flatMap((candidate) => (candidate.span ? [candidate.span] : []));
  return spans.length === 0
    ? null
    : { fromMs: Math.min(...spans.map((span) => span.fromMs)), toMs: Math.max(...spans.map((span) => span.toMs)) };
};

/** The prizes a player can still win. `picks` null = the read failed: a prize that needs them isn't shown. */
export const openTvPrizes = (
  candidates: readonly TvPrizeCandidate[],
  picks: readonly TvPrizePick[] | null,
): TvOpenPrize[] =>
  candidates.flatMap(({ gameKeys, span, wordsFor }) => {
    const words = span && !picks ? null : wordsFor(picks ?? []);
    return words ? [{ headline: words.headline, how: words.how, gameKeys }] : [];
  });

/** The prize for the games on the board: one that counts a game to pick first, else one that counts any of them. */
export const tvPrizeForBoard = (
  prizes: readonly TvOpenPrize[],
  board: ReadonlyArray<{ key: string; pickable?: boolean }>,
): TvOpenPrize | null =>
  prizes.find((prize) => board.some((game) => game.pickable && prize.gameKeys.has(game.key))) ??
  prizes.find((prize) => board.some((game) => prize.gameKeys.has(game.key))) ??
  null;
