import "server-only";

import { getCurrentOrNextScheduleWindow } from "@/lib/categoryBlitzScheduleTime";
import { canScheduleCrowdSourced } from "@/lib/crowdSourced/flags";
import { listNightSchedules } from "@/lib/crowdSourced/server/schedules";
import { enumerateGameSlots, scheduleRunWeekdays, type RewardGameSlot } from "@/lib/rewardGameSlots";
import type { CategoryBlitzSchedule } from "@/types";

// A bar's Crowd Sourced game nights as the games a Prize can be pinned to: the counterpart of
// lib/liveTriviaScheduleSlots.ts for crowd_sourced_schedules. Nothing is read while game nights are switched off.

/** A single night that has begun can't be won by a Prize made now (F24); a repeating one has its next week. */
const hasBegun = (schedule: CategoryBlitzSchedule, now: Date): boolean =>
  (!schedule.recurringType || schedule.recurringType === "none") && !(Date.parse(schedule.startTime) > now.getTime());

export const nightSlots = (schedules: readonly CategoryBlitzSchedule[], now: Date): RewardGameSlot[] =>
  enumerateGameSlots(
    schedules
      .filter((schedule) => !hasBegun(schedule, now) && getCurrentOrNextScheduleWindow(schedule, now) !== null)
      .map((schedule) => ({
        scheduleId: schedule.id,
        title: schedule.title,
        recurringType: schedule.recurringType,
        weekdays: scheduleRunWeekdays(schedule),
        startTime: schedule.startTime,
        timezone: schedule.timezone,
      })),
  );

/** One read, whatever the number of bars. */
export const listNightSlots = async (venueIds: readonly string[], now: Date): Promise<Map<string, RewardGameSlot[]>> => {
  const schedules = canScheduleCrowdSourced() && venueIds.length > 0 ? await listNightSchedules(venueIds.length === 1 ? venueIds[0] : undefined) : [];
  return new Map(venueIds.map((id) => [id, nightSlots(schedules.filter((schedule) => schedule.venueId === id), now)]));
};
