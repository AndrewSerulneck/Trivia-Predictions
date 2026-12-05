import { deriveEndTimeIso, listScheduleWindowOccurrences } from "@/lib/categoryBlitzScheduleTime";
import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";
import type { CategoryBlitzRecurringType } from "@/types";

/** A partner's schedule as the database answers it. */
export interface NightSchedule {
  id: string;
  title: string;
  startMs: number;
  timezone: string;
  recurringType: CategoryBlitzRecurringType;
  recurringDays: string[];
  windowMinutes: number;
}

/** One evening of a schedule. The date is the schedule's own, from its start, so a night past midnight keeps its date. */
export interface Evening {
  scheduleId: string;
  date: string;
  startsAt: number;
  endsAt: number;
  timezone: string;
}

const evenings = (schedule: NightSchedule, aroundMs: number): Evening[] => {
  const startTime = new Date(schedule.startMs).toISOString();
  return listScheduleWindowOccurrences(
    { ...schedule, startTime, endTime: deriveEndTimeIso(startTime, schedule.windowMinutes) },
    new Date(aroundMs),
  ).map((o) => ({
    scheduleId: schedule.id, date: o.occurrenceDate, startsAt: o.windowStart.getTime(), endsAt: o.windowEnd.getTime(), timezone: schedule.timezone,
  }));
};

/** Where a night that has been opened stands on the calendar now. Null: taken off it. */
export const eveningOn = (schedule: NightSchedule | null, date: string, aroundMs: number): Evening | null =>
  (schedule && evenings(schedule, aroundMs).find((e) => e.date === date)) ?? null;

/** The evening whose doors are open now (from ten minutes before), and the next one after it. */
export const eveningsAt = (schedules: readonly NightSchedule[], nowMs: number, done: readonly { scheduleId: string; date: string }[]): { open: Evening | null; next: Evening | null } => {
  const all = schedules
    .flatMap((s) => evenings(s, nowMs))
    .filter((e) => e.endsAt > nowMs && !done.some((d) => d.scheduleId === e.scheduleId && d.date === e.date))
    .sort((a, b) => a.startsAt - b.startsAt || (a.scheduleId < b.scheduleId ? -1 : 1));
  const isOpen = (e: Evening): boolean => nowMs >= e.startsAt - NIGHT.opensBeforeMs;
  return { open: all.find(isOpen) ?? null, next: all.find((e) => !isOpen(e)) ?? null };
};

/** Evenings that start within `aheadMs`. */
export const startingWithin = (schedule: NightSchedule, nowMs: number, aheadMs: number): Evening[] =>
  evenings(schedule, nowMs).filter((e) => e.startsAt > nowMs && e.startsAt - nowMs <= aheadMs);
