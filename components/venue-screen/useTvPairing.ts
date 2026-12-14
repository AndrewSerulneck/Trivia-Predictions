"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  TV_PAIR_POLL_MS,
  TV_PAIR_SECRET_HEADER,
  TV_PAIR_TTL_MS,
  type TvNearbyList,
  type TvPairingCreated,
  type TvPairingStatus,
} from "@/lib/tvConnectShared";

// The TV side of the phone QR (docs/fire-tv-app-plan.md Phase 3): make a connect code, then ask "has a phone
// connected me?" until one does or the code expires. Shared by the Connect screen (/tv-app) and the Change venue panel
// in the display's menu (docs/tv-remote-control-plan.md Phase 7).
//
// Cost (fire-tv plan "Connecting a TV"): one create, then one status read every 3 s only while `active`, the page is
// visible and the code is unexpired (≤ 200 per code, plus one last read at the deadline). An expired code never
// renews by itself. The deadline is receipt time + TTL (the TV's clock may be off); the server's `expired` wins.
//
// `nearby` (docs/tv-remote-control-plan.md Phase 8, D22): when anyone's phone scans the QR, the same status read carries
// the venues near that phone. A new scan (a new `at`) replaces the list; a new code clears it.

export type TvPairing =
  | { state: "loading" }
  | { state: "ready"; pairCode: string; pollSecret: string; deadlineMs: number }
  | { state: "expired" }
  | { state: "error" };

type Options = {
  /** Poll only while the screen showing the QR is up. */
  active: boolean;
  onConnected: (venueId: string) => void;
};

export const useTvPairing = ({ active, onConnected }: Options) => {
  const [pairing, setPairing] = useState<TvPairing>({ state: "loading" });
  const [nearby, setNearby] = useState<TvNearbyList | null>(null);
  const creatingRef = useRef(false);
  const retryAfterMsRef = useRef(0);
  const onConnectedRef = useRef(onConnected);
  useEffect(() => {
    onConnectedRef.current = onConnected;
  }, [onConnected]);

  const createPairing = useCallback(async () => {
    if (creatingRef.current) return;
    creatingRef.current = true;
    setPairing({ state: "loading" });
    setNearby(null);
    try {
      const response = await fetch("/api/tv-app/pairings", { method: "POST", cache: "no-store" });
      const json = (await response.json()) as TvPairingCreated | { ok: false };
      if (!response.ok || !json.ok) {
        const seconds = Number(response.headers.get("Retry-After"));
        if (Number.isFinite(seconds) && seconds > 0) retryAfterMsRef.current = Date.now() + seconds * 1000;
        throw new Error("create failed");
      }
      setPairing({
        state: "ready",
        pairCode: json.pairCode,
        pollSecret: json.pollSecret,
        deadlineMs: Date.now() + TV_PAIR_TTL_MS,
      });
    } catch {
      setPairing({ state: "error" });
    } finally {
      creatingRef.current = false;
    }
  }, []);

  /** True when an expired or failed code may be renewed now (a 429's Retry-After has passed). */
  const canRenew = useCallback(
    () => (pairing.state === "expired" || pairing.state === "error") && Date.now() >= retryAfterMsRef.current,
    [pairing.state],
  );

  useEffect(() => {
    if (!active || pairing.state !== "ready") return;
    let live = true;
    let timer: number | null = null;
    const { pollSecret, deadlineMs } = pairing;
    let inFlight = false;

    const schedule = () => {
      if (live) timer = window.setTimeout(tick, TV_PAIR_POLL_MS);
    };

    const tick = async () => {
      if (!live || inFlight) return;
      inFlight = true;
      // At the deadline, read once more even if hidden: a phone may have connected in the last seconds.
      const pastDeadline = Date.now() >= deadlineMs;
      try {
        if (pastDeadline || document.visibilityState === "visible") {
          const response = await fetch("/api/tv-app/pairings/status", {
            cache: "no-store",
            headers: { [TV_PAIR_SECRET_HEADER]: pollSecret },
          });
          const json = (await response.json()) as TvPairingStatus | { ok: false };
          if (!live) return;
          if (json.ok && json.state === "connected") {
            onConnectedRef.current(json.venueId);
            return;
          }
          if (json.ok && json.state === "expired") {
            setPairing({ state: "expired" });
            return;
          }
          if (json.ok && json.state === "waiting" && json.nearby) {
            const list = json.nearby;
            // Same scan → same object, so the picker doesn't reset on every poll.
            setNearby((current) => (current?.at === list.at ? current : list));
          }
        }
      } catch {
        // A dropped request just waits for the next tick.
        if (!live) return;
      } finally {
        inFlight = false;
      }
      if (pastDeadline) {
        setPairing({ state: "expired" });
        return;
      }
      schedule();
    };

    timer = window.setTimeout(tick, TV_PAIR_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !live || inFlight) return;
      if (timer !== null) window.clearTimeout(timer);
      void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, pairing]);

  return { pairing, nearby, createPairing, canRenew };
};
