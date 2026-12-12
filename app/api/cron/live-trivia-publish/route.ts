import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cronAuth";
import { AUTO_PUBLISH_DAYS, autoPublishLive } from "@/lib/liveTriviaAutoPublish";
import { LiveReviewError } from "@/lib/liveTriviaReview";

// Weekly automatic Live Publish (docs/admin-simplification-plan.md Phase 7, D12). Called by the Trivia Nightly
// workflow (not a Vercel cron), CRON_SECRET-gated. Publishes only what Andrew kept; see lib/liveTriviaAutoPublish.ts.
// `?dryRun=1` checks the secret and reports what it would do, without publishing.
export const maxDuration = 120;

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized cron request." }, { status: 401 });
  }
  const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
  try {
    const outcome = await autoPublishLive({ dryRun });
    return NextResponse.json({ ok: true, everyDays: AUTO_PUBLISH_DAYS, ...outcome });
  } catch (error) {
    const message = error instanceof LiveReviewError ? error.message : "Publish failed.";
    console.warn(`[live-trivia-publish] ${message}`);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
