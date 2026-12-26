import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Alert emails (docs/partner-dashboard-cleanup-plan.md Phase 9): who is sent what, and the words. Resend is a mock: no test
// ever sends a real email. "Never twice" is the database's job: tests/partner-alerts-sql.test.ts.

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), list: vi.fn(), send: vi.fn(), resend: { on: true } }));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
vi.mock("@/lib/email/resend", () => ({
  get resend() {
    return mocks.resend.on ? { emails: { send: mocks.send } } : null;
  },
  getEmailFromAddress: () => "Hightop Challenge <no-reply@example.com>",
}));
vi.mock("@/lib/partnerAlerts/read", () => ({ listPartnerAlerts: mocks.list, parseAlertCursor: (at: string) => ({ at, id: "x" }) }));

import { buildPartnerAlertEmail } from "@/lib/email/partnerAlertEmail";
import { sendPartnerAlertEmails } from "@/lib/partnerAlerts/alertEmails";
import type { PartnerAlert } from "@/lib/partnerAlerts/types";

const alert = (over: Partial<PartnerAlert> = {}): PartnerAlert => ({
  id: "a1", kind: "prize_won", createdAt: new Date().toISOString(), isNew: true, venueName: null, winners: ["kate99"], game: null,
  prize: "Free Appetizer", endsOn: null, byCheck: false, ...over,
});
const payment = (over: Partial<PartnerAlert> = {}) => alert({ id: "pay", kind: "payment_failed", winners: [], prize: null, ...over });
const claim = (n: number, alertIds = ["a1"]) => ({ owner_id: `owner-${n}`, email: `p${n}@example.com`, venue_ids: ["bar"], alert_ids: alertIds });
const sentTo = () => mocks.send.mock.calls.map(([email]) => (email as { to: string }).to);

beforeEach(() => {
  mocks.resend.on = true;
  mocks.rpc.mockReset().mockResolvedValue({ data: [], error: null });
  mocks.list.mockReset().mockResolvedValue({ alerts: [alert()], nextBefore: null });
  mocks.send.mockReset().mockResolvedValue({ error: null });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.useFakeTimers({ toFake: ["setTimeout"] });
});
afterEach(() => vi.useRealTimers());

const run = async () => {
  const report = sendPartnerAlertEmails();
  report.catch(() => undefined);
  await vi.runAllTimersAsync();
  return report;
};

describe("sending", () => {
  it("does one claim and nothing else when there is nothing new", async () => {
    expect(await run()).toEqual({ partners: 0, sent: 0, failed: 0 });
    expect([mocks.rpc.mock.calls, mocks.list.mock.calls.length, mocks.send.mock.calls.length]).toEqual([[["partner_alert_emails_claim"]], 0, 0]);
  });

  it("claims nothing without an email service, so nothing is marked as sent", async () => {
    mocks.resend.on = false;
    expect(await run()).toEqual({ partners: 0, sent: 0, failed: 0 });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("sends each partner one email with only the claimed alerts, read as that partner", async () => {
    mocks.rpc.mockResolvedValue({ data: [claim(1, ["a1", "a2"]), claim(2, ["a2"])], error: null });
    mocks.list.mockResolvedValue({
      alerts: [alert(), alert({ id: "a2", winners: ["bobby_t"] }), alert({ id: "old", winners: ["someone_else"] })],
      nextBefore: null,
    });
    expect(await run()).toEqual({ partners: 2, sent: 2, failed: 0 });
    expect(mocks.list.mock.calls[0]).toEqual([{ ownerId: "owner-1", venueIds: ["bar"] }, null]);
    expect(sentTo()).toEqual(["p1@example.com", "p2@example.com"]);
    const [first, second] = mocks.send.mock.calls.map(([email]) => (email as { text: string }).text);
    expect([first.includes("kate99"), first.includes("bobby_t"), first.includes("someone_else")]).toEqual([true, true, false]);
    expect([second.includes("kate99"), second.includes("bobby_t")]).toEqual([false, true]);
  });

  it("sends nothing for an alert that was paid or withdrawn in the meantime", async () => {
    mocks.rpc.mockResolvedValue({ data: [claim(1, ["gone"])], error: null });
    expect(await run()).toEqual({ partners: 1, sent: 0, failed: 0 });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("reads on past a busy page, but not into old alerts", async () => {
    mocks.rpc.mockResolvedValue({ data: [claim(1, ["a1", "gone"])], error: null });
    mocks.list
      .mockResolvedValueOnce({ alerts: [alert({ id: "x" })], nextBefore: "next" })
      .mockResolvedValueOnce({ alerts: [alert(), alert({ id: "y", createdAt: "2026-01-01T00:00:00Z" })], nextBefore: "more" });
    expect(await run()).toMatchObject({ sent: 1 });
    expect(mocks.list).toHaveBeenCalledTimes(2);
  });

  it("one partner's failure doesn't stop the next, and no address is logged", async () => {
    mocks.rpc.mockResolvedValue({ data: [claim(1), claim(2), claim(3)], error: null });
    mocks.send.mockResolvedValueOnce({ error: { message: "rate limited" } }).mockRejectedValueOnce(new Error("network"));
    expect(await run()).toEqual({ partners: 3, sent: 1, failed: 2 });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("example.com");
  });

  it("reports a failed claim", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "claim down" } });
    await expect(run()).rejects.toThrow("claim down");
  });
});

