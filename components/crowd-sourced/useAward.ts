"use client";

import { useEffect, useState } from "react";
import type { CrowdSourcedApi } from "@/lib/crowdSourced/client";
import type { Award } from "@/lib/crowdSourced/points";

/** Read at the end, and again if it couldn't be paid yet: what a player earned isn't on the game's channel. */
export const AWARD_TRIES_MS = [0, 2_000, 8_000] as const;

/** What this player earned from the game they just finished. Undefined until it's known. */
export const useAward = (api: CrowdSourcedApi, gameId: string, finished: boolean): Award | null | undefined => {
  const [award, setAward] = useState<Award | null | undefined>(undefined);
  useEffect(() => {
    if (!finished) return;
    let stopped = false;
    const ask = async (): Promise<Award | null> => {
      for (const waitMs of AWARD_TRIES_MS) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        if (stopped) return null;
        const result = await api.view(gameId);
        if (result.ok && result.body.award !== undefined) return result.body.award;
      }
      return null;
    };
    void ask().then((earned) => {
      if (stopped) return;
      setAward(earned);
      // Whatever shows the player's points refreshes itself.
      if (earned?.points) window.dispatchEvent(new Event("tp:points-updated"));
    });
    return () => {
      stopped = true;
    };
  }, [api, finished, gameId]);
  return award;
};
