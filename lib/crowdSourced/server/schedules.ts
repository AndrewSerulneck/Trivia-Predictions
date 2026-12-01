import "server-only";

import { deriveEndTimeIso } from "@/lib/categoryBlitzScheduleTime";
import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";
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

export const updateNightSchedule = async (id: string, input: NightScheduleInput): Promise<CategoryBlitzSchedule> => {
  const { data, error } = await table()
    .update({ ...toColumns(input), updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("is_active", true)
    .select(COLUMNS)
    .single<Row>();
  if (error) throw new Error(error.message || "Failed to update schedule.");
  return toSchedule(data);
};

export const cancelNightSchedule = async (id: string): Promise<void> => {
  const { error } = await table().update({ is_active: false, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message || "Failed to cancel schedule.");
};
