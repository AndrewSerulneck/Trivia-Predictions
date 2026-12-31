import { NextResponse } from "next/server";
import { submitLiveShowdownAnswer } from "@/lib/liveShowdownSubmission";
import { resolveRequestUserId } from "@/lib/serverSession";
import { maybeRequireActiveVenuePresence, venuePresenceErrorResponse } from "@/lib/venuePresence";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      userId?: string;
      venueId?: string;
      scheduleId?: string;
      roundNumber?: number;
      questionIndex?: number;
      submittedAnswer?: string;
      occurrenceDate?: string;
    };

    // The player is the signed session's, as on every other route that saves for one.
    const actor = resolveRequestUserId(request, body.userId);
    if (actor.forbidden || !actor.userId) {
      return NextResponse.json({ ok: false, error: "Rejoin your venue to play." }, { status: 403 });
    }

    const userId = actor.userId;
    const venueId = String(body.venueId ?? "").trim();
    const scheduleId = String(body.scheduleId ?? "").trim();
    const submittedAnswer = String(body.submittedAnswer ?? "").trim();
    const roundNumber = Number(body.roundNumber);
    const questionIndex = Number(body.questionIndex);
    // Accept client hint but server derives the authoritative value independently.
    const occurrenceDateHint = String(body.occurrenceDate ?? "").trim() || undefined;

    if (!venueId || !scheduleId || !submittedAnswer || !Number.isFinite(roundNumber) || !Number.isFinite(questionIndex)) {
      return NextResponse.json(
        {
          ok: false,
          error: "venueId, scheduleId, roundNumber, questionIndex, and submittedAnswer are required.",
        },
        { status: 400 }
      );
    }

    await maybeRequireActiveVenuePresence({ userId, venueId });

    const result = await submitLiveShowdownAnswer({
      userId,
      venueId,
      scheduleId,
      roundNumber,
      questionIndex,
      submittedAnswer,
      occurrenceDate: occurrenceDateHint,
    });

    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const presenceResponse = venuePresenceErrorResponse(error);
    if (presenceResponse) return presenceResponse;

    const message = error instanceof Error ? error.message : "Failed to submit answer.";
    const isOver = /only accepted during the answering phase|currently active|question has ended/i.test(message);
    const status =
      /required|invalid/i.test(message)
        ? 400
        : isOver || /does not match the currently active schedule slot|venue does not match/i.test(message)
        ? 409
        : 500;
    return NextResponse.json({ ok: false, error: message, ...(isOver ? { code: "question_ended" } : {}) }, { status });
  }
}
