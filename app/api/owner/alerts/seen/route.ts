import { NextResponse } from "next/server";
import { isAlertTimestamp, markPartnerAlertsSeen } from "@/lib/partnerAlerts/read";
import { requireOwnerAuth, type OwnerAuthContext } from "@/lib/requireOwnerAuth";

const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * POST /api/owner/alerts/seen { seenAt }: `seenAt` is the `createdAt` of the newest alert the partner was shown, unchanged,
 * so one that arrived while they were reading stays new.
 */
export async function POST(request: Request) {
  let auth: OwnerAuthContext;
  try {
    auth = await requireOwnerAuth(request);
  } catch (response) {
    return response as Response;
  }
  const body = (await request.json().catch(() => null)) as { seenAt?: unknown } | null;
  if (!isAlertTimestamp(body?.seenAt)) return json({ ok: false, error: "seenAt is required." }, 400);
  try {
    await markPartnerAlertsSeen(auth, body.seenAt);
    return json({ ok: true });
  } catch (error) {
    console.error("[PartnerAlerts] seen-failed", error instanceof Error ? error.message : error);
    return json({ ok: false, error: "Couldn't update your alerts." }, 500);
  }
}
