"use client";

import { EdgeGlow } from "@/components/venue-screen/fx/MomentOverlays";
import { useTvClock, type TvCountdown } from "@/components/venue-screen/useTvClock";
import { tvSecondsShown } from "@/lib/tvServerClock";

/** The stage edge lights up for a countdown's last 5 s. On its own, so the screen around it isn't drawn again. */
export const TvLastSecondsEdge = ({ secondsRemaining, updatedAtMs, color }: TvCountdown & { color: string }) => {
  const lit = useTvClock((nowMs) => {
    const left = tvSecondsShown(secondsRemaining, updatedAtMs, nowMs);
    return left > 0 && left <= 5;
  });
  return lit ? <EdgeGlow color={color} /> : null;
};
