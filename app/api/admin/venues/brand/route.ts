import { requireAdminAuth } from "@/lib/adminAuth";
import { parseVenueBrandChange, venueBrandChangeResponse, venueBrandGetResponse } from "@/lib/venueBrandStore";

/**
 * Admin twin of /api/owner/venues/brand (docs/instagram-growth-plan.md Phase B1): see a bar's pictures, and take one down.
 * It can only remove; adding is the bar's own choice.
 */

const refuse = (error: string, status: number) => Response.json({ ok: false, error }, { status });

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return refuse(auth.error, auth.status);
  const venueId = new URL(request.url).searchParams.get("venueId")?.trim() ?? "";
  return venueId ? venueBrandGetResponse(venueId) : refuse("venueId is required.", 400);
}

export async function PATCH(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return refuse(auth.error, auth.status);
  const body = (await request.json().catch(() => null)) as { venueId?: unknown; change?: unknown } | null;
  const venueId = typeof body?.venueId === "string" ? body.venueId.trim() : "";
  if (!venueId) return refuse("venueId is required.", 400);
  const change = parseVenueBrandChange(body?.change);
  if (change?.type !== "remove") return refuse("Invalid request.", 400);
  return venueBrandChangeResponse(venueId, change);
}
