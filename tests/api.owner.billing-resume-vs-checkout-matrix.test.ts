import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Phase 4 of the resubscribe-loops-to-dashboard fix (docs/resubscribe-fix-plan.md).
 *
 * Cancel is a SCHEDULED cancel: status stays 'active' with cancel_at_period_end
 * true until the paid period actually elapses. That makes three distinct billing
 * states, each with exactly one correct action:
 *
 *   | state                              | resume | checkout |
 *   |------------------------------------|--------|----------|
 *   | active                             |  n/a   |   409    |  (nothing to do)
 *   | active + cancelAtPeriodEnd         |  200   |   409    |  (resume_instead)
 *   | cancelled                          |  409   |   200    |  (checkout_instead)
 *   | past_due                           |  ---   |   409    |  (fix_payment)
 *   | past_due + cancelAtPeriodEnd       |  ---   |   409    |  (resume_instead)
 *
 * `past_due` (added by docs/billing-guard-phase2.md) is the state the original
 * `status === "active"` guards missed: the subscription is still LIVE at Stripe
 * — the card declined and Stripe is retrying — so Checkout must refuse it too.
 * The resume side of those two rows lands in Phase 4 and is not asserted here.
 *
 * The bug this locks down: checkout must NOT be reachable from the middle row —
 * a Checkout session there mints a SECOND Stripe subscription on the same
 * customer (double billing + a venue_id-unique upsert collision in the webhook).
 */

type SubRow = {
  id: string;
  status: string;
  cancel_at_period_end: boolean;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  /** NOT NULL DEFAULT 'stripe' in the DB — never undefined on a real row. */
  billing_method: string;
};

const state = vi.hoisted(() => ({
  row: null as SubRow | null,
  readError: null as { message: string } | null,
}));

const mocks = vi.hoisted(() => ({
  stripeUpdate: vi.fn(),
  stripeRetrieve: vi.fn(),
  stripeCancel: vi.fn(),
  stripeList: vi.fn(),
  checkoutCreate: vi.fn(),
  dbUpdate: vi.fn((_payload: Record<string, unknown>) => undefined),
}));

vi.mock("@/lib/requireOwnerAuth", () => ({
  requireOwnerAuth: vi.fn(async () => ({ ownerId: "owner-1", venueIds: ["venue-1"] })),
}));

vi.mock("@/lib/stripe", () => ({
  stripe: {
    subscriptions: {
      update: mocks.stripeUpdate,
      retrieve: mocks.stripeRetrieve,
      cancel: mocks.stripeCancel,
      list: mocks.stripeList,
    },
    checkout: { sessions: { create: mocks.checkoutCreate } },
  },
  getStripePriceId: () => "price_test_123",
  getCheckoutPriceId: () => "price_test_123",
  OFFLINE_BILLING_METHOD: "offline",
}));

// An in-memory billing_subscriptions holding `state.row` (anchored on venue-1, owned by owner-1),
// with the filters lib/venueBilling.ts uses. No membership rows: no venue is on another venue's
// multi-venue bill, and the owner has no other bill (Phase 6.3's refusal is covered in
// tests/api.owner.billing-checkout-on-partner-bill.test.ts).
vi.mock("@/lib/supabaseAdmin", () => {
  const from = (table: string) => {
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    const rows = (): Array<Record<string, unknown>> => {
      const source =
        table === "billing_subscriptions" && state.row
          ? [{ venue_id: "venue-1", owner_id: "owner-1", ...state.row } as Record<string, unknown>]
          : [];
      return source.filter((row) => filters.every((keep) => keep(row)));
    };
    const result = () => (state.readError ? { data: null, error: state.readError } : { data: rows(), error: null });
    const builder = {
      select: () => builder,
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value);
        return builder;
      },
      neq: (column: string, value: unknown) => {
        filters.push((row) => row[column] !== value);
        return builder;
      },
      in: (column: string, values: unknown[]) => {
        filters.push((row) => values.includes(row[column]));
        return builder;
      },
      order: () => builder,
      limit: () => builder,
      returns: async () => result(),
      maybeSingle: async () =>
        state.readError ? { data: null, error: state.readError } : { data: rows()[0] ?? null, error: null },
      update: (payload: Record<string, unknown>) => {
        mocks.dbUpdate(payload);
        return { eq: vi.fn(async () => ({ error: null })) };
      },
    };
    return builder;
  };
  return { supabaseAdmin: { from: vi.fn(from) } };
});

