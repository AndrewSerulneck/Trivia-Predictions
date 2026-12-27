"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SCAN_RETURN_PARAMS, scanReturnTarget } from "@/lib/scanReturn";

// `?cs=` or `?go=` from a TV's QR scanned while signed out (lib/scanReturn.ts): once Venue Home has arrived, opens the game,
// with a Crowd Sourced lobby's code. The URL is read on the first render, because Venue Home's entry effect cleans it before
// it is ready. Pushed, not replaced, so Back from the game is Venue Home.

const dropReturnParams = (): void => {
  const url = new URL(window.location.href);
  if (!SCAN_RETURN_PARAMS.some((name) => url.searchParams.has(name))) return;
  for (const name of SCAN_RETURN_PARAMS) url.searchParams.delete(name);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
};

export const ScanReturnFromUrl = ({ ready }: { ready: boolean }) => {
  const router = useRouter();
  // Never drawn, so the server's empty value can't cause a hydration mismatch.
  const [target] = useState(() => (typeof window === "undefined" ? null : scanReturnTarget(window.location.search)));
  const sent = useRef(false);

  useEffect(() => {
    if (!ready || !target || sent.current) return;
    sent.current = true;
    dropReturnParams();
    router.push(target);
  }, [ready, target, router]);

  return null;
};
