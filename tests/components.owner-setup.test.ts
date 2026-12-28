// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// The screens after a partner's first payment, and the line they leave on the dashboard (docs/instagram-growth-plan.md
// Phase D3), on the real pages with the real `window.history`. createElement, not JSX (*.test.ts glob).

const historyListeners = new Set<() => void>();
const notifyHistory = () => historyListeners.forEach((listener) => listener());
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));

vi.mock("next/navigation", async () => {
  const { useMemo, useSyncExternalStore } = await import("react");
  const subscribe = (listener: () => void) => {
    historyListeners.add(listener);
    window.addEventListener("popstate", listener);
    return () => {
      historyListeners.delete(listener);
      window.removeEventListener("popstate", listener);
    };
  };
  return {
    useRouter: () => router,
    usePathname: () => "/owner/welcome",
    useSearchParams: () => {
      const search = useSyncExternalStore(subscribe, () => window.location.search);
      return useMemo(() => new URLSearchParams(search), [search]);
    },
  };
});
vi.mock("@/lib/auth", () => ({ signOut: vi.fn() }));
vi.mock("@/lib/authFastPath", () => ({ hardClearAuthAndCache: vi.fn() }));
// Share to social and Automatic posts have their own tests; here only their opening and closing matter.
vi.mock("@/components/owner/social/ShareToSocialSheet", () => ({ ShareToSocialSheet: () => null }));
vi.mock("@/components/owner/advertise/AdvertiseSheet", () => ({ AdvertiseSheet: () => null }));
// The Group Games sheet has its own tests: here it saves at a tap.
vi.mock("@/components/owner/schedule/ScheduleGameFlow", () => ({
  ScheduleGameFlow: ({ nav, onChanged }: { nav: { sheet: string | null }; onChanged: (change: unknown) => void }) =>
    nav.sheet === "schedule"
      ? createElement("button", { type: "button", onClick: () => onChanged({ message: "Live Trivia scheduled: Jan 20, 8:00 PM", rewardNotice: null }) }, "Save it")
      : null,
}));

const { default: OwnerWelcomePage } = await import("@/app/owner/welcome/page");
const { default: OwnerDashboardPage } = await import("@/app/owner/dashboard/page");

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Api = {
  venues?: Array<{ id: string; name: string }>;
  logo?: boolean;
  venuesStatus?: number;
  setup?: { logo: boolean; advertise: boolean | null } | null;
  schedules?: unknown[];
};

const BAR = { id: "venue-new", name: "The New Bar" };

const stubApi = ({ venues = [BAR], logo = false, venuesStatus = 200, setup = null, schedules = [] }: Api = {}) => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith("/api/owner/venues/brand")) {
      return json({ ok: true, brand: { logo: logo ? { path: "p", url: "https://example.test/logo.png" } : null, photos: [], color: null } });
    }
    if (url.startsWith("/api/owner/venues")) {
      return venuesStatus === 401 ? json({ ok: false, code: "no_session" }, 401) : json({ ok: true, venues });
    }
    if (url.startsWith("/api/owner/dashboard")) {
      return json({
        ok: true,
        venues,
        venueId: venues[0]?.id,
        schedules: { ok: true, items: schedules },
        competitions: { ok: true, items: [] },
        setup,
      });
    }
    if (url.startsWith("/api/owner/schedule")) return json({ ok: true, schedules });
    if (url.startsWith("/api/owner/competitions")) return json({ ok: true, competitions: [] });
    return json({ ok: false }, 503);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const open = (path: string, page: () => ReactElement) => {
  window.history.replaceState(null, "", path);
  return render(createElement(page));
};
const openWelcome = (search = "?venueId=venue-new") => open(`/owner/welcome${search}`, OwnerWelcomePage as () => ReactElement);
const openDashboard = () => open("/owner/dashboard", OwnerDashboardPage as () => ReactElement);

const tap = (name: string) =>
  act(() => {
    fireEvent.click(screen.getByRole("button", { name }));
    notifyHistory();
  });
const heading = (name: string) => screen.findByRole("heading", { level: 2, name });

