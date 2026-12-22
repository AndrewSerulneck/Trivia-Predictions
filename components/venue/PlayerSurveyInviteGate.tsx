"use client";

// Decides, once per landing on Venue Home, whether the survey pop up opens (docs/player-survey-invite-plan.md "When it
// shows"). The pop up's code is fetched only when the answer is yes, so other landings download nothing.
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import type { PlayerSurveyInvite as PlayerSurveyInviteSwitch } from "@/lib/crowdSourced/flags";
import {
  type InviteLiveTrivia,
  inviteSource,
  isInviteDue,
  mayInvite,
  recordInvite,
  waitForVenueHomeAd,
} from "@/lib/crowdSourced/survey/invite";
import { isNativeApp } from "@/lib/nativeApp";
import { pushWelcomeHoldsPopupAds } from "@/lib/nativePush";
import { hasActiveScrollLocks } from "@/lib/scrollLock";

export interface PlayerSurveyInviteGateProps {
  invite: PlayerSurveyInviteSwitch;
  /** Venue Home's `contentReady`. */
  ready: boolean;
  isAway: boolean;
  checkingAccess: boolean;
  liveTrivia: InviteLiveTrivia;
  /** Whether the Category Blitz and Snatchphrase looks have answered: null until both have. */
  roundsKnown: boolean | null;
  roundInPlay: boolean;
  /** Something of Venue Home's own is in front, or a game is opening. */
  busy: boolean;
}

type Invite = ComponentType<{ source: "player-web" | "player-app"; onClose: () => void }>;

/** Any dialog or menu, whoever opened it. */
const isSomethingElseOpen = (): boolean =>
  hasActiveScrollLocks() || document.querySelector('[role="dialog"], [aria-modal="true"]') !== null;

export const PlayerSurveyInviteGate = (props: PlayerSurveyInviteGateProps) => {
  const path = usePathname() ?? "";
  const searchParams = useSearchParams();
  // The query this landing arrived with: Venue Home drops `panel`, `cs` and `message` as it handles them.
  const [landingSearch] = useState(() => searchParams?.toString() ?? "");
  const [open, setOpen] = useState<{ Invite: Invite; source: "player-web" | "player-app" } | null>(null);
  const decided = useRef(false);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  const rules = useCallback(
    (pushWelcomeHolds: boolean): boolean => {
      const { invite, ready, isAway, liveTrivia, roundsKnown, roundInPlay } = latest.current;
      const nowMs = Date.now();
      return (
        roundsKnown === true &&
        mayInvite({
          invite, isApp: isNativeApp(), ready, isAway, due: isInviteDue(nowMs), liveTrivia, roundInPlay, landingSearch,
          pushWelcomeHolds, nowMs,
        })
      );
    },
    [landingSearch],
  );

  // Everything the rules need has answered, one way or the other.
  const known = props.ready && !props.checkingAccess && props.roundsKnown !== null && props.liveTrivia.label !== "";

  useEffect(() => {
    if (!known || decided.current) return;
    if (!rules(false)) {
      decided.current = true;
      return;
    }
    let cancelled = false;
    const openNow = async (): Promise<void> => {
      const [module, held] = await Promise.all([import("@/components/ask/PlayerSurveyInvite"), pushWelcomeHoldsPopupAds()]);
      if (cancelled || decided.current) return;
      decided.current = true;
      // Again, now: an ad can stay up for minutes, and a game may have started behind it.
      if (latest.current.busy || isSomethingElseOpen() || !rules(held) || !recordInvite("shown", Date.now())) return;
      setOpen({ Invite: module.PlayerSurveyInvite, source: inviteSource(isNativeApp()) });
    };
    const stop = waitForVenueHomeAd(path, () => {
      void openNow().catch(() => {});
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [known, path, rules]);

  const close = useCallback(() => setOpen(null), []);

  return open ? <open.Invite source={open.source} onClose={close} /> : null;
};
