import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cronAuth";
import { runSocialAutopost } from "@/lib/social/autopost";

/**
 * Posts the games bars asked us to advertise (docs/instagram-growth-plan.md Phase C3). Every hour, in vercel.json. With
 * SOCIAL_AUTOPOST_ENABLED unset it reads nothing and posts nothing.
 */

// It claims posts, so it may not outlive their lease (lib/social/socialPublishRules.ts, SOCIAL_ROUTE_MAX_DURATION_S).
export const maxDuration = 90;

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) return NextResponse.json({ ok: false, error: "Unauthorized cron request." }, { status: 401 });
  try {
    const report = await runSocialAutopost();
    if (report === "off") return NextResponse.json({ ok: true, off: true });
    if (report.due > 0) console.log(`[SocialAutopost] run ${Object.entries(report).map(([name, count]) => `${name}=${count}`).join(" ")}`);
    return NextResponse.json({ ok: true, ...report });
  } catch (error) {
    console.error("[SocialAutopost] run-failed", { error: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json({ ok: false, error: "Automatic posting failed." }, { status: 500 });
  }
}

/** Vercel crons send GET. */
export async function GET(request: Request) {
  return POST(request);
}
