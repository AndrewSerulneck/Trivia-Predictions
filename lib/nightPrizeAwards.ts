import "server-only";

import {
  awardCycleWinner, getCampaignCloseTimestampMs, listActiveCampaignsForDefinition, listChallengeCampaigns, updateChallengeCampaign,
} from "@/lib/challengeCampaigns";
import { isCrowdSourcedPrizesEnabled } from "@/lib/crowdSourced/flags";
import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";
import { markNightsChecked, readUnpaidNights, type FinishedNight } from "@/lib/crowdSourced/server/nightPrizes";
import { settleDueNights } from "@/lib/crowdSourced/server/nights";
import { readPrizeSchedules } from "@/lib/crowdSourced/server/schedules";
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
// A single night's Prize is spent once: one run that sees two of its nights pays only the first (F17). And it ends with its
// night: once an hour the cron retires one whose night is gone, cancelled or long over and checked (F24), even if nobody
// ever opened that night.
//
// COST: switched off, nothing is read. On, two small indexed reads a run. A finished night adds one prizes read for its bar,
// one call a winner, and one stamp. Once an hour (the run in its first five minutes; the cron runs every five), one read of
// the active Prizes of this definition, and one of their schedules only when a single night's Prize exists: about 720
// small reads a month.

const NIGHTS_PER_RUN = 20;

/** The nights that use up a single night's Prize. */
const SPENDS_A_SINGLE_PRIZE: ReadonlySet<string> = new Set(["played", "no_show"]);

/** A single night's Prize is retired this long after its night's end, if that night is over and checked by then. */
const RETIRE_AFTER_MS = (NIGHT.overdueMinutes + 30) * 60_000;

/** `venueId`: the bar an error is about; null when that couldn't be told. A partner's change waits only for its own. */
export type NightPrizeError = { scope: string; message: string; venueId?: string | null };
export type NightPrizeReport = { nights: number; awarded: number; errors: NightPrizeError[]; retired?: number };

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : "failed");

const isOwn = (campaign: ChallengeCampaign): boolean =>
  campaign.rewardDefinitionId === CROWD_SOURCED_PRIZE_DEFINITION_ID && campaign.winCondition === "game_winner" &&
  campaign.isActive && !campaign.winnerUserId;

/** A single night's, Prize or schedule. */
const isSingle = ({ recurringType }: { recurringType?: string | null }): boolean => !recurringType || recurringType === "none";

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
  const decision = decideNightPrize({ ...night.result, players: night.players }, night.members, { maxWinners: campaign.winnerQuota, minPlayers: campaign.minPlayers ?? null });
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
  if (isSingle(campaign) && SPENDS_A_SINGLE_PRIZE.has(night.result.reason)) {
    await updateChallengeCampaign({ id: campaign.id, isActive: false, ...(winners[0] ? { winnerUserId: winners[0] } : {}) });
  }
  return awarded;
};

/**
 * The hourly look (F24): a single night's Prize whose night is gone, cancelled, or over more than RETIRE_AFTER_MS ago, with
 * no night of it unfinished or unchecked. Retired, never given a winner. A night moved later, still being played, or not
 * yet paid keeps it.
 */
const retirePassedPrizes = async (now: Date, report: NightPrizeReport): Promise<void> => {
  const prizes = (await listActiveCampaignsForDefinition(CROWD_SOURCED_PRIZE_DEFINITION_ID)).filter((prize) => isOwn(prize) && isSingle(prize));
  report.retired = 0;
  const pinned = (prize: ChallengeCampaign): string[] => (normalizeGameWinnerSlots(prize.gameWinnerSlots) ?? []).map((slot) => slot.scheduleId);
  const schedules = new Map((await readPrizeSchedules(prizes.flatMap(pinned))).map((found) => [found.schedule.id, found]));
  const passed = (scheduleId: string): boolean => {
    const found = schedules.get(scheduleId);
    if (!found) return true;
    if (found.openNights > 0) return false;
    if (!found.schedule.isActive) return true;
    // A night that now repeats is changeNight's to judge.
    return isSingle(found.schedule) && Date.parse(found.schedule.endTime) + RETIRE_AFTER_MS < now.getTime();
  };
  for (const prize of prizes) {
    if (!pinned(prize).every(passed)) continue;
    try {
      await updateChallengeCampaign({ id: prize.id, isActive: false });
      report.retired += 1;
      console.info("[NightPrize] retired", { campaignId: prize.id });
    } catch (error) {
      report.errors.push({ scope: `retire@${prize.id}`, message: messageOf(error), venueId: null });
    }
  }
};

/** Null while game nights are switched off. Never throws for one night's sake: what failed is tried again next time. */
export const payNightPrizes = async ({
  venueId = null,
  now = new Date(),
  hourly = now.getUTCMinutes() < 5,
}: {
  venueId?: string | null;
  now?: Date;
  /** Also retire Prizes whose night has passed. By default the cron's run in the first five minutes of each hour. */
  hourly?: boolean;
} = {}): Promise<NightPrizeReport | null> => {
  if (!isCrowdSourcedPrizesEnabled()) return null;
  const report: NightPrizeReport = { nights: 0, awarded: 0, errors: [] };
  try {
    // The nights that are over can still be paid. Each one that couldn't be ended is reported under its own bar.
    const { failed } = await settleDueNights();
    for (const night of failed) report.errors.push({ scope: `settle@${night.nightId}`, message: night.message, venueId: night.venueId });
  } catch (error) {
    report.errors.push({ scope: "settle", message: messageOf(error), venueId: null });
  }
  const nights = await readUnpaidNights(venueId, NIGHTS_PER_RUN);
  report.nights = nights.length;

  const prizes = new Map<string, ChallengeCampaign[]>();
  // Single nights' Prizes this run has given a night (F17): the bar's Prizes are read once a run, so one spent on an
  // earlier night still looks active for a later one. Also when its payment threw: the next run pays that night.
  const spent = new Set<string>();
  const checked: string[] = [];
  for (const night of nights) {
    try {
      const here = prizes.get(night.venueId) ?? (await listChallengeCampaigns({ venueId: night.venueId })).filter(isOwn);
      prizes.set(night.venueId, here);
      let answered = true;
      for (const campaign of here.filter((prize) => wasOffered(prize, night))) {
        if (isSingle(campaign) && spent.has(campaign.id)) continue;
        if (isSingle(campaign) && SPENDS_A_SINGLE_PRIZE.has(night.result.reason)) spent.add(campaign.id);
        try {
          report.awarded += await payPrize(campaign, night, now);
        } catch (error) {
          answered = false;
          report.errors.push({ scope: `${campaign.id}@${night.id}`, message: messageOf(error), venueId: night.venueId });
        }
      }
      if (answered) checked.push(night.id);
    } catch (error) {
      report.errors.push({ scope: night.id, message: messageOf(error), venueId: night.venueId });
    }
  }
  if (checked.length > 0) await markNightsChecked(checked);
  // The cron's, never a partner's change.
  if (venueId === null && hourly) {
    try {
      await retirePassedPrizes(now, report);
    } catch (error) {
      report.errors.push({ scope: "retire", message: messageOf(error), venueId: null });
    }
  }
  return report;
};
