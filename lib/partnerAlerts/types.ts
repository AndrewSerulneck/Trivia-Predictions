// The Partner Dashboard's Alerts, as the bell gets them (docs/partner-dashboard-cleanup-plan.md Phases 7–8). Client-safe.
//
// PRIVACY: usernames only, never a player id.

/** Mirrors partner_alerts_kind_valid. */
export type PartnerAlertKind = "contest_won" | "prize_won" | "prize_redeemed" | "payment_failed" | "access_ending";

export type PartnerAlert = {
  id: string;
  kind: PartnerAlertKind;
  /** Exactly as the database gave it (microseconds): post the newest one back to /api/owner/alerts/seen unchanged. */
  createdAt: string;
  /** Not seen yet when this page was read. */
  isNew: boolean;
  /** Only when the partner has more than one venue (P13). */
  venueName: string | null;
  /** Usernames ("Deleted player" for a deleted one), or team names for a game night. More than one = a tie. */
  winners: string[];
  /** The game that was won: "Live Trivia". Contests only. */
  game: string | null;
  /** "Free Appetizer", "$20.00 gift card". Prizes only. */
  prize: string | null;
  /** The day access ends or the next check is due, "2027-01-25", as it reads at the venue. access_ending only. */
  endsOn: string | null;
  /** Pays by check, so `endsOn` is a due date: a check account never lapses by itself. */
  byCheck: boolean;
};

/** GET /api/owner/alerts. */
export type PartnerAlertsPage = {
  alerts: PartnerAlert[];
  /** The next page's `before`, or null when this was the last one. */
  nextBefore: string | null;
};
