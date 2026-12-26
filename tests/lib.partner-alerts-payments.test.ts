import { beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";

// Payment alerts (docs/partner-dashboard-cleanup-plan.md Phase 9), through the real Stripe webhook and the daily sweep.
// The database is a small in-memory one that applies the filters; Stripe is mocked. Nothing leaves this machine.

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]>, broken: new Set<string>(), nextId: 1 }));
const mocks = vi.hoisted(() => ({ constructEvent: vi.fn(), retrieve: vi.fn(), completeAddition: vi.fn() }));

vi.mock("@/lib/supabaseAdmin", () => {
  const from = (table: string) => {
    const keep: Array<(row: Row) => boolean> = [];
    let op: "select" | "upsert" | "update" | "delete" = "select";
    let value: Row[] = [];
    let options: { onConflict?: string; ignoreDuplicates?: boolean } = {};
    const run = () => {
      if (db.broken.has(table) || db.broken.has(`${table}.${op}`)) return { data: null, error: { message: `${table} is down` } };
      const rows = (db.tables[table] ??= []);
      if (op === "upsert") {
        const key = options.onConflict ?? "id";
        const added: Row[] = [];
        for (const row of value) {
          const old = rows.find((candidate) => candidate[key] === row[key]);
          if (old && options.ignoreDuplicates) continue;
          if (old) Object.assign(old, row);
          else {
            const next = { id: `row-${db.nextId++}`, created_at: new Date().toISOString(), ...row };
            rows.push(next);
            added.push(next);
          }
        }
        return { data: added, error: null };
      }
      const matched = rows.filter((row) => keep.every((test) => test(row)));
      if (op === "update") matched.forEach((row) => Object.assign(row, value[0]));
      if (op === "delete") db.tables[table] = rows.filter((row) => !matched.includes(row));
      return { data: matched, error: null };
    };
    const time = (raw: unknown) => Date.parse(String(raw));
    const builder = {
      select: () => builder,
      returns: () => builder,
      eq: (column: string, wanted: unknown) => (keep.push((row) => row[column] === wanted), builder),
      neq: (column: string, wanted: unknown) => (keep.push((row) => row[column] !== wanted), builder),
      in: (column: string, wanted: unknown[]) => (keep.push((row) => wanted.includes(row[column])), builder),
      gt: (column: string, wanted: string) => (keep.push((row) => time(row[column]) > time(wanted)), builder),
      gte: (column: string, wanted: string) => (keep.push((row) => time(row[column]) >= time(wanted)), builder),
      lte: (column: string, wanted: string) => (keep.push((row) => time(row[column]) <= time(wanted)), builder),
      or: (filter: string) => {
        const either = filter.split(",").map((part) => part.split(".eq."));
        keep.push((row) => either.some(([column, wanted]) => String(row[column]) === wanted));
        return builder;
      },
      upsert: (rows: Row | Row[], opts: typeof options) => {
        [op, value, options] = ["upsert", Array.isArray(rows) ? rows : [rows], opts];
        return builder;
      },
      update: (row: Row) => {
        [op, value] = ["update", [row]];
        return builder;
      },
      delete: () => ((op = "delete"), builder),
      maybeSingle: async () => {
        const { data, error } = run();
        return { data: data?.[0] ?? null, error };
      },
      then: (resolve: (answer: unknown) => unknown, reject: (cause: unknown) => unknown) => Promise.resolve(run()).then(resolve, reject),
    };
    return builder;
  };
  return { supabaseAdmin: { from } };
});
vi.mock("@/lib/stripe", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  stripe: { webhooks: { constructEvent: mocks.constructEvent }, invoices: { retrieve: mocks.retrieve } },
  getStripeWebhookSecret: () => "whsec_test",
}));
vi.mock("@/lib/venueAddition", () => ({ completeVenueAdditionForInvoice: mocks.completeAddition }));
vi.mock("@/lib/email/sendWelcomeEmail", () => ({ sendWelcomeEmail: vi.fn(async () => true) }));

import { POST } from "@/app/api/webhooks/stripe/route";
import { recordEndingAccess } from "@/lib/partnerAlerts/paymentAlerts";
import { clearVenueTimezoneCache } from "@/lib/timezone";

const alerts = () => db.tables.partner_alerts ?? [];
const send = async (type: "invoice.paid" | "invoice.payment_failed", over: Row = {}) => {
  const invoice = {
    id: "in_1", billing_reason: "subscription_cycle", amount_paid: 10000, amount_due: 10000, description: null, created: 1_800_000_000,
    parent: { subscription_details: { subscription: "sub_1" } }, ...over,
  } as unknown as Stripe.Invoice;
  mocks.constructEvent.mockReturnValue({ type, data: { object: invoice } });
  const res = await POST(new Request("http://localhost/api/webhooks/stripe", { method: "POST", headers: { "stripe-signature": "s" }, body: "{}" }));
  return res.status;
};