describe("the email", () => {
  const urls = { alertsUrl: "https://x.example/alerts", billingUrl: "https://x.example/billing", turnOffUrl: "https://x.example/off" };
  const build = (...alerts: PartnerAlert[]) => buildPartnerAlertEmail({ alerts, ...urls });

  it("one prize: its sentence is the subject, and the button opens the alerts", () => {
    const { subject, html, text } = build(alert({ venueName: "Pacific Street" }));
    expect(subject).toBe("kate99 won Free Appetizer");
    expect(text).toBe(
      "kate99 won Free Appetizer. (Pacific Street)\n\nSee your alerts: https://x.example/alerts\n\nHightop Challenge\nTurn off alert emails: https://x.example/off",
    );
    for (const url of [urls.alertsUrl, urls.turnOffUrl]) expect(html).toContain(`href="${url}"`);
    expect(html).not.toContain(urls.billingUrl);
  });

  it("several prizes are counted", () => {
    expect(build(alert(), alert({ id: "a2" }), alert({ id: "a3" })).subject).toBe("3 prizes won");
  });

  it("a payment problem leads, whatever else is in it", () => {
    const { subject, text } = build(alert(), payment());
    expect(subject).toBe("Your payment didn't go through");
    expect(text.indexOf("payment")).toBeLessThan(text.indexOf("kate99"));
    expect(text).toContain("Open Billing: https://x.example/billing");
    expect(build(payment({ kind: "access_ending", endsOn: "2027-01-25" })).subject).toBe("Your access ends Jan 25");
    expect(build(payment({ kind: "access_ending", endsOn: "2027-02-01", byCheck: true })).subject).toBe("Payment due Feb 1");
  });

  it("escapes what players and partners typed, and keeps the subject to one line", () => {
    const { subject, html, text } = build(alert({ winners: ["<img src=x>\nBcc: a"], venueName: "Bar & Grill" }));
    expect(html).toContain("&lt;img src=x&gt;");
    expect(html).toContain("Bar &amp; Grill");
    expect(html).not.toContain("<img");
    expect(text).toContain("Bar & Grill");
    expect(subject).not.toMatch(/[\r\n]/);
  });

  it("leaves no unfilled {placeholder}", () => {
    for (const email of [build(alert(), alert()), build(payment())]) {
      for (const part of [email.subject, email.html, email.text]) expect(part).not.toMatch(/\{[A-Za-z]+\}/);
    }
  });
});
