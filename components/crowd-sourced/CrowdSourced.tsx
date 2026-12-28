"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { CrowdSourcedScreens } from "@/components/crowd-sourced/CrowdSourcedScreens";
import { GameLayer } from "@/components/crowd-sourced/GameLayer";
import { Screen } from "@/components/crowd-sourced/Screen";
import { CrowdSourcedCardArt } from "@/components/crowd-sourced/tutorial/CardArt";
import { GameLandingExperience } from "@/components/venue/GameLandingExperience";
import { createCrowdSourcedApi } from "@/lib/crowdSourced/client";
import { isCrowdSourcedPrizesEnabled } from "@/lib/crowdSourced/flags";
import { crowdSourcedVenueHop } from "@/lib/crowdSourced/joinReturn";
import { getUserId, getVenueId } from "@/lib/storage";

/** The panel that plays any moment. Left out of a production build. */
const DevMoments =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("@/components/crowd-sourced/fx/DevMoments").then((m) => m.DevMoments), { ssr: false })
    : null;

/** Not in the page at all while game nights are switched off. */
const NightScreens = isCrowdSourcedPrizesEnabled() ? dynamic(() => import("@/components/crowd-sourced/night/NightScreens").then((m) => m.NightScreens), { ssr: false }) : null;

const cardArt = (stepIndex: number) => <CrowdSourcedCardArt stepIndex={stepIndex} />;

/**
 * Crowd Sourced's page: the tutorial cards the first time (docs/crowd-sourced-plan.md D50, D51), then the game, with the
 * same wrapper and venue presence gate as other venue games but drawn over the wrapper (`GameLayer`). A QR that names
 * another bar than this phone's (`initialVenueId`, CR1.1) first goes through the join flow's bar switch, which brings the
 * player back here.
 */
export const CrowdSourced = ({
  initialCode,
  initialVenueId = null,
  devMoments = false,
}: {
  initialCode: string | null;
  initialVenueId?: string | null;
  devMoments?: boolean;
}) => {
  /** Undefined until this phone's storage has been read. */
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const id = getUserId() || "";
    const venueId = getVenueId() || "";
    const hop = crowdSourcedVenueHop({ currentVenueId: venueId, v: initialVenueId, code: initialCode });
    // Replace, so Back from the bar list doesn't land here and hop again. The page stays blank meanwhile.
    if (hop) {
      window.location.replace(hop);
      return;
    }
    Promise.resolve().then(() => setUserId(id && venueId ? id : null));
  }, [initialCode, initialVenueId]);
  const api = useMemo(() => (userId ? createCrowdSourcedApi(userId) : null), [userId]);

  const dev = devMoments && DevMoments !== null;
  // Also keeps the server from drawing the game: `GameLayer` needs a page to draw on.
  if (userId === undefined) return <div className="min-h-[100dvh] bg-slate-950" />;
  if (!dev && !api) {
    return (
      <div data-venue-game-surface className="min-h-[100dvh] bg-slate-950">
        <Screen>
          <h1 className="py-10 text-center text-[22px] font-black">Open this from your venue</h1>
        </Screen>
      </div>
    );
  }
  return (
    <GameLandingExperience
      gameKey="crowd-sourced"
      playLabel="Pick your team"
      skipLabel="Skip"
      renderCardArt={cardArt}
      // The made-up moments are checked inside everything a player's game is inside.
      initialPlaying={dev}
      autoResume={false}
      showPlayingBackButton={false}
      showShellUserStatus={false}
      showShellAlerts={false}
      playingHidesShellNav
      playingContainerClassName="p-0"
    >
      <GameLayer>
        {dev && DevMoments ? (
          <DevMoments />
        ) : api && NightScreens && userId ? (
          <NightScreens api={api} userId={userId} initialCode={initialCode} />
        ) : api ? (
          <CrowdSourcedScreens api={api} initialCode={initialCode} />
        ) : null}
      </GameLayer>
    </GameLandingExperience>
  );
};
