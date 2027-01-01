// TV smoothness diagnostics (docs/tv-app-smoothness-plan.md Phase 1). Client-only: no requests, inert without a flag.
//
//   ?tvperf=1   shows the perf readout on the display. In a TV app: menu open, Up five times on the top row.
//   ?tvsound=0  the intro makes no sound.
//
// Flags live in the URL and in sessionStorage, so they survive /tv-app → display and in-page reloads.

const STORAGE_KEY = "ht_tv_debug_flags";
const FORWARDED_KEYS = ["tvperf", "tvsound", "intro"] as const;

/** `intro=skip`: a real display that skips the intro (the app was not just opened). `intro=0` is the thumbnail. */
export const INTRO_SKIP = "skip";

const firstValue = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/** `intro=0`: the thumbnail, which has no logo reveal and never a sound. */
export const isIntroDisabled = (value: string | string[] | undefined): boolean => firstValue(value) === "0";

/** `intro=skip`: a real display, sound and all, without the logo reveal. */
export const isIntroSkipped = (value: string | string[] | undefined): boolean => firstValue(value) === INTRO_SKIP;

export type TvPerfFlags = { perf: boolean; sound: boolean };

const parseStored = (raw: string | null | undefined): Record<string, string> => {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object") return {};
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
};

/** Pure: the flags a URL query (and, behind it, what sessionStorage remembered) switch on. */
export const parseTvPerfFlags = (search: string, stored: Record<string, string> = {}): TvPerfFlags => {
  const params = new URLSearchParams(search);
  const read = (key: string) => params.get(key) ?? stored[key] ?? null;
  return { perf: read("tvperf") === "1", sound: read("tvsound") !== "0" };
};

const readStored = (): Record<string, string> => {
  try {
    return parseStored(window.sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return {};
  }
};

/** Reads the flags from the page URL and remembers any that are present. Safe on the server (all defaults). */
export const readTvPerfFlags = (): TvPerfFlags => {
  if (typeof window === "undefined") return { perf: false, sound: true };
  const stored = readStored();
  const params = new URLSearchParams(window.location.search);
  let changed = false;
  for (const key of FORWARDED_KEYS) {
    const value = params.get(key);
    // `intro=skip` belongs to this one load (D4); remembering it would silence the next real open in this session.
    if (key === "intro" && value === INTRO_SKIP) continue;
    if (value !== null && stored[key] !== value) {
      stored[key] = value;
      changed = true;
    }
  }
  if (changed) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // Storage off: the flags last as long as the URL does.
    }
  }
  return parseTvPerfFlags(window.location.search, stored);
};

/** Adds the debug flags in effect (tvperf, tvsound, intro) to a link the TV is about to open. */
export const withTvDebugParams = (href: string): string => {
  if (typeof window === "undefined") return href;
  const stored = readStored();
  const here = new URLSearchParams(window.location.search);
  const extra = new URLSearchParams();
  for (const key of FORWARDED_KEYS) {
    const value = here.get(key) ?? stored[key];
    if (value !== null && value !== undefined) extra.set(key, value);
  }
  const tail = extra.toString();
  if (!tail) return href;
  return `${href}${href.includes("?") ? "&" : "?"}${tail}`;
};

/**
 * Opens [href] without the intro (docs/tv-app-smoothness-plan.md D4): Reload and a venue change inside the TV app.
 * A link that already has `intro` (the thumbnail's `0`) keeps it.
 */
export const withTvIntroSkipped = (href: string): string => {
  const hashAt = href.indexOf("#");
  const base = hashAt >= 0 ? href.slice(0, hashAt) : href;
  const fragment = hashAt >= 0 ? href.slice(hashAt) : "";
  const queryAt = base.indexOf("?");
  const params = new URLSearchParams(queryAt >= 0 ? base.slice(queryAt + 1) : "");
  if (params.has("intro")) return href;
  params.set("intro", INTRO_SKIP);
  return `${queryAt >= 0 ? base.slice(0, queryAt) : base}?${params.toString()}${fragment}`;
};

/**
 * The connect screen forgets `?change=1` once it has acted on it, and keeps the rest of the query: the shell's menu
 * sends `intro=skip` with it, which the display opened after pairing must still get (D4).
 */
export const searchWithoutChange = (search: string): string => {
  const params = new URLSearchParams(search);
  params.delete("change");
  const rest = params.toString();
  return rest ? `?${rest}` : "";
};

// ---- Event log (intro events, picks) ----

const flagListeners = new Set<() => void>();

export const subscribeTvPerfFlags = (listener: () => void): (() => void) => {
  flagListeners.add(listener);
  return () => flagListeners.delete(listener);
};

/**
 * Turns the readout on or off from the remote (docs/tv-live-game-polish-plan.md Phase 1): the store apps can't pass a
 * query. Remembered like the URL flag, which is dropped from the address so it can't switch it back.
 */
export const toggleTvPerf = (): void => {
  if (typeof window === "undefined") return;
  const next = readTvPerfFlags().perf ? "0" : "1";
  const url = new URL(window.location.href);
  if (url.searchParams.has("tvperf")) {
    url.searchParams.delete("tvperf");
    window.history.replaceState(window.history.state, "", url);
  }
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readStored(), tvperf: next }));
  } catch {
    // Storage off: there is nowhere to keep it.
  }
  flagListeners.forEach((listener) => listener());
};

/** `screen`: what's on the TV changed, so "worst frame" starts again. */
export type TvPerfEvent = { name: string; at: number; screen?: boolean };

let events: readonly TvPerfEvent[] = [];
const listeners = new Set<() => void>();
const MAX_EVENTS = 60;

/** Records a named moment (ms since page start) and logs it for `adb logcat`. Does nothing unless `tvperf=1`. */
export const tvPerfMark = (name: string, { screen = false }: { screen?: boolean } = {}): void => {
  if (typeof window === "undefined" || !readTvPerfFlags().perf) return;
  const at = Math.round(performance.now());
  events = [...events, { name, at, screen }].slice(-MAX_EVENTS);
  console.info(`[tvperf] ${name} ${at}ms`);
  listeners.forEach((listener) => listener());
};

/** The same array until a new mark arrives (a stable snapshot for `useSyncExternalStore`). */
export const getTvPerfEvents = (): readonly TvPerfEvent[] => events;

export const subscribeTvPerfEvents = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
