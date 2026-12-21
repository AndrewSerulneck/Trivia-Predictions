// The TV remembers that it is showing a Crowd Sourced game night in play (docs/crowd-sourced-pace-and-clarity-plan.md
// CR1.3), so after a reload, the TV app's restart or a menu pick it still sends `keep=night` and the night keeps the
// screen over Live Trivia (docs/crowd-sourced-plan.md D140). Only says what to ask for: the server's answer decides.
// Pure apart from the storage it is handed, which may be missing or throw (private mode, quota): that reads as "no".

/** A marker older than this is ignored: longer than any night, a safety net only. Each answer showing the night renews it. */
export const NIGHT_KEEP_MAX_MS = 6 * 60 * 60_000;

export type NightKeepStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type TvNightKeep = {
  /** An answer showed this night in play. */
  remember: (venueId: string, nightId: string, nowMs: number) => void;
  /** Ask the server to keep a night in play on this TV. */
  shouldKeep: (venueId: string, nowMs: number) => boolean;
  /** A request that asked to keep the night got none back: it is over. */
  forget: (venueId: string) => void;
};

const keyFor = (venueId: string): string => `hc:tv:night-on-screen:${venueId}`;

const parse = (raw: string | null): { nightId: string; atMs: number } | null => {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const { nightId, atMs } = value as { nightId?: unknown; atMs?: unknown };
    return typeof nightId === "string" && nightId && typeof atMs === "number" && Number.isFinite(atMs) ? { nightId, atMs } : null;
  } catch {
    return null;
  }
};

export const tvNightKeep = (storage: NightKeepStorage | null): TvNightKeep => {
  const forget = (venueId: string) => {
    try {
      storage?.removeItem(keyFor(venueId));
    } catch {
      // Nothing to do: an unreadable marker reads as "no" anyway.
    }
  };
  return {
    remember: (venueId, nightId, nowMs) => {
      try {
        storage?.setItem(keyFor(venueId), JSON.stringify({ nightId, atMs: nowMs }));
      } catch {
        // Full or private storage: this TV keeps the night only while the page stays open, as before.
      }
    },
    shouldKeep: (venueId, nowMs) => {
      let raw: string | null = null;
      try {
        raw = storage?.getItem(keyFor(venueId)) ?? null;
      } catch {
        return false;
      }
      const marker = parse(raw);
      if (!marker) return false;
      if (Math.abs(nowMs - marker.atMs) <= NIGHT_KEEP_MAX_MS) return true;
      forget(venueId);
      return false;
    },
    forget,
  };
};

/** The browser's localStorage: it survives a reload and the TV app's restart (sessionStorage doesn't). */
export const browserNightKeepStorage = (): NightKeepStorage | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};
