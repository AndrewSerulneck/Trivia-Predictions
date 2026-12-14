import {
  catchphraseError,
  catchphraseJson,
  catchphraseOff,
  catchphrasePlayer,
  cleanVenueId,
  driveOrPeekReply,
  mayDrive,
} from "@/lib/catchphraseRoute";

/**
 * POST /api/catchphrase/kick { venueId, userId } (docs/catchphrase-plan.md "Kick → broadcast protocol")
 *
 * An open game page's nudge at a clock boundary (a letter due, a card over), sent only when the matching broadcast
 * hasn't arrived 0–1.5 s after it. The room advances only if the database's clock says the step is really due, and
 * only one of many simultaneous kicks broadcasts it. Needs a player (401 none, 403 a claim the session doesn't back);
 * a player not at the bar only looks. Replies exactly what GET /state would.
 */
export async function POST(request: Request) {
  const off = catchphraseOff();
  if (off) return off;
  try {
    const body = (await request.json().catch(() => null)) as { venueId?: unknown; userId?: unknown } | null;
    const venueId = cleanVenueId(body?.venueId);
    if (!venueId) return catchphraseJson({ ok: false, error: "venueId is required." }, 400);
    const { userId, forbidden } = catchphrasePlayer(request, body?.userId);
    if (forbidden) return catchphraseJson({ ok: false, error: "Forbidden." }, 403);
    if (!userId) return catchphraseJson({ ok: false, error: "Sign in to play." }, 401);
    return await driveOrPeekReply({ venueId, userId, drive: await mayDrive(userId, venueId), kind: "kick" });
  } catch (error) {
    return catchphraseError(error, "Failed to update the game.");
  }
}
