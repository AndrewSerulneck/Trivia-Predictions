import "server-only";

// Snatchphrase guess flow (docs/snatchphrase-plan.md Phase 2): normalize → snatchphrase_submit_guess (the only way a puzzle
// is solved; row-locked, judged on the database's clock) → Prize campaign points → snatchphrase_credit_points (the only
// way the points land; pays once) → broadcast puzzle_solved. The route checks the session and presence first.

import { applyChallengeCampaignPoints } from "@/lib/challengeCampaigns";
import { peekSnatchphrase, serverNowMs, type SnatchphraseRead } from "@/lib/snatchphrase";
import { broadcastSnatchphrase } from "@/lib/snatchphraseBroadcast";
import { normalizeGuess } from "@/lib/snatchphraseNormalize";
import { puzzleSolvedPayload, toPublicState } from "@/lib/snatchphrasePublic";
import { SNATCHPHRASE_GAME_ID } from "@/lib/snatchphraseShared";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { SnatchphraseGuessOutcome, SnatchphraseGuessResult } from "@/types";

type SubmitReply = {
  outcome?: string;
  base_points?: number;
  hidden_at_solve?: number;
  repeat?: boolean;
  winner_username?: string | null;
};

type CreditReply = { outcome?: string; points?: number };

const RPC_OUTCOMES: readonly SnatchphraseGuessOutcome[] = [
  "solved",
  "wrong",
  "eliminated",
  "already_solved",
  "closed",
  "not_started",
  "invalid",
  "not_found",
];

const admin = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

const clampPoints = (n: number): number => Math.max(0, Math.min(1000, Math.round(Number.isFinite(n) ? n : 0)));

const credit = async (puzzleId: string, points: number): Promise<CreditReply | null> => {
  const { data, error } = await admin().rpc("snatchphrase_credit_points", {
    p_puzzle_id: puzzleId,
    p_final_points: clampPoints(points),
  });
  if (error) {
    // The next drive at this venue pays base points 30 s on (credit repair).
    console.error("[snatchphrase] credit-failed", { puzzleId, message: error.message });
    return null;
  }
  return (data ?? null) as CreditReply | null;
};

/**
 * One guess. `venueId` is the player's venue and the room (D13). Every outcome comes back with the room's fresh state
 * for this player, so the phone never has to make a second request to catch up.
 */
export const submitSnatchphraseGuess = async (params: {
  venueId: string;
  userId: string;
  puzzleId: string;
  guess: string;
}): Promise<SnatchphraseGuessResult> => {
  const { venueId, userId, puzzleId } = params;
  const { data, error } = await admin().rpc("snatchphrase_submit_guess", {
    p_puzzle_id: puzzleId,
    p_user_id: userId,
    p_venue_id: venueId,
    p_guess_normalized: normalizeGuess(params.guess),
  });
  if (error) throw new Error(error.message || "snatchphrase_submit_guess failed");
  const reply = (data ?? {}) as SubmitReply;
  const rpcOutcome = RPC_OUTCOMES.includes(reply.outcome as SnatchphraseGuessOutcome)
    ? (reply.outcome as SnatchphraseGuessOutcome)
    : "not_found";

  let points: number | undefined;
  let broadcastSolve = false;
  if (rpcOutcome === "solved") {
    const basePoints = clampPoints(Number(reply.base_points ?? 0));
    let finalPoints = basePoints;
    if (!reply.repeat) {
      // Only the call that won the solve may apply campaign points: each call to that helper adds, so a repeat would count twice.
      const campaign = await applyChallengeCampaignPoints({
        userId,
        venueId,
        gameType: SNATCHPHRASE_GAME_ID,
        basePoints,
      }).catch((campaignError: unknown) => {
        console.error("[snatchphrase] campaign-points-failed", {
          puzzleId,
          message: campaignError instanceof Error ? campaignError.message : String(campaignError),
        });
        return null;
      });
      finalPoints = clampPoints(campaign?.finalPoints ?? basePoints);
      broadcastSolve = true;
    }
    // Idempotent: a repeat (a retry after a timeout) pays only if the first call never got this far.
    const credited = await credit(puzzleId, finalPoints);
    points = credited && typeof credited.points === "number" ? credited.points : finalPoints;
  }

  const read: SnatchphraseRead = await peekSnatchphrase(venueId, userId);
  const state = toPublicState(read.snapshot, { roomId: venueId, viewerUserId: userId, serverNowMs: serverNowMs(read) });

  if (broadcastSolve) {
    const payload = puzzleSolvedPayload(read.snapshot, puzzleId);
    if (payload) await broadcastSnatchphrase(venueId, "puzzle_solved", payload);
  }

  // A guess for a puzzle that's no longer the room's current one (the phone missed the switch).
  const stale =
    (rpcOutcome === "already_solved" || rpcOutcome === "closed" || rpcOutcome === "not_started") &&
    state.puzzle?.id !== puzzleId;

  const result: SnatchphraseGuessResult = { outcome: stale ? "stale" : rpcOutcome, state };
  if (rpcOutcome === "solved") {
    result.points = points;
    result.hiddenAtSolve = Number(reply.hidden_at_solve ?? 0);
  }
  if (rpcOutcome === "already_solved" && !stale) result.winnerName = reply.winner_username ?? null;
  return result;
};
