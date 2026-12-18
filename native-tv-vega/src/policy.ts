// Pure rules for the Vega shell, the same ones as native-tv's TvPolicy.kt (docs/fire-tv-app-plan.md Phases 4, CR1.7).
// No React Native imports and no `URL` (React Native's is incomplete): tests/tv-vega-contract.test.ts runs this file.

export const TV_UA_TOKEN = "HightopChallengeTV/";
export const TV_BRIDGE_NAME = "HightopTV";

/**
 * The WebView's `userAgent` prop replaces the whole string and its default can't be read first, so the base is fixed.
 * Never the phone app's token: proxy.ts would swap the display out.
 */
const BASE_USER_AGENT = "Mozilla/5.0 (Linux; Kepler; wv) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36";

export const tvUserAgent = (version: string): string => `${BASE_USER_AGENT} ${TV_UA_TOKEN}${version}`;

/** Paths a TV must never open: it sits in a public room and never holds a partner or admin session (plan D9). */
const BLOCKED_PATH_PREFIXES = ["/owner", "/admin"];

type ParsedUrl = { scheme: string; authority: string; path: string };

/** Refuses anything two parsers could read differently: spaces, control characters, backslashes. */
export const parseUrl = (url: string): ParsedUrl | null => {
  if (!/^[\x21-\x5b\x5d-\x7e]+$/.test(url)) return null;
  const match = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)([^?#]*)/i.exec(url);
  if (!match) return null;
  return { scheme: match[1].toLowerCase(), authority: match[2].toLowerCase(), path: match[3] };
};

/** The path as a lenient server might read it, for the block list only (see TvPolicy.kt `normalizedPath`). */
export const normalizedPath = (rawPath: string): string => {
  let path = rawPath;
  for (let round = 0; round < 3; round += 1) {
    try {
      const decoded = decodeURIComponent(path);
      if (decoded === path) break;
      path = decoded;
    } catch {
      break;
    }
  }
  const segments: string[] = [];
  for (const raw of path.replace(/\\/g, "/").split("/")) {
    const segment = raw.split(";")[0];
    if (segment === "" || segment === ".") continue;
    if (segment === "..") segments.pop();
    else segments.push(segment.toLowerCase());
  }
  return `/${segments.join("/")}`;
};

/** A page that may load: https on the site's own hosts, never /owner or /admin. */
export const allowsPage = (url: string, siteHosts: readonly string[]): boolean => {
  const parsed = parseUrl(url);
  if (!parsed || parsed.scheme !== "https") return false;
  if (!siteHosts.includes(parsed.authority.replace(/:443$/, ""))) return false;
  const path = normalizedPath(parsed.path);
  return !BLOCKED_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
};

/** Vega asks only for the top page (links, redirects, scripts), not for iframes or the first load. */
export const allowsRequest = (url: string, siteHosts: readonly string[]): boolean =>
  url === "about:blank" || allowsPage(url, siteHosts);

/** Back leaves a /tv-app sub-page (Try demo); on Connect and on the display it exits the app. */
export const backActionFor = (url: string): "go-back" | "exit" =>
  parseUrl(url)?.path.startsWith("/tv-app/") ? "go-back" : "exit";

// ---- Back and ☰: the page first (docs/tv-remote-control-plan.md D7; TvPolicy.kt's twin) ----

/** The page's hooks, `window.HightopTvRemote` (lib/tvApp.ts `registerTvRemote`). */
export const TV_REMOTE_NAME = "HightopTvRemote";
/**
 * A hung page can't trap the remote: after this long without an answer the shell does its own thing. Long enough that a
 * merely slow page still gets its say (Phase 9.4).
 */
export const REMOTE_ANSWER_TIMEOUT_MS = 1000;
export type RemoteButton = "back" | "menu";

/** The Connect screen with "forget the remembered venue" (TvConnectScreen reads `?change=1`). */
export const changeVenueUrl = (startUrl: string): string => `${startUrl.split("#")[0].split("?")[0]}?change=1`;

/**
 * The same page without the intro (docs/tv-app-smoothness-plan.md D4; twin of `withIntroSkipped` in TvPolicy.kt):
 * the intro plays only when the app is opened. `/tv-app` forwards `intro` to the display. A URL that already says
 * what it wants for `intro` is left alone.
 */
export const withIntroSkipped = (url: string): string => {
  const hashAt = url.indexOf("#");
  const base = hashAt >= 0 ? url.slice(0, hashAt) : url;
  const fragment = hashAt >= 0 ? url.slice(hashAt) : "";
  const query = base.includes("?") ? base.slice(base.indexOf("?") + 1) : "";
  if (query.split("&").some((part) => part.startsWith("intro="))) return url;
  return `${base}${base.includes("?") ? "&" : "?"}intro=skip${fragment}`;
};

export const isStorableVenueId = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value);

export const MAX_RETRY_DELAY_MS = 30_000;
/** 2, 4, 8, 16, then 30 s for every later try. */
export const retryDelayMs = (attempt: number): number =>
  Math.min(2_000 * 2 ** Math.min(Math.max(attempt, 0), 10), MAX_RETRY_DELAY_MS);

/** After this long in the background the page reloads on return: its code may be old. */
export const STALE_AFTER_BACKGROUND_MS = 5 * 60_000;
export const isStaleAfterBackground = (pausedAtMs: number, nowMs: number): boolean =>
  pausedAtMs > 0 && nowMs - pausedAtMs >= STALE_AFTER_BACKGROUND_MS;

/** Wi-Fi blips shorter than this don't cover the display with "Can't connect.". */
export const NETWORK_LOSS_GRACE_MS = 10_000;

/** Chromium's net::ERR_ABORTED: a newer load replaced this one. */
export const ERR_ABORTED = -3;

/** A status that means "the site is down", not "this page doesn't exist". */
export const isServerOutage = (statusCode: number): boolean => statusCode >= 500;
