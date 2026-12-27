import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isVenueScreenPath } from "@/lib/venueScreenPaths";
import { isCrowdSourcedReachable } from "@/lib/crowdSourced/flags";
import { cleanVenueId, CROWD_SOURCED_RETURN_PARAM, crowdSourcedReturnForPath, crowdSourcedVenueForPath } from "@/lib/crowdSourced/joinReturn";
import { apexHost, decideDomainSplit } from "@/lib/domainSplit";
import { GAME_RETURN_PARAM, scanGameForPath } from "@/lib/gameScan";
import { isNativeUserAgent } from "@/lib/nativeApp";
import { webOnlyNoticePath, webOnlyPageFor } from "@/lib/nativeLinkOut";

export { isVenueScreenPath };

const LEGAL_PUBLIC_PREFIXES = ["/privacy", "/terms", "/rules", "/support", "/delete-account"];

function isPublicPath(pathname: string): boolean {
  if (pathname === "/") {
    return true;
  }
  if (pathname === "/join" || pathname.startsWith("/join/")) {
    return true;
  }
  if (pathname === "/advertise" || pathname.startsWith("/advertise/")) {
    return true;
  }
  if (pathname === "/coming-soon" || pathname.startsWith("/coming-soon/")) {
    return true;
  }
  if (pathname === "/info" || pathname.startsWith("/info/")) {
    return true;
  }
  if (pathname === "/faqs" || pathname.startsWith("/faqs/")) {
    return true;
  }
  // App download short link (Phase 9a): a 302 from the User-Agent, opened by people
  // who are not signed in. Exact match only.
  if (pathname === "/app") {
    return true;
  }
  // A TV's "Scan to pick" link (app/go/[game]/route.ts, docs/tv-pickem-channel-plan.md Phase 4): scanned by people who are
  // not signed in. It answers with a redirect or the small "Get the app / Play now" page.
  if (pathname.startsWith("/go/")) {
    return true;
  }
  // Public legal/support pages (docs/native-app-store-plan.md Phase 1a).
  if (LEGAL_PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return true;
  }
  // The public survey page (docs/crowd-sourced-plan.md S1): open signed out, on both hosts. Its API is under /api.
  if (pathname === "/ask" || pathname.startsWith("/ask/")) {
    return true;
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return true;
  }
  // Venue owner portal — not venue-scoped; guarded by its own tp_owner_sess auth.
  if (pathname === "/owner" || pathname.startsWith("/owner/")) {
    return true;
  }
  if (isVenueScreenPath(pathname)) {
    return true;
  }
  // Public short display link /tv/<code> (app/tv/[code]/route.ts) — a TV browser
  // has no auth cookies. Bare /tv redirects to /info.
  if (pathname === "/tv" || pathname.startsWith("/tv/")) {
    return true;
  }
  // Hightop Challenge TV app start page + Try demo (docs/fire-tv-app-plan.md Phase 3): the TV never signs in.
  if (pathname === "/tv-app" || pathname.startsWith("/tv-app/")) {
    return true;
  }
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return true;
  }
  if (pathname.startsWith("/_next/")) {
    return true;
  }
  if (pathname === "/favicon.ico") {
    return true;
  }
  if (pathname.startsWith("/brand/")) {
    return true;
  }
  // Defence in depth (docs/native-app-store-plan.md Phase 3): the matcher skips
  // dotted paths, so /.well-known/ never reaches this function today. Keep the
  // branch so the app-link / passkey trust files (phones fetch them with no
  // cookies; apple-app-site-association has no extension) stay public if the
  // matcher ever changes.
  if (pathname.startsWith("/.well-known/")) {
    return true;
  }
  if (/\.[a-z0-9]+$/i.test(pathname)) {
    return true;
  }
  return false;
}

