"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { parsePairCode, type TvNearbyResult } from "@/lib/tvConnectShared";

// /owner/display/connect?c=<pairCode> — the page any phone opens from the QR on a Hightop Challenge TV
// (docs/tv-remote-control-plan.md Phase 8, D22–D25). It asks for the phone's location as it opens and sends it; the TV
// then lists the venues within 100 m and the person with the remote picks one. No sign-in, no venue picker: the phone
// grants nothing (D23). The URL is unchanged (`TV_CONNECT_PATH`), so every TV's QR keeps working.
//
// Nothing here leads to signup, pricing, billing or a home page (fire-tv-app-plan D40, Phase AZ1): Amazon treats this
// page as part of the TV app. No links at all.

type Outcome = "locating" | "pick" | "type" | "expired" | "error";

const COPY: Record<Exclude<Outcome, "locating">, string> = {
  pick: "Pick your venue on the TV.",
  type: "Type your code on the TV.",
  expired: "Scan the TV again.",
  error: "Something went wrong.",
};

const LOCATION_OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 };

const currentPosition = (): Promise<GeolocationPosition | null> =>
  new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), LOCATION_OPTIONS);
  });

const OwnerDisplayConnectPage = () => {
  const [outcome, setOutcome] = useState<Outcome>("locating");
  const runningRef = useRef(false);

  const run = useCallback(async () => {
    if (runningRef.current) return;
    const code = parsePairCode(new URLSearchParams(window.location.search).get("c"));
    if (!code) {
      setOutcome("expired");
      return;
    }
    runningRef.current = true;
    setOutcome("locating");
    try {
      const position = await currentPosition();
      // No location still tells the TV, so it says "No venues found nearby" next to the code boxes.
      const body = position
        ? { code, latitude: position.coords.latitude, longitude: position.coords.longitude }
        : { code };
      const res = await fetch("/api/tv-app/pairings/nearby", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => null)) as TvNearbyResult | null;
      if (json?.ok) setOutcome(position && json.count > 0 ? "pick" : "type");
      else if (json?.code === "expired") setOutcome("expired");
      // A scan limit lasts up to an hour, so there is nothing to try again: the TV's code boxes still work.
      else if (json?.code === "too_many" || json?.code === "rate_limited") setOutcome("type");
      else setOutcome("error");
    } catch {
      setOutcome("error");
    } finally {
      runningRef.current = false;
    }
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  return (
    <OwnerShell title="Connect TV" variant="dark" hideMenu>
      {outcome === "locating" ? (
        <HightopLoader size="lg" className="py-10" />
      ) : (
        <div className="space-y-5 rounded-2xl border border-ht-hairline bg-ht-surface p-5 shadow-ht-card">
          <p
            className={`text-center font-black text-ht-primary ${outcome === "pick" ? "text-2xl" : "text-xl"}`}
            data-testid="tv-connect-result"
          >
            {COPY[outcome]}
          </p>
          {outcome === "error" ? (
            <button
              type="button"
              onClick={() => void run()}
              className="min-h-12 w-full rounded-xl bg-ht-cyan-500 px-4 text-base font-black text-slate-950"
              data-testid="tv-connect-retry"
            >
              Try again
            </button>
          ) : null}
        </div>
      )}
    </OwnerShell>
  );
};

export default OwnerDisplayConnectPage;
