import "server-only";

import type { GameScanGame, GameScanStep } from "@/lib/gameScan";
import { rateLimit } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Adds one to a bar's count for today (`tv_scan_counts`, docs/tv-pickem-channel-plan.md Phase 4). The row says only the day,
 * bar, game and step: no player, device or address. The database ignores a bar that doesn't exist. Never throws: a scan
 * matters, its count doesn't. Read it with SQL; there is no page for it.
 */
export const countTvScan = async (
  request: Request,
  { venueId, game, step }: { venueId: string; game: GameScanGame; step: GameScanStep },
): Promise<void> => {
  try {
    if (!supabaseAdmin || !(await rateLimit(request, "tvScanIp")).allowed) return;
    const { error } = await supabaseAdmin.rpc("count_tv_scan", { p_venue_id: venueId, p_game: game, p_step: step });
    if (error) console.error("[TvScan] count-failed", { game, step, message: error.message });
  } catch (error) {
    console.error("[TvScan] count-failed", { game, step, message: error instanceof Error ? error.message : "unknown" });
  }
};