import { POST as checkout } from "@/app/api/owner/billing/checkout/route";
import { POST as resume } from "@/app/api/owner/billing/subscription/route";

const ACTIVE: SubRow = {
  id: "sub-1",
  status: "active",
  cancel_at_period_end: false,
  stripe_subscription_id: "sub_stripe_1",
  stripe_customer_id: "cus_1",
  billing_method: "stripe",
};
const SCHEDULED_CANCEL: SubRow = { ...ACTIVE, cancel_at_period_end: true };
const CANCELLED: SubRow = { ...ACTIVE, status: "cancelled" };
const PAST_DUE: SubRow = { ...ACTIVE, status: "past_due" };
const PAST_DUE_SCHEDULED_CANCEL: SubRow = { ...PAST_DUE, cancel_at_period_end: true };

const post = (path: string) =>
  new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", origin: "http://localhost" },
    body: JSON.stringify({ venueId: "venue-1" }),
  });

const readJson = async (response: Response) =>
  (await response.json()) as { ok: boolean; error?: string; code?: string; url?: string };

describe("owner billing — resume vs. checkout state matrix", () => {
  beforeEach(() => {
    state.row = null;
    state.readError = null;
    mocks.stripeUpdate.mockReset().mockResolvedValue({});
    // Default: Stripe agrees with the mirror. The self-heal tests below override
    // this to make the two disagree.
    mocks.stripeRetrieve
      .mockReset()
      .mockImplementation(async () => ({ status: state.row?.status === "cancelled" ? "canceled" : "active" }));
    mocks.stripeCancel.mockReset().mockResolvedValue({ status: "canceled" });
    // Phase 8's pre-checkout sweep: nothing abandoned at Stripe by default.
    mocks.stripeList.mockReset().mockReturnValue({ autoPagingToArray: vi.fn().mockResolvedValue([]) });
    mocks.checkoutCreate.mockReset().mockResolvedValue({ url: "https://checkout.stripe.test/session" });
    mocks.dbUpdate.mockReset();
  });

  // docs/instagram-growth-plan.md D3: only a first payment gets the setup screens.
  describe("where Stripe sends them after paying", () => {
    const successUrl = () => (mocks.checkoutCreate.mock.calls[0]?.[0] as { success_url?: string }).success_url;

    it("a venue that never paid: the setup screens", async () => {
      await checkout(post("/api/owner/billing/checkout"));
      expect(successUrl()).toBe("http://localhost/owner/welcome?venueId=venue-1");
    });

    it("a returning subscriber: Billing, as before", async () => {
      state.row = CANCELLED;
      await checkout(post("/api/owner/billing/checkout"));
      expect(successUrl()).toBe("http://localhost/owner/billing?success=subscribed");
    });
  });

  describe("status: active (no scheduled cancel)", () => {
    beforeEach(() => {
      state.row = ACTIVE;
    });

    it("refuses checkout — the venue already has an active subscription", async () => {
      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(409);
      expect((await readJson(response)).error).toContain("already has an active subscription");
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });
  });

  describe("status: active + cancelAtPeriodEnd (still inside the paid period)", () => {
    beforeEach(() => {
      state.row = SCHEDULED_CANCEL;
    });

    it("refuses checkout with code 'resume_instead' — never mints a second subscription", async () => {
      const response = await checkout(post("/api/owner/billing/checkout"));
      const body = await readJson(response);

      expect(response.status).toBe(409);
      expect(body.code).toBe("resume_instead");
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });

    it("permits resume, un-scheduling the existing subscription in place", async () => {
      const response = await resume(post("/api/owner/billing/subscription"));

      expect(response.status).toBe(200);
      expect((await readJson(response)).ok).toBe(true);
      expect(mocks.stripeUpdate).toHaveBeenCalledWith("sub_stripe_1", { cancel_at_period_end: false });
      expect(mocks.dbUpdate).toHaveBeenCalledWith({ cancel_at_period_end: false });
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });
  });

  describe("status: cancelled (paid period elapsed)", () => {
    beforeEach(() => {
      state.row = CANCELLED;
    });

    it("permits checkout — this is the real 'Resubscribe' path", async () => {
      const response = await checkout(post("/api/owner/billing/checkout"));
      const body = await readJson(response);

      expect(response.status).toBe(200);
      expect(body.url).toBe("https://checkout.stripe.test/session");
      // Reuses the existing Stripe customer rather than orphaning it.
      expect(mocks.checkoutCreate).toHaveBeenCalledWith(
        expect.objectContaining({ customer: "cus_1", allow_promotion_codes: true })
      );
    });

    it("refuses resume with code 'checkout_instead' and never calls Stripe", async () => {
      const response = await resume(post("/api/owner/billing/subscription"));
      const body = await readJson(response);

      expect(response.status).toBe(409);
      expect(body.code).toBe("checkout_instead");
      expect(mocks.stripeUpdate).not.toHaveBeenCalled();
      expect(mocks.dbUpdate).not.toHaveBeenCalled();
    });
  });

  describe("status: past_due (card declined, Stripe still retrying)", () => {
    beforeEach(() => {
      state.row = PAST_DUE;
    });

    it("refuses checkout with code 'fix_payment' — a second subscription would double-bill", async () => {
      const response = await checkout(post("/api/owner/billing/checkout"));
      const body = await readJson(response);

      expect(response.status).toBe(409);
      expect(body.code).toBe("fix_payment");
      expect(body.error).toContain("payment failed");
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });
  });

  describe("status: past_due + cancelAtPeriodEnd", () => {
    beforeEach(() => {
      state.row = PAST_DUE_SCHEDULED_CANCEL;
    });

    it("refuses checkout with code 'resume_instead' — still live at Stripe", async () => {
      const response = await checkout(post("/api/owner/billing/checkout"));
      const body = await readJson(response);

      expect(response.status).toBe(409);
      expect(body.code).toBe("resume_instead");
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });

    it("permits resume — still live at Stripe, only un-schedules the cancel", async () => {
      const response = await resume(post("/api/owner/billing/subscription"));

      expect(response.status).toBe(200);
      expect((await readJson(response)).ok).toBe(true);
      expect(mocks.stripeUpdate).toHaveBeenCalledWith("sub_stripe_1", { cancel_at_period_end: false });
      expect(mocks.dbUpdate).toHaveBeenCalledWith({ cancel_at_period_end: false });
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });
  });

  describe("tokenless row (offline/check billing — nothing exists at Stripe)", () => {
    it("permits checkout even when status is 'active'", async () => {
      state.row = { ...ACTIVE, stripe_subscription_id: null, stripe_customer_id: null };

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });
  });

  /**
   * The tokenless case above is why this one exists: `no_stripe_object` reads as
   * "safe to check out", which is right for a stripe-billed row whose Stripe
   * object never materialized, but wrong for a check payer who is already being
   * billed offline. Those two are distinguished only by billing_method.
   *
   * An offline row is only ever 'active' or 'cancelled' — grant-manual creates it
   * active with every processor id nulled, and the cron expiry sweep flips it
   * straight to 'cancelled' when the paid-through date lapses. It never goes
   * past_due, so those are the only two states worth asserting.
   */
  describe("billing_method: offline (admin-granted check payer)", () => {
    it("refuses checkout with code 'offline_billing' while still billing", async () => {
      state.row = { ...ACTIVE, stripe_subscription_id: null, stripe_customer_id: null, billing_method: "offline" };

      const response = await checkout(post("/api/owner/billing/checkout"));
      const body = await readJson(response);

      expect(response.status).toBe(409);
      expect(body.code).toBe("offline_billing");
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });

    it("permits checkout once the offline row is cancelled", async () => {
      state.row = {
        ...CANCELLED,
        stripe_subscription_id: null,
        stripe_customer_id: null,
        billing_method: "offline",
      };

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });
  });

  /**
   * Phase 3 (docs/billing-guard-phase3.md): the row is only a MIRROR of Stripe.
   * When the webhook missed an event, the mirror must not be the last word.
   */
  describe("stale mirror — self-heal against Stripe", () => {
    it("allows checkout and corrects the row when Stripe says the 'active' subscription is canceled", async () => {
      state.row = ACTIVE;
      mocks.stripeRetrieve.mockResolvedValue({ status: "canceled" });

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(mocks.stripeRetrieve).toHaveBeenCalledWith("sub_stripe_1");
      // The discount mirror dies with the subscription: the owner UI renders the
      // discount block whenever it is populated, so a leftover coupon would price
      // a dead subscription next to "Resubscribe".
      expect(mocks.dbUpdate).toHaveBeenCalledWith({
        status: "cancelled",
        cancel_at_period_end: false,
        stripe_coupon_id: null,
        discount_label: null,
        discount_percent_off: null,
        discount_amount_off_cents: null,
        discount_ends_at: null,
      });
      expect(response.status).toBe(200);
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });

    it("unblocks checkout on resource_missing but does NOT write it back to the mirror", async () => {
      // `resource_missing` also fires on a wrong-mode id (test id, live key), so
      // it is not proof the subscription is gone — it must never overwrite a
      // possibly-live row to 'cancelled'.
      state.row = PAST_DUE;
      mocks.stripeRetrieve.mockRejectedValue(
        Object.assign(new Error("No such subscription: sub_stripe_1"), { code: "resource_missing" })
      );

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      // The Phase 4 `venues.checkout_started_at` stamp is an expected write on
      // any successful checkout; what this test guards is that the MIRROR
      // (billing_subscriptions status/cancel_at_period_end) is never written back
      // on `resource_missing`.
      const mirrorWrites = mocks.dbUpdate.mock.calls.filter(
        ([payload]) => payload && !("checkout_started_at" in payload)
      );
      expect(mirrorWrites).toHaveLength(0);
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });

    it("keeps refusing when Stripe is unreachable — an outage must not reopen double billing", async () => {
      state.row = ACTIVE;
      mocks.stripeRetrieve.mockRejectedValue(new Error("connection error"));

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(409);
      expect(mocks.dbUpdate).not.toHaveBeenCalled();
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });

    it("refuses checkout when the row says 'cancelled' but Stripe has it merely paused", async () => {
      state.row = CANCELLED;
      mocks.stripeRetrieve.mockResolvedValue({ status: "paused" });

      const response = await checkout(post("/api/owner/billing/checkout"));
      const body = await readJson(response);

      expect(response.status).toBe(409);
      expect(body.code).toBe("stripe_live");
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });

    it("refuses checkout when the row says 'cancelled' and Stripe is unreachable", async () => {
      // The other half of the outage guard: a mirror-'cancelled' row may really
      // be `paused` (live) at Stripe, so allowing here would double-bill.
      state.row = CANCELLED;
      mocks.stripeRetrieve.mockRejectedValue(new Error("connection error"));

      const response = await checkout(post("/api/owner/billing/checkout"));
      const body = await readJson(response);

      expect(response.status).toBe(409);
      expect(body.code).toBe("stripe_unreachable");
      expect(mocks.dbUpdate).not.toHaveBeenCalled();
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });

    it("allows checkout when the row says 'cancelled' and Stripe agrees it is canceled", async () => {
      state.row = CANCELLED;
      mocks.stripeRetrieve.mockResolvedValue({ status: "canceled" });

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });

    it("routes resume to 'checkout_instead' when Stripe says the mirrored live subscription is gone", async () => {
      state.row = SCHEDULED_CANCEL;
      mocks.stripeRetrieve.mockResolvedValue({ status: "canceled" });

      const response = await resume(post("/api/owner/billing/subscription"));
      const body = await readJson(response);

      expect(response.status).toBe(409);
      expect(body.code).toBe("checkout_instead");
      expect(mocks.stripeUpdate).not.toHaveBeenCalled();
      expect(mocks.dbUpdate).not.toHaveBeenCalled();
    });

    it("still attempts resume when Stripe is unreachable — nothing safe to conclude", async () => {
      state.row = SCHEDULED_CANCEL;
      mocks.stripeRetrieve.mockRejectedValue(new Error("connection error"));

      const response = await resume(post("/api/owner/billing/subscription"));

      expect(response.status).toBe(200);
      expect(mocks.stripeUpdate).toHaveBeenCalledWith("sub_stripe_1", { cancel_at_period_end: false });
    });

    it("does not call Stripe for a tokenless row — there is nothing to reconcile", async () => {
      state.row = { ...CANCELLED, stripe_subscription_id: null };

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      expect(mocks.stripeRetrieve).not.toHaveBeenCalled();
    });
  });

  /**
   * Phase 5 of docs/billing-code-review-fixes-plan.md.
   *
   * Stripe's `incomplete` (a first Checkout whose payment never completed) maps
   * to our `past_due`, which the guard above reads as live → `fix_payment`,
   * "update your card". But there IS no card on file, so for ~23h the partner
   * sees an instruction with no action behind it. `incomplete` is therefore its
   * own StripeTruth: not live (the partner may proceed) and not dead (the object
   * must be cancelled first, or it could still complete and double-bill).
   */
  describe("stripe status: incomplete (first payment never finished)", () => {
    it("voids the abandoned subscription and allows a fresh checkout", async () => {
      state.row = PAST_DUE;
      mocks.stripeRetrieve.mockResolvedValue({ status: "incomplete" });

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      // The cancel is what makes allowing safe — without it Stripe could still
      // complete the old subscription on top of the new one.
      expect(mocks.stripeCancel).toHaveBeenCalledWith("sub_stripe_1");
      expect(mocks.dbUpdate).toHaveBeenCalledWith({
        status: "cancelled",
        cancel_at_period_end: false,
        stripe_coupon_id: null,
        discount_label: null,
        discount_percent_off: null,
        discount_amount_off_cents: null,
        discount_ends_at: null,
      });
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });

    it("does not fall through to the 'fix_payment' message", async () => {
      state.row = PAST_DUE;
      mocks.stripeRetrieve.mockResolvedValue({ status: "incomplete" });

      const body = await readJson(await checkout(post("/api/owner/billing/checkout")));

      expect(body.code).not.toBe("fix_payment");
    });

    it("refuses with 'incomplete_retry' when the cancel fails — never checks out on an assumption", async () => {
      state.row = PAST_DUE;
      mocks.stripeRetrieve.mockResolvedValue({ status: "incomplete" });
      mocks.stripeCancel.mockRejectedValue(new Error("connection error"));

      const response = await checkout(post("/api/owner/billing/checkout"));
      const body = await readJson(response);

      expect(response.status).toBe(409);
      expect(body.code).toBe("incomplete_retry");
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
      expect(mocks.dbUpdate).not.toHaveBeenCalled();
    });

    it("also voids it when reached from a 'cancelled' mirror", async () => {
      // Same abandoned object, other direction: mirror says cancelled, Stripe
      // says incomplete. Allowing without cancelling would leave it able to
      // complete later on top of the new subscription.
      state.row = CANCELLED;
      mocks.stripeRetrieve.mockResolvedValue({ status: "incomplete" });

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      expect(mocks.stripeCancel).toHaveBeenCalledWith("sub_stripe_1");
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });

    it("still refuses resume — incomplete is live at Stripe, so resume stays fail-closed", async () => {
      state.row = SCHEDULED_CANCEL;
      mocks.stripeRetrieve.mockResolvedValue({ status: "incomplete" });

      const response = await resume(post("/api/owner/billing/subscription"));
      const body = await readJson(response);

      // Not routed to 'checkout_instead' — that is the answer for a DEAD object.
      expect(body.code).not.toBe("checkout_instead");
      expect(response.status).toBe(200);
      expect(mocks.stripeCancel).not.toHaveBeenCalled();
    });
  });

  /**
   * Phase 9 (docs/billing-discount-phase9.md): a discount is a mirror-only
   * decoration (docs/billing-discount-phase1.md's additive columns) that the
   * checkout route doesn't even select — it must have zero effect on the
   * hardened "live at Stripe" guard from billing-guard-hardening-plan.md.
   */
  describe("discounted subscription — discount must not weaken the live-at-Stripe guard", () => {
    it("still refuses checkout for an active, discounted subscription", async () => {
      state.row = {
        ...ACTIVE,
        stripe_coupon_id: "hc-pct-25-forever",
        discount_label: "25% off forever",
      } as SubRow;

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(409);
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
    });
  });

  /**
   * Phase 8 of docs/billing-code-review-fixes-plan.md: an unfinished signup now
   * writes NO billing_subscriptions row, so an abandoned `incomplete`
   * subscription can't be voided through the mirror the way the block above
   * does — there is no stored id. It is found at Stripe by the venueId every
   * subscription this app creates carries in its metadata, and cancelled before
   * a new Checkout opens, so a stale Checkout tab can never complete on top of
   * the fresh subscription.
   */
  describe("pre-checkout sweep of abandoned incomplete subscriptions", () => {
    const abandoned = (id: string, venueId: string) => ({ id, metadata: { venueId } });

    const pagedList = (subs: Array<{ id: string; metadata: { venueId: string } }>) => ({
      autoPagingToArray: vi.fn().mockResolvedValue(subs),
    });

    it("cancels an untracked incomplete subscription for this venue before checking out", async () => {
      mocks.stripeList.mockReturnValue(pagedList([abandoned("sub_abandoned", "venue-1")]));

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(mocks.stripeList).toHaveBeenCalledWith({ status: "incomplete", limit: 100 });
      expect(mocks.stripeCancel).toHaveBeenCalledWith("sub_abandoned");
      expect(response.status).toBe(200);
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });

    it("cancels this venue's abandoned subscription even when it sits past the first page", async () => {
      const filler = Array.from({ length: 100 }, (_, i) => abandoned(`sub_filler_${i}`, "venue-2"));
      mocks.stripeList.mockReturnValue(
        pagedList([...filler, abandoned("sub_abandoned_page2", "venue-1")])
      );

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(mocks.stripeCancel).toHaveBeenCalledWith("sub_abandoned_page2");
      expect(response.status).toBe(200);
    });

    it("leaves another venue's incomplete subscription alone", async () => {
      mocks.stripeList.mockReturnValue(pagedList([abandoned("sub_other_venue", "venue-2")]));

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(mocks.stripeCancel).not.toHaveBeenCalled();
      expect(response.status).toBe(200);
    });

    it("proceeds when the cancel fails — a safety net must not block a paying partner", async () => {
      mocks.stripeList.mockReturnValue(pagedList([abandoned("sub_abandoned", "venue-1")]));
      mocks.stripeCancel.mockRejectedValue(new Error("connection error"));

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });

    it("proceeds when the list call itself fails", async () => {
      mocks.stripeList.mockReturnValue({
        autoPagingToArray: vi.fn().mockRejectedValue(new Error("connection error")),
      });

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      expect(mocks.checkoutCreate).toHaveBeenCalled();
    });

    it("does not run when checkout is refused — nothing is swept on a 409", async () => {
      state.row = ACTIVE;
      mocks.stripeList.mockReturnValue(pagedList([abandoned("sub_abandoned", "venue-1")]));

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(409);
      expect(mocks.stripeList).not.toHaveBeenCalled();
      expect(mocks.stripeCancel).not.toHaveBeenCalled();
    });
  });

  describe("no subscription row at all", () => {
    it("permits checkout (first-time subscribe)", async () => {
      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      expect(mocks.checkoutCreate).toHaveBeenCalledWith(expect.objectContaining({ customer: undefined }));
    });

    it("404s resume — there is nothing to resume", async () => {
      const response = await resume(post("/api/owner/billing/subscription"));

      expect(response.status).toBe(404);
      expect(mocks.stripeUpdate).not.toHaveBeenCalled();
    });
  });

  /**
   * Phase 4 of docs/abandoned-signup-cleanup-plan.md: the route stamps
   * `venues.checkout_started_at` so the abandoned-signup sweep can tell a partner
   * who reached Stripe (7-day window) from one who never did (60-minute window).
   * The stamp is written AFTER `session.url` is confirmed and BEFORE the URL is
   * returned; a stamp failure must not fail the request.
   */
  describe("checkout_started_at stamp (abandoned-signup Tier B)", () => {
    it("stamps venues.checkout_started_at with an ISO timestamp on a successful checkout", async () => {
      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(200);
      const stamp = mocks.dbUpdate.mock.calls.find(
        ([payload]) => payload && "checkout_started_at" in payload
      );
      expect(stamp).toBeDefined();
      expect(Object.keys(stamp![0])).toEqual(["checkout_started_at"]);
      expect(() => new Date(stamp![0].checkout_started_at as string).toISOString()).not.toThrow();
      expect(Number.isNaN(Date.parse(stamp![0].checkout_started_at as string))).toBe(false);
    });

    it("stamps only after the Checkout session is created — a failed Stripe call never stamps", async () => {
      mocks.checkoutCreate.mockRejectedValueOnce(new Error("stripe down"));

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(502);
      expect(
        mocks.dbUpdate.mock.calls.some(([payload]) => payload && "checkout_started_at" in payload)
      ).toBe(false);
    });

    it("does not stamp when checkout is refused (existing live subscription)", async () => {
      state.row = ACTIVE;

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(409);
      expect(
        mocks.dbUpdate.mock.calls.some(([payload]) => payload && "checkout_started_at" in payload)
      ).toBe(false);
    });
  });

  describe("billing read fails (multi-venue billing Phase 1: fail closed)", () => {
    it("refuses checkout with 503 rather than risk a second live subscription", async () => {
      state.readError = { message: "connection reset" };

      const response = await checkout(post("/api/owner/billing/checkout"));

      expect(response.status).toBe(503);
      expect(mocks.checkoutCreate).not.toHaveBeenCalled();
      expect(mocks.stripeList).not.toHaveBeenCalled();
    });
  });
});
