import { useEffect } from "react";

type WakeLockHandle = { release: () => Promise<void> };
type WakeLockSource = { request: (type: "screen") => Promise<WakeLockHandle> };

const wakeLock = () => (navigator as { wakeLock?: WakeLockSource }).wakeLock;

/**
 * Call it in a tap when the lock is wanted later. An iPhone only gives a page its first lock while it is being tapped, and any
 * number after that (tried in the iOS 27 simulator, 2026-12-30).
 */
export const allowScreenWakeLock = async (): Promise<void> => {
  try {
    await (await wakeLock()?.request("screen"))?.release();
  } catch {
    // Denied: useScreenWakeLock asks again at the next tap.
  }
};

/**
 * Keeps a player's phone from locking while `enabled`. Feature-detected; any failure is ignored. A TV display uses
 * lib/useKeepScreenAwake.ts, which falls back to a playing video: on a phone that might stop the player's music.
 */
export const useScreenWakeLock = (enabled = true): void => {
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let handle: WakeLockHandle | null = null;

    const release = () => {
      const held = handle;
      handle = null;
      if (!held) return;
      try {
        void held.release().catch(() => undefined);
      } catch {
        // Already released (the browser drops it when the page is hidden).
      }
    };

    const acquire = async () => {
      const source = wakeLock();
      if (!source || handle || document.visibilityState !== "visible") return;
      try {
        const next = await source.request("screen");
        // Unmounted, or an overlapping acquire (a quick app switch) already holds one: keep
        // a single lock so unmount's release() can't leak the other.
        if (cancelled || handle) {
          void next.release().catch(() => undefined);
          return;
        }
        handle = next;
      } catch {
        // Denied (low battery, or an iPhone that wants a tap first): the page works without it.
      }
    };

    // The browser drops the lock whenever the page is hidden, so take it again on return.
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      release();
      void acquire();
    };

    const onTap = () => void acquire();

    void acquire();
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("click", onTap, true);
    document.addEventListener("keydown", onTap, true);
    return () => {
      cancelled = true;
      document.removeEventListener("click", onTap, true);
      document.removeEventListener("keydown", onTap, true);
      document.removeEventListener("visibilitychange", onVisibility);
      release();
    };
  }, [enabled]);
};
