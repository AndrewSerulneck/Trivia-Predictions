import "server-only";

import { awardCycleWinner, getCampaignCloseTimestampMs, listChallengeCampaigns, updateChallengeCampaign } from "@/lib/challengeCampaigns";
import { isCrowdSourcedPrizesEnabled } from "@/lib/crowdSourced/flags";
import { markNightsChecked, readUnpaidNights, type FinishedNight } from "@/lib/crowdSourced/server/nightPrizes";
import { settleDueNights } from "@/lib/crowdSourced/server/nights";
import { CROWD_SOURCED_PRIZE_DEFINITION_ID, decideNightPrize, isNightPrizeWinnerCount } from "@/lib/crowdSourcedPrizes";
import { normalizeGameWinnerSlots, occurrenceMatchesSlots, weekdayForOccurrenceDate } from "@/lib/rewardGameSlots";
import type { ChallengeCampaign } from "@/types";

// Pays the Prizes of finished Crowd Sourced game nights (docs/crowd-sourced-plan.md §9, Phase 14). Called by the
// resolve-live-trivia-winners cron, and for one bar before a partner's change to a night's schedule would end its Prize.
//
// The night decides who won; lib/crowdSourcedPrizes.ts decides who of them is paid. This pays them through
// award_cycle_winner: the cycle is the night's start, which never changes once it has begun, and the quota is the partner's
// maximum, held atomically by the database. SAFE TO REPEAT: a person is in the ledger once a night, the order never changes,
// and a night is stamped as checked only once every award for it has answered.
//
// WHICH PRIZES: this definition only (tests/prize-sweep-ownership-contract.test.ts), at the night's bar, pinned to that
// night, there before it started, and not past its end date. One with no night pinned pays nothing.
//
// COST: switched off, nothing is read. On, two small indexed reads a run. A finished night adds one prizes read for its bar,
// one call a winner, and one stamp.

const NIGHTS_PER_RUN = 20;

/** The nights that use up a single night's Prize. */
const SPENDS_A_SINGLE_PRIZE: ReadonlySet<string> = new Set(["played", "no_show"]);

export type NightPrizeReport = { nights: number; awarded: number; errors: Array<{ scope: string; message: string }> };

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : "failed");

const isOwn = (campaign: ChallengeCampaign): boolean =>
  campaign.rewardDefinitionId === CROWD_SOURCED_PRIZE_DEFINITION_ID && campaign.winCondition === "game_winner" &&
  campaign.isActive && !campaign.winnerUserId;

const wasOffered = (campaign: ChallengeCampaign, night: FinishedNight): boolean => {
  const createdMs = Date.parse(String(campaign.createdAt ?? ""));
  const closeMs = getCampaignCloseTimestampMs(campaign);
  return (
    campaign.venueIds.includes(night.venueId) &&
    normalizeGameWinnerSlots(campaign.gameWinnerSlots) !== null &&
    occurrenceMatchesSlots(campaign.gameWinnerSlots, { scheduleId: night.scheduleId, weekday: weekdayForOccurrenceDate(night.date) ?? "" }) &&
    // Never true of a date that can't be read.
    createdMs <= night.startsAt &&
    (closeMs === null || night.startsAt <= closeMs) &&
    isNightPrizeWinnerCount(campaign.winnerQuota)
  );
};

/** One Prize at one night. Throws only if an award didn't answer, so the night is looked at again. */
const payPrize = async (campaign: ChallengeCampaign, night: FinishedNight, now: Date): Promise<number> => {
  const decision = decideNightPrize(night.result, night.members, { maxWinners: campaign.winnerQuota, minPlayers: campaign.minPlayers ?? null });
  const winners = decision.kind === "paid" ? decision.winners : [];
  let awarded = 0;
  for (const userId of winners) {
    const { won } = await awardCycleWinner({
      campaign, userId, venueId: night.venueId, cycleStart: new Date(night.startsAt), winnerQuota: campaign.winnerQuota, now,
      pointsEarned: night.result.standings.find((s) => s.team === night.members.find((m) => m.userId === userId)?.team)?.total ?? 0,
    });
    if (won) awarded += 1;
  }
  console.info("[NightPrize] checked", {
    campaignId: campaign.id, nightId: night.id, outcome: decision.kind, awarded,
    ...(decision.kind === "paid" ? { unpaid: decision.unpaid.length } : {}),
    ...(decision.kind === "below_minimum" ? { players: decision.players, minPlayers: campaign.minPlayers } : {}),
  });
  // A single night's Prize is spent by a night that was held, won or not. Retired, never deleted: coupons already won stay.
  // A cancelled one spends nothing: the partner moved it, and its new date has the Prize (F15). A schedule really
  // cancelled retires its Prizes itself (lib/nightPrizeCascade.ts).
  if ((!campaign.recurringType || campaign.recurringType === "none") && SPENDS_A_SINGLE_PRIZE.has(night.result.reason)) {
    await updateChallengeCampaign({ id: campaign.id, isActive: false, ...(winners[0] ? { winnerUserId: winners[0] } : {}) });
  }
  return awarded;
};

/** Null while game nights are switched off. Never throws for one night's sake: what failed is tried again next time. */
export const payNightPrizes = async (
  { venueId = null, now = new Date() }: { venueId?: string | null; now?: Date } = {},
): Promise<NightPrizeReport | null> => {
  if (!isCrowdSourcedPrizesEnabled()) return null;
  const report: NightPrizeReport = { nights: 0, awarded: 0, errors: [] };
  try {
    await settleDueNights();
  } catch (error) {
    // The nights that are over can still be paid.
    report.errors.push({ scope: "settle", message: messageOf(error) });
  }
  const nights = await readUnpaidNights(venueId, NIGHTS_PER_RUN);
  report.nights = nights.length;

  const prizes = new Map<string, ChallengeCampaign[]>();
  const checked: string[] = [];
  for (const night of nights) {
    try {
      const here = prizes.get(night.venueId) ?? (await listChallengeCampaigns({ venueId: night.venueId })).filter(isOwn);
      prizes.set(night.venueId, here);
      let answered = true;
      for (const campaign of here.filter((prize) => wasOffered(prize, night))) {
        try {
          report.awarded += await payPrize(campaign, night, now);
        } catch (error) {
          answered = false;
          report.errors.push({ scope: `${campaign.id}@${night.id}`, message: messageOf(error) });
        }
      }
      if (answered) checked.push(night.id);
    } catch (error) {
      report.errors.push({ scope: night.id, message: messageOf(error) });
    }
  }
  if (checked.length > 0) await markNightsChecked(checked);
  return report;
};
