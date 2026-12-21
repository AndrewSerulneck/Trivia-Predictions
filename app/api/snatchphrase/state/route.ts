import {
  snatchphraseError,
  snatchphraseJson,
  snatchphraseOff,
  snatchphrasePlayer,
  cleanVenueId,
  driveOrPeekReply,
  mayDrive,
} from "@/lib/snatchphraseRoute";

/**
 * GET /api/snatchphrase/state?venueId=&userId=[&peek=1] (docs/snatchphrase-plan.md "API routes")
 *
 * The open game page's read. Without `peek`, from a player who may play here (session-backed, and at the bar when
 * presence is enforced), it also DRIVES the room: starts a match, reveals letters, moves to the next puzzle. That is
 * the only way besides POST /kick that a Snatchphrase room advances (D1: it sleeps when nobody is on the page).
 * With `peek=1`, or from anyone else, it only looks. A userId the session doesn't back is treated as no player (look
 * only), as Category Blitz's sessions GET does. Replies `{ ok, state }` (SnatchphrasePublicState), never cached.
 */
export async function GET(request: Request) {
  const off = snatchphraseOff();
  if (off) return off;
  try {
    const { searchParams } = new URL(request.url);
    const venueId = cleanVenueId(searchParams.get("venueId"));
    if (!venueId) return snatchphraseJson({ ok: false, error: "venueId is required." }, 400);
    const { userId } = snatchphrasePlayer(request, searchParams.get("userId"));
    const drive = searchParams.get("peek") !== "1" && (await mayDrive(userId, venueId));
    return await driveOrPeekReply({ venueId, userId, drive, kind: "state" });
  } catch (error) {
    return snatchphraseError(error, "Failed to load the game.");
  }
}
