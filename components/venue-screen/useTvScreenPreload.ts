"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { TvMenuFocusStore } from "@/components/venue-screen/useTvMenu";
import { tvPerfMark } from "@/lib/tvPerf";
import {
  createTvScreenPreloader,
  requestVenueScreenState,
  venueScreenStateUrl,
  type TvScreenPreloader,
} from "@/lib/tvScreenPreload";
import { TV_VIEWS, type TvView } from "@/lib/tvView";
import type { VenueScreenDebugMode } from "@/lib/venueScreenTiming";

/** Same cap as the poll's own request. */
const PRELOAD_TIMEOUT_MS = 10_000;

type TvScreenPreloadOptions = {
  enabled: boolean;
  focusStore: TvMenuFocusStore;
  venueId: string;
  debugMode: VenueScreenDebugMode | null;
  /** The screen the poll asks for now: resting on its tile preloads nothing. */
  shownViewRef: RefObject<TvView>;
};

// Watches the menu's focus (outside React state, docs/tv-app-smoothness-plan.md Phase 6) and preloads the screen tile it
// rests on (Phase 7). The poll takes the answer when that screen is picked.
export const useTvScreenPreload = ({
  enabled,
  focusStore,
  venueId,
  debugMode,
  shownViewRef,
}: TvScreenPreloadOptions): TvScreenPreloader => {
  const [preloader] = useState(() =>
    createTvScreenPreloader({
      fetchState: async (url, signal) => {
        const controller = new AbortController();
        const abort = () => controller.abort();
        signal.addEventListener("abort", abort);
        const timeoutId = window.setTimeout(abort, PRELOAD_TIMEOUT_MS);
        try {
          return await requestVenueScreenState(url, controller.signal);
        } finally {
          window.clearTimeout(timeoutId);
          signal.removeEventListener("abort", abort);
        }
      },
      onStart: (url) => tvPerfMark(`preload ${new URL(url, "http://tv").searchParams.get("view") ?? "auto"}`),
    }),
  );
  const params = useRef({ venueId, debugMode });

  useEffect(() => {
    params.current = { venueId, debugMode };
  }, [debugMode, venueId]);

  useEffect(() => {
    if (!enabled) return;
    const onFocus = () => {
      const current = focusStore.get();
      if (!current) {
        preloader.close();
        return;
      }
      // The "Which game?" list asks for nothing: a picked game is asked for when it is picked.
      const view = current.list ? null : TV_VIEWS[current.focus];
      preloader.rest(
        view && view !== shownViewRef.current
          ? venueScreenStateUrl({ venueId: params.current.venueId, debugMode: params.current.debugMode, view })
          : null,
      );
    };
    const unsubscribe = focusStore.subscribe(onFocus);
    return () => {
      unsubscribe();
      preloader.close();
    };
  }, [enabled, focusStore, preloader, shownViewRef]);

  useEffect(() => () => preloader.dispose(), [preloader]);

  return preloader;
};
