import { escapeHtml, fillTemplate } from "@/lib/email/emailFormat";
import { PARTNER_ALERT_EMAIL } from "@/lib/email/partnerEmailCopy";
import { alertSentence, isPaymentAlert } from "@/lib/partnerAlerts/display";
import type { PartnerAlert } from "@/lib/partnerAlerts/types";

/**
 * The alert email (docs/partner-dashboard-cleanup-plan.md Phase 9): the partner's new prize wins and payment problems, in
 * the bell's own sentences (lib/partnerAlerts/display.ts), one button and the way to turn these emails off. The rest of
 * the wording is PARTNER_ALERT_EMAIL in lib/email/partnerEmailCopy.ts.
 */

export type PartnerAlertEmailInput = {
  /** At least one. */
  alerts: PartnerAlert[];
  alertsUrl: string;
  billingUrl: string;
  turnOffUrl: string;
};

/** A subject is one line. */
const oneLine = (value: string): string => value.replace(/\s+/g, " ").trim();

export const buildPartnerAlertEmail = ({ alerts, alertsUrl, billingUrl, turnOffUrl }: PartnerAlertEmailInput): {
  subject: string;
  html: string;
  text: string;
} => {
  const copy = PARTNER_ALERT_EMAIL;
  const payments = alerts.filter(isPaymentAlert);
  // A payment problem is what the partner must act on: it leads, and the button goes there.
  const ordered = [...payments, ...alerts.filter((alert) => !isPaymentAlert(alert))];
  const lines = ordered.map((alert) => ({ sentence: alertSentence(alert), venue: alert.venueName }));

  const subject =
    payments.length > 0 || lines.length === 1
      ? oneLine(lines[0].sentence).replace(/\.$/, "")
      : fillTemplate(copy.severalPrizesSubject, { count: String(lines.length) });
  const button = payments.length > 0 ? { label: copy.billingButton, url: billingUrl } : { label: copy.alertsButton, url: alertsUrl };

  // Player and venue names are typed by strangers: escaped here, literal in the plain text.
  const linesHtml = lines
    .map(
      ({ sentence, venue }) => `
                <p style="margin: 0 0 ${venue ? "2" : "16"}px; font-size: 17px; font-weight: 600; color: #111; line-height: 1.4;">${escapeHtml(sentence)}</p>${
                  venue
                    ? `
                <p style="margin: 0 0 16px; font-size: 14px; color: #666;">${escapeHtml(venue)}</p>`
                    : ""
                }`,
    )
    .join("");

  const html = `
<!doctype html>
<html>
  <body style="margin:0; padding:0; background:#f4f4f5; font-family: -apple-system, Helvetica, Arial, sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5; padding: 32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 560px; background:#ffffff; border-radius: 12px;">
            <tr>
              <td style="padding: 32px 32px 8px;">${linesHtml}
              </td>
            </tr>
            <tr>
              <td style="padding: 0 32px 32px;">
                <a href="${button.url}" style="display:inline-block; background:#111; color:#fff; text-decoration:none; padding: 12px 24px; border-radius: 8px; font-size: 14px; font-weight: 600;">${escapeHtml(button.label)}</a>
              </td>
            </tr>
            <tr>
              <td style="padding: 20px 32px; border-top: 1px solid #eee;">
                <p style="margin: 0; font-size: 13px; color: #666;">${escapeHtml(copy.signOff)} · <a href="${turnOffUrl}" style="color:#666;">${escapeHtml(copy.turnOffLink)}</a></p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  const text = [
    ...lines.map(({ sentence, venue }) => (venue ? `${sentence} (${venue})` : sentence)),
    "",
    `${button.label}: ${button.url}`,
    "",
    copy.signOff,
    `${copy.turnOffLink}: ${turnOffUrl}`,
  ].join("\n");

  return { subject, html, text };
};
