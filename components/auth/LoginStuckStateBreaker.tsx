"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { clearLoginInProgress, readLoginInProgress } from "@/lib/authFastPath";
import { isVenueDisplayPath } from "@/lib/playerRuntimePaths";
import { isVenueScreenPath } from "@/lib/venueScreenPaths";

const STUCK_LOGIN_TIMEOUT_MS = 5000;

export function LoginStuckStateBreaker() {
  const router = useRouter();
  const pathname = usePathname();
  const { state } = useAuthSession();

  useEffect(() => {
    const timer = window.setInterval(() => {
      const pendingLogin = readLoginInProgress();
      if (!pendingLogin) {
        return;
      }
      const currentPath = pathname ?? "";
      // Display paths (the venue screen, the TV app's /tv-app) never follow the player session.
      if (isVenueScreenPath(currentPath) || isVenueDisplayPath(currentPath)) {
        return;
      }
      // The public survey page (docs/crowd-sourced-plan.md S3) isn't part of signing in.
      if (currentPath === "/ask") {
        return;
      }
      // Never force redirect while user is on join/login routes.
      if (currentPath === "/" || currentPath === "/join" || currentPath.startsWith("/coming-soon")) {
        return;
      }
      if (!state.tokenVerified) {
        return;
      }
      if (Date.now() - pendingLogin.startedAt < STUCK_LOGIN_TIMEOUT_MS) {
        return;
      }

      clearLoginInProgress();
      window.dispatchEvent(new CustomEvent("tp:global-transition-hide", { detail: { force: true } }));
      const venueId = (state.venueId || pendingLogin.venueId).trim();
      if (!venueId) {
        return;
      }
      router.replace(`/venue/${encodeURIComponent(venueId)}`);
    }, 350);

    return () => {
      window.clearInterval(timer);
    };
  }, [pathname, router, state.tokenVerified, state.venueId]);

  return null;
}
