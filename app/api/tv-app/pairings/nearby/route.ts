import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { TV_NEARBY_COPY, parseScanLocation, recordTvPairingNearby } from "@/lib/tvNearby";
import { parsePairCode, type TvNearbyResult } from "@/lib/tvConnectShared";

/**
 * POST /api/tv-app/pairings/nearby — a phone that scanned a TV's QR sends `{ code, latitude, longitude }` (or just
 * `{ code }` when it couldn't get a location). The venues players can see within 100 m go to that TV, which lists them
 * for the remote (docs/tv-remote-control-plan.md Phase 8, D22–D25). Public: no sign-in, and the phone grants nothing
 * (D23). It learns only how many were found; no names, ids or coordinates come back. Per-IP limited; each code also
 * takes at most a few scans.
 */
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 512;

const json = (body: TvNearbyResult, status = 200, headers: Record<string, string> = {}) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

const invalid = () => json({ ok: false, code: "invalid", error: TV_NEARBY_COPY.invalid }, 400);

export const POST = async (request: Request) => {
  const raw = await request.text().catch(() => "");
  if (raw.length > MAX_BODY_BYTES) return invalid();
  let body: { code?: unknown; latitude?: unknown; longitude?: unknown } = {};
  try {
    const parsed: unknown = JSON.parse(raw || "{}");
    if (parsed && typeof parsed === "object") body = parsed as typeof body;
  } catch {
    return invalid();
  }
  // A malformed request never costs a database read or a rate-limit slot.
  const code = parsePairCode(body.code);
  const location = parseScanLocation(body.latitude, body.longitude);
  if (!code || location === "invalid") return invalid();

  const limit = await rateLimit(request, "tvPairNearby");
  if (!limit.allowed) {
    return json(
      { ok: false, code: limit.unavailable ? "unavailable" : "rate_limited", error: "Try again in a minute." },
      limit.unavailable ? 503 : 429,
      { "Retry-After": String(Math.max(1, limit.retryAfterSeconds)) },
    );
  }

  const result = await recordTvPairingNearby(code, location);
  if (result.ok) return json(result);
  const status = result.code === "expired" ? 410 : result.code === "too_many" ? 429 : result.code === "invalid" ? 400 : 503;
  return json(result, status);
};
