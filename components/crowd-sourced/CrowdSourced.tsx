"use client";

import { useEffect, useMemo, useState } from "react";
import { CrowdSourcedScreens } from "@/components/crowd-sourced/CrowdSourcedScreens";
import { Screen } from "@/components/crowd-sourced/Screen";
import { VenuePresenceBoundary } from "@/components/venue/VenuePresenceBoundary";
import { createCrowdSourcedApi } from "@/lib/crowdSourced/client";
import { getUserId, getVenueId } from "@/lib/storage";

/**
 * Crowd Sourced's page: the same venue presence gate as every venue game. Phase 9 moves it inside
 * GameLandingExperience, with the tutorial cards and the game key that wrapper needs (plan D31).
 */
export const CrowdSourced = ({ initialCode }: { initialCode: string | null }) => {
  /** Undefined until this phone's storage has been read. */
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const id = getUserId() || "";
    const venueId = getVenueId() || "";
    Promise.resolve().then(() => setUserId(id && venueId ? id : null));
  }, []);
  const api = useMemo(() => (userId ? createCrowdSourcedApi(userId) : null), [userId]);

  return (
    <div data-venue-game-surface className="min-h-[100dvh] bg-slate-950">
      <VenuePresenceBoundary>
        {api ? (
          <CrowdSourcedScreens api={api} initialCode={initialCode} />
        ) : userId === null ? (
          <Screen>
            <h1 className="py-10 text-center text-[22px] font-black">Open this from your venue</h1>
          </Screen>
        ) : null}
      </VenuePresenceBoundary>
    </div>
  );
};
