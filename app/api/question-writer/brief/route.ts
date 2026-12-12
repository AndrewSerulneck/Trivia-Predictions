import { NextResponse } from "next/server";
import { BriefError, buildBrief, liveCategoryWeights, livePaceFromRunway } from "@/lib/question-writer/brief.cjs";
import { loadLiveTriviaRunway } from "@/lib/liveTriviaRunway";
import { isWriterAuthorized } from "@/lib/questionWriterAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Today's writing brief for the private writer repo (docs/speed-trivia-backlog-and-quality-plan.md Phase 4b).
// Two bounded reads per call; called about once a day per game. Live adds the runway (a few paged reads, cached
// 10 minutes): the night's ask follows each category's no-repeat floor (admin simplification CR-B.4, D17) and the
// weights order it. If the runway fails, the night is one category of 40, the least recently written (CR-B.2).
export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

const readLivePlan = async () => {
  try {
    const runway = await loadLiveTriviaRunway();
    return { liveWeights: liveCategoryWeights(runway.categories), livePace: livePaceFromRunway(runway) };
  } catch {
    console.warn("[question-writer] brief: runway unavailable, one category tonight.");
    return { liveWeights: null, livePace: null };
  }
};

export async function GET(request: Request) {
  if (!isWriterAuthorized(request)) return json({ ok: false, error: "Unauthorized." }, 401);
  if (!supabaseAdmin) return json({ ok: false, error: "Unavailable." }, 503);
  try {
    const game = new URL(request.url).searchParams.get("game") ?? "";
    const live = game === "live" ? await readLivePlan() : { liveWeights: null, livePace: null };
    const brief = await buildBrief({ client: supabaseAdmin, game, ...live });
    return json({ ok: true, ...brief });
  } catch (error) {
    if (error instanceof BriefError && error.code === "game_not_ready") return json({ ok: false, error: error.message }, 404);
    return json({ ok: false, error: "Unavailable." }, 503);
  }
}
