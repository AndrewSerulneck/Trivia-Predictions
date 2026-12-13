import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import { decideAnswer, isVerdictKey, readAnswerDisagreements } from "@/lib/liveTriviaVerdicts";
import { REVIEW_NO_CACHE } from "@/lib/triviaReviewTransport";

// Question Review → Answers (docs/admin-simplification-plan.md Phase 13 step 3): Live answers where the judge said
// right and the second check said no. Andrew's Accept / Reject is saved as 'admin'; an accepted answer joins the key at
// the next Publish. Free: no paid calls.

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: REVIEW_NO_CACHE });

export async function GET(request: Request) {
  try {
    const auth = await requireAdminAuth(request);
    if (!auth.ok) return json({ ok: false, error: auth.error }, auth.status);
    return json({ ok: true, items: await readAnswerDisagreements() });
  } catch {
    return json({ ok: false, error: "Couldn't load answers." }, 500);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminAuth(request);
    if (!auth.ok) return json({ ok: false, error: auth.error }, auth.status);
    const body = (await request.json().catch(() => ({}))) as { action?: unknown; key?: unknown };
    if ((body.action !== "accept" && body.action !== "reject") || !isVerdictKey(body.key)) {
      return json({ ok: false, error: "Invalid request." }, 400);
    }
    const { questionSlug, keyHash, normalizedAnswer, promptVersion } = body.key;
    const decided = await decideAnswer({ questionSlug, keyHash, normalizedAnswer, promptVersion }, body.action === "accept");
    // F-D6 (CR-D.3): no row changed, so it was decided already (e.g. in another tab); nothing was saved.
    if (!decided) return json({ ok: false, error: "Already decided." }, 409);
    return json({ ok: true, decided });
  } catch {
    return json({ ok: false, error: "Save failed." }, 500);
  }
}