beforeAll(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});
beforeEach(() => {
  router.push.mockReset();
  router.replace.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the setup screens", () => {
  it("walks two screens where Instagram isn't offered, each skippable, then lands on the dashboard", async () => {
    stubApi();
    openWelcome();
    await heading("Pick a game night");
    expect(screen.getByText("You're subscribed.")).toBeTruthy();
    expect(screen.getByText("Step 1 of 2")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();

    await tap("Skip");
    await heading("Add your logo");
    expect(new URLSearchParams(window.location.search).get("at")).toBe("logo");
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
    await screen.findByRole("button", { name: "Add logo" });
    // The logo alone: photos and color stay in Account Settings.
    expect(screen.queryByRole("button", { name: "Add photo" })).toBeNull();

    await tap("Skip");
    expect(router.replace).toHaveBeenCalledWith("/owner/dashboard?socialVenue=venue-new");
  });

  it("shows what was scheduled, and Skip becomes Next", async () => {
    stubApi();
    openWelcome();
    await screen.findByRole("button", { name: "Pick a night" });
    await tap("Pick a night");
    await tap("Save it");
    expect(screen.getByRole("status").textContent).toBe("Live Trivia scheduled: Jan 20, 8:00 PM");
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
  });

  const scheduleReads = (fetchMock: ReturnType<typeof stubApi>) =>
    fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith("/api/owner/schedule"));

  it("says a venue that already has a game has one, with Next, after one read", async () => {
    const fetchMock = stubApi({ schedules: [{ id: "schedule-1" }] });
    openWelcome();
    expect((await screen.findByRole("status")).textContent).toBe("Game night scheduled.");
    expect(screen.queryByRole("button", { name: "Pick a night" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
    expect(scheduleReads(fetchMock)).toEqual(["/api/owner/schedule?venueId=venue-new"]);
  });

  it("offers a night, as before, when the games can't be read", async () => {
    const fetchMock = stubApi();
    const answer = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (input) => (String(input).startsWith("/api/owner/schedule") ? json({ ok: false }, 500) : answer(input)));
    openWelcome();
    expect(await screen.findByRole("button", { name: "Pick a night" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skip" })).toBeTruthy();
  });

  it("says Done on the last screen once it's done, with no Back when the visit started there", async () => {
    // Its own venue: the browser keeps each venue's brand for the visit.
    stubApi({ venues: [{ id: "venue-with-logo", name: "Logo Bar" }], logo: true });
    openWelcome("?venueId=venue-with-logo&at=logo");
    await heading("Add your logo");
    await screen.findByRole("button", { name: "Done" });
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(screen.queryByText("You're subscribed.")).toBeNull();
  });

  it("adds Instagram for a venue that can connect it", async () => {
    vi.stubEnv("NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED", "1");
    stubApi({ venues: [{ id: "venue-pacific-street", name: "Ours" }] });
    openWelcome("?venueId=venue-pacific-street&at=instagram");
    await heading("We'll advertise your games");
    expect(screen.getByText("Step 3 of 3")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Connect Instagram & Facebook" }).getAttribute("href")).toBe(
      "/api/owner/social/meta/connect?venueId=venue-pacific-street&from=advertise",
    );
  });

  it("uses the partner's own venue when the link names another", async () => {
    const fetchMock = stubApi({ venues: [{ id: "venue-mine", name: "Mine" }] });
    openWelcome("?venueId=venue-someone-else&at=logo");
    await heading("Add your logo");
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes("venueId=venue-mine"))).toBe(true));
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("venue-someone-else"))).toBe(false);
  });

  it("sends a signed-out partner to sign in, and back to the same screen", async () => {
    stubApi({ venuesStatus: 401 });
    openWelcome("?venueId=venue-new&at=logo");
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(`/owner/login?next=${encodeURIComponent("/owner/welcome?venueId=venue-new&at=logo")}`),
    );
  });
});

describe("the line on the dashboard", () => {
  const ready = () => screen.findByRole("heading", { name: "Active Prizes" });
  const game = {
    id: "schedule-1",
    venueId: "venue-new",
    title: "Live Trivia",
    startTime: "2027-01-20T23:00:00.000Z",
    endTime: "2027-01-21T01:00:00.000Z",
    timezone: "America/New_York",
    gameType: "live_trivia",
    rounds: 1,
    recurringType: "weekly",
    recurringDays: ["wed"],
    isActive: true,
  };
  const line = () => screen.queryByText("Finish setting up:");

  it("opens the Group Games sheet while there's no game", async () => {
    stubApi({ setup: { logo: false, advertise: null } });
    openDashboard();
    await ready();
    await tap("Pick a game night");
    expect(new URLSearchParams(window.location.search).get("sheet")).toBe("schedule");
  });

  it("then asks for the logo, on its own screen", async () => {
    stubApi({ setup: { logo: false, advertise: null }, schedules: [game] });
    openDashboard();
    await ready();
    await tap("Add your logo");
    expect(router.push).toHaveBeenCalledWith("/owner/welcome?venueId=venue-new&at=logo");
  });

  it("then offers automatic posts, and steps aside once they're opened", async () => {
    stubApi({ setup: { logo: true, advertise: false }, schedules: [game] });
    openDashboard();
    await ready();
    await tap("Advertise your games");
    expect(new URLSearchParams(window.location.search).get("sheet")).toBe("advertise");
    expect(line()).toBeNull();
  });

  it.each([
    ["everything is done", { logo: true, advertise: null }],
    ["the venue isn't new", null],
  ])("isn't there when %s", async (_name, setup) => {
    stubApi({ setup, schedules: [game] });
    openDashboard();
    await ready();
    expect(line()).toBeNull();
  });

  it("looks for the logo again when Share to social closes", async () => {
    // Its own venue: the browser keeps each venue's brand for the visit.
    stubApi({ venues: [{ id: "venue-logo-added", name: "Bar" }], setup: { logo: false, advertise: null }, schedules: [game], logo: true });
    openDashboard();
    await ready();
    expect(line()).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Share to social/ }));
      notifyHistory();
    });
    expect(line()).toBeTruthy();
    await act(async () => {
      window.history.back();
      await new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
    });
    await waitFor(() => expect(line()).toBeNull());
  });

  it("stops offering automatic posts once they're opened from their own entry", async () => {
    vi.stubEnv("NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED", "1");
    stubApi({ venues: [{ id: "venue-pacific-street", name: "Ours" }], setup: { logo: true, advertise: false }, schedules: [game] });
    openDashboard();
    await ready();
    expect(line()).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /We'll advertise your games/ }));
      notifyHistory();
    });
    expect(line()).toBeNull();
  });

  it("opens on the venue a link names", async () => {
    const fetchMock = stubApi();
    open("/owner/dashboard?sheet=advertise&socialVenue=venue-second", OwnerDashboardPage as () => ReactElement);
    await waitFor(() => expect(fetchMock.mock.calls.map(([url]) => String(url))).toContain("/api/owner/dashboard?venueId=venue-second"));
  });

  it("can be dismissed", async () => {
    stubApi({ setup: { logo: false, advertise: null } });
    openDashboard();
    await ready();
    await tap("Dismiss");
    expect(line()).toBeNull();
  });
});
