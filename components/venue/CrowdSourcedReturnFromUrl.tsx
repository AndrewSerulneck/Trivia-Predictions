"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CROWD_SOURCED_RETURN_PARAM, crowdSourcedReturnTarget } from "@/lib/crowdSourced/joinReturn";

// `?cs=` from a Crowd Sourced QR scanned while signed out (lib/crowdSourced/joinReturn.ts, TV display plan Phase 7): once
// Venue Home has arrived, opens the game, with the lobby's code. The URL is read on the first render, because Venue Home's
// entry effect cleans it before it is ready. Pushed, not replaced, so Back from the game is Venue Home.

const dropReturnParam = (): void => {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(CROWD_SOURCED_RETURN_PARAM)) return;
  url.searchParams.delete(CROWD_SOURCED_RETURN_PARAM);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
};

export const CrowdSourcedReturnFromUrl = ({ ready }: { ready: boolean }) => {
  const router = useRouter();
  // Never drawn, so the server's empty value can't cause a hydration mismatch.
  const [target] = useState(() => (typeof window === "undefined" ? null : crowdSourcedReturnTarget(window.location.search)));
  const sent = useRef(false);

  useEffect(() => {
    if (!ready || !target || sent.current) return;
    sent.current = true;
    dropReturnParam();
    router.push(target);
  }, [ready, target, router]);

  return null;
};
