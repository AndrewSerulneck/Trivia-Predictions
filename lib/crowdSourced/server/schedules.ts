import "server-only";

import { deriveEndTimeIso } from "@/lib/categoryBlitzScheduleTime";
import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";
import { wakeAutopostRules } from "@/lib/social/autopostRules";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { CategoryBlitzRecurringType, CategoryBlitzSchedule } from "@/types";

// What partners scheduled (docs/crowd-sourced-plan.md §9), for lib/ownerSchedule.ts. Every night has the same length:
// the end is worked out here, never taken from a form. A cancelled one is switched off, not deleted, so the nights it had
// keep their results.

interface Row {
  id: string; venue_id: string; title: string; start_time: string; timezone: string; recurring_type: string;
  recurring_days: string[] | null; window_minutes: number; is_active: boolean; created_at: string; updated_at: string;
}

const COLUMNS = "id, venue_id, title, start_time, timezone, recurring_type, recurring_days, window_minutes, is_active, created_at, updated_at";

const table = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin.from("crowd_sourced_schedules");
};

const toSchedule = (row: Row): CategoryBlitzSchedule => ({
  id: row.id,
  venueId: row.venue_id,
  title: row.title,
  startTime: row.start_time,
  endTime: deriveEndTimeIso(row.start_time, row.window_minutes),
  timezone: row.timezone,
  recurringType: row.recurring_type as CategoryBlitzRecurringType,
  recurringDays: row.recurring_days ?? [],
  windowMinutes: row.window_minutes,
  isActive: row.is_active,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export interface NightScheduleInput {
  title: string;
  startTimeIso: string;
  timezone: string;
  recurringType: CategoryBlitzRecurringType;
  recurringDays: string[];
}

const toColumns = (input: NightScheduleInput) => ({
  title: input.title,
  start_time: input.startTimeIso,
  timezone: input.timezone,
  recurring_type: input.recurringType,
  recurring_days: input.recurringDays,
  window_minutes: NIGHT.windowMinutes,
});

/** A venue's, or every venue's (the reminder sweep). */
export const listNightSchedules = async (venueId?: string): Promise<CategoryBlitzSchedule[]> => {
  const query = table().select(COLUMNS).eq("is_active", true);
  const { data, error } = await (venueId ? query.eq("venue_id", venueId) : query).order("start_time", { ascending: true });
  if (error) throw new Error(error.message || "Failed to load schedules.");
  return ((data ?? []) as Row[]).map(toSchedule);
};

/** A schedule as the Prize sweep's hourly look needs it: whether it still runs, and whether a night of it is still owed. */
export interface PrizeSchedule {
  schedule: CategoryBlitzSchedule;
  /** Nights not yet over, or over and not yet checked for Prizes. */
  openNights: number;
}

/** These schedules, cancelled ones too, each with its open nights. One read; one that is gone isn't in the answer. */
export const readPrizeSchedules = async (ids: readonly string[]): Promise<PrizeSchedule[]> => {
  if (ids.length === 0) return [];
  const { data, error } = await table()
    .select(`${COLUMNS}, crowd_sourced_nights(id)`)
    .in("id", [...new Set(ids)])
    .or("ended_at.is.null,prize_checked_at.is.null", { referencedTable: "crowd_sourced_nights" });
  if (error) throw new Error(error.message || "Failed to load schedules.");
  return ((data ?? []) as unknown as (Row & { crowd_sourced_nights: { id: string }[] | null })[]).map((row) => ({
    schedule: toSchedule(row),
    openNights: row.crowd_sourced_nights?.length ?? 0,
  }));
};

export const getNightSchedule = async (id: string): Promise<CategoryBlitzSchedule | null> => {
  const { data, error } = await table().select(COLUMNS).eq("id", id).eq("is_active", true).maybeSingle<Row>();
  if (error) throw new Error(error.message || "Failed to load schedule.");
  return data ? toSchedule(data) : null;
};

export const createNightSchedule = async (venueId: string, input: NightScheduleInput): Promise<CategoryBlitzSchedule> => {
  const { data, error } = await table().insert({ venue_id: venueId, ...toColumns(input) }).select(COLUMNS).single<Row>();
  if (error) throw new Error(error.message || "Failed to create schedule.");
  return toSchedule(data);
};

/** What a change answers when it was refused: a night with a Prize is being played, and more than its title would change. */
export const NIGHT_UNDER_WAY = "under_way" as const;
export type NightUnderWay = typeof NIGHT_UNDER_WAY;

type ChangeAnswer = { outcome: "changed"; schedule: Row } | { outcome: "under_way" } | { outcome: "not_found" };

/**
 * One call that checks and writes, under the schedule's lock (CR2.1). With `protect`, nothing is written while one of its
 * nights is being played, unless only the title changes. Either way every open night is told to read the calendar again.
 * `input` null cancels.
 */
const change = async (id: string, input: NightScheduleInput | null, protect: boolean): Promise<ChangeAnswer> => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  const { data, error } = await supabaseAdmin.rpc("crowd_sourced_schedule_change", {
    p_schedule_id: id, p_change: input && toColumns(input), p_protect: protect,
  });
  if (error || !data) throw new Error(error?.message || "Failed to change schedule.");
  await wakeAutopostRules(id);
  return data as ChangeAnswer;
};

export const updateNightSchedule = async (id: string, input: NightScheduleInput, protect: boolean): Promise<CategoryBlitzSchedule | NightUnderWay> => {
  const answer = await change(id, input, protect);
  if (answer.outcome === "under_way") return NIGHT_UNDER_WAY;
  if (answer.outcome !== "changed") throw new Error("Schedule not found.");
  return toSchedule(answer.schedule);
};

/** Switched off, never deleted. One already gone stays gone. */
export const cancelNightSchedule = async (id: string, protect: boolean): Promise<"cancelled" | NightUnderWay> =>
  (await change(id, null, protect)).outcome === "under_way" ? NIGHT_UNDER_WAY : "cancelled";
