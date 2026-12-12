import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { loadLiveTriviaRunway } from "@/lib/liveTriviaRunway";
import { loadStuckWriterRuns, type StuckRun } from "@/lib/questionWriterStuckRuns";

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  try {
    const [runway, stuckRuns] = await Promise.all([
      loadLiveTriviaRunway(),
      // Best effort: the runway still loads if this read fails.
      loadStuckWriterRuns().catch((): StuckRun[] => []),
    ]);
    return NextResponse.json({ ok: true, runway, stuckRuns });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Failed to load the runway." },
      { status: 500 },
    );
  }
}
