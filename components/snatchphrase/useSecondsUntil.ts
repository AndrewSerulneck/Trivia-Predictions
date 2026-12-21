"use client";

import { useEffect, useState } from "react";
import { secondsUntil } from "@/lib/snatchphraseLive";

/** Whole seconds until `dueAtMs` on the server's clock, kept current. */
export const useSecondsUntil = (dueAtMs: number, offsetMs: number): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 250);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [dueAtMs]);
  return secondsUntil(dueAtMs, offsetMs, now);
};
