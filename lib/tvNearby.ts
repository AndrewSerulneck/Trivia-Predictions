import "server-only";

import { calculateDistanceMeters } from "@/lib/geofence";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  parsePairCode,
  TV_NEARBY_MAX,
  TV_NEARBY_RADIUS_METERS,
  type TvNearbyResult,
  type TvNearbyVenue,
} from "@/lib/tvConnectShared";
import { isPlaceholderVenueRow } from "@/lib/venueClaim";

// The nearby list for a TV's connect code (docs/tv-remote-control-plan.md Phase 8, D22–D25).
//
// Anyone who scans the TV's QR sends the phone's location. This writes the venues players can see (`hidden` null or
// false, the filter in lib/venues.ts) whose display is on, within 100 m, onto the pairing row; the TV reads it on its existing status poll
// (lib/tvConnect.ts `readTvPairingStatus`) and the remote confirms one. The phone grants nothing (D23): a faked
// location only offers names a typed display code already reaches, and nothing goes back to the phone but a count.
//
// Cost per scan: one pairing read, one bounded venue read (a latitude/longitude box around the phone), one update.

/** Scans one connect code accepts. A real visit needs one or two; more is someone poking at it. */
export const TV_NEARBY_SCANS_MAX = 5;
/** Concurrent scans of one code race on the scan counter; the loser re-reads this many times. */
const UPDATE_ATTEMPTS = 3;
/** A box this wide can't hold this many venues in this product; the cap only bounds a bad day. */
const BOX_ROW_LIMIT = 200;
const METERS_PER_DEGREE_LAT = 111_320;
/**
 * The box's half-width. 10% over the radius: `calculateDistanceMeters` uses a 6,371 km Earth (111,195 m a degree), so a
 * box of exactly the radius at 111,320 m a degree would miss a venue at 99.9 m due north.
 */
const BOX_METERS = TV_NEARBY_RADIUS_METERS * 1.1;

export const TV_NEARBY_COPY = {
  invalid: "Something went wrong. Try again.",
  expired: "Scan the TV again.",
  tooMany: "Type your code on the TV.",
  unavailable: "Something went wrong. Try again.",
} as const;

export type ScanLocation = { latitude: number; longitude: number };

/**
 * The phone's location from the request body: both numbers and in range → a location; both missing → null (the phone
 * couldn't share it, so the TV says "No venues found nearby"); anything else → "invalid".
 */
export const parseScanLocation = (latitude: unknown, longitude: unknown): ScanLocation | null | "invalid" => {
  if ((latitude === undefined || latitude === null) && (longitude === undefined || longitude === null)) return null;
  if (typeof latitude !== "number" || typeof longitude !== "number") return "invalid";
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return "invalid";
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return "invalid";
  return { latitude, longitude };
};

type VenueRow = {
  id: string;
  name: string | null;
  display_name: string | null;
  latitude: number | null;
  longitude: number | null;
  screen_enabled: boolean | null;
};

/** The name the venue's display shows: `display_name`, else `name` (as `findVenueByDisplayCode`). */
const venueLabel = (row: VenueRow): string => String(row.display_name ?? "").trim() || String(row.name ?? "").trim();

/**
 * Venues players can see, with their display on, within TV_NEARBY_RADIUS_METERS of `at`, nearest first, at most TV_NEARBY_MAX. Postgres has no
 * geo index here, so a latitude/longitude box (a superset of the circle) is narrowed by real distance in JS, as
 * `findNearbyVenue` (lib/nearbyVenue.ts) does. Rows with no pin, and the (0, 0) placeholder rooms, are skipped.
 * Null when the read fails.
 */
export const findTvNearbyVenues = async (at: ScanLocation): Promise<TvNearbyVenue[] | null> => {
  if (!supabaseAdmin) return null;
  const latDelta = BOX_METERS / METERS_PER_DEGREE_LAT;
  const cosLat = Math.abs(Math.cos((at.latitude * Math.PI) / 180));
  const lngDelta = cosLat < 1e-6 ? 360 : BOX_METERS / (METERS_PER_DEGREE_LAT * cosLat);

  let query = supabaseAdmin
    .from("venues")
    .select("id, name, display_name, latitude, longitude, screen_enabled")
    .or("hidden.is.null,hidden.eq.false")
    .gte("latitude", at.latitude - latDelta)
    .lte("latitude", at.latitude + latDelta);
  // Near a pole or across the antimeridian the longitude box isn't one interval: drop it (the band is still tiny).
  if (at.longitude - lngDelta >= -180 && at.longitude + lngDelta <= 180) {
    query = query.gte("longitude", at.longitude - lngDelta).lte("longitude", at.longitude + lngDelta);
  }
  const { data, error } = await query.order("latitude", { ascending: true }).limit(BOX_ROW_LIMIT);
  if (error) {
    console.error("[TvNearby] venues-failed", { message: error.message });
    return null;
  }

  const found: Array<TvNearbyVenue & { distance: number }> = [];
  for (const row of (data ?? []) as VenueRow[]) {
    // A display that is off 404s, and the TV would reopen that 404 on every launch. Null counts as on.
    if (row.screen_enabled === false) continue;
    if (row.latitude === null || row.longitude === null) continue;
    if (!Number.isFinite(row.latitude) || !Number.isFinite(row.longitude)) continue;
    if (isPlaceholderVenueRow(row)) continue;
    const name = venueLabel(row);
    if (!name) continue;
    const distance = calculateDistanceMeters(at, { latitude: row.latitude, longitude: row.longitude });
    if (distance <= TV_NEARBY_RADIUS_METERS) found.push({ venueId: row.id, name, distance });
  }
  found.sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name));
  return found.slice(0, TV_NEARBY_MAX).map(({ venueId, name }) => ({ venueId, name }));
};

