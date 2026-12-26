import { NextResponse } from "next/server";
import { requireOwnerAuth } from "@/lib/requireOwnerAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * PATCH /api/owner/account/alerts { on } — the signed-in partner's own "Alert emails" switch
 * (docs/partner-dashboard-cleanup-plan.md Phase 9). On by default. The bell shows alerts either way.
 */
const NO_STORE = { "Cache-Control": "no-store" } as const;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

export async function PATCH(request: Request) {
  let auth;
  try {
    auth = await requireOwnerAuth(request);
  } catch (response) {
    return response as Response;
  }

  const body = (await request.json().catch(() => null)) as { on?: unknown } | null;
  if (typeof body?.on !== "boolean") {
    return json({ ok: false, error: "Send on (true or false)." }, 400);
  }
  if (!supabaseAdmin) {
    return json({ ok: false, error: "Server configuration error." }, 500);
  }

  const { error } = await supabaseAdmin.from("venue_owners").update({ alert_emails_enabled: body.on }).eq("id", auth.ownerId);
  if (error) {
    console.error(`[PartnerAlerts] switch-failed owner=${auth.ownerId}: ${error.message}`);
    return json({ ok: false, error: "Couldn't save. Try again." }, 500);
  }
  return json({ ok: true, on: body.on });
}
