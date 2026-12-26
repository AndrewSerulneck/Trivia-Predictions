import "server-only";

import { supabaseAdmin } from "@/lib/supabaseAdmin";

const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_DAYS = 365;

/** Alerts are kept for a year (P15). One bounded delete a day, from the billing cron. */
export const deleteOldPartnerAlerts = async ({ dryRun = false, nowMs = Date.now() }: { dryRun?: boolean; nowMs?: number } = {}): Promise<{ deleted: number }> => {
  if (dryRun) return { deleted: 0 };
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  const { count, error } = await supabaseAdmin
    .from("partner_alerts")
    .delete({ count: "exact" })
    .lt("created_at", new Date(nowMs - KEEP_DAYS * DAY_MS).toISOString());
  if (error) throw new Error(error.message || "Failed to delete old alerts.");
  return { deleted: count ?? 0 };
};
