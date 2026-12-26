// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

// Partner Dashboard cleanup Phase 3 (docs/partner-dashboard-cleanup-plan.md): the top of the Billing
// page is simpler; "Payment method" and everything under it reads exactly as before. Fetch is mocked
// (dev shares the live database and live Stripe). createElement, not JSX (*.test.ts glob).

vi.mock("next/navigation", () => {
  const router = { push: vi.fn(), replace: vi.fn() };
  const params = new URLSearchParams();
  return { useRouter: () => router, useSearchParams: () => params };
});
vi.mock("@/components/owner/OwnerShell", () => ({
  OwnerShell: ({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) =>
    createElement("main", null, createElement("h1", null, title), subtitle ?? null, children),
}));

const { useRouter } = await import("next/navigation");
const { ownerAuthRecoveryPath } = await import("@/lib/ownerAuthCodes");
const { default: OwnerBillingPage } = await import("@/app/owner/billing/page");

const NICKNAME = "Hightop Venues — Graduated Monthly";
const PERIOD_END = "2027-01-25T17:00:00.000Z";

const BASE = {
  id: "sub-1",
  venueId: "venue-1",
  planType: NICKNAME,
  amountCents: 10000,
  status: "active",
  currentPeriodEnd: PERIOD_END,
  cancelAtPeriodEnd: false,
  hasPaymentMethod: true,
  isManual: false,
  discount: null,
};

const INVOICES = [
  { id: "in-1", description: "Subscription", amountCents: 10000, status: "paid", chargedAt: "2026-12-25T17:00:00.000Z" },
];

const renderBilling = async (subscription: Record<string, unknown>) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      status: 200,
      ok: true,
      json: async () => ({ ok: true, subscriptions: [{ ...BASE, ...subscription }], invoices: INVOICES, compedVenues: [] }),
    }))
  );
  const view = render(createElement(OwnerBillingPage));
  await waitFor(() => expect(screen.getByText("Payment method")).toBeTruthy());
  const text = view.container.textContent ?? "";
  const split = text.indexOf("Payment method");
  return { top: text.slice(0, split), lower: text.slice(split) };
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const INVOICE_TEXT = "InvoicesDec 25, 2026Subscription$100.00paid";

describe("Billing page", () => {
  it("card bill: the lower half is unchanged", async () => {
    const { lower } = await renderBilling({});
    expect(lower).toBe(`Payment methodCard on fileUpdate${INVOICE_TEXT}Cancel subscription`);
  });

  it("check bill: the lower half is unchanged", async () => {
    const { lower } = await renderBilling({ isManual: true, hasPaymentMethod: false });
    expect(lower).toBe(
      `Payment methodBilled offline (check)Contact us to update your payment or renew your access.${INVOICE_TEXT}`
    );
  });

  it("cancelling bill: the lower half is unchanged", async () => {
    const { lower } = await renderBilling({ cancelAtPeriodEnd: true });
    expect(lower).toBe(`Payment methodCard on fileUpdate${INVOICE_TEXT}You'll keep access until Jan 25, 2027.`);
  });

  it("never shows the Stripe nickname, in any state", async () => {
    for (const state of [{}, { status: "past_due" }, { cancelAtPeriodEnd: true }, { isManual: true }, { status: "cancelled" }]) {
      const { top, lower } = await renderBilling(state);
      expect(`${top}${lower}`.toLowerCase()).not.toContain("graduated");
      cleanup();
    }
  });

  it("normal: title, status, price and the next payment only", async () => {
    const { top } = await renderBilling({});
    expect(top).toBe("BillingMonthly SubscriptionActive$100/ monthNext paymentJan 25, 2027");
  });

  it("payment due: says what to do instead of a date", async () => {
    const { top } = await renderBilling({ status: "past_due" });
    expect(top).toBe("BillingMonthly SubscriptionPayment due$100/ monthUpdate your card below.");
  });

  it("cancelling: access end date and Resume", async () => {
    const { top } = await renderBilling({ cancelAtPeriodEnd: true });
    expect(top).toBe("BillingMonthly SubscriptionCancelled$100/ monthAccess endsJan 25, 2027Resume subscription");
  });

  it("cancelled: Resubscribe", async () => {
    const { top } = await renderBilling({ status: "cancelled" });
    expect(top).toBe("BillingMonthly SubscriptionCancelled$100/ monthAccess endsJan 25, 2027Resubscribe");
  });

  it("paid by check: Active, and paid through", async () => {
    const { top } = await renderBilling({ isManual: true });
    expect(top).toBe("BillingMonthly SubscriptionActive$100/ monthPaid throughJan 25, 2027");
  });

  it("discounted: the price paid, the list price struck through and the discount", async () => {
    const { top } = await renderBilling({
      discount: { label: "10% off", percentOff: 10, amountOffCents: null, endsAt: null },
    });
    expect(top).toBe("BillingMonthly SubscriptionActive$90/ month$10010% offNext paymentJan 25, 2027");
    expect(screen.getByText("$100", { selector: "span" }).className).toContain("line-through");
  });
});

describe("Billing page, signed out", () => {
  it.each([
    ["no_session", "/owner/login?next=%2Fowner%2Fbilling"],
    ["no_venue", ownerAuthRecoveryPath("no_venue")],
  ])("%s", async (code, path) => {
    window.history.replaceState(null, "", "/owner/billing");
    vi.stubGlobal("fetch", vi.fn(async () => ({ status: 401, ok: false, json: async () => ({ ok: false, code }) })));
    render(createElement(OwnerBillingPage));
    await waitFor(() => expect(useRouter().push).toHaveBeenCalledWith(path));
    window.history.replaceState(null, "", "/");
  });
});
