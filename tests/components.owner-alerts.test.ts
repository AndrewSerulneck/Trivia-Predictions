// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { alertSentence, formatAlertTime } from "@/lib/partnerAlerts/display";
import type { PartnerAlert } from "@/lib/partnerAlerts/types";
import type { UseOwnerSheetResult } from "@/lib/useOwnerSheet";

// The bell's sheet (docs/partner-dashboard-cleanup-plan.md Phase 8). createElement, not JSX (*.test.ts glob).

const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { ownerAuthRecoveryPath } = await import("@/lib/ownerAuthCodes");
const { AlertsSheet } = await import("@/components/owner/alerts/AlertsSheet");

const alert = (over: Partial<PartnerAlert>): PartnerAlert => ({
  id: "a1",
  kind: "prize_won",
  createdAt: "2026-12-18T20:00:00.123456+00:00",
  isNew: false,
  venueName: null,
  winners: ["kate99"],
  game: null,
  prize: "Free Appetizer",
  endsOn: null,
  byCheck: false,
  ...over,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const stub = (pages: unknown[], seenStatus = 200) => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    void init;
    if (String(input) === "/api/owner/alerts/seen") return json({ ok: seenStatus === 200 }, seenStatus);
    return json(pages.shift() ?? { ok: false }, 200);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const sheetNav = (over: Partial<UseOwnerSheetResult> = {}): UseOwnerSheetResult => ({
  sheet: "alerts",
  step: null,
  displayStepFor: () => null,
  openSheet: vi.fn(),
  goToStep: vi.fn(),
  correctStep: vi.fn(),
  goBack: vi.fn(),
  closeSheet: vi.fn(),
  ...over,
});

const show = (nav = sheetNav(), onSeen = vi.fn()) => {
  const view = render(createElement(AlertsSheet, { nav, onSeen }));
  return { view, nav, onSeen };
};

const posts = (fetchMock: ReturnType<typeof stub>) => fetchMock.mock.calls.filter(([, init]) => init?.method === "POST");

describe("alert wording", () => {
  it("says one sentence per kind", () => {
    expect(alertSentence(alert({ kind: "contest_won", winners: ["bobby_t"], game: "Live Trivia" }))).toBe("bobby_t won Live Trivia.");
    expect(alertSentence(alert({ kind: "contest_won", winners: ["kate99", "dartqueen"], game: "Live Trivia" }))).toBe(
      "kate99 & dartqueen won Live Trivia.",
    );
    expect(alertSentence(alert({}))).toBe("kate99 won Free Appetizer.");
    expect(alertSentence(alert({ kind: "prize_redeemed" }))).toBe("kate99 redeemed Free Appetizer.");
    expect(alertSentence(alert({ kind: "payment_failed", winners: [] }))).toBe("Your payment didn't go through.");
    expect(alertSentence(alert({ kind: "access_ending", winners: [], endsOn: "2027-01-01" }))).toBe("Your access ends Jan 1.");
    expect(alertSentence(alert({ kind: "access_ending", winners: [], endsOn: "2027-01-25", byCheck: true }))).toBe("Payment due Jan 25.");
    expect(alertSentence(alert({ kind: "access_ending", winners: [] }))).toBe("Your access is ending soon.");
  });

  it("times a row by the reader's clock", () => {
    const now = new Date(2026, 11, 25, 12, 0);
    expect(formatAlertTime(new Date(2026, 11, 25, 9, 5).toISOString(), now)).toBe("9:05 AM");
    expect(formatAlertTime(new Date(2026, 11, 24, 23, 0).toISOString(), now)).toBe("Yesterday");
    expect(formatAlertTime(new Date(2026, 11, 18, 9, 0).toISOString(), now)).toBe("Dec 18");
    expect(formatAlertTime(new Date(2025, 11, 18, 9, 0).toISOString(), now)).toBe("Dec 18, 2025");
  });
});

describe("AlertsSheet", () => {
  beforeAll(() => {
    window.scrollTo = () => undefined;
  });
  beforeEach(() => router.push.mockReset());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.removeAttribute("style");
    document.body.className = "";
  });

  it("reads nothing while closed", () => {
    const fetchMock = stub([]);
    show(sheetNav({ sheet: null }));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lists the alerts, then marks the newest seen with its time unchanged", async () => {
    const fetchMock = stub([
      {
        ok: true,
        nextBefore: null,
        alerts: [alert({ isNew: true, venueName: "Harbor House" }), alert({ id: "a2", kind: "prize_redeemed" })],
      },
    ]);
    const { onSeen } = show();
    await screen.findByText("kate99 won Free Appetizer.");
    expect(screen.getByText(/Harbor House · /)).not.toBeNull();
    expect(screen.getAllByText("New.")).toHaveLength(1);
    await waitFor(() => expect(onSeen).toHaveBeenCalledTimes(1));
    expect(posts(fetchMock).map(([, init]) => init?.body)).toEqual([JSON.stringify({ seenAt: "2026-12-18T20:00:00.123456+00:00" })]);
    expect(screen.queryByRole("link")).toBeNull(); // only payment rows are tappable
  });

  it("keeps the badge when marking seen fails", async () => {
    const fetchMock = stub([{ ok: true, nextBefore: null, alerts: [alert({ isNew: true })] }], 500);
    const { onSeen } = show();
    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1));
    await act(async () => undefined);
    expect(onSeen).not.toHaveBeenCalled();
  });

  it("empty: says so, writes nothing", async () => {
    const fetchMock = stub([{ ok: true, nextBefore: null, alerts: [] }]);
    const { onSeen } = show();
    await screen.findByText("No alerts yet.");
    await waitFor(() => expect(onSeen).toHaveBeenCalled());
    expect(posts(fetchMock)).toHaveLength(0);
  });

  it("a failed load can be tried again", async () => {
    stub([{ ok: false }, { ok: true, nextBefore: null, alerts: [] }]);
    const { onSeen } = show();
    await screen.findByText("Couldn't load your alerts.");
    expect(onSeen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("No alerts yet.");
  });

  it("Show more reads the next page and keeps the first", async () => {
    const fetchMock = stub([
      { ok: true, nextBefore: "cursor", alerts: [alert({})] },
      { ok: true, nextBefore: null, alerts: [alert({ id: "a2", kind: "prize_redeemed" })] },
    ]);
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Show more" }));
    await screen.findByText("kate99 redeemed Free Appetizer.");
    expect(screen.getByText("kate99 won Free Appetizer.")).not.toBeNull();
    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toBe("/api/owner/alerts?before=cursor");
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("a payment row closes the sheet first, then opens Billing", async () => {
    stub([{ ok: true, nextBefore: null, alerts: [alert({ kind: "payment_failed", winners: [], prize: null })] }]);
    const { view, nav, onSeen } = show();
    fireEvent.click(await screen.findByRole("link", { name: /Your payment didn't go through/ }));
    expect(nav.closeSheet).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
    view.rerender(createElement(AlertsSheet, { nav: sheetNav({ sheet: null }), onSeen }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/owner/billing"));
  });

  it("signed out: sign-in comes back to the alerts an email asked for", async () => {
    window.history.replaceState(null, "", "/owner/dashboard?sheet=alerts");
    vi.stubGlobal("fetch", vi.fn(async () => json({ ok: false, code: "no_session" }, 401)));
    show();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/owner/login?next=%2Fowner%2Fdashboard%3Fsheet%3Dalerts"));
    window.history.replaceState(null, "", "/");
  });

  it("no venue left still goes to signup", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ ok: false, code: "no_venue" }, 401)));
    show();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(ownerAuthRecoveryPath("no_venue")));
  });
});
