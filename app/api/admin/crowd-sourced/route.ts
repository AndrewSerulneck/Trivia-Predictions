import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { correctVerdict, getCrowdSourcedOverview, parseCorrection } from "@/lib/crowdSourced/server/admin";

// Admin panel for Crowd Sourced (lib/crowdSourced/server/admin.ts). Admin-only and deliberately NOT behind the game's
// flag, so verdicts can be checked in rehearsal. It shows the hidden answers: never open it to a player or partner.

export const dynamic = "force-dynamic";

const reply = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return reply({ ok: false, error: auth.error }, auth.status);
  const result = await getCrowdSourcedOverview();
  return result.ok ? reply({ ok: true, overview: result.value }) : reply({ ok: false, error: result.error }, result.status);
}

export async function POST(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) return reply({ ok: false, error: auth.error }, auth.status);
  const change = parseCorrection(await request.json().catch(() => null));
  if (!change) return reply({ ok: false, error: "Nothing to change." }, 400);
  const result = await correctVerdict(change, auth.adminUsername);
  return result.ok ? reply({ ok: true }) : reply({ ok: false, error: result.error }, result.status);
}
