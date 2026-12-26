import "server-only";
import { marketingUrl } from "@/lib/domainSplit";
import { buildPartnerAlertEmail } from "@/lib/email/partnerAlertEmail";
import { getEmailFromAddress, resend } from "@/lib/email/resend";
import type { PartnerAlert } from "@/lib/partnerAlerts/types";

/**
 * Email one partner their new alerts. Same contract as sendVenueAddedEmail: a no-op (false) when Resend isn't
 * configured, and it never throws. The CALLER owns "send once" (lib/partnerAlerts/alertEmails.ts).
 */
export async function sendPartnerAlertEmail({ toEmail, alerts }: { toEmail: string; alerts: PartnerAlert[] }): Promise<boolean> {
  if (!resend || alerts.length === 0) return false;

  try {
    const { subject, html, text } = buildPartnerAlertEmail({
      alerts,
      // /owner/* lives on the apex.
      alertsUrl: marketingUrl("/owner/dashboard?sheet=alerts"),
      billingUrl: marketingUrl("/owner/billing"),
      // `open` brings a signed-out partner back to Account Settings, where the switch is.
      turnOffUrl: marketingUrl("/owner/account?open=alerts"),
    });
    const { error } = await resend.emails.send({ from: getEmailFromAddress(), to: toEmail, subject, html, text });
    return !error;
  } catch {
    return false;
  }
}
