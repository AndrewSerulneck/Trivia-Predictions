import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decideAppLinkDestination } from "@/lib/appDownloadLink";
import { buildGameScanPage } from "@/lib/appDownloadPage";
import { cleanVenueId } from "@/lib/crowdSourced/joinReturn";
import { cleanScanGame, gameScanButtonPath, gameScanDestination, gameScanStepFrom, taggedStoreUrl } from "@/lib/gameScan";
import { countTvScan } from "@/lib/tvScanCounts";
import { venueNameWithin } from "@/lib/tvScanVenue";
import { VENUE_GAME_CARD_BY_KEY } from "@/lib/venueGameCards";

// `play.hightopchallenge.com/go/<game>?v=<bar>`, the TV's "Scan to pick" code (docs/tv-pickem-channel-plan.md Phase 4).
// In the app, or a browser already signed in, it opens the game at that bar. A phone whose store has our app sees one small
// page first: "Get the app" or "Play now", which come back here (`to=`) so the press is counted. Anything else plays.
export const dynamic = "force-dynamic";

/** The answer depends on the device and the sign-in, so nothing may keep it. */
const HEADERS = { "Cache-Control": "private, no-store" };

export const GET = async (request: NextRequest, { params }: { params: Promise<{ game: string }> }): Promise<NextResponse> => {
  const redirect = (target: string) => NextResponse.redirect(new URL(target, request.url), { status: 302, headers: HEADERS });

  const game = cleanScanGame((await params).game);
  if (!game) return redirect("/");

  const search = request.nextUrl.searchParams;
  const venueId = cleanVenueId(search.get("v"));
  const step = gameScanStepFrom(search);
  // After the answer is sent, so a slow or failed count never holds up a scan. A HEAD is a link checker, not a person.
  if (venueId && request.method === "GET") after(() => countTvScan(request, { venueId, game, step }));

  const cookie = (name: string) => request.cookies.get(name)?.value?.trim() || null;
  // As proxy.ts's gate: signed in means both.
  const signedInVenueId = cookie("tp_user_id") ? cookie("tp_venue_id") : null;
  const play = gameScanDestination({ game, venueId, signedInVenueId });

  const app = decideAppLinkDestination(request.headers.get("user-agent"));
  if (app.kind !== "ask" || step === "play_now") return redirect(play);
  if (step === "get_app") return redirect(taggedStoreUrl(app.storeUrl, game));
  if (signedInVenueId) return redirect(play);

  const html = buildGameScanPage({
    device: app.device,
    game: VENUE_GAME_CARD_BY_KEY[game].title,
    venueName: await venueNameWithin(venueId),
    appHref: gameScanButtonPath(game, venueId, "app"),
    playHref: gameScanButtonPath(game, venueId, "play"),
    macHref: play,
  });
  return new NextResponse(html, { headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" } });
};
