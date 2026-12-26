// The TV's "Scan to pick" code (docs/tv-pickem-channel-plan.md Phase 4): `play.…/go/<game>?v=<bar>`, and the one place a
// link like it is built or read. Pure: proxy.ts, the route, the app's scanner and Venue Home all load it.
//
// Nothing scanned or typed is echoed: a game is a name from the list below, a bar is `cleanVenueId`'s shape, and the only
// pages these can lead to are GAME_SCAN_PATHS and the sign-in page.
import { cleanVenueId } from "@/lib/crowdSourced/joinReturn";
import { JOIN_QR_URL } from "@/lib/joinQr";

export const GAME_SCAN_GAMES = ["nfl-pickem", "pickem"] as const;
export type GameScanGame = (typeof GAME_SCAN_GAMES)[number];

/** Each game's own page. */
export const GAME_SCAN_PATHS: Record<GameScanGame, string> = { "nfl-pickem": "/nfl-pickem", pickem: "/pickem" };

/** What was done, as counted in `tv_scan_counts`: the scan itself, then the button pressed on the phone page. */
export type GameScanStep = "scan" | "get_app" | "play_now";

/** `go=<game>` on the sign-in page and Venue Home: open this game once the player is in (beside Crowd Sourced's `cs=`). */
export const GAME_RETURN_PARAM = "go";

const SCAN_ROUTE = "/go";
/** Which of the phone page's buttons was pressed; the route counts it, then sends the player on. */
const BUTTON_PARAM = "to";

/** A value as a game on the list, or null for anything else. */
export const cleanScanGame = (value: string | null | undefined): GameScanGame | null =>
  GAME_SCAN_GAMES.find((game) => game === value) ?? null;

const scanQuery = (venueId: string | null | undefined, button?: "app" | "play"): string => {
  const params = new URLSearchParams();
  const id = cleanVenueId(venueId);
  if (id) params.set("v", id);
  if (button) params.set(BUTTON_PARAM, button);
  const query = params.toString();
  return query ? `?${query}` : "";
};

/**
 * What the TV's QR holds. The fixed public address, like the join QR. It must be on `play.`: only that host opens the
 * installed app (lib/nativeAppLinks.ts).
 */
export const gameScanUrl = (game: GameScanGame, venueId: string | null | undefined): string =>
  `${JOIN_QR_URL}${SCAN_ROUTE}/${game}${scanQuery(venueId)}`;

/** The phone page's two buttons, as links back to the same route. */
export const gameScanButtonPath = (game: GameScanGame, venueId: string | null, button: "app" | "play"): string =>
  `${SCAN_ROUTE}/${game}${scanQuery(venueId, button)}`;

export const gameScanStepFrom = (search: URLSearchParams): GameScanStep => {
  const button = search.get(BUTTON_PARAM);
  return button === "app" ? "get_app" : button === "play" ? "play_now" : "scan";
};

/** The game and bar in a scan link's path and query, or null when it isn't one (the app's own scanner). */
export const gameScanFromLink = (path: string, search: URLSearchParams): { game: GameScanGame; venueId: string | null } | null => {
  const game = path.startsWith(`${SCAN_ROUTE}/`) ? cleanScanGame(path.slice(SCAN_ROUTE.length + 1)) : null;
  return game ? { game, venueId: cleanVenueId(search.get("v")) } : null;
};

/** For proxy.ts: the game a signed-out visit to this path was for, or null. */
export const scanGameForPath = (pathname: string): GameScanGame | null =>
  GAME_SCAN_GAMES.find((game) => pathname === GAME_SCAN_PATHS[game] || pathname === `${GAME_SCAN_PATHS[game]}/`) ?? null;

/**
 * Where a scan leads. Signed in at the bar it names: the game. Otherwise the sign-in page, which opens or switches to that
 * bar with its location check, then Venue Home opens the game.
 */
export const gameScanDestination = ({ game, venueId, signedInVenueId }: {
  game: GameScanGame;
  venueId: string | null;
  signedInVenueId: string | null;
}): string => {
  if (signedInVenueId && (!venueId || venueId === signedInVenueId)) return GAME_SCAN_PATHS[game];
  const params = new URLSearchParams();
  if (venueId) params.set("v", venueId);
  params.set(GAME_RETURN_PARAM, game);
  return `/?${params.toString()}`;
};

/**
 * Google Play with a campaign tag, so Play Console can tell installs that came from the TV. Apple's link stays as it is: its
 * tag (`ct`) counts only together with our App Store provider id (`pt`), which isn't known here.
 */
export const taggedStoreUrl = (storeUrl: string, game: GameScanGame): string => {
  const url = new URL(storeUrl);
  if (url.hostname !== "play.google.com") return storeUrl;
  url.searchParams.set("referrer", `utm_source=bar_tv&utm_medium=qr&utm_campaign=${game}`);
  return url.toString();
};
