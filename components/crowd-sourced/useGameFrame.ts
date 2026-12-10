"use client";

import { useEffect, useState } from "react";

/** Below this there is no room for the stage: the keyboard is up (or the phone is on its side). */
export const COMPACT_HEIGHT_PX = 430;

/**
 * Keeps the game inside what the player can see. iPhones open the keyboard over the page instead of shrinking it, and
 * scroll the page behind it, so the frame follows the visual viewport (as Category Blitz does). Returns true when short.
 */
export const useGameFrame = (): boolean => {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const apply = () => {
      const height = Math.round(viewport?.height ?? window.innerHeight);
      root.style.setProperty("--cs-top", `${Math.round(viewport?.offsetTop ?? 0)}px`);
      root.style.setProperty("--cs-height", `${height}px`);
      setCompact(height < COMPACT_HEIGHT_PX);
    };
    apply();
    window.addEventListener("resize", apply, { passive: true });
    viewport?.addEventListener("resize", apply, { passive: true });
    viewport?.addEventListener("scroll", apply, { passive: true });
    return () => {
      window.removeEventListener("resize", apply);
      viewport?.removeEventListener("resize", apply);
      viewport?.removeEventListener("scroll", apply);
      root.style.removeProperty("--cs-top");
      root.style.removeProperty("--cs-height");
    };
  }, []);
  return compact;
};
