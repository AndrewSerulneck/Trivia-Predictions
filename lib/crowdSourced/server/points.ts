import "server-only";

import { isCrowdSourcedReachable } from "@/lib/crowdSourced/flags";
import type { Award } from "@/lib/crowdSourced/points";
import { isMissingFunction, type RpcErrorLike } from "@/lib/supabaseRpcErrors";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Venue points for finished games, and what other pages read about them (docs/crowd-sourced-plan.md Phase 10). Points
// move only inside pay_crowd_sourced_points (20261130210400_crowd_sourced_points.sql). Never credit users.points from
// here, and never feed prize progress (D7, D8). Nothing here throws: a page or a game must not fail because this did.

/** One row per player per finished game. Read by the leaderboard; written only by pay_crowd_sourced_points. */
export const CROWD_SOURCED_LEDGER = "crowd_sourced_points_ledger";

const call = async <T>(name: string, args: Record<string, unknown>): Promise<T | undefined> => {
  try {
    if (!supabaseAdmin) return undefined;
    const { data, error } = (await supabaseAdmin.rpc(name, args)) as { data: T; error: RpcErrorLike | null };
    if (!error) return data;
    console.error(`[CrowdSourced] ${isMissingFunction(error, name) ? "migration-missing" : "points-failed"}`, {
      name, code: error.code, message: error.message,
    });
  } catch (error) {
    console.error("[CrowdSourced] points-failed", { name, message: error instanceof Error ? error.message : String(error) });
  }
  return undefined;
};

/**
 * Pays everyone in a finished game, once ever. Answers what `userId` got: null when nothing is owed, undefined when it
 * couldn't be paid now. The next read of the game tries again.
 */
export const payGame = (gameId: string, userId: string | null): Promise<Award | null | undefined> =>
  call<Award | null>("pay_crowd_sourced_points", { p_game_id: gameId, p_user_id: userId });

export interface CrowdSourcedCareer {
  games: number;
  wins: number;
  bestRound: number;
  points: number;
}

/** Null while the game is switched off (nothing is read), or when it can't be read. */
export const readCareer = async (userId: string): Promise<CrowdSourcedCareer | null> => {
  if (!isCrowdSourcedReachable()) return null;
  const row = await call<{ games: number; wins: number; best_round: number; points: number }>("crowd_sourced_career", { p_user_id: userId });
  return row ? { games: row.games, wins: row.wins, bestRound: row.best_round, points: row.points } : null;
};
