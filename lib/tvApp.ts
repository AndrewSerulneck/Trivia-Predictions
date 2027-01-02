// The Hightop Challenge TV app (Fire TV, later Vega) — docs/fire-tv-app-plan.md D5, D6.
//
// The TV app is a thin native shell around /tv-app. It appends `HightopChallengeTV/<version>` to its WebView's
// user-agent. This file is the ONLY reader of that token and of the native bridge `window.HightopTV`
// (tests/tv-app-contract.test.ts). It is NOT the phone app: lib/nativeApp.ts must never match the TV token, or
// proxy.ts would swap the display for the "this is on our website" notice.
//
// Pure and client-safe; server code passes a request's UA to `isTvAppUserAgent`.

import { TV_VENUE_STORAGE_KEY } from "@/lib/tvConnectShared";
import { isTvGroupGameView } from "@/lib/tvGroupGames";
import { DEFAULT_TV_VIEW, parseTvView, type TvView } from "@/lib/tvView";

export const TV_APP_UA_TOKEN = "HightopChallengeTV/";
const UA_TOKEN_PATTERN = /HightopChallengeTV\/(\d+(?:\.\d+){0,2})/;

export const isTvAppUserAgent = (userAgent: string | null | undefined): boolean =>
  UA_TOKEN_PATTERN.test(String(userAgent ?? ""));

/** "1.0.0" inside the TV app; null anywhere else. */
export const tvAppVersion = (userAgent: string | null | undefined): string | null =>
  UA_TOKEN_PATTERN.exec(String(userAgent ?? ""))?.[1] ?? null;

/** Which system the TV app is on: Vega's WebView says "Kepler", Fire OS says "Android". Null outside the TV app. */
export const tvAppSystem = (userAgent: string | null | undefined): "Fire OS" | "Vega" | null =>
  isTvAppUserAgent(userAgent) ? (/Kepler/i.test(String(userAgent)) ? "Vega" : "Fire OS") : null;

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
  screenReady?: () => void;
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

/**
 * Tells the shell this page has something to show, so it can lift its logo reveal (docs/tv-logo-reveal-plan.md L6).
 * Carries no data. Does nothing in a browser or an app version without a built-in reveal. Only `useTvScreenReady` calls it.
 */
export const notifyTvScreenReady = (): void => {
  try {
    readBridge()?.screenReady?.();
  } catch {
    // The shell lifts its cover by itself soon after the page has loaded (L7).
  }
};

// ---- Back and ☰ on the remote (docs/tv-remote-control-plan.md D7) ----
//
// Shells from 1.1.0 ask the page first when Back or ☰ is pressed: they call `window.HightopTvRemote.back(deadline)` /
// `.menu(deadline)` and do nothing more when it returns `true`. Anything else (no hooks, `false`, an error, or no answer
// within TV_REMOTE_ANSWER_TIMEOUT_MS) gets the shell's own behaviour: Back exits the display, ☰ opens the native menu.
// Both shells name the same global and timeout (native-tv TvPolicy.kt, native-tv-vega src/policy.ts;
// tests/tv-app-contract).
//
// One press, one action (Phase 9.4, F1): `deadline` is the device's epoch ms at which the shell stops waiting. A page
// asked within TV_REMOTE_ANSWER_MARGIN_MS of it (a busy main thread ran the question late) answers `false` without
// running its hook, because the shell has acted or soon will. Shells 1.1.0 send no deadline: the hook always runs.

/** First shell version that asks the page about Back and ☰. */
export const TV_REMOTE_MIN_VERSION = "1.1.0";
/** The page global the shells call. Registered only through `registerTvRemote`. */
export const TV_REMOTE_GLOBAL = "HightopTvRemote";
/** How long a shell waits for the page's answer before doing its own thing. */
export const TV_REMOTE_ANSWER_TIMEOUT_MS = 1000;
/** Time left for the answer's trip back: closer to the deadline than this, the page leaves the press to the shell. */
export const TV_REMOTE_ANSWER_MARGIN_MS = 200;

/**
 * The page's own hooks: each returns `true` when it handled the press (for example, closed its menu). They never see
 * the shell's deadline: `registerTvRemote` checks it before calling them.
 */
export type TvRemoteHooks = { back: () => boolean; menu: () => boolean };

/** What `registerTvRemote` puts on the global: the shells call it with a deadline, keyboard test mode without. */
type InstalledTvRemote = { back: (deadline?: unknown) => boolean; menu: (deadline?: unknown) => boolean };

/** True when the shell's deadline leaves no time for the page to act and answer first. No deadline: never late. */
const tooLateToAnswer = (deadline: unknown): boolean =>
  typeof deadline === "number" && Number.isFinite(deadline) && Date.now() > deadline - TV_REMOTE_ANSWER_MARGIN_MS;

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
 * Installs the page's Back / ☰ hooks. A hook that throws counts as "not handled", so the remote is never trapped; a
 * question asked too close to the shell's deadline answers "not handled" without running the hook.
 * Returns the cleanup, which removes the hooks only if they are still the ones installed here.
 */
