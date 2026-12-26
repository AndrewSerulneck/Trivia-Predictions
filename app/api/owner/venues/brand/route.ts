import { ownsVenue } from "@/lib/ownerSchedule";
import { requireOwnerAuth } from "@/lib/requireOwnerAuth";
import { parseVenueBrandChange, venueBrandChangeResponse, venueBrandGetResponse } from "@/lib/venueBrandStore";

/**
 * GET /api/owner/venues/brand?venueId= — the bar's own logo, photos and color (docs/instagram-growth-plan.md Phase B1).
 * PATCH /api/owner/venues/brand { venueId, change } — one change: add an uploaded picture, remove one, or set the color.
 * Owner auth and "the venue is theirs" are checked BEFORE any read or write.
 */

const refuse = (error: string, status: number) => Response.json({ ok: false, error }, { status });

export async function GET(request: Request) {
  let auth;
  try {
    auth = await requireOwnerAuth(request);
  } catch (response) {
    return response as Response;
  }
  const venueId = new URL(request.url).searchParams.get("venueId")?.trim() ?? "";
  if (!venueId) return refuse("venueId is required.", 400);
  if (!ownsVenue(auth, venueId)) return refuse("You do not have access to this venue.", 403);
  return venueBrandGetResponse(venueId);
}

export async function PATCH(request: Request) {
  let auth;
  try {
    auth = await requireOwnerAuth(request);
  } catch (response) {
    return response as Response;
  }
  const body = (await request.json().catch(() => null)) as { venueId?: unknown; change?: unknown } | null;
  const venueId = typeof body?.venueId === "string" ? body.venueId.trim() : "";
  if (!venueId) return refuse("venueId is required.", 400);
  if (!ownsVenue(auth, venueId)) return refuse("You do not have access to this venue.", 403);
  const change = parseVenueBrandChange(body?.change);
  if (!change) return refuse("Invalid request.", 400);
  return venueBrandChangeResponse(venueId, change);
}
