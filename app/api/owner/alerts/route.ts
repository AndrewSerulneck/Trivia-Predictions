import { NextResponse } from "next/server";
import { listPartnerAlerts, parseAlertCursor } from "@/lib/partnerAlerts/read";
import { requireOwnerAuth, type OwnerAuthContext } from "@/lib/requireOwnerAuth";

const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * GET /api/owner/alerts?before=<nextBefore>: the partner's newest 50 alerts, at all their venues, then older pages
 * (docs/partner-dashboard-cleanup-plan.md Phase 7). Reading marks nothing seen: that is POST /api/owner/alerts/seen.
 */
export async function GET(request: Request) {
  let auth: OwnerAuthContext;
  try {
    auth = await requireOwnerAuth(request);
  } catch (response) {
    return response as Response;
  }
  const before = new URL(request.url).searchParams.get("before");
  const cursor = before ? parseAlertCursor(before) : null;
  if (before && !cursor) return json({ ok: false, error: "Invalid page." }, 400);
  try {
    return json({ ok: true, ...(await listPartnerAlerts(auth, cursor)) });
  } catch (error) {
    console.error("[PartnerAlerts] list-failed", error instanceof Error ? error.message : error);
    return json({ ok: false, error: "Couldn't load your alerts." }, 500);
  }
}
