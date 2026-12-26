import "server-only";

import type Stripe from "stripe";
import { effectiveAmountCents } from "@/lib/billingDisplay";
import { OFFLINE_BILLING_METHOD, stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { DEFAULT_VENUE_TIMEZONE, getLocalDateKey } from "@/lib/timezone";

// The two payment alerts (docs/partner-dashboard-cleanup-plan.md Phase 9).
//
//   payment_failed: from the Stripe webhook. One per invoice, however often Stripe retries the card; gone once it is paid.
//   access_ending:  from the daily billing cron, a week before a cancelled card bill ends or a check payment is due.
//
// AN ALERT NEVER FAILS A BILLING EVENT: followInvoice never throws. Both are about the whole bill, so they sit on its anchor
// venue. They are emailed by lib/partnerAlerts/alertEmails.ts.

const DAY_MS = 24 * 60 * 60 * 1000;
const NOTICE_DAYS = 7;

const client = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Which of these venues have a partner: nobody else has a bell. */
const withPartner = async (venueIds: string[]): Promise<ReadonlySet<string>> => {
  const { data, error } = await client()
    .from("venue_owner_venues")
    .select("venue_id")
    .in("venue_id", venueIds)
    .returns<Array<{ venue_id: string }>>();
  if (error) throw new Error(error.message || "Failed to load partner venues.");
  return new Set((data ?? []).map((row) => row.venue_id));
};

type PaymentAlertRow = {
  venue_id: string;
  kind: "payment_failed" | "access_ending";
  dedupe_key: string;
  details: { ends_on?: string; by_check?: boolean };
};

/** Each alert once; the number that were new. */
const write = async (rows: PaymentAlertRow[]): Promise<number> => {
  if (rows.length === 0) return 0;
  const partners = await withPartner([...new Set(rows.map((row) => row.venue_id))]);
  const wanted = rows.filter((row) => partners.has(row.venue_id));
  if (wanted.length === 0) return 0;
  const { data, error } = await client()
    .from("partner_alerts")
    .upsert(wanted, { onConflict: "dedupe_key", ignoreDuplicates: true })
    .select("id");
  if (error) throw new Error(error.message || "Failed to write alerts.");
  return (data ?? []).length;
};

// ── Payment failed ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Not renewals: the partner (or we) pressed a button and was told on screen. A declined "Add a venue" is also voided, never
 * paid, so its alert would stay for good.
 */
const ON_SCREEN_REASONS: ReadonlySet<string> = new Set(["subscription_create", "subscription_update"]);

/**
 * Stripe doesn't promise its events in order, so a "failed" can arrive after the "paid" that settled it. Ask what the
 * invoice is now. If Stripe can't say, believe the event.
 */
const stillOwed = async (invoiceId: string): Promise<boolean> => {
  try {
    const status = (await stripe?.invoices.retrieve(invoiceId))?.status;
    return status !== "paid" && status !== "void";
  } catch {
    return true;
  }
};

/** After an invoice of a bill we track has been recorded. `venueId`: the bill's anchor. Never throws. */
export const followInvoice = async (
  invoice: Pick<Stripe.Invoice, "id" | "billing_reason">,
  result: "paid" | "failed",
  venueId: string,
): Promise<void> => {
  if (!invoice.id || ON_SCREEN_REASONS.has(invoice.billing_reason ?? "")) return;
  const dedupeKey = `payment_failed:${invoice.id}`;
  try {
    if (result === "paid") {
      const { error } = await client().from("partner_alerts").delete().eq("dedupe_key", dedupeKey);
      if (error) throw new Error(error.message);
    } else if (await stillOwed(invoice.id)) {
      await write([{ venue_id: venueId, kind: "payment_failed", dedupe_key: dedupeKey, details: {} }]);
    }
  } catch (error) {
    console.error(`[PartnerAlerts] invoice-${result}-failed ${invoice.id}: ${messageOf(error)}`);
  }
};

// ── Access ending ─────────────────────────────────────────────────────────────────────────────────────────────────

type EndingBill = {
  id: string;
  venue_id: string;
  billing_method: string;
  amount_cents: number;
  current_period_end: string;
  /** numeric: can arrive as text. */
  discount_percent_off: number | string | null;
  discount_amount_off_cents: number | null;
};

/** What a check partner owes next. A venue we host for free has nothing due. */
const owes = (bill: EndingBill): boolean =>
  effectiveAmountCents({
    amountCents: bill.amount_cents,
    discount: {
      percentOff: bill.discount_percent_off == null ? null : Number(bill.discount_percent_off),
      amountOffCents: bill.discount_amount_off_cents,
    },
  }) > 0;

/**
 * Each venue's timezone, in one read that THROWS. Not getVenueTimezone: it answers New York when its read fails, and a wrong
 * day here is emailed. The cron logs the error and the next day's run catches up.
 */
const readTimezones = async (venueIds: string[]): Promise<ReadonlyMap<string, string>> => {
  if (venueIds.length === 0) return new Map();
  const { data, error } = await client()
    .from("venues")
    .select("id, timezone")
    .in("id", venueIds)
    .returns<Array<{ id: string; timezone: string | null }>>();
  if (error) throw new Error(error.message || "Failed to load venue timezones.");
  return new Map((data ?? []).map((venue) => [venue.id, (venue.timezone ?? "").trim() || DEFAULT_VENUE_TIMEZONE]));
};

export type AccessEndingReport = { ending: number; written: number; withdrawn: number };

/**
 * One alert per bill and end date. One that no longer holds (the partner resumed, or the check came) is taken back while its
 * date is still ahead; once the date has passed it is history and stays.
 *
 * COST: once a day. One read of the bills ending within a week, one of their venues' timezones if there are any, one of last
 * week's alerts; a write only when there is news.
 */
export const recordEndingAccess = async ({ dryRun = false, nowMs = Date.now() }: { dryRun?: boolean; nowMs?: number } = {}): Promise<AccessEndingReport> => {
  const { data, error } = await client()
    .from("billing_subscriptions")
    .select("id, venue_id, billing_method, amount_cents, current_period_end, discount_percent_off, discount_amount_off_cents")
    .neq("status", "cancelled")
    .or(`cancel_at_period_end.eq.true,billing_method.eq.${OFFLINE_BILLING_METHOD}`)
    .gt("current_period_end", new Date(nowMs).toISOString())
    .lte("current_period_end", new Date(nowMs + NOTICE_DAYS * DAY_MS).toISOString())
    .returns<EndingBill[]>();
  if (error) throw new Error(error.message || "Failed to load ending bills.");

  const bills = (data ?? [])
    .map((bill) => ({ bill, byCheck: bill.billing_method === OFFLINE_BILLING_METHOD }))
    .filter(({ bill, byCheck }) => !byCheck || owes(bill));
  const timezones = await readTimezones([...new Set(bills.map(({ bill }) => bill.venue_id))]);
  const rows = bills.map(({ bill, byCheck }): PaymentAlertRow => {
    const endsAt = new Date(bill.current_period_end);
    return {
      venue_id: bill.venue_id,
      kind: "access_ending",
      // The instant, not the day: the day depends on the venue's timezone, and a second key is a second email.
      dedupe_key: `access_ending:${bill.id}:${endsAt.toISOString()}`,
      // The day the partner's Billing page shows: the venue's, not the server's.
      details: { ends_on: getLocalDateKey(endsAt, timezones.get(bill.venue_id) ?? DEFAULT_VENUE_TIMEZONE), by_check: byCheck },
    };
  });

  const holds = new Set(rows.map((row) => row.dedupe_key));
  const recent = await client()
    .from("partner_alerts")
    .select("id, dedupe_key, details")
    .eq("kind", "access_ending")
    .gte("created_at", new Date(nowMs - (NOTICE_DAYS + 1) * DAY_MS).toISOString())
    .returns<Array<{ id: string; dedupe_key: string; details: PaymentAlertRow["details"] }>>();
  if (recent.error) throw new Error(recent.error.message || "Failed to load recent alerts.");
  const today = new Date(nowMs).toISOString().slice(0, 10);
  const stale = (recent.data ?? []).filter((alert) => !holds.has(alert.dedupe_key) && (alert.details.ends_on ?? "") > today);

  if (dryRun) return { ending: rows.length, written: 0, withdrawn: 0 };
  if (stale.length > 0) {
    const { error: deleteError } = await client().from("partner_alerts").delete().in("id", stale.map((alert) => alert.id));
    if (deleteError) throw new Error(deleteError.message || "Failed to withdraw alerts.");
  }
  return { ending: rows.length, written: await write(rows), withdrawn: stale.length };
};
