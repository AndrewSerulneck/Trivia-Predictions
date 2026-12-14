"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFx } from "@/components/venue-screen/fx/useFx";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import type { TvView } from "@/lib/crowdSourced/view";
import { fitTvPlay, type TvPlay } from "@/lib/venueScreenCrowdSourcedRound";

/**
 * The picture to draw now. Each moment is claimed through the display's effects gate, so a poll or a reload never plays
 * it again, and nothing plays while the effects are off. `pending`: this view's moment isn't decided yet (for one commit,
 * never painted); a screen whose parts animate in keys them on it, so they mount at the picture the play starts from.
 * `picture` and `plays` must be module functions: a new one on every render would never settle.
 */
export const useTvCsPlay = <S extends object>(
  tv: CrowdSourcedTvGame,
  picture: (view: TvView) => S | null,
  plays: (view: TvView) => TvPlay<S> | null,
  moment: string = tv.view.moment,
): { shot: S | null; pending: boolean } => {
  const fx = useFx();
  const [held, setHeld] = useState<{ moment: string; patch: Partial<S> } | null>(null);
  const latest = useRef(tv);
  useLayoutEffect(() => {
    latest.current = tv;
  });

  useLayoutEffect(() => {
    const now = latest.current;
    const whole = plays(now.view);
    const claimed = whole !== null && fx.tier() !== "off" && fx.moment(`cs:${now.gameId}:${moment}`) === "play";
    const left = now.view.deadlineAt === null ? Infinity : now.view.deadlineAt - now.serverNowMs;
    const play = claimed && whole ? fitTvPlay(whole, left) : null;
    let patch: Partial<S> = play?.steps[0]?.patch ?? {};
    // The gate answers once, here, and the picture must follow before it paints.
    setHeld({ moment, patch });
    const timers = (play?.steps.slice(1) ?? []).map((step) =>
      window.setTimeout(() => {
        patch = { ...patch, ...step.patch };
        setHeld({ moment, patch });
      }, step.at),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [fx, moment, plays]);

  // A claim survives a re-run of the effect only as the settled picture: never a picture left half-played.
  useEffect(() => () => setHeld(null), [fx]);

  const settled = picture(tv.view);
  const mine = held?.moment === moment;
  return { shot: settled && mine ? { ...settled, ...held.patch } : settled, pending: !mine };
};
