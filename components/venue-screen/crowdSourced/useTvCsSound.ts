"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { tvSound } from "@/components/venue-screen/crowdSourced/tvSound";
import { useFx } from "@/components/venue-screen/fx/useFx";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import { fitTvCsCues, tvCsSound } from "@/lib/venueScreenCrowdSourcedSound";

/**
 * Plays this moment's sound once, through the display's effects gate (Phase 6, D10). The moment is claimed whether sound
 * is on or not, so switching sound on mid-game never plays a moment that has already gone by. A reload never plays the
 * moment on screen (the gate swallows it). `on` is false unless the partner switched sound on, and on the dashboard's
 * thumbnail.
 */
export const useTvCsSound = (tv: CrowdSourcedTvGame, on: boolean): void => {
  const fx = useFx();
  const latest = useRef(tv);
  useLayoutEffect(() => {
    latest.current = tv;
  });
  const { gameId } = tv;
  const { moment } = tv.view;

  useEffect(() => {
    const now = latest.current;
    const sound = tvCsSound(now.view);
    if (!sound || fx.moment(`cs:${gameId}:${sound.key}`) !== "play" || !on) return;
    const left = now.view.deadlineAt === null ? Infinity : now.view.deadlineAt - now.serverNowMs;
    tvSound.play(fitTvCsCues(sound, left));
  }, [fx, gameId, moment, on]);
};
