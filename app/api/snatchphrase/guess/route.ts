import { isUuid } from "@/lib/snatchphrase";
import { submitSnatchphraseGuess } from "@/lib/snatchphraseGuess";
import { countSnatchphrase } from "@/lib/snatchphraseUsageCounter";
import { snatchphraseError, snatchphraseJson, snatchphraseOff, snatchphrasePlayer, cleanVenueId } from "@/lib/snatchphraseRoute";
import { maybeRequireActiveVenuePresence, venuePresenceErrorResponse } from "@/lib/venuePresence";

const MAX_GUESS_CHARS = 200;

/**
 * POST /api/snatchphrase/guess { venueId, puzzleId, guess, userId } (docs/snatchphrase-plan.md "API routes")
 *
 * One guess at the current puzzle. Needs a player (401 none, 403 a claim the session doesn't back) at the bar when
 * presence is enforced. The database decides, on its own clock: `solved` (points) · `wrong` (out of this puzzle) ·
 * `eliminated` (already out) · `already_solved` (winnerName) · `closed` · `not_started` · `invalid` (no strike) ·
 * `not_found` · `stale` (a puzzle the room has moved past). Sending the same guess again returns the stored outcome
 * and costs no second strike. Every reply carries the room's fresh state for this player.
 */
export async function POST(request: Request) {
  const off = snatchphraseOff();
  if (off) return off;
  try {
    const body = (await request.json().catch(() => null)) as
      | { venueId?: unknown; puzzleId?: unknown; guess?: unknown; userId?: unknown }
      | null;
    const venueId = cleanVenueId(body?.venueId);
    const puzzleId = body?.puzzleId;
    const guess = body?.guess;
    if (!venueId || !isUuid(puzzleId) || typeof guess !== "string" || guess.length > MAX_GUESS_CHARS) {
      return snatchphraseJson({ ok: false, error: "venueId, puzzleId and guess are required." }, 400);
    }
    const { userId, forbidden } = snatchphrasePlayer(request, body?.userId);
    if (forbidden) return snatchphraseJson({ ok: false, error: "Forbidden." }, 403);
    if (!userId) return snatchphraseJson({ ok: false, error: "Sign in to play." }, 401);

    await maybeRequireActiveVenuePresence({ userId, venueId });
    countSnatchphrase("guess", venueId);
    const result = await submitSnatchphraseGuess({ venueId, userId, puzzleId, guess });
    return snatchphraseJson({ ok: true, ...result });
  } catch (error) {
    const presence = venuePresenceErrorResponse(error);
    if (presence) {
      presence.headers.set("Cache-Control", "no-store");
      return presence;
    }
    return snatchphraseError(error, "Failed to submit the guess.");
  }
}
