// The words on an alert row (docs/partner-dashboard-cleanup-plan.md Phase 8). Pure and client-safe.

import type { PartnerAlert } from "@/lib/partnerAlerts/types";

/** "bobby_t", "kate99 & dartqueen", "kate99, dartqueen & 2 more". */
const names = ([first, second, ...rest]: string[]): string => {
  if (!first) return "Someone";
  if (!second) return first;
  return rest.length === 0 ? `${first} & ${second}` : `${first}, ${second} & ${rest.length} more`;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-01-25" → "Jan 25". Read as text: a JS Date would move it to the reader's time zone. */
const dayLabel = (day: string | null): string | null => {
  const [, month, date] = /^\d{4}-(\d{2})-(\d{2})$/.exec(day ?? "") ?? [];
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${Number(date)}` : null;
};

/** The one sentence on a row, and in the alert email. */
export const alertSentence = ({ kind, winners, game, prize, endsOn, byCheck }: PartnerAlert): string => {
  switch (kind) {
    case "contest_won":
      return `${names(winners)} won ${game ?? "a game"}.`;
    case "prize_won":
      return `${names(winners)} won ${prize ?? "a prize"}.`;
    case "prize_redeemed":
      return `${names(winners)} redeemed ${prize ?? "a prize"}.`;
    case "payment_failed":
      return "Your payment didn't go through.";
    case "access_ending": {
      const day = dayLabel(endsOn);
      if (byCheck) return day ? `Payment due ${day}.` : "Payment due soon.";
      return day ? `Your access ends ${day}.` : "Your access is ending soon.";
    }
  }
};

/** A payment row opens Billing; the others only tell. */
export const isPaymentAlert = ({ kind }: PartnerAlert): boolean => kind === "payment_failed" || kind === "access_ending";

/** "9:05 AM" today, "Yesterday", then "Dec 18" (with the year once it isn't this one). The reader's own clock. */
export const formatAlertTime = (createdAt: string, now: Date): string => {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return "";
  if (at.toDateString() === now.toDateString()) {
    return at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (at.toDateString() === yesterday.toDateString()) return "Yesterday";
  const day = `${MONTHS[at.getMonth()]} ${at.getDate()}`;
  return at.getFullYear() === now.getFullYear() ? day : `${day}, ${at.getFullYear()}`;
};
