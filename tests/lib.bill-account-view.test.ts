import { describe, expect, it } from "vitest";
import {
  breakdownLabel,
  changeDoneMessage,
  CUSTOM_PRICE_LABEL,
  interpretVenueChangeReply,
  removeConfirmText,
  showBillVenues,
  venueAction,
  venueStateLabel,
} from "@/lib/billAccountView";
import { VENUE_CHANGE_MESSAGES } from "@/lib/multiVenueBilling";

const card = { isManual: false, cancelAtPeriodEnd: false, status: "active" };

describe("billAccountView (multi-venue billing Phase 5)", () => {
  it("shows the venue list only when it says more than the subscription card", () => {
    expect(showBillVenues({ venues: [{ state: "billed" }] })).toBe(false);
    expect(showBillVenues({ venues: [{ state: "billed" }, { state: "billed" }] })).toBe(true);
    expect(showBillVenues({ venues: [{ state: "leaving" }] })).toBe(true);
    expect(showBillVenues({ venues: [{ state: "removed" }] })).toBe(true);
    expect(showBillVenues({ venues: [{ state: "lapsed" }] })).toBe(true);
  });

  it("formats the band line from the server's breakdown", () => {
    expect(
      breakdownLabel({
        breakdown: [
          { venues: 1, unitAmountCents: 10000, subtotalCents: 10000 },
          { venues: 3, unitAmountCents: 7500, subtotalCents: 22500 },
        ],
      })
    ).toBe("1 × $100 · 3 × $75");
  });

  it("Phase 6.8: a bill with no per-venue rate (empty breakdown) reads as a custom monthly price", () => {
    expect(breakdownLabel({ breakdown: [] })).toBe(CUSTOM_PRICE_LABEL);
    expect(CUSTOM_PRICE_LABEL).toBe("Custom monthly price");
  });

  it("offers Remove only while another venue stays billed, Undo while leaving, Add back once off", () => {
    expect(venueAction({ state: "billed" }, { billedVenueCount: 2 }, card)).toBe("remove");
    expect(venueAction({ state: "billed" }, { billedVenueCount: 1 }, card)).toBeNull();
    expect(venueAction({ state: "leaving" }, { billedVenueCount: 1 }, card)).toBe("undo");
    expect(venueAction({ state: "removed" }, { billedVenueCount: 1 }, card)).toBe("add_back");
    expect(venueAction({ state: "removed" }, { billedVenueCount: 1 }, { ...card, status: "past_due" })).toBeNull();
  });

  it("offers nothing on a check-billed, cancelling or cancelled bill", () => {
    for (const bill of [
      { ...card, isManual: true },
      { ...card, cancelAtPeriodEnd: true },
      { ...card, status: "cancelled" },
    ]) {
      expect(venueAction({ state: "billed" }, { billedVenueCount: 3 }, bill)).toBeNull();
      expect(venueAction({ state: "leaving" }, { billedVenueCount: 3 }, bill)).toBeNull();
    }
  });

  it("the Remove question names the date and promises no refund, with no prices", () => {
    const text = removeConfirmText("Second Bar", "2026-10-20T15:00:00.000Z");
    expect(text).toContain("Second Bar");
    expect(text).toContain("Oct 20");
    expect(text).toContain("no refund");
    expect(text).not.toMatch(/\$\d/);
  });

  it("reads answers: done, refused (with the server's words), unconfirmed on 5xx", () => {
    const change = { action: "remove", venueId: "v", removeAt: "2026-10-20T15:00:00.000Z", billedVenueCount: 2 };
    expect(interpretVenueChangeReply(200, { ok: true, change })).toEqual({ kind: "done", change });
    expect(interpretVenueChangeReply(409, { ok: false, code: "last_venue", error: "Only one." })).toEqual({
      kind: "refused",
      code: "last_venue",
      message: "Only one.",
    });
    expect(interpretVenueChangeReply(503, { ok: false, code: "change_unconfirmed" })).toEqual({
      kind: "unconfirmed",
      message: VENUE_CHANGE_MESSAGES.change_unconfirmed,
    });
    expect(interpretVenueChangeReply(502, null).kind).toBe("unconfirmed");
    expect(interpretVenueChangeReply(400, null)).toEqual({ kind: "refused", code: "unknown", message: VENUE_CHANGE_MESSAGES.change_failed });
  });

  it("says what happens next", () => {
    expect(changeDoneMessage("Second Bar", { action: "undo", venueId: "v", removeAt: null, billedVenueCount: 3 })).toBe(
      "Second Bar stays on your bill."
    );
    expect(
      changeDoneMessage("Second Bar", { action: "remove", venueId: "v", removeAt: "2026-10-20T15:00:00.000Z", billedVenueCount: 2 })
    ).toContain("Oct 20");
  });

  it("Phase 6.7: a lapsed venue is added back on a card bill, and only said so on a check bill", () => {
    expect(venueAction({ state: "lapsed" }, { billedVenueCount: 1 }, card)).toBe("add_back");
    expect(venueAction({ state: "lapsed" }, { billedVenueCount: 1 }, { ...card, status: "past_due" })).toBeNull();
    expect(venueAction({ state: "lapsed" }, { billedVenueCount: 1 }, { ...card, isManual: true })).toBeNull();
    expect(venueAction({ state: "lapsed" }, { billedVenueCount: 1 }, { ...card, cancelAtPeriodEnd: true })).toBeNull();
    expect(venueStateLabel({ state: "lapsed", removeAt: null }, { isManual: false })).toBe("Not on your bill — its old bill ended");
    expect(venueStateLabel({ state: "lapsed", removeAt: null }, { isManual: true })).toContain("Email partnerships@hightopchallenge.com");
    expect(venueStateLabel({ state: "removed", removeAt: null }, { isManual: false })).toBe("Not on your bill");
    expect(venueStateLabel({ state: "billed", removeAt: null }, { isManual: false })).toBeNull();
  });
});
