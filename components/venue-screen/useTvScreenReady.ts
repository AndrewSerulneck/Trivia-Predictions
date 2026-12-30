"use client";

import { useEffect } from "react";
import { notifyTvScreenReady } from "@/lib/tvApp";

/** Tells the TV app's shell once `ready` content has been painted: two frames after it mounted. */
export const useTvScreenReady = (ready: boolean): void => {
  useEffect(() => {
    if (!ready) return undefined;
    let id = window.requestAnimationFrame(() => {
      id = window.requestAnimationFrame(notifyTvScreenReady);
    });
    return () => window.cancelAnimationFrame(id);
  }, [ready]);
};
