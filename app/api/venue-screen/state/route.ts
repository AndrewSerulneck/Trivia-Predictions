import { NextResponse } from "next/server";
import { parseTvGameId } from "@/lib/tvGroupGames";
import { parseTvView } from "@/lib/tvView";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { getVenueScreenState } from "@/lib/venueScreen";
import { isSharedVenueScreenAnswer, parseVenueScreenDebugMode } from "@/lib/venueScreenTiming";
import { countVenueScreenStateRequest } from "@/lib/venueScreenUsageCounter";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const venueId = String(url.searchParams.get("venueId") ?? "").trim();
    const debugMode = parseVenueScreenDebugMode(url.searchParams.get("mode"));
    // The screen this TV picked (docs/tv-remote-control-plan.md D1); unknown or absent = Auto. It is part of the URL,
    // so the shared cache below keeps one answer per view.
    const view = parseTvView(url.searchParams.get("view"));
    // The TV shows a Crowd Sourced game night in play, which keeps it even under Live Trivia (docs/crowd-sourced-plan.md
    // D140). Only says what to read: a TV that sends it wrongly gets the screen it would have had, for one more read.
    const nightOnScreen = url.searchParams.get("keep") === "night";
    // The game picked for this TV, used only on a group game's channel (docs/tv-channels-plan.md C14). The database decides
    // whether it counts: another bar's game, or one its host keeps off the TV, reads as no pick.
    const gameId = parseTvGameId(url.searchParams.get("game"));
    // The schedule just changed (docs/tv-live-game-polish-plan.md Phase 8): an answer made now, never the shared one.
    const fresh = url.searchParams.get("fresh") === "1";
    const nowMs = Date.now();

    if (!venueId) {
      return NextResponse.json({ ok: false, error: "venueId is required." }, { status: 400 });
    }

    const state = await getVenueScreenState(venueId, nowMs, view, nightOnScreen, gameId);
    if (!state) {
      return NextResponse.json({ ok: false, error: "Venue not found." }, { status: 404 });
    }

    const screenState = applyVenueScreenDebugMode(state, debugMode, nowMs);
    // The waiting screen (D18) changes no faster than idle: a round that starts shows within a poll, as on Auto.
    const cacheHeaders =
      isSharedVenueScreenAnswer(screenState.mode) && !debugMode && !fresh
        ? { "Cache-Control": "s-maxage=15, stale-while-revalidate=15" }
        : { "Cache-Control": "no-store" };

    // Serialized once, so the baseline counter can record the response size (Phase 9 step 2).
    const body = JSON.stringify(screenState);
    if (!debugMode) {
      countVenueScreenStateRequest({
        mode: screenState.mode,
        view,
        durationMs: Date.now() - nowMs,
        bytes: Buffer.byteLength(body),
      });
    }
    return new NextResponse(body, { headers: { "Content-Type": "application/json", ...cacheHeaders } });
  } catch (error) {
    // The TV shows this text to the bar, so the real error stays in the log.
    console.error("[VenueScreen] state failed", error);
    return NextResponse.json(
      { ok: false, error: "Unable to refresh venue screen. Keeping the last venue screen live." },
      { status: 500 }
    );
  }
}
