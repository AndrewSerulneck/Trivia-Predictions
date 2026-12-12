import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { loadLiveTriviaRunway } from "@/lib/liveTriviaRunway";

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  try {
    return NextResponse.json({ ok: true, runway: await loadLiveTriviaRunway() });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Failed to load the runway." },
      { status: 500 },
    );
  }
}
