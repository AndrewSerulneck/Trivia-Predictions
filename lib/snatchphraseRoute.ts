import "server-only";

// What the three Snatchphrase routes share (docs/snatchphrase-plan.md "API routes"): the switch, who the player is, and
// whether this request may drive the room or only look.

import { NextResponse } from "next/server";
import { driveSnatchphrase, isUuid, peekSnatchphrase, serverNowMs, type SnatchphraseRead } from "@/lib/snatchphrase";
import { toPublicState } from "@/lib/snatchphrasePublic";
import { isSnatchphraseEnabled } from "@/lib/snatchphraseShared";
import { countSnatchphrase } from "@/lib/snatchphraseUsageCounter";
import { resolveRequestUserId } from "@/lib/serverSession";
import { isVenuePresenceLive, isVenuePresenceMutationEnforcementEnabled } from "@/lib/venuePresence";
import type { SnatchphrasePublicState } from "@/types";

/** Every Snatchphrase reply is per player and changes every few seconds: never cached anywhere. */
export const NO_STORE = { "Cache-Control": "no-store" } as const;

export const snatchphraseJson = (body: Record<string, unknown>, status = 200): NextResponse =>
  NextResponse.json(body, { status, headers: NO_STORE });

/** The switch is off (D12): the routes don't exist. Checked before anything is read. */
export const snatchphraseOff = (): NextResponse | null =>
  isSnatchphraseEnabled() ? null : snatchphraseJson({ ok: false, error: "Not found." }, 404);

const MAX_VENUE_ID = 128;

/** A venue id as the client sent it, or "" if it can't be one. */
export const cleanVenueId = (value: unknown): string => {
  const id = typeof value === "string" ? value.trim() : "";
  return id.length > 0 && id.length <= MAX_VENUE_ID ? id : "";
};

/**
 * The player a request is for: the signed session's (the claim must match it) or, with no SESSION_SECRET (local dev),
 * the claim. `forbidden` = a claim the session doesn't back. A player id is always a uuid.
 */
export const snatchphrasePlayer = (request: Request, claimed: unknown): { userId: string | null; forbidden: boolean } => {
  const { userId, forbidden } = resolveRequestUserId(request, typeof claimed === "string" ? claimed : null);
  if (forbidden) return { userId: null, forbidden: true };
  return { userId: isUuid(userId) ? userId : null, forbidden: false };
};

/**
 * Driving a room is playing, so it needs a player and, with VENUE_PRESENCE_ENFORCEMENT on, that player at the bar (as
 * Category Blitz's sessions GET). Anyone else only looks. One read-only presence row; no telemetry. The database also
 * checks the player belongs to this venue (snatchphrase_drive peeks for anyone else), so this needs no venue read.
 */
export const mayDrive = async (userId: string | null, venueId: string): Promise<boolean> => {
  if (!userId) return false;
  if (!isVenuePresenceMutationEnforcementEnabled()) return true;
  return isVenuePresenceLive({ userId, venueId });
};

export const stateFor = (read: SnatchphraseRead, venueId: string, userId: string | null): SnatchphrasePublicState =>
  toPublicState(read.snapshot, { roomId: venueId, viewerUserId: userId, serverNowMs: serverNowMs(read) });

/** Drives (when allowed) or peeks, and replies with the room's state for this player. Shared by state GET and kick. */
export const driveOrPeekReply = async (params: {
  venueId: string;
  userId: string | null;
  drive: boolean;
  kind: "state" | "kick";
}): Promise<NextResponse> => {
  const { venueId, userId, drive, kind } = params;
  countSnatchphrase(drive ? kind : "peek", venueId);
  if (drive) {
    const driven = await driveSnatchphrase(venueId, userId);
    if (!driven.ok) return snatchphraseJson({ ok: false, error: "Venue not found." }, 404);
    return snatchphraseJson({ ok: true, state: stateFor(driven.read, venueId, userId) });
  }
  const read = await peekSnatchphrase(venueId, userId);
  return snatchphraseJson({ ok: true, state: stateFor(read, venueId, userId) });
};

export const snatchphraseError = (error: unknown, fallback: string): NextResponse => {
  console.error("[snatchphrase] route-failed", { message: error instanceof Error ? error.message : String(error) });
  return snatchphraseJson({ ok: false, error: fallback }, 500);
};
