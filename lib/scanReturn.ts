// What a scanned QR carries through sign-in to its game: Crowd Sourced's `cs=` (lib/crowdSourced/joinReturn.ts) or a game's
// `go=` (lib/gameScan.ts). proxy.ts or /go puts it on the sign-in page, the join flow on the bar it opens, and Venue Home
// opens the game (ScanReturnFromUrl). Both are checked against their own list here, so nothing typed is echoed.
import { CROWD_SOURCED_RETURN_PARAM, crowdSourcedReturnFrom, crowdSourcedReturnTarget, withCrowdSourcedReturn } from "@/lib/crowdSourced/joinReturn";
import { cleanScanGame, GAME_RETURN_PARAM, GAME_SCAN_PATHS, type GameScanGame } from "@/lib/gameScan";

export type ScanReturn = { cs: string } | { go: GameScanGame };

export const SCAN_RETURN_PARAMS = [CROWD_SOURCED_RETURN_PARAM, GAME_RETURN_PARAM] as const;

type ParamValue = string | string[] | null | undefined;
const single = (value: ParamValue): string | null => (typeof value === "string" ? value : null);

/** At most one: Crowd Sourced's when both are there, since it can name a lobby. */
export const scanReturnFrom = (params: { cs?: ParamValue; go?: ParamValue }): ScanReturn | null => {
  const cs = crowdSourcedReturnFrom(single(params.cs));
  if (cs) return { cs };
  const go = cleanScanGame(single(params.go));
  return go ? { go } : null;
};

export const scanReturnFromSearch = (search: string): ScanReturn | null => {
  const params = new URLSearchParams(search);
  return scanReturnFrom({ cs: params.get(CROWD_SOURCED_RETURN_PARAM), go: params.get(GAME_RETURN_PARAM) });
};

/** `path` with the return added when there is one to carry. */
export const withScanReturn = (path: string, value: ScanReturn | null): string => {
  if (!value) return path;
  if ("cs" in value) return withCrowdSourcedReturn(path, value.cs);
  return `${path}${path.includes("?") ? "&" : "?"}${GAME_RETURN_PARAM}=${value.go}`;
};

/** The game page a query string's return leads to, or null. */
export const scanReturnTarget = (search: string): string | null => {
  const value = scanReturnFromSearch(search);
  if (!value) return null;
  return "cs" in value ? crowdSourcedReturnTarget(search) : GAME_SCAN_PATHS[value.go];
};
