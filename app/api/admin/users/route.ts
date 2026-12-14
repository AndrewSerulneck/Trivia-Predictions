import { NextResponse } from "next/server";
import { listAdminAccounts, listAdminUsersByVenue } from "@/lib/admin";
import { requireAdminAuth } from "@/lib/adminAuth";

// Admin Players page. With `venueId`: that venue's players (points are per venue).
// Without it ("All venues"): one row per account, including accounts with no venue.
export async function GET(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const venueId = (searchParams.get("venueId") ?? "").trim();
  const search = (searchParams.get("search") ?? "").trim();
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const requestedSize = parseInt(searchParams.get("pageSize") ?? "25", 10) || 25;

  try {
    if (!venueId) {
      const result = await listAdminAccounts({ page, pageSize: Math.min(50, Math.max(1, requestedSize)), search });
      return NextResponse.json({ ok: true, ...result });
    }
    const pageSize = Math.min(200, Math.max(1, requestedSize));
    const result = await listAdminUsersByVenue(venueId, { page, pageSize, search });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Failed to load users." },
      { status: 500 }
    );
  }
}
