import "server-only";

import { resend } from "@/lib/email/resend";
import { sendPartnerAlertEmail } from "@/lib/email/sendPartnerAlertEmail";
import { listPartnerAlerts, parseAlertCursor } from "@/lib/partnerAlerts/read";
import type { PartnerAlert } from "@/lib/partnerAlerts/types";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Emails a partner's new alerts: prizes won and payment problems, everything new in ONE email
// (docs/partner-dashboard-cleanup-plan.md Phase 9). Runs at the very end of the five-minute winners cron.
//
// NEVER TWICE: the database marks the alerts as emailed before it hands them over (partner_alert_emails_claim), so an email
// that fails is not sent again. The alert is still in the bell.
//
// COST: a run with nothing new is one indexed update that matches nothing. Otherwise one or two reads and one email a partner.

/** Apart enough to stay under Resend's limit (10 requests a second, read 2026-12-26). */
const BETWEEN_EMAILS_MS = 150;
/** Claimed alerts are at most an hour old; past this, one not found yet has been taken back. */
const STOP_LOOKING_MS = 2 * 60 * 60 * 1000;

type ClaimRow = { owner_id: string; email: string; venue_ids: string[]; alert_ids: string[] };

export type AlertEmailReport = { partners: number; sent: number; failed: number };

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The claimed alerts exactly as the partner's bell words them. One paid or withdrawn since is simply not there. */
const loadAlerts = async (claim: ClaimRow): Promise<PartnerAlert[]> => {
  const wanted = new Set(claim.alert_ids);
  const found: PartnerAlert[] = [];
  let before: ReturnType<typeof parseAlertCursor> = null;
  do {
    const page = await listPartnerAlerts({ ownerId: claim.owner_id, venueIds: claim.venue_ids }, before);
    found.push(...page.alerts.filter((alert) => wanted.has(alert.id)));
    const oldest = page.alerts[page.alerts.length - 1];
    before =
      page.nextBefore && oldest && Date.parse(oldest.createdAt) > Date.now() - STOP_LOOKING_MS ? parseAlertCursor(page.nextBefore) : null;
  } while (before && found.length < wanted.size);
  return found;
};

export const sendPartnerAlertEmails = async (): Promise<AlertEmailReport> => {
  const report: AlertEmailReport = { partners: 0, sent: 0, failed: 0 };
  // Nothing to send with: leave the alerts unclaimed.
  if (!resend) return report;
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");

  const { data, error } = await supabaseAdmin.rpc("partner_alert_emails_claim");
  if (error) throw new Error(error.message || "Failed to claim alerts to email.");
  const claims = (data ?? []) as ClaimRow[];
  report.partners = claims.length;

  for (const [index, claim] of claims.entries()) {
    if (index > 0) await pause(BETWEEN_EMAILS_MS);
    try {
      const alerts = await loadAlerts(claim);
      if (alerts.length === 0) continue;
      if (!(await sendPartnerAlertEmail({ toEmail: claim.email, alerts }))) throw new Error("not sent");
      report.sent += 1;
    } catch (cause) {
      report.failed += 1;
      console.error(`[PartnerAlerts] email-failed owner=${claim.owner_id}: ${cause instanceof Error ? cause.message : "failed"}`);
    }
  }
  return report;
};
