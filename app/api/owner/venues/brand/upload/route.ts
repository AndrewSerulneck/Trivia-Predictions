import { ownsVenue } from "@/lib/ownerSchedule";
import { requireOwnerAuth } from "@/lib/requireOwnerAuth";
import { venueBrandUploadResponse } from "@/lib/venueBrandStore";

/**
 * POST /api/owner/venues/brand/upload { venueId, kind: "logo" | "photo", type } — a signed address for one new file, which the
 * browser sends straight to storage (never through Vercel). Nothing shows until PATCH /api/owner/venues/brand has checked it.
 */
const refuse = (error: string, status: number) => Response.json({ ok: false, error }, { status });

export async function POST(request: Request) {
  let auth;
  try {
    auth = await requireOwnerAuth(request);
  } catch (response) {
    return response as Response;
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const venueId = typeof body?.venueId === "string" ? body.venueId.trim() : "";
  if (!body || !venueId) return refuse("venueId is required.", 400);
  if (!ownsVenue(auth, venueId)) return refuse("You do not have access to this venue.", 403);
  return venueBrandUploadResponse(venueId, body);
}
