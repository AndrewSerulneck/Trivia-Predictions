import "server-only";

import { listChallengeCampaigns, updateChallengeCampaign } from "@/lib/challengeCampaigns";
import { isNightUnderWay } from "@/lib/crowdSourced/server/nightPrizes";
import { CROWD_SOURCED_PRIZE_DEFINITION_ID, NIGHT_PRIZE_UNDER_WAY_MESSAGE } from "@/lib/crowdSourcedPrizes";
import { payNightPrizes } from "@/lib/nightPrizeAwards";
import {
  ScheduleChangeSettlementError, describeScheduleChangePreview, emptyCascadeReport, type GameSlotCascadeReport,
} from "@/lib/rewardGameSlotCascade";
import { normalizeGameWinnerSlots, scheduleRunWeekdays } from "@/lib/rewardGameSlots";
import type { ChallengeCampaign, OwnerSchedule } from "@/types";

// What a partner's change to a Crowd Sourced game night does to the Prize pinned to it (docs/crowd-sourced-plan.md Phase
// 14). The counterpart of lib/rewardGameSlotCascade.ts, with the same three rules: finished nights are paid before the
// change; a Prize whose night is gone, or no longer repeats as it did, is retired, never deleted; and nothing already won is
// touched. A change that would end a Prize is refused while its night is being played.

/** The schedule as it will be; null when it is cancelled. */
export type NightChange = Pick<OwnerSchedule, "startTime" | "timezone" | "recurringType" | "recurringDays"> | null;

const repeats = (recurringType: string | null | undefined): boolean => Boolean(recurringType) && recurringType !== "none";

const ended = async (schedule: OwnerSchedule, change: NightChange): Promise<{ prizes: ChallengeCampaign[]; recurrence: boolean }> => {
  const days = new Set<string>(change ? scheduleRunWeekdays(change) : []);
  const pinned = (await listChallengeCampaigns({ venueId: schedule.venueId })).filter(
    (prize) =>
      prize.rewardDefinitionId === CROWD_SOURCED_PRIZE_DEFINITION_ID && prize.isActive && !prize.winnerUserId &&
      (normalizeGameWinnerSlots(prize.gameWinnerSlots) ?? []).some((slot) => slot.scheduleId === schedule.id),
  );
  const recurrence = change !== null && repeats(schedule.recurringType) !== repeats(change.recurringType);
  return {
    recurrence,
    prizes: pinned.filter(
      (prize) => recurrence || !(normalizeGameWinnerSlots(prize.gameWinnerSlots) ?? []).some((slot) => slot.scheduleId === schedule.id && days.has(slot.weekday)),
    ),
  };
};

/** "Also ends: …", before the partner confirms. */
export const previewNightChange = async (schedule: OwnerSchedule, change: NightChange): Promise<string | null> =>
  describeScheduleChangePreview({ ending: (await ended(schedule, change)).prizes.map((prize) => prize.name), shrinking: [] });

/**
 * Makes `write`, with what is owed paid first and the Prizes it ends retired after. Nothing is written if a payment
 * can't be confirmed.
 */
export const changeNight = async <T>(schedule: OwnerSchedule, change: NightChange, write: () => Promise<T>): Promise<{ value: T; report: GameSlotCascadeReport }> => {
  const { prizes, recurrence } = await ended(schedule, change);
  const report = emptyCascadeReport();
  if (prizes.length > 0) {
    if (await isNightUnderWay(schedule.id)) throw new NightUnderWayError();
    const paid = await payNightPrizes({ venueId: schedule.venueId });
    if (paid?.errors.length) throw new ScheduleChangeSettlementError(paid.errors.map(({ scope, message }) => ({ campaignId: scope, message })));
  }
  const value = await write();
  for (const prize of prizes) {
    try {
      await updateChallengeCampaign({ id: prize.id, isActive: false });
      (recurrence ? report.retiredForRecurrenceChange : report.deactivated).push(prize.id);
    } catch (error) {
      report.errors.push({ campaignId: prize.id, message: error instanceof Error ? error.message : "Failed to retire prize." });
      console.error("[NightPrize] retire-failed", { campaignId: prize.id });
    }
  }
  return { value, report };
};

/** Named as the settlement error is, so the routes answer 409 with the message. */
export class NightUnderWayError extends Error {
  constructor() {
    super(NIGHT_PRIZE_UNDER_WAY_MESSAGE);
    this.name = "ScheduleChangeSettlementError";
  }
}