type PairingRow = { id: string; venue_id: string | null; expires_at: string; nearby_scans: number | null };

/**
 * Records one scan of the code `rawPairCode`: the venues near `location` (none when the phone couldn't share it) replace
 * whatever an earlier scan wrote. The code must exist, be unexpired and unclaimed, and have scans left. The write is
 * conditional on the scan count read, so two racing scans can't both use the last slot.
 */
export const recordTvPairingNearby = async (
  rawPairCode: unknown,
  location: ScanLocation | null,
  nowMs: number = Date.now(),
): Promise<TvNearbyResult> => {
  const pairCode = parsePairCode(rawPairCode);
  if (!pairCode) return { ok: false, code: "invalid", error: TV_NEARBY_COPY.invalid };
  if (!supabaseAdmin) return { ok: false, code: "unavailable", error: TV_NEARBY_COPY.unavailable };
  const nowIso = new Date(nowMs).toISOString();

  let venues: TvNearbyVenue[] | null = null;
  for (let attempt = 0; attempt < UPDATE_ATTEMPTS; attempt += 1) {
    const { data: row, error } = await supabaseAdmin
      .from("tv_device_pairings")
      .select("id, venue_id, expires_at, nearby_scans")
      .eq("pair_code", pairCode)
      .maybeSingle<PairingRow>();
    if (error) {
      console.error("[TvNearby] pairing-failed", { message: error.message });
      return { ok: false, code: "unavailable", error: TV_NEARBY_COPY.unavailable };
    }
    if (!row || row.venue_id !== null || Date.parse(row.expires_at) <= nowMs) {
      return { ok: false, code: "expired", error: TV_NEARBY_COPY.expired };
    }
    const scans = Math.max(0, Number(row.nearby_scans ?? 0));
    if (scans >= TV_NEARBY_SCANS_MAX) return { ok: false, code: "too_many", error: TV_NEARBY_COPY.tooMany };

    // Read the venues once, after the code checks out (a dead code costs no venue read).
    if (venues === null) {
      venues = location ? await findTvNearbyVenues(location) : [];
      if (venues === null) return { ok: false, code: "unavailable", error: TV_NEARBY_COPY.unavailable };
    }

    const stored = venues.map(({ venueId, name }) => ({ id: venueId, name }));
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("tv_device_pairings")
      .update({ nearby: stored, nearby_at: nowIso, nearby_scans: scans + 1 })
      .eq("id", row.id)
      .eq("nearby_scans", scans)
      .is("venue_id", null)
      .gt("expires_at", nowIso)
      .select("id");
    if (updateError) {
      console.error("[TvNearby] update-failed", { message: updateError.message });
      return { ok: false, code: "unavailable", error: TV_NEARBY_COPY.unavailable };
    }
    if (updated && updated.length > 0) return { ok: true, count: venues.length };
    // Another scan, a claim or the expiry got there first: read again and decide afresh.
  }
  return { ok: false, code: "unavailable", error: TV_NEARBY_COPY.unavailable };
};

/** The stored list as the TV reads it, or null. Defensive: the column is written only above, but it is jsonb. */
export const parseStoredNearby = (value: unknown): TvNearbyVenue[] | null => {
  if (!Array.isArray(value)) return null;
  const venues: TvNearbyVenue[] = [];
  for (const item of value.slice(0, TV_NEARBY_MAX)) {
    const entry = item as { id?: unknown; name?: unknown } | null;
    if (typeof entry?.id !== "string" || typeof entry.name !== "string") continue;
    const venueId = entry.id.trim();
    const name = entry.name.trim();
    if (venueId && name) venues.push({ venueId, name });
  }
  return venues;
};
