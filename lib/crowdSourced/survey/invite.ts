// Who is asked for 10 survey answers on Venue Home, and when (docs/player-survey-invite-plan.md "When it shows"). Safe in
// the browser. The player's id only names a record on this phone: it is never sent anywhere (P12).
import type { PlayerSurveyInvite } from "@/lib/crowdSourced/flags";
import { CROWD_SOURCED_RETURN_PARAM } from "@/lib/crowdSourced/joinReturn";
import { PARTNER_MESSAGE_PARAM } from "@/lib/partnerMessageRules";
import { VENUE_PANEL_PARAM } from "@/lib/pushLanding";
import { getAccountId, getUserId } from "@/lib/storage";
import { subscribeVenueHomeAd, venueHomeAdPhase } from "@/lib/venueHomeAdGate";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const SURVEY_INVITE = {
  /** The next day of play, even after a night that ends past midnight (P3). */
  againMs: 18 * HOUR_MS,
  notNowMs: 7 * DAY_MS,
  noneLeftMs: 30 * DAY_MS,
  /** Live Trivia starting this soon holds it back (P2). */
  beforeGameMs: 10 * 60 * 1000,
  /** With no ad, this long after Venue Home settles. */
  settleMs: 600,
  /** Still not known whether an ad is coming: no survey on this landing. */
  adWaitMs: 8_000,
} as const;

export type InviteOutcome = "shown" | "finished" | "not-now" | "none-left";

const AWAY_MS: Record<InviteOutcome, number> = {
  shown: SURVEY_INVITE.againMs,
  finished: SURVEY_INVITE.againMs,
  "not-now": SURVEY_INVITE.notNowMs,
  "none-left": SURVEY_INVITE.noneLeftMs,
};

/** One record per player per phone: the account where the phone knows it, so another bar doesn't ask again. Null: signed out. */
const inviteKey = (): string | null => {
  const id = getAccountId() || getUserId();
  return id ? `tp_survey_invite:${id}` : null;
};

/** No record, or its time has passed. False when signed out or when the phone's storage can't be read. */
export const isInviteDue = (nowMs: number): boolean => {
  const key = inviteKey();
  if (!key) return false;
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return false;
  }
  if (raw === null) return true;
  try {
    const nextAt = (JSON.parse(raw) as { nextAt?: unknown } | null)?.nextAt;
    return typeof nextAt !== "number" || nowMs >= nextAt;
  } catch {
    return true; // Not ours to read: the next record replaces it.
  }
};

/** False when it couldn't be kept. Don't show the survey then: it would ask on every landing. */
export const recordInvite = (outcome: InviteOutcome, nowMs: number): boolean => {
  const key = inviteKey();
  if (!key) return false;
  try {
    localStorage.setItem(key, JSON.stringify({ nextAt: nowMs + AWAY_MS[outcome] }));
    return true;
  } catch {
    return false;
  }
};

/** The tag kept with the person's answers: where they came from, never who they are. */
export const inviteSource = (isApp: boolean): "player-web" | "player-app" => (isApp ? "player-app" : "player-web");

/** Venue Home's own Live Trivia status (components/venue/venueHubShared.tsx). */
export interface InviteLiveTrivia {
  live: boolean;
  /** Empty until the first reply. */
  label: string;
  nextStartAtMs: number | null;
  failureReason: string | null;
}

export interface InviteInput {
  invite: PlayerSurveyInvite;
  isApp: boolean;
  /** Venue Home's `contentReady`. */
  ready: boolean;
  isAway: boolean;
  /** `isInviteDue(nowMs)`: signed in, and not asked too recently. */
  due: boolean;
  liveTrivia: InviteLiveTrivia;
  /** A Category Blitz or Snatchphrase round is in play. */
  roundInPlay: boolean;
  /**
   * The query string this landing ARRIVED with, read on the first render: Venue Home drops `panel`, `cs` and `message`
   * from the URL as it handles them.
   */
  landingSearch: string;
  /** `pushWelcomeHoldsPopupAds()`. */
  pushWelcomeHolds: boolean;
  nowMs: number;
}

/** "missing_next_start" is an answer, not a failure: this bar has no Live Trivia scheduled. */
const isLiveTriviaQuiet = ({ live, label, nextStartAtMs, failureReason }: InviteLiveTrivia, nowMs: number): boolean => {
  if (live || !label) return false;
  if (failureReason !== null && failureReason !== "missing_next_start") return false;
  return nextStartAtMs === null || nextStartAtMs - nowMs > SURVEY_INVITE.beforeGameMs;
};

const HOLDING_PARAMS = [PARTNER_MESSAGE_PARAM, VENUE_PANEL_PARAM, CROWD_SOURCED_RETURN_PARAM];

/** The player is here for something else: a partner's message, a push's screen or a game. */
export const holdsInvite = (search: string): boolean => {
  const params = new URLSearchParams(search);
  return HOLDING_PARAMS.some((name) => params.has(name));
};

/**
 * "When it shows" 1 to 5. Ask when Venue Home settles, and again at the moment of opening: a game may have started behind
 * the ad. The ad (6) is `waitForVenueHomeAd`; other dialogs and menus are the caller's to check.
 */
export const mayInvite = (input: InviteInput): boolean => {
  if (input.invite === "off" || (input.invite === "web" && input.isApp)) return false;
  if (!input.ready || input.isAway || !input.due) return false;
  if (input.roundInPlay || !isLiveTriviaQuiet(input.liveTrivia, input.nowMs)) return false;
  return !input.pushWelcomeHolds && !holdsInvite(input.landingSearch);
};

/**
 * Calls `onReady` once, when the way is clear on this landing: at once after an ad has slid away, else `settleMs` from now.
 * `sawAd` says which: an ad can stay up long enough for things behind it to change.
 * Never, if it is still not known after `adWaitMs` whether an ad is coming. No limit while an ad is up. Start it when Venue
 * Home has settled; the returned function stops it.
 */
export const waitForVenueHomeAd = (path: string, onReady: (sawAd: boolean) => void): (() => void) => {
  let sawAd = false;
  let settled = false;
  let stopped = false;

  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    clearTimeout(settleTimer);
    clearTimeout(giveUpTimer);
    unsubscribe();
  };
  const look = (): void => {
    if (stopped) return;
    const phase = venueHomeAdPhase(path);
    if (phase === "open") sawAd = true;
    if (phase !== "clear" || !(sawAd || settled)) return;
    stop();
    onReady(sawAd);
  };

  const unsubscribe = subscribeVenueHomeAd(look);
  const settleTimer = setTimeout(() => {
    settled = true;
    look();
  }, SURVEY_INVITE.settleMs);
  const giveUpTimer = setTimeout(() => {
    if (!sawAd) stop();
  }, SURVEY_INVITE.adWaitMs);
  look();
  return stop;
};

/** The pop up's own words (the plan's "Words"). The question screen uses SURVEY_COPY. */
export const SURVEY_INVITE_COPY = {
  title: "Would you answer 10 quick questions?",
  line: "Help us build the next game on Hightop Challenge.",
  yes: "Yes, I'm 18 or older",
  no: "Not now",
  thanks: "Thank you!",
  close: "Close",
} as const;

/** "Thank you!" closes by itself after this. */
export const INVITE_THANKS_MS = 1_500;
