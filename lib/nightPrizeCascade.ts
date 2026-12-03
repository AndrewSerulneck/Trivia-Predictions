import "server-only";

import { listChallengeCampaigns, updateChallengeCampaign } from "@/lib/challengeCampaigns";
import { isCrowdSourcedPrizesEnabled } from "@/lib/crowdSourced/flags";
import { isNightUnderWay } from "@/lib/crowdSourced/server/nightPrizes";
import { NIGHT_UNDER_WAY, type NightUnderWay } from "@/lib/crowdSourced/server/schedules";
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
// touched. While a night with a Prize is being played, only its title can change (CR2.1): the database checks that and
// writes in one go, under the schedule's lock.

/** The schedule as it will be; null when it is cancelled. */
export type NightChange = Pick<OwnerSchedule, "startTime" | "timezone" | "recurringType" | "recurringDays"> | null;

const repeats = (recurringType: string | null | undefined): boolean => Boolean(recurringType) && recurringType !== "none";

const pinnedTo = async (schedule: Pick<OwnerSchedule, "id" | "venueId">): Promise<ChallengeCampaign[]> =>
  (await listChallengeCampaigns({ venueId: schedule.venueId })).filter(
    (prize) =>
      prize.rewardDefinitionId === CROWD_SOURCED_PRIZE_DEFINITION_ID && prize.isActive && !prize.winnerUserId &&
      (normalizeGameWinnerSlots(prize.gameWinnerSlots) ?? []).some((slot) => slot.scheduleId === schedule.id),
  );

const ended = async (schedule: OwnerSchedule, change: NightChange): Promise<{ pinned: ChallengeCampaign[]; prizes: ChallengeCampaign[]; recurrence: boolean }> => {
  const days = new Set<string>(change ? scheduleRunWeekdays(change) : []);
  const pinned = await pinnedTo(schedule);
  const recurrence = change !== null && repeats(schedule.recurringType) !== repeats(change.recurringType);
  return {
    pinned,
    recurrence,
    prizes: pinned.filter(
      (prize) => recurrence || !(normalizeGameWinnerSlots(prize.gameWinnerSlots) ?? []).some((slot) => slot.scheduleId === schedule.id && days.has(slot.weekday)),
    ),
  };
};

/** Nothing but the title changes. The database decides the same way. */
const keepsTiming = (schedule: OwnerSchedule, change: NightChange): boolean =>
  change !== null &&
  Date.parse(change.startTime) === Date.parse(schedule.startTime) &&
  change.timezone === schedule.timezone &&
  change.recurringType === schedule.recurringType &&
  JSON.stringify(change.recurringDays ?? []) === JSON.stringify(schedule.recurringDays ?? []);

/**
 * What a bar's finished nights owe, paid now. Throws if that couldn't be confirmed. A night at another bar that couldn't be
 * ended doesn't count (F23); one whose bar couldn't be read does, as it may be this one.
 */
const payFirst = async (venueId: string): Promise<void> => {
  const paid = await payNightPrizes({ venueId });
  const ours = (paid?.errors ?? []).filter((error) => !error.venueId || error.venueId === venueId);
  if (ours.length) throw new ScheduleChangeSettlementError(ours.map(({ scope, message }) => ({ campaignId: scope, message })));
};

/** "Also ends: …", before the partner confirms. */
export const previewNightChange = async (schedule: OwnerSchedule, change: NightChange): Promise<string | null> =>
  describeScheduleChangePreview({ ending: (await ended(schedule, change)).prizes.map((prize) => prize.name), shrinking: [] });

/**
 * Makes `write`, with what is owed paid first and the Prizes it ends retired after. Nothing is written if a payment
 * can't be confirmed, or while a night with a Prize pinned to it is being played (`write` is told to refuse then, in the
 * same call as it writes, and answers NIGHT_UNDER_WAY). Title-only edits always pass. Without a Prize, a night under way
 * can still be changed, as before.
 */
export const changeNight = async <T>(
  schedule: OwnerSchedule,
  change: NightChange,
  write: (protect: boolean) => Promise<T | NightUnderWay>,
): Promise<{ value: T; report: GameSlotCascadeReport }> => {
  const { pinned, prizes, recurrence } = await ended(schedule, change);
  const protect = pinned.length > 0;
  const report = emptyCascadeReport();
  // Refused early when it is plain; the write checks again, under the lock.
  if (protect && !keepsTiming(schedule, change) && (await isNightUnderWay(schedule.id))) throw new NightUnderWayError();
  if (prizes.length > 0) await payFirst(schedule.venueId);
  const value = await write(protect);
  if (value === NIGHT_UNDER_WAY) throw new NightUnderWayError();
  for (const prize of prizes) {
    try {
      await updateChallengeCampaign({ id: prize.id, isActive: false });
      (recurrence ? report.retiredForRecurrenceChange : report.deactivated).push(prize.id);
    } catch (error) {
      report.errors.push({ campaignId: prize.id, message: error instanceof Error ? error.message : "Failed to retire prize." });
      console.error("[NightPrize] retire-failed", { campaignId: prize.id });
    }
  }
  return { value: value as T, report };
};

/**
 * Before a partner ends a game night's Prize (F25): refused while its night is being played; otherwise what its finished
 * nights owe is paid first, so the winners keep theirs. Throws as a schedule change does, so the route answers 409.
 */
export const settleNightPrizeBeforeEnding = async (prizeId: string, venueIds: readonly string[]): Promise<void> => {
  // Switched off, no night is played or paid.
  if (!isCrowdSourcedPrizesEnabled()) return;
  for (const venueId of venueIds) {
    const prize = (await listChallengeCampaigns({ venueId })).find((p) => p.id === prizeId);
    const schedules = new Set((normalizeGameWinnerSlots(prize?.gameWinnerSlots) ?? []).map((slot) => slot.scheduleId));
    for (const scheduleId of schedules) if (await isNightUnderWay(scheduleId)) throw new NightUnderWayError();
    await payFirst(venueId);
  }
};

/** Named as the settlement error is, so the routes answer 409 with the message. */
export class NightUnderWayError extends Error {
  constructor() {
    super(NIGHT_PRIZE_UNDER_WAY_MESSAGE);
    this.name = "ScheduleChangeSettlementError";
  }
}
