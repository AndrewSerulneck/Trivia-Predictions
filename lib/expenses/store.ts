import "server-only";

import { firstDay } from "@/lib/expenses/months";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type {
  ExpenseActual,
  ExpenseFixedCost,
  ExpenseGroup,
  ExpenseMonth,
  ExpenseSource,
} from "@/lib/expenses/types";
import type { ExpenseData } from "@/lib/expenses/summary";

export type SavedRead = Pick<ExpenseActual, "provider" | "month" | "is_final" | "fetched_at">;

export type ExpenseStore = {
  loadRefreshState: () => Promise<{ sources: ExpenseSource[]; groupIds: string[]; saved: SavedRead[] }>;
  /** `firstActualMonth`: the first day of the oldest month with a figure, whatever month was asked for. */
  loadMonth: (month: ExpenseMonth) => Promise<ExpenseData & { firstActualMonth: string | null }>;
  /** Everything `loadMonth` gives, for all of a year's months in one read. */
  loadYear: (year: number) => Promise<ExpenseData>;
  /** True for exactly one caller, and only if nobody has tried since `notSince`. */
  claimRead: (provider: string, now: Date, notSince: Date) => Promise<boolean>;
  saveActuals: (rows: ExpenseActual[]) => Promise<void>;
  /** `error` null = everything that was due has been read. */
  finishRead: (provider: string, now: Date, error: string | null) => Promise<void>;
};

const SOURCE_COLUMNS =
  "provider, label, purpose, group_map, default_group, tax_bps, taxed_services, tracked_from, last_attempt_at, last_ok_at, last_error";
const FIXED_COLUMNS = "id, series_id, name, group_id, amount_cents, cycle, starts_on, ends_on, purpose, is_estimate";
const ACTUAL_COLUMNS = "provider, month, group_id, amount_cents, is_final, fetched_at";

const client = () => {
  if (!supabaseAdmin) throw new Error("Database is not configured.");
  return supabaseAdmin;
};

const rowsOrThrow = <T>(result: { data: unknown; error: { message: string } | null }): T[] => {
  if (result.error) throw new Error(result.error.message);
  return (result.data ?? []) as T[];
};

export const expenseStore: ExpenseStore = {
  loadRefreshState: async () => {
    const db = client();
    const [sources, groups, saved] = await Promise.all([
      db.from("expense_sources").select(SOURCE_COLUMNS).order("provider"),
      db.from("expense_groups").select("id").order("sort"),
      // Newest first: about 12 small rows a month, so the reply limit of 1,000 is years away.
      db.from("expense_actuals").select("provider, month, is_final, fetched_at").order("month", { ascending: false }),
    ]);
    return {
      sources: rowsOrThrow<ExpenseSource>(sources),
      groupIds: rowsOrThrow<{ id: string }>(groups).map((group) => group.id),
      saved: rowsOrThrow<SavedRead>(saved),
    };
  },

  loadMonth: async (month) => {
    const db = client();
    const [groups, fixedCosts, sources, actuals, oldest] = await Promise.all([
      db.from("expense_groups").select("id, label, sort").order("sort"),
      db.from("expense_fixed_costs").select(FIXED_COLUMNS).order("name"),
      db.from("expense_sources").select(SOURCE_COLUMNS).order("provider"),
      db.from("expense_actuals").select(ACTUAL_COLUMNS).eq("month", firstDay(month)),
      db.from("expense_actuals").select("month").order("month").limit(1),
    ]);
    return {
      groups: rowsOrThrow<ExpenseGroup>(groups),
      fixedCosts: rowsOrThrow<ExpenseFixedCost>(fixedCosts),
      sources: rowsOrThrow<ExpenseSource>(sources),
      actuals: rowsOrThrow<ExpenseActual>(actuals),
      firstActualMonth: rowsOrThrow<{ month: string }>(oldest)[0]?.month ?? null,
    };
  },

  loadYear: async (year) => {
    const db = client();
    const [groups, fixedCosts, sources, actuals] = await Promise.all([
      db.from("expense_groups").select("id, label, sort").order("sort"),
      db.from("expense_fixed_costs").select(FIXED_COLUMNS).order("name"),
      db.from("expense_sources").select(SOURCE_COLUMNS).order("provider"),
      // About 12 small rows a month, far below the reply limit of 1,000.
      db.from("expense_actuals").select(ACTUAL_COLUMNS).gte("month", `${year}-01-01`).lte("month", `${year}-12-01`),
    ]);
    return {
      groups: rowsOrThrow<ExpenseGroup>(groups),
      fixedCosts: rowsOrThrow<ExpenseFixedCost>(fixedCosts),
      sources: rowsOrThrow<ExpenseSource>(sources),
      actuals: rowsOrThrow<ExpenseActual>(actuals),
    };
  },

  claimRead: async (provider, now, notSince) => {
    const claimed = await client()
      .from("expense_sources")
      .update({ last_attempt_at: now.toISOString() })
      .eq("provider", provider)
      .or(`last_attempt_at.is.null,last_attempt_at.lt.${notSince.toISOString()}`)
      .select("provider");
    return rowsOrThrow(claimed).length === 1;
  },

  saveActuals: async (rows) => {
    const { error } = await client().from("expense_actuals").upsert(rows, { onConflict: "provider,month,group_id" });
    if (error) throw new Error(error.message);
  },

  finishRead: async (provider, now, readError) => {
    const { error } = await client()
      .from("expense_sources")
      .update(readError === null ? { last_ok_at: now.toISOString(), last_error: null } : { last_error: readError })
      .eq("provider", provider);
    if (error) throw new Error(error.message);
  },
};

/** Inserts, and does nothing if the id is there already: it never overwrites. */
export const addFixedCost = async (row: ExpenseFixedCost): Promise<void> => {
  const { error } = await client()
    .from("expense_fixed_costs")
    .upsert(row, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
};

/** One upsert, so a price change can't be half saved. */
export const saveFixedCosts = async (rows: ExpenseFixedCost[]): Promise<void> => {
  const { error } = await client().from("expense_fixed_costs").upsert(rows, { onConflict: "id" });
  if (error) throw new Error(error.message);
};
