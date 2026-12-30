"use client";

import { useEffect, useMemo, useState } from "react";
import { isFunnyFilter } from "@/lib/faceFilters/filters";
import { askFunnySelfieAccess } from "@/lib/funnySelfieAccess";
import type { StorySharePayload } from "@/lib/socialShare/contracts";
import { areFunnySelfiesOnAt } from "@/lib/socialShare/funnySelfies";
import { SELFIE_FILTER_ORDER, type SelfieLookId } from "@/lib/socialShare/selfieFilters";
import { selfieFiltersFor } from "@/lib/socialShare/selfieFiltersFor";

/**
 * The selfie's filters for a result, first one on. The usual three until the server says this venue may have the funny
 * ones: asked once per opening, and only for a player who would get one.
 */
export const useSelfieFilters = (payload: StorySharePayload): readonly SelfieLookId[] => {
  const { venueId } = payload;
  const filters = useMemo(() => selfieFiltersFor(payload), [payload]);
  const asks = filters.some(isFunnyFilter) && areFunnySelfiesOnAt(venueId);
  const [allowedAt, setAllowedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!asks) return;
    let gone = false;
    // The drawing code comes along with the question, so asking costs no time. The tracker itself waits for a yes.
    void import("@/lib/faceFilters/faceKit").catch(() => undefined);
    void askFunnySelfieAccess(venueId).then((allowed) => {
      if (!gone && allowed) setAllowedAt(venueId);
    });
    return () => {
      gone = true;
    };
  }, [asks, venueId]);

  return asks && allowedAt === venueId ? filters : SELFIE_FILTER_ORDER;
};
