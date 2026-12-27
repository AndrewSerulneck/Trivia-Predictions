import "server-only";
import { buildReconnectEmail, type ReconnectEmailInput } from "@/lib/email/reconnectEmail";
import { getEmailFromAddress, resend } from "@/lib/email/resend";

/**
 * Same contract as sendPartnerAlertEmail: false when Resend isn't configured, and it never throws. The caller owns "send once"
 * (claimReconnectEmail in lib/social/socialConnections.ts).
 */
export const sendReconnectEmail = async ({ toEmail, ...input }: ReconnectEmailInput & { toEmail: string }): Promise<boolean> => {
  if (!resend) return false;
  try {
    const { error } = await resend.emails.send({ from: getEmailFromAddress(), to: toEmail, ...buildReconnectEmail(input) });
    return !error;
  } catch {
    return false;
  }
};
