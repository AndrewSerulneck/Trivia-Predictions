"use client";

import { TvCsClosingAsk, TvCsClosingSign } from "@/components/venue-screen/crowdSourced/TvCsClosing";
import { TvCsClosingReveal } from "@/components/venue-screen/crowdSourced/TvCsClosingReveal";
import { TvCsEnd } from "@/components/venue-screen/crowdSourced/TvCsEnd";
import { TvCsHalftime } from "@/components/venue-screen/crowdSourced/TvCsHalftime";
import { TvCsLobby } from "@/components/venue-screen/crowdSourced/TvCsLobby";
import { TvCsRematch } from "@/components/venue-screen/crowdSourced/TvCsRematch";
import { TvCsRound } from "@/components/venue-screen/crowdSourced/TvCsRound";
import { useTvCsSound } from "@/components/venue-screen/crowdSourced/useTvCsSound";
import { TvOnTheSecond, useTvClock } from "@/components/venue-screen/useTvClock";
import { TvCrowdSourcedNight } from "@/components/venue-screen/TvCrowdSourcedNight";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import type { VenueScreenState } from "@/lib/venueScreen";
import { tvRunItBack } from "@/lib/venueScreenCrowdSourcedFinale";
import { tvShot } from "@/lib/venueScreenCrowdSourcedRound";

type CrowdSourcedState = Extract<VenueScreenState, { mode: "crowd-sourced" }>;

/** One screen for each part of a game (docs/crowd-sourced-tv-display-plan.md Phases 4 and 5). */
const GameScreen = ({ state, tv, sound }: { state: CrowdSourcedState; tv: CrowdSourcedTvGame; sound: boolean }) => {
  useTvCsSound(tv, sound);
  const { view } = tv;
  // No second draws a game again, only its clock (TvCsClockRing.tsx).
  const runItBack = useTvClock((nowMs) => view.phase === "complete" && tvRunItBack(view, state.updatedAt, nowMs, tv.serverNowMs));
  if (view.phase === "lobby") return <TvCsLobby tv={tv} venueId={state.venue.id} />;
  if (tvShot(view)) return <TvCsRound tv={tv} updatedAt={state.updatedAt} />;
  if (view.phase === "halftime") return <TvCsHalftime tv={tv} />;
  if (view.phase === "closing_intro") return <TvCsClosingSign tv={tv} />;
  if (view.phase === "closing_reveal") return <TvCsClosingReveal tv={tv} />;
  if (view.phase === "closing" || view.phase === "judging") return <TvCsClosingAsk tv={tv} updatedAt={state.updatedAt} />;
  if (view.phase !== "complete") return null;
  return runItBack ? <TvCsRematch tv={tv} venueId={state.venue.id} /> : <TvCsEnd tv={tv} />;
};

/**
 * Crowd Sourced on the bar's TV (docs/crowd-sourced-plan.md Phase 15): a game night, or one pick-up game. `sound`: the
 * partner switched game sounds on and this isn't the dashboard's thumbnail (TV display plan D10).
 */
export function CrowdSourcedTvScreen({ state, sound = false }: { state: CrowdSourcedState; sound?: boolean }) {
  const tv = state.crowdSourced;
  return tv.kind === "night" ? (
    <TvOnTheSecond>{(nowMs) => <TvCrowdSourcedNight state={state} night={tv} nowMs={nowMs} />}</TvOnTheSecond>
  ) : (
    <GameScreen state={state} tv={tv} sound={sound} />
  );
}

export default CrowdSourcedTvScreen;
