import "server-only";

import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * How long a server instance trusts a venue's name and state it has already read. The live coupon asks for them
 * on every wallet load, and they practically never change — but they CAN, so the entry
 * expires (same convention as `getVenueTimezone`).
 */
export const VENUE_NAME_CACHE_TTL_MS = 10 * 60_000;

/** `state` is `venues.state` as stored: loose text, read by lib/alcoholRules.ts. */
export type VenueBasics = { name: string | null; state: string | null };

const venueBasicsCache = new Map<string, { basics: VenueBasics; expiresAtMs: number }>();

/** Test hook: forget every cached venue name. */
export function clearVenueDisplayNameCache(): void {
  venueBasicsCache.clear();
}

/**
 * The name guests see for a venue (`display_name`, else `name`) and its state, or null when they can't be read.
 * A failed read is never an error, and is NOT cached (the next call retries).
 */
export async function getVenueBasics(venueId: string): Promise<VenueBasics | null> {
  const id = String(venueId ?? "").trim();
  if (!id || !supabaseAdmin) return null;
  const nowMs = Date.now();
  const cached = venueBasicsCache.get(id);
  if (cached && cached.expiresAtMs > nowMs) return cached.basics;

  try {
    const { data, error } = await supabaseAdmin
      .from("venues")
      .select("name, display_name, state")
      .eq("id", id)
      .maybeSingle<{ name: string | null; display_name: string | null; state: string | null }>();
    if (error) return null;
    const name = String(data?.display_name ?? "").trim() || String(data?.name ?? "").trim() || null;
    const basics = { name, state: data?.state ?? null };
    venueBasicsCache.set(id, { basics, expiresAtMs: nowMs + VENUE_NAME_CACHE_TTL_MS });
    return basics;
  } catch {
    return null;
  }
}

/** Cosmetic: the live coupon prints it so a coupon forwarded from another bar shows the wrong name. */
export const getVenueDisplayName = async (venueId: string): Promise<string | null> => (await getVenueBasics(venueId))?.name ?? null;