export const registerTvRemote = (hooks: TvRemoteHooks): (() => void) => {
  if (typeof window === "undefined") return () => undefined;
  const target = window as unknown as Record<string, unknown>;
  const ask = (hook: () => boolean, deadline: unknown): boolean => {
    if (tooLateToAnswer(deadline)) return false;
    try {
      return hook() === true;
    } catch {
      return false;
    }
  };
  const installed: InstalledTvRemote = {
    back: (deadline) => ask(hooks.back, deadline),
    menu: (deadline) => ask(hooks.menu, deadline),
  };
  target[TV_REMOTE_GLOBAL] = installed;
  return () => {
    if (target[TV_REMOTE_GLOBAL] === installed) delete target[TV_REMOTE_GLOBAL];
  };
};

// ---- The screen this TV picked from the menu (docs/tv-remote-control-plan.md D1, Phase 5) ----

/** Per TV, in the page's storage only: shells 1.1.0 have no bridge method for it, so a cleared WebView is Auto. */
export const TV_VIEW_STORAGE_KEY = "tp_tv_view";

export const readTvView = (): TvView => {
  try {
    return parseTvView(safeLocalStorage()?.getItem(TV_VIEW_STORAGE_KEY));
  } catch {
    return DEFAULT_TV_VIEW;
  }
};

export const rememberTvView = (view: TvView): void => {
  try {
    safeLocalStorage()?.setItem(TV_VIEW_STORAGE_KEY, view);
  } catch {
    // Private mode or storage off: the choice lasts until the page reloads.
  }
};

// ---- The group's game this TV picked (docs/tv-channels-plan.md C14) ----

/** Per TV, with its venue and channel, so it is only ever a pick for the bar and the channel it was made on. */
export const TV_GROUP_GAME_STORAGE_KEY = "tp_tv_group_game";

/** The picked game on this channel of this venue, or null. Missing, broken or another venue's storage is no pick. */
export const readTvGroupGame = (venueId: string, view: TvView): string | null => {
  if (!isTvGroupGameView(view)) return null;
  try {
    const value: unknown = JSON.parse(safeLocalStorage()?.getItem(TV_GROUP_GAME_STORAGE_KEY) ?? "null");
    if (!value || typeof value !== "object") return null;
    const pick = value as { venueId?: unknown; view?: unknown; gameId?: unknown };
    return pick.venueId === venueId && pick.view === view && typeof pick.gameId === "string" && pick.gameId ? pick.gameId : null;
  } catch {
    return null;
  }
};

/** Null forgets the pick. */
export const rememberTvGroupGame = (venueId: string, view: TvView, gameId: string | null): void => {
  try {
    if (gameId) safeLocalStorage()?.setItem(TV_GROUP_GAME_STORAGE_KEY, JSON.stringify({ venueId, view, gameId }));
    else safeLocalStorage()?.removeItem(TV_GROUP_GAME_STORAGE_KEY);
  } catch {
    // Private mode or storage off: the pick lasts until the page reloads.
  }
};

// ---- The menu and keyboard test mode (D6, D14) ----

/**
 * `?tvtest=1` in a development build: the browser acts as a 1.1.0 TV app (arrows and Enter are the remote, Escape is
 * Back, M is ☰). Always false in a production build.
 */
export const isTvTestMode = (): boolean => {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("tvtest") === "1";
};

/** D6: the screen menu exists only in a TV app new enough to pass Back and ☰ to the page. */
export const tvRemoteMenuAvailable = (): boolean =>
  typeof window !== "undefined" && (isTvTestMode() || tvAppHasRemoteHooks(window.navigator?.userAgent));

/** Test mode's stand-in for the shell: Escape asks `back()`, M asks `menu()`. Does nothing outside test mode. */
export const installTvTestKeys = (): (() => void) => {
  if (!isTvTestMode()) return () => undefined;
  const onKey = (event: KeyboardEvent) => {
    // Typing in a field (Change venue's code can hold an M) is typing, not the remote.
    if (event.key !== "Escape" && event.target instanceof HTMLInputElement) return;
    const button = event.key === "Escape" ? "back" : event.key.toLowerCase() === "m" ? "menu" : null;
    if (!button || event.repeat) return;
    const hooks = (window as unknown as Record<string, unknown>)[TV_REMOTE_GLOBAL] as InstalledTvRemote | undefined;
    if (hooks?.[button]()) event.preventDefault();
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
};

/** The TV app's name as shown in the Amazon Appstore and on the website. */
export const FIRE_TV_APP_NAME = "Hightop Challenge TV";

/** The TV app's Amazon Appstore page (ASIN B0HSPFY1VD). */
export const FIRE_TV_APPSTORE_URL = "https://www.amazon.com/dp/B0HSPFY1VD";

/**
 * Amazon's own page for its current Fire TV Sticks. Not one model's page: Amazon retires models, and
 * amazon.com/firetvstick already lands on a discontinued one (checked 2026-12-26).
 */
export const FIRE_TV_STICK_SHOP_URL = "https://www.amazon.com/firetv";
