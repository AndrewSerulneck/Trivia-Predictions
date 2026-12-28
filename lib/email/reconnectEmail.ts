import { escapeHtml, fillTemplate } from "@/lib/email/emailFormat";
import { RECONNECT_EMAIL } from "@/lib/email/partnerEmailCopy";

/**
 * Sent once when a bar's Instagram or Facebook connection breaks and its automatic posts can't go out
 * (docs/instagram-growth-plan.md I21). The wording is RECONNECT_EMAIL in lib/email/partnerEmailCopy.ts.
 */

export type ReconnectEmailInput = {
  /** "Instagram" or "Facebook". */
  network: string;
  venueName: string;
  reconnectUrl: string;
};

export const buildReconnectEmail = ({ network, venueName, reconnectUrl }: ReconnectEmailInput): { subject: string; html: string; text: string } => {
  const copy = RECONNECT_EMAIL;
  // A subject is one line.
  const values = { network, venueName: venueName.replace(/\s+/g, " ").trim() };
  const subject = fillTemplate(copy.subject, values);
  const body = fillTemplate(copy.body, values);
  const button = fillTemplate(copy.button, values);

  // The venue name is typed by the partner: escaped here, literal in the plain text.
  const html = `
<!doctype html>
<html>
  <body style="margin:0; padding:0; background:#f4f4f5; font-family: -apple-system, Helvetica, Arial, sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5; padding: 32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 560px; background:#ffffff; border-radius: 12px;">
            <tr>
              <td style="padding: 32px 32px 24px;">
                <p style="margin: 0; font-size: 17px; font-weight: 600; color: #111; line-height: 1.4;">${escapeHtml(body)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding: 0 32px 32px;">
                <a href="${reconnectUrl}" style="display:inline-block; background:#111; color:#fff; text-decoration:none; padding: 12px 24px; border-radius: 8px; font-size: 14px; font-weight: 600;">${escapeHtml(button)}</a>
              </td>
            </tr>
            <tr>
              <td style="padding: 20px 32px; border-top: 1px solid #eee;">
                <p style="margin: 0; font-size: 13px; color: #666;">${escapeHtml(copy.signOff)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  const text = [body, "", `${button}: ${reconnectUrl}`, "", copy.signOff].join("\n");
  return { subject, html, text };
};
