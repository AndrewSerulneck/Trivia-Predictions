import { NextResponse } from "next/server";
import { requireOwnerAuth } from "@/lib/requireOwnerAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * PATCH /api/owner/venues/sound { venueId, on } — the partner's switch for the TV's game sounds
 * (docs/crowd-sourced-tv-display-plan.md Phase 6, D10). Off by default. Owner auth and "the venue is theirs" are checked
 * before the write. The TV picks the change up on its next read.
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

  const body = (await request.json().catch(() => ({}))) as { venueId?: unknown; on?: unknown };
  const venueId = typeof body.venueId === "string" ? body.venueId.trim() : "";
  if (!venueId || typeof body.on !== "boolean") {
    return json({ ok: false, error: "Send venueId and on (true or false)." }, 400);
  }
  if (!auth.venueIds.includes(venueId)) {
    return json({ ok: false, error: "You do not have access to this venue." }, 403);
  }
  if (!supabaseAdmin) {
    return json({ ok: false, error: "Server configuration error." }, 500);
  }

  const { error } = await supabaseAdmin.from("venues").update({ screen_sound_enabled: body.on }).eq("id", venueId);
  if (error) {
    return json({ ok: false, error: "Couldn't save. Try again." }, 500);
  }
  return json({ ok: true, on: body.on });
}