let logged: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  clearVenueTimezoneCache();
  db.broken.clear();
  db.tables = {
    billing_subscriptions: [{ id: "bill-1", venue_id: "bar", stripe_subscription_id: "sub_1" }],
    venue_owner_venues: [{ venue_id: "bar" }, { venue_id: "second" }],
    venues: [{ id: "bar", timezone: "America/New_York" }, { id: "second", timezone: "America/Los_Angeles" }],
  };
  mocks.retrieve.mockReset().mockResolvedValue({ status: "open" });
  mocks.completeAddition.mockReset().mockResolvedValue(undefined);
  logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("payment didn't go through", () => {
  it("is one alert however often Stripe retries the card, and goes once the invoice is paid", async () => {
    expect([await send("invoice.payment_failed"), await send("invoice.payment_failed")]).toEqual([200, 200]);
    expect(alerts()).toMatchObject([{ venue_id: "bar", kind: "payment_failed", dedupe_key: "payment_failed:in_1", details: {} }]);
    await send("invoice.payment_failed", { id: "in_2" });
    expect(await send("invoice.paid")).toBe(200);
    expect(alerts().map((row) => row.dedupe_key)).toEqual(["payment_failed:in_2"]);
    expect(db.tables.billing_invoices).toHaveLength(2);
  });

  it("ignores a 'failed' that arrives after the invoice was settled, and believes the event if Stripe can't say", async () => {
    for (const status of ["paid", "void"]) {
      mocks.retrieve.mockResolvedValueOnce({ status });
      expect(await send("invoice.payment_failed")).toBe(200);
    }
    expect(alerts()).toEqual([]);
    mocks.retrieve.mockRejectedValueOnce(new Error("stripe down"));
    await send("invoice.payment_failed");
    expect(alerts()).toHaveLength(1);
  });

  it("is not for a bill we don't track, a venue with no partner, or a charge the partner watched fail", async () => {
    await send("invoice.payment_failed", { parent: { subscription_details: { subscription: "sub_other" } } });
    await send("invoice.payment_failed", { billing_reason: "subscription_update" });
    await send("invoice.payment_failed", { billing_reason: "subscription_create" });
    db.tables.venue_owner_venues = [];
    await send("invoice.payment_failed");
    expect(alerts()).toEqual([]);
    expect(logged).not.toHaveBeenCalled();
  });

  // The standing rule: an alert never blocks, delays or fails a billing event.
  it("never fails the billing event: the invoice is recorded and Stripe gets its 200", async () => {
    db.broken.add("partner_alerts");
    expect([await send("invoice.payment_failed"), await send("invoice.paid", { id: "in_2" })]).toEqual([200, 200]);
    expect(db.tables.billing_invoices).toMatchObject([{ status: "failed" }, { status: "paid" }]);
    expect(mocks.completeAddition).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledTimes(2);
  });

  it("writes nothing when the invoice itself couldn't be recorded: Stripe sends it again", async () => {
    db.broken.add("billing_invoices");
    expect(await send("invoice.payment_failed")).toBe(500);
    expect(alerts()).toEqual([]);
  });
});

// Stripe doesn't promise its events in order, and it sends one again when we answer 500.
describe("payment history", () => {
  const invoices = () => db.tables.billing_invoices ?? [];

  it("keeps a paid invoice paid, untouched, when an older 'failed' arrives after it", async () => {
    await send("invoice.paid", { status_transitions: { paid_at: 1_800_000_500 } });
    const settled = structuredClone(invoices());
    expect(settled).toMatchObject([{ stripe_invoice_id: "in_1", status: "paid", amount_cents: 10000 }]);
    expect(await send("invoice.payment_failed", { amount_due: 12345 })).toBe(200);
    expect(invoices()).toEqual(settled);
  });

  it("turns a failed invoice into a paid one", async () => {
    await send("invoice.payment_failed");
    await send("invoice.paid", { amount_paid: 9000 });
    expect(invoices()).toMatchObject([{ stripe_invoice_id: "in_1", status: "paid", amount_cents: 9000 }]);
    expect(invoices()).toHaveLength(1);
  });

  it("is one failed row, with the latest amount, however often the card fails, and leaves other invoices alone", async () => {
    await send("invoice.payment_failed", { id: "in_0", amount_due: 5000 });
    await send("invoice.payment_failed");
    await send("invoice.payment_failed", { amount_due: 12345 });
    expect(invoices().map(({ stripe_invoice_id, status, amount_cents }) => [stripe_invoice_id, status, amount_cents])).toEqual([
      ["in_0", "failed", 5000],
      ["in_1", "failed", 12345],
    ]);
  });

  it.each(["upsert", "update"])("asks Stripe to send a failed invoice again when the %s doesn't work", async (write) => {
    db.broken.add(`billing_invoices.${write}`);
    expect(await send("invoice.payment_failed")).toBe(500);
    expect(alerts()).toEqual([]);
    db.broken.clear();
    expect(await send("invoice.payment_failed")).toBe(200);
    expect(invoices()).toMatchObject([{ stripe_invoice_id: "in_1", status: "failed" }]);
    expect(alerts()).toHaveLength(1);
  });
});