function getVenueIdFromPath(pathname: string): string {
  const match = pathname.match(/^\/venue\/([^/?#]+)/i);
  return match?.[1] ? decodeURIComponent(match[1]).trim() : "";
}

function hasValidEntryHandoff(request: NextRequest, venueId: string): boolean {
  const entryUser = (request.nextUrl.searchParams.get("entryUser") ?? "").trim();
  const entryVenue = (request.nextUrl.searchParams.get("entryVenue") ?? "").trim();
  const entryAt = Number(request.nextUrl.searchParams.get("entryAt") ?? "");
  if (!entryUser || !entryVenue || !venueId) {
    return false;
  }
  if (entryVenue !== venueId) {
    return false;
  }
  if (!Number.isFinite(entryAt)) {
    return false;
  }
  return Date.now() - entryAt <= 60_000;
}

function isApexHost(host: string): boolean {
  const normalized = host.replace(/:\d+$/, "").toLowerCase();
  const apex = apexHost();
  return normalized === apex || normalized === `www.${apex}`;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("host") ?? request.nextUrl.host;

  // The `play.` subdomain now serves the game directly (the temporary Coming Soon
  // placeholder was retired at the domain-split cutover). The /coming-soon route
  // still exists but must never surface on the marketing apex.
  if (pathname === "/coming-soon" && isApexHost(host)) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Phase 6 — domain split (flag-gated; no-op when NEXT_PUBLIC_DOMAIN_SPLIT_ENABLED
  // is off or the host is unknown/preview). Runs before the auth gate so a game
  // route hit on the apex is bounced to `play.` regardless of session state.
  const split = decideDomainSplit(host, pathname);
  if (split.action === "rewrite") {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = split.path;
    return NextResponse.rewrite(rewriteUrl);
  }
  if (split.action === "redirect") {
    const redirectUrl = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${split.host}`);
    return NextResponse.redirect(redirectUrl, 308);
  }

  // Native app only (docs/native-app-store-plan.md Phase 3B.1, §5 "No partner
  // surface in the app"): a web-only page (`/owner/*`, `/tv`, `/admin` —
  // lib/nativeLinkOut.ts) is rewritten to its static "this is on our website"
  // notice, URL unchanged. Catches Next router navigations, which never reach
  // the shell's link-out list. A browser's User-Agent never matches, so every
  // website request falls through exactly as before.
  const webOnlyPage = webOnlyPageFor(pathname);
  if (webOnlyPage && isNativeUserAgent(request.headers.get("user-agent"))) {
    const noticeUrl = request.nextUrl.clone();
    noticeUrl.pathname = webOnlyNoticePath(webOnlyPage);
    noticeUrl.search = "";
    return NextResponse.rewrite(noticeUrl);
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const venueIdFromPath = getVenueIdFromPath(pathname);
  if (venueIdFromPath && hasValidEntryHandoff(request, venueIdFromPath)) {
    return NextResponse.next();
  }

  const venueId = request.cookies.get("tp_venue_id")?.value?.trim();
  const userId = request.cookies.get("tp_user_id")?.value?.trim();
  if (venueId && userId) {
    return NextResponse.next();
  }

  const redirectUrl = new URL("/", request.url);
  if (venueIdFromPath) {
    redirectUrl.searchParams.set("v", venueIdFromPath);
  }
  // A Crowd Sourced QR scanned signed out: its lobby code rides through sign-in to the game (TV display plan Phase 7).
  // Only a valid code (or "play") is carried; the gate above is unchanged.
  const gameReturn = isCrowdSourcedReachable() ? crowdSourcedReturnForPath(pathname, request.nextUrl.searchParams) : null;
  if (gameReturn) {
    // A TV's QR names its bar (CR1.1): sign-in opens that bar, as a `/venue/<id>` path does.
    const gameVenue = crowdSourcedVenueForPath(pathname, request.nextUrl.searchParams);
    if (gameVenue) redirectUrl.searchParams.set("v", gameVenue);
    redirectUrl.searchParams.set(CROWD_SOURCED_RETURN_PARAM, gameReturn);
  }
  // The same for Pick 'Em (lib/gameScan.ts): a game from its list, and the bar when the link names one.
  const scanGame = scanGameForPath(pathname);
  if (scanGame) {
    const gameVenue = cleanVenueId(request.nextUrl.searchParams.get("v"));
    if (gameVenue) redirectUrl.searchParams.set("v", gameVenue);
    redirectUrl.searchParams.set(GAME_RETURN_PARAM, scanGame);
  }
  console.warn(`[Middleware] Redirecting unauthenticated request: ${pathname} → / (hasEntryHandoff=false, hasCookies=false)`);
  return NextResponse.redirect(redirectUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
