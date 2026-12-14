// A scan that opens Crowd Sourced ends in the game, even for a player who signs in first (docs/crowd-sourced-tv-display-plan.md
// Phase 7). proxy.ts sends a signed-out visit to the sign-in page with `?cs=`; the join flow puts it on the bar it opens;
// Venue Home then opens the game (CrowdSourcedReturnFromUrl). Only a valid join code or "play" ever rides along, so
// nothing a visitor typed is echoed into a URL, and the game's own path is the only place it can lead.
//
// Venue Home and proxy.ts load this, so it takes only `cleanCode` (live.ts has no other runtime import): none of the
// game's own code comes with it (tests/crowd-sourced-wiring-contract.test.ts).
import { cleanCode } from "@/lib/crowdSourced/live";

/** The game's page: `CROWD_SOURCED_PATH` in lobby.ts, repeated so the game's rules don't come along (a test pins them equal). */
const CROWD_SOURCED_PATH = "/crowd-sourced";

export const CROWD_SOURCED_RETURN_PARAM = "cs";

/** The game's start screen, for a link with no code (the TV's "Play Crowd Sourced" QR). */
const PLAY = "play";

/** A venue id's shape (as `lib/nativeQrScan.ts` checks a scanned bar). Every production venue id fits it (2026-12-14). */
const VENUE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** A `v` value as a venue id, or null for anything else. */
export const cleanVenueId = (value: string | null | undefined): string | null => {
  if (typeof value !== "string") return null;
  const id = value.trim();
  return VENUE_ID.test(id) ? id : null;
};

/** What a `cs` value asks for: a lobby's code, "play", or null for anything else. */
export const crowdSourcedReturnFrom = (value: string | null | undefined): string | null => {
  if (typeof value !== "string") return null;
  return value === PLAY ? PLAY : cleanCode(value);
};

/** For proxy.ts: what a signed-out visit to this path carries through sign-in, or null when it isn't the game. */
export const crowdSourcedReturnForPath = (pathname: string, search: URLSearchParams): string | null => {
  if (pathname !== CROWD_SOURCED_PATH && pathname !== `${CROWD_SOURCED_PATH}/`) return null;
  const code = search.get("code");
  // A code that isn't one is dropped, never echoed: the player still lands on the game.
  return (code === null ? null : cleanCode(code)) ?? PLAY;
};

/** For proxy.ts: the bar a signed-out visit to the game names (a TV's QR, CR1.1), cleaned, or null. */
export const crowdSourcedVenueForPath = (pathname: string, search: URLSearchParams): string | null =>
  crowdSourcedReturnForPath(pathname, search) === null ? null : cleanVenueId(search.get("v"));

/** `path` with `cs=` added when there is something to carry. */
export const withCrowdSourcedReturn = (path: string, value: string | null): string => {
  const clean = crowdSourcedReturnFrom(value);
  return clean ? `${path}${path.includes("?") ? "&" : "?"}${CROWD_SOURCED_RETURN_PARAM}=${clean}` : path;
};

/** The `cs` a query string carries, cleaned, or null. */
export const crowdSourcedReturnFromSearch = (search: string): string | null =>
  crowdSourcedReturnFrom(new URLSearchParams(search).get(CROWD_SOURCED_RETURN_PARAM));

/** Where a query string's `cs` sends the player: the game, with its lobby code when there is one. */
export const crowdSourcedReturnTarget = (search: string): string | null => {
  const value = crowdSourcedReturnFromSearch(search);
  if (!value) return null;
  return value === PLAY ? CROWD_SOURCED_PATH : `${CROWD_SOURCED_PATH}?code=${value}`;
};

/**
 * A TV's QR names its bar (CR1.1). A player whose saved bar is another one goes through the join flow's bar switch
 * (`/?v=`, with its location check) carrying the code, then Venue Home opens the game. Null when nothing names a bar or it
 * is this player's own. `v` is used for nothing else: codes still work only at the player's own bar.
 */
export const crowdSourcedVenueHop = ({ currentVenueId, v, code }: { currentVenueId: string | null; v: string | null; code: string | null }): string | null => {
  const venueId = cleanVenueId(v);
  if (!venueId || venueId === (currentVenueId ?? "").trim()) return null;
  return withCrowdSourcedReturn(`/?v=${encodeURIComponent(venueId)}`, (code === null ? null : cleanCode(code)) ?? PLAY);
};