describe("access ending", () => {
  const NOW = Date.parse("2027-01-19T09:00:00Z");
  const card = (over: Row = {}) => ({
    id: "card", venue_id: "bar", billing_method: "stripe", status: "active", cancel_at_period_end: true, amount_cents: 10000,
    current_period_end: "2027-01-25T17:00:00Z", discount_percent_off: null, discount_amount_off_cents: null, ...over,
  });
  const check = (over: Row = {}) => card({ id: "check", billing_method: "offline", cancel_at_period_end: false, current_period_end: "2027-01-25T23:59:59Z", ...over });
  const sweep = async (bills: Row[], nowMs = NOW) => {
    db.tables.billing_subscriptions = bills;
    vi.useFakeTimers({ now: nowMs, toFake: ["Date"] });
    try {
      return await recordEndingAccess({ nowMs });
    } finally {
      vi.useRealTimers();
    }
  };

  it("tells a cancelled card partner and a check partner, once each, by the venue's own calendar", async () => {
    const bills = [card({ current_period_end: "2027-01-26T03:00:00Z" }), check({ venue_id: "second" })];
    expect(await sweep(bills)).toEqual({ ending: 2, written: 2, withdrawn: 0 });
    expect(alerts().map(({ venue_id, dedupe_key, details }) => ({ venue_id, dedupe_key, details }))).toEqual([
      // 3 AM UTC on the 26th is still the 25th in New York.
      { venue_id: "bar", dedupe_key: "access_ending:card:2027-01-26T03:00:00.000Z", details: { ends_on: "2027-01-25", by_check: false } },
      { venue_id: "second", dedupe_key: "access_ending:check:2027-01-25T23:59:59.000Z", details: { ends_on: "2027-01-25", by_check: true } },
    ]);
    expect(await sweep(bills, NOW + 24 * 3_600_000)).toEqual({ ending: 2, written: 0, withdrawn: 0 });
  });

  it.each([
    ["a card bill that simply renews", card({ cancel_at_period_end: false })],
    ["a bill already over", card({ status: "cancelled" })],
    ["one ending in more than a week", card({ current_period_end: "2027-01-26T09:00:01Z" })],
    ["a check date already past (check accounts never lapse)", check({ current_period_end: "2027-01-19T08:59:59Z" })],
    ["a venue hosted for free", check({ amount_cents: 0 })],
    ["a check bill discounted to nothing", check({ discount_percent_off: "100.00" })],
  ])("says nothing about %s", async (_name, bill) => {
    expect(await sweep([bill])).toMatchObject({ ending: 0, written: 0 });
    expect(alerts()).toEqual([]);
  });

  it("takes the alert back when the partner resumes or the check comes, but keeps one whose date has passed", async () => {
    await sweep([card(), check()]);
    const paid = [card({ cancel_at_period_end: false }), check({ current_period_end: "2027-02-25T23:59:59Z" })];
    expect(await sweep(paid, NOW + 24 * 3_600_000)).toEqual({ ending: 0, written: 0, withdrawn: 2 });
    expect(alerts()).toEqual([]);

    await sweep([card()]);
    expect(await sweep([card({ status: "cancelled" })], Date.parse("2027-01-26T09:00:00Z"))).toMatchObject({ withdrawn: 0 });
    expect(alerts()).toHaveLength(1);
  });

  it("keeps the one alert, with the right day, when the venue's timezone can't be read", async () => {
    // 11:30 PM on the 25th in Los Angeles, already the 26th in New York.
    const bill = card({ venue_id: "second", current_period_end: "2027-01-26T07:30:00Z" });
    await sweep([bill]);
    const before = structuredClone(alerts());
    expect(before).toMatchObject([{ details: { ends_on: "2027-01-25" } }]);

    clearVenueTimezoneCache();
    db.broken.add("venues");
    await expect(sweep([bill], NOW + 24 * 3_600_000)).rejects.toThrow("venues is down");
    expect(alerts()).toEqual(before);

    db.broken.clear();
    expect(await sweep([bill], NOW + 48 * 3_600_000)).toEqual({ ending: 1, written: 0, withdrawn: 0 });
    expect(alerts()).toEqual(before);
  });

  it("reads no timezones when no bill is ending, and uses New York for a venue with none set", async () => {
    db.broken.add("venues");
    expect(await sweep([])).toEqual({ ending: 0, written: 0, withdrawn: 0 });
    db.broken.clear();
    db.tables.venues = [{ id: "second", timezone: " " }];
    await sweep([card({ venue_id: "second", current_period_end: "2027-01-26T07:30:00Z" })]);
    expect(alerts()).toMatchObject([{ details: { ends_on: "2027-01-26" } }]);
  });

  it("changes nothing on a dry run, or when the bills can't be read", async () => {
    await sweep([card()]);
    db.tables.billing_subscriptions = [check()];
    expect(await recordEndingAccess({ dryRun: true, nowMs: NOW })).toEqual({ ending: 1, written: 0, withdrawn: 0 });
    db.broken.add("billing_subscriptions");
    await expect(recordEndingAccess({ nowMs: NOW })).rejects.toThrow("billing_subscriptions is down");
    expect(alerts().map((row) => row.dedupe_key)).toEqual(["access_ending:card:2027-01-25T17:00:00.000Z"]);
  });
});
