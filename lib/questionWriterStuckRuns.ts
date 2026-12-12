import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Writer batches nobody checked (docs/admin-simplification-plan.md Phase 7): candidates still `received` more than
// 24 hours after they arrived. The nightly catches up earlier days itself, so one showing here means it failed or
// hasn't run. One bounded read, cached 10 minutes per instance; admin-only.

export const STUCK_AFTER_HOURS = 24;
const HOUR_MS = 3_600_000;
const CACHE_MS = 10 * 60_000;
const READ_LIMIT = 500;

export type StuckRun = { game: string; runDate: string; count: number };
export type StuckRunRow = { game: string; run_date: string; slot_kind?: string | null };

/** Groups the rows by game and run date, oldest first. */
export const groupStuckRuns = (rows: readonly StuckRunRow[]): StuckRun[] => {
  const counts = new Map<string, StuckRun>();
  for (const row of rows) {
    if (row.game === "live" && row.slot_kind) continue; // Live conversions: the nightly settles them itself (ownBatch)
    const key = `${row.game}\u0000${row.run_date}`;
    const run = counts.get(key) ?? { game: row.game, runDate: row.run_date, count: 0 };
    run.count += 1;
    counts.set(key, run);
  }
  return [...counts.values()].sort((a, b) => a.runDate.localeCompare(b.runDate) || a.game.localeCompare(b.game));
};

let cache: { at: number; value: StuckRun[] } | null = null;

export const loadStuckWriterRuns = async (): Promise<StuckRun[]> => {
  const nowMs = Date.now();
  if (cache && nowMs - cache.at < CACHE_MS) return cache.value;
  const admin = supabaseAdmin;
  if (!admin) throw new Error("Supabase admin client is not configured.");
  const { data, error } = await admin
    .from("question_candidates")
    .select("game, run_date, slot_kind:slot->>kind")
    .eq("status", "received")
    .or("game.neq.live,slot->>kind.is.null")
    .lt("created_at", new Date(nowMs - STUCK_AFTER_HOURS * HOUR_MS).toISOString())
    .order("run_date", { ascending: true })
    .limit(READ_LIMIT);
  if (error) throw new Error(error.message || "Failed to read writer batches.");
  const value = groupStuckRuns((data ?? []) as StuckRunRow[]);
  cache = { at: nowMs, value };
  return value;
};
