import "server-only";

import { isMissingFunction, type RpcErrorLike } from "@/lib/supabaseRpcErrors";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Erases what players typed a day after a game, and closes games nobody came back to (docs/crowd-sourced-plan.md D68).
 * NOT behind the game's switch: what was typed must go even if the game is turned off. Never throws: it shares a cron
 * with jobs that must not fail because this did. Null: it couldn't run, and the next hour tries again.
 */
export const cleanUpGames = async (): Promise<{ closed: number; erased: number } | null> => {
  const name = "crowd_sourced_cleanup";
  try {
    if (!supabaseAdmin) return null;
    const { data, error } = (await supabaseAdmin.rpc(name)) as { data: { closed: number; erased: number } | null; error: RpcErrorLike | null };
    if (!error) return data;
    console.error(`[CrowdSourced] ${isMissingFunction(error, name) ? "migration-missing" : "cleanup-failed"}`, {
      name, code: error.code, message: error.message,
    });
  } catch (error) {
    console.error("[CrowdSourced] cleanup-failed", { name, message: error instanceof Error ? error.message : String(error) });
  }
  return null;
};
