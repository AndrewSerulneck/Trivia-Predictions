import "server-only";

import { getCurrentOrNextScheduleWindow } from "@/lib/categoryBlitzScheduleTime";
import { canScheduleCrowdSourced } from "@/lib/crowdSourced/flags";
import { listNightSchedules } from "@/lib/crowdSourced/server/schedules";
import { enumerateGameSlots, scheduleRunWeekdays, type RewardGameSlot } from "@/lib/rewardGameSlots";
import type { CategoryBlitzSchedule } from "@/types";

// A bar's Crowd Sourced game nights as the games a Prize can be pinned to: the counterpart of
// lib/liveTriviaScheduleSlots.ts for crowd_sourced_schedules. Nothing is read while game nights are switched off.

export const nightSlots = (schedules: readonly CategoryBlitzSchedule[], now: Date): RewardGameSlot[] =>
  enumerateGameSlots(
    schedules
      .filter((schedule) => getCurrentOrNextScheduleWindow(schedule, now) !== null)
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
