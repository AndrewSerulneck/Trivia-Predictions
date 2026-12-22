"use client";

// Decides, once per landing on Venue Home, whether the survey pop up opens (docs/player-survey-invite-plan.md "When it
// shows"). The pop up's code is fetched only when the answer is yes, so other landings download nothing.
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import type { PlayerSurveyInvite as PlayerSurveyInviteSwitch } from "@/lib/crowdSourced/flags";
import {
  type InviteLiveTrivia,
  holdsInvite,
  inviteSource,
  isInviteDue,
  mayInvite,
  recordInvite,
  waitForVenueHomeAd,
} from "@/lib/crowdSourced/survey/invite";
import { isNativeApp } from "@/lib/nativeApp";
import { pushWelcomeHoldsPopupAds } from "@/lib/nativePush";
import { hasActiveScrollLocks } from "@/lib/scrollLock";
import { venueHomeAdPhase } from "@/lib/venueHomeAdGate";

export interface PlayerSurveyInviteGateProps {
  invite: PlayerSurveyInviteSwitch;
  /** Venue Home's `contentReady`. */
  ready: boolean;
  isAway: boolean;
  checkingAccess: boolean;
  /** `isAway` means something: this landing knows where the player is. */
  presenceKnown: boolean;
  liveTrivia: InviteLiveTrivia;
  /** Whether the Category Blitz and Snatchphrase looks have answered: null until both have. */
  roundsKnown: boolean | null;
  roundInPlay: boolean;
  /** Something of Venue Home's own is in front, or a game is opening. */
  busy: boolean;
  /** A fresh look for a round that started behind an ad: true only if it answered and none is on. */
  recheckRounds: () => Promise<boolean>;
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
  /** A message or push that arrived after landing: Venue Home drops it from the URL, so remember it. */
  const held = useRef(false);
  useEffect(() => {
    if (holdsInvite(searchParams?.toString() ?? "")) held.current = true;
  }, [searchParams]);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  const rules = useCallback(
    (pushWelcomeHolds: boolean): boolean => {
      const { invite, ready, isAway, liveTrivia, roundsKnown, roundInPlay } = latest.current;
      const nowMs = Date.now();
      return (
        !held.current &&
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
  const known =
    props.ready && props.presenceKnown && !props.checkingAccess && props.roundsKnown !== null && props.liveTrivia.label !== "";

  useEffect(() => {
    if (!known || decided.current) return;
    if (!rules(false)) {
      decided.current = true;
      return;
    }
    let cancelled = false;
    let stop = (): void => {};
    const wait = (hadAd: boolean): void => {
      stop = waitForVenueHomeAd(path, (sawAd) => {
        void openNow(hadAd || sawAd).catch(() => {});
      });
    };
    const openNow = async (afterAd: boolean): Promise<void> => {
      const [module, pushHolds, stillQuiet] = await Promise.all([
        import("@/components/ask/PlayerSurveyInvite"),
        pushWelcomeHoldsPopupAds(),
        afterAd ? latest.current.recheckRounds().catch(() => false) : true,
      ]);
      if (cancelled || decided.current) return;
      // An ad asked for meanwhile (on scroll): wait for it too, so it isn't counted and then dropped.
      if (venueHomeAdPhase(path) !== "clear") {
        wait(afterAd);
        return;
      }
      decided.current = true;
      // Again, now: an ad can stay up for minutes, and a game may have started behind it.
      if (!stillQuiet || latest.current.busy || isSomethingElseOpen() || !rules(pushHolds)) return;
      if (!recordInvite("shown", Date.now())) return;
      setOpen({ Invite: module.PlayerSurveyInvite, source: inviteSource(isNativeApp()) });
    };
    wait(false);
    return () => {
      cancelled = true;
      stop();
    };
  }, [known, path, rules]);

  const close = useCallback(() => setOpen(null), []);

  return open ? <open.Invite source={open.source} onClose={close} /> : null;
};
