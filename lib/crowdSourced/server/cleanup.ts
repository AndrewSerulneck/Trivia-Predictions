import "server-only";

import { payGame } from "@/lib/crowdSourced/server/points";
import { isMissingFunction, type RpcErrorLike } from "@/lib/supabaseRpcErrors";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Reports are kept 90 days (Phase 12.1), as /privacy says. */
const expireReports = async (): Promise<void> => {
  const name = "crowd_sourced_reports_expire";
  try {
    const { error } = (await supabaseAdmin?.rpc(name)) ?? { error: null };
    if (error) console.error("[CrowdSourced] cleanup-failed", { name, message: error.message });
  } catch (error) {
    console.error("[CrowdSourced] cleanup-failed", { name, message: error instanceof Error ? error.message : String(error) });
  }
};

interface Cleaned { closed: number; erased: number; unpaid?: string[] }

/** `paid` and `unpaid`: finished games that had not been paid, and were now or still aren't. */
export interface CleanUp { closed: number; erased: number; paid: number; unpaid: number }

/**
 * Erases what players typed a day after a game, closes games nobody came back to (docs/crowd-sourced-plan.md D68), and
 * pays finished games whose payment failed (CR1.2). NOT behind the game's switch: what was typed must go even if the game
 * is turned off. Never throws: it shares a cron with jobs that must not fail because this did. Null: it couldn't run, and
 * the next hour tries again.
 */
export const cleanUpGames = async (): Promise<CleanUp | null> => {
  const name = "crowd_sourced_cleanup";
  try {
    if (!supabaseAdmin) return null;
    await expireReports();
    const { data, error } = (await supabaseAdmin.rpc(name)) as { data: Cleaned | null; error: RpcErrorLike | null };
    if (!error) return data && { closed: data.closed, erased: data.erased, ...(await payUnpaid(data.unpaid ?? [])) };
    console.error(`[CrowdSourced] ${isMissingFunction(error, name) ? "migration-missing" : "cleanup-failed"}`, {
      name, code: error.code, message: error.message,
    });
  } catch (error) {
    console.error("[CrowdSourced] cleanup-failed", { name, message: error instanceof Error ? error.message : String(error) });
  }
  return null;
};

/** One after the other, each in a transaction of its own. The database names at most 20, and a failure is logged there. */
const payUnpaid = async (ids: string[]): Promise<{ paid: number; unpaid: number }> => {
  let paid = 0;
  for (const id of ids) if ((await payGame(id, null)) !== undefined) paid += 1;
  return { paid, unpaid: ids.length - paid };
};
