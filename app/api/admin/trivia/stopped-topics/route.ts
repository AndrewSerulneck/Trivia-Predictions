import { NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/adminAuth";
import {
  TopicStopError,
  isTopicStopGame,
  isTopicStopId,
  isTopicStopIds,
  listTopicStops,
  previewTopicStop,
  removeTopicStop,
  stopTopic,
  undoTopicStop,
} from "@/lib/questionTopicStops";
import { REVIEW_NO_CACHE } from "@/lib/triviaReviewTransport";

// Stopped topics (docs/question-topic-stop-plan.md Phase 3). Free: database reads and one RPC per action.

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: REVIEW_NO_CACHE });

const fail = (error: unknown) =>
  error instanceof TopicStopError
    ? json({ ok: false, error: error.message }, error.status)
    : json({ ok: false, error: "Couldn't do that. Try again." }, 500);

const invalid = () => json({ ok: false, error: "Invalid request." }, 400);

export async function GET(request: Request) {
  try {
    const auth = await requireAdminAuth(request);
    if (!auth.ok) return json({ ok: false, error: auth.error }, auth.status);
    return json({ ok: true, stops: await listTopicStops() });
  } catch (error) {
    return fail(error);
  }
}

type PostBody = { action?: unknown; stopId?: unknown; term?: unknown; game?: unknown; id?: unknown; live?: unknown; speed?: unknown; existed?: unknown };

export async function POST(request: Request) {
  try {
    const auth = await requireAdminAuth(request);
    if (!auth.ok) return json({ ok: false, error: auth.error }, auth.status);
    const body = ((await request.json().catch(() => null)) ?? {}) as PostBody;

    if (body.action === "preview" || body.action === "stop") {
      if (!isTopicStopGame(body.game) || !isTopicStopId(body.id)) return invalid();
      const clicked = { game: body.game, id: body.id };
      if (body.action === "stop") {
        if (!isTopicStopId(body.stopId)) return invalid();
        return json({ ok: true, ...(await stopTopic(body.stopId, body.term, clicked, `admin:${auth.adminUsername}`)) });
      }
      const questions = await previewTopicStop(body.term, clicked);
      return json({ ok: true, count: questions.length, questions });
    }
    if (body.action === "undo") {
      if (!isTopicStopId(body.id) || !isTopicStopIds(body.live) || !isTopicStopIds(body.speed) || typeof body.existed !== "boolean") return invalid();
      return json({ ok: true, ...(await undoTopicStop(body.id, body.live, body.speed, body.existed)) });
    }
    if (body.action === "remove") {
      if (!isTopicStopId(body.id)) return invalid();
      return json({ ok: true, removed: await removeTopicStop(body.id) });
    }
    return json({ ok: false, error: "Unknown action." }, 400);
  } catch (error) {
    return fail(error);
  }
}
