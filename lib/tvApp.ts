// The Hightop Challenge TV app (Fire TV, later Vega) — docs/fire-tv-app-plan.md D5, D6.
//
// The TV app is a thin native shell around /tv-app. It appends `HightopChallengeTV/<version>` to its WebView's
// user-agent. This file is the ONLY reader of that token and of the native bridge `window.HightopTV`
// (tests/tv-app-contract.test.ts). It is NOT the phone app: lib/nativeApp.ts must never match the TV token, or
// proxy.ts would swap the display for the "this is on our website" notice.
//
// Pure and client-safe; server code passes a request's UA to `isTvAppUserAgent`.

import { TV_VENUE_STORAGE_KEY } from "@/lib/tvConnectShared";

export const TV_APP_UA_TOKEN = "HightopChallengeTV/";
const UA_TOKEN_PATTERN = /HightopChallengeTV\/(\d+(?:\.\d+){0,2})/;

export const isTvAppUserAgent = (userAgent: string | null | undefined): boolean =>
  UA_TOKEN_PATTERN.test(String(userAgent ?? ""));

/** "1.0.0" inside the TV app; null anywhere else. */
export const tvAppVersion = (userAgent: string | null | undefined): string | null =>
  UA_TOKEN_PATTERN.exec(String(userAgent ?? ""))?.[1] ?? null;

/** True inside the TV app, false in every browser (and on the server). */
export const isTvApp = (): boolean => {
  if (typeof window === "undefined") return false;
  try {
    return isTvAppUserAgent(window.navigator?.userAgent) || readBridge() !== null;
  } catch {
    return false;
  }
};

/**
 * The native bridge (Phase 4, Fire OS: an Android `addJavascriptInterface` named `HightopTV`). Backed by the app's
 * own storage, so the venue survives a cleared WebView. Every method is optional: old builds may lack one.
 */
type TvBridge = {
  getVenueId?: () => string | null | undefined;
  setVenueId?: (venueId: string) => void;
  clearVenueId?: () => void;
};

const readBridge = (): TvBridge | null => {
  if (typeof window === "undefined") return null;
  const bridge = (window as unknown as { HightopTV?: unknown }).HightopTV;
  return bridge && typeof bridge === "object" ? (bridge as TvBridge) : null;
};

const safeLocalStorage = (): Storage | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

/** The TV's remembered venue: the native bridge first, then localStorage. */
export const readRememberedTvVenueId = (): string | null => {
  try {
    const fromBridge = String(readBridge()?.getVenueId?.() ?? "").trim();
    if (fromBridge) return fromBridge;
  } catch {
    // A broken bridge falls back to the page's own storage.
  }
  try {
    const stored = String(safeLocalStorage()?.getItem(TV_VENUE_STORAGE_KEY) ?? "").trim();
    return stored || null;
  } catch {
    return null;
  }
};

export const rememberTvVenueId = (venueId: string): void => {
  try {
    readBridge()?.setVenueId?.(venueId);
  } catch {
    // Keep going: localStorage below still remembers it.
  }
  try {
    safeLocalStorage()?.setItem(TV_VENUE_STORAGE_KEY, venueId);
  } catch {
    // Private mode or storage off: the TV will show the Connect screen next time.
  }
};

export const forgetTvVenueId = (): void => {
  try {
    readBridge()?.clearVenueId?.();
  } catch {
    // Fall through to localStorage.
  }
  try {
    safeLocalStorage()?.removeItem(TV_VENUE_STORAGE_KEY);
  } catch {
    // Nothing remembered to clear.
  }
};

// ---- Back and ☰ on the remote (docs/tv-remote-control-plan.md D7) ----
//
// Shells from 1.1.0 ask the page first when Back or ☰ is pressed: they call `window.HightopTvRemote.back()` /
// `.menu()` and do nothing more when it returns `true`. Anything else (no hooks, `false`, an error, or no answer within
// TV_REMOTE_ANSWER_TIMEOUT_MS) gets the shell's own behaviour: Back exits the display, ☰ opens the native menu. Both
// shells name the same global and timeout (native-tv TvPolicy.kt, native-tv-vega src/policy.ts; tests/tv-app-contract).

/** First shell version that asks the page about Back and ☰. */
export const TV_REMOTE_MIN_VERSION = "1.1.0";
/** The page global the shells call. Registered only through `registerTvRemote`. */
export const TV_REMOTE_GLOBAL = "HightopTvRemote";
/** How long a shell waits for the page's answer before doing its own thing. */
export const TV_REMOTE_ANSWER_TIMEOUT_MS = 300;

/** Each returns `true` when the page handled the press (for example, closed its menu). */
export type TvRemoteHooks = { back: () => boolean; menu: () => boolean };

const versionParts = (version: string): number[] => {
  const parts = version.split(".").map((part) => Number.parseInt(part, 10) || 0);
  while (parts.length < 3) parts.push(0);
  return parts;
};

/** Negative, zero or positive, like a sort comparator. "1.1" equals "1.1.0". */
export const compareTvAppVersions = (a: string, b: string): number => {
  const left = versionParts(a);
  const right = versionParts(b);
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
};

/** True only inside a TV app new enough to pass Back and ☰ to the page. */
export const tvAppHasRemoteHooks = (userAgent: string | null | undefined): boolean => {
  const version = tvAppVersion(userAgent);
  return version !== null && compareTvAppVersions(version, TV_REMOTE_MIN_VERSION) >= 0;
};

/**
 * Installs the page's Back / ☰ hooks. A hook that throws counts as "not handled", so the remote is never trapped.
 * Returns the cleanup, which removes the hooks only if they are still the ones installed here.
 */
export const registerTvRemote = (hooks: TvRemoteHooks): (() => void) => {
  if (typeof window === "undefined") return () => undefined;
  const target = window as unknown as Record<string, unknown>;
  const ask = (hook: () => boolean): boolean => {
    try {
      return hook() === true;
    } catch {
      return false;
    }
  };
  const installed: TvRemoteHooks = { back: () => ask(hooks.back), menu: () => ask(hooks.menu) };
  target[TV_REMOTE_GLOBAL] = installed;
  return () => {
    if (target[TV_REMOTE_GLOBAL] === installed) delete target[TV_REMOTE_GLOBAL];
  };
};

/** The TV app's name as shown in the Amazon Appstore and on the website. */
export const FIRE_TV_APP_NAME = "Hightop Challenge TV";

/** The TV app's Amazon Appstore page (ASIN B0HSPFY1VD). */
export const FIRE_TV_APPSTORE_URL = "https://www.amazon.com/dp/B0HSPFY1VD";
