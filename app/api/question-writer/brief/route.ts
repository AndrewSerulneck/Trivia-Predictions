import { NextResponse } from "next/server";
import { BriefError, buildBrief, liveCategoryWeights } from "@/lib/question-writer/brief.cjs";
import { loadLiveTriviaRunway } from "@/lib/liveTriviaRunway";
import { isWriterAuthorized } from "@/lib/questionWriterAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Today's writing brief for the private writer repo (docs/speed-trivia-backlog-and-quality-plan.md Phase 4b).
// Two bounded reads per call; called about once a day per game. Live adds the runway (a few paged reads, cached
// 10 minutes) to aim the night at categories behind target (admin simplification Phase 7); if it fails, every weight is
// 1 and the night goes to the least recently written category (CR-B.2).
export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

const readLiveWeights = async (): Promise<Record<string, number> | null> => {
  try {
    return liveCategoryWeights((await loadLiveTriviaRunway()).categories);
  } catch {
    console.warn("[question-writer] brief: runway unavailable, even weights.");
    return null;
  }
};

export async function GET(request: Request) {
  if (!isWriterAuthorized(request)) return json({ ok: false, error: "Unauthorized." }, 401);
  if (!supabaseAdmin) return json({ ok: false, error: "Unavailable." }, 503);
  try {
    const game = new URL(request.url).searchParams.get("game") ?? "";
    const liveWeights = game === "live" ? await readLiveWeights() : null;
    const brief = await buildBrief({ client: supabaseAdmin, game, liveWeights });
    return json({ ok: true, ...brief });
  } catch (error) {
    if (error instanceof BriefError && error.code === "game_not_ready") return json({ ok: false, error: error.message }, 404);
    return json({ ok: false, error: "Unavailable." }, 503);
  }
}
