// @vitest-environment jsdom
// docs/tv-remote-control-plan.md Phase 6: the pop-ups on the real display client, driven with a remote's keys (D16, D21).
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import { TV_MENU_HINT_MS } from "@/components/venue-screen/useTvMenu";
import { TV_POPUP_MS } from "@/lib/tvReminders";
import { TV_VIEW_STORAGE_KEY } from "@/lib/tvApp";
import type { VenueScreenState, VenueScreenUpcoming } from "@/lib/venueScreen";

// jsdom never finishes an exit animation, so a pop-up that has gone would stay in the document.
vi.mock("framer-motion", async (original) => ({
  ...(await original<typeof import("framer-motion")>()),
  AnimatePresence: ({ children }: { children: unknown }) => children,
}));

const NOW = Date.parse("2026-12-14T19:00:00Z");
const MIN = 60_000;

const idle = (upcoming: Partial<VenueScreenUpcoming>): VenueScreenState => ({
  ok: true,
  mode: "idle",
  venue: { id: "venue-1", name: "Hightop Pub" },
  liveTrivia: null,
  categoryBlitz: null,
  idle: { nextLiveTrivia: null, sponsorSlots: [], pickEm: null, allTimeLeaderboard: null, prizes: null },
  updatedAt: Date.now(),
  upcoming: { liveTrivia: null, categoryBlitzLive: false, snatchphraseLive: false, ...upcoming },
});

const trivia = (minutes: number) => ({
  liveTrivia: { gameId: "g1", startsAt: new Date(NOW + minutes * MIN).toISOString(), title: "Trivia" },
});

let urls: string[] = [];

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const press = async (key: string) => {
  await act(async () => {
    fireEvent.keyDown(window, { key });
    await vi.advanceTimersByTimeAsync(0);
  });
};

const askBack = async (): Promise<boolean | undefined> => {
  let answer: boolean | undefined;
  await act(async () => {
    answer = (window as unknown as { HightopTvRemote?: { back: () => boolean } }).HightopTvRemote?.back();
    await vi.advanceTimersByTimeAsync(0);
  });
  return answer;
};

const mount = async (upcoming: Partial<VenueScreenUpcoming>) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(idle(upcoming)), { status: 200 });
    }),
  );
  render(createElement(VenueScreenClient, { venueId: "venue-1", initialState: idle(upcoming), intro: false }));
  await advance(1_000);
};

const popup = () => screen.queryByTestId("tv-popup");
const chip = () => screen.queryByTestId("tv-reminder-chip");
const lastView = () => new URL(urls[urls.length - 1] ?? "/", "http://tv").searchParams.get("view");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  urls = [];
  window.localStorage.clear();
  window.localStorage.setItem(TV_VIEW_STORAGE_KEY, "pickem");
  window.history.replaceState(null, "", "/venue/venue-1/screen");
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    get: () => "Mozilla/5.0 (Linux; Android 9; AFTMM) Silk/130.0 HightopChallengeTV/1.1.0",
  });
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the Live Trivia reminder on the display", () => {
  it("names the button in plain words with the remote ring, never OK", async () => {
    await mount(trivia(30));
    const text = popup()?.textContent ?? "";
    expect(text).toContain("LIVE TRIVIA");
    expect(text).toContain("Press the middle button");
    expect(text).toContain("on your remote to show it now");
    expect(text).not.toMatch(/\bOK\b/);
    expect(popup()?.querySelector('[data-testid="tv-remote-ring"]')).not.toBeNull();
  });

  it("leaves after 20 s and the countdown chip takes over", async () => {
    await mount(trivia(30));
    expect(chip()).toBeNull();
    await advance(TV_POPUP_MS + TV_MENU_HINT_MS);
    expect(popup()).toBeNull();
    expect(chip()?.textContent).toMatch(/^Live Trivia · 29:\d\d$/);
  });

  it("the middle button asks for Live Trivia at once and keeps what the TV is set to", async () => {
    await mount(trivia(30));
    await press("Enter");
    expect(screen.queryByTestId("tv-menu")).toBeNull();
    expect(lastView()).toBe("live-trivia");
    expect(window.localStorage.getItem(TV_VIEW_STORAGE_KEY)).toBe("pickem");
    await advance(1_000);
    expect(popup()).toBeNull();
    expect(chip()).toBeNull();
  });

  it("Back dismisses it without leaving the app", async () => {
    await mount(trivia(30));
    expect(await askBack()).toBe(true);
    await advance(1_000);
    expect(popup()).toBeNull();
    expect(screen.queryByTestId("tv-menu")).toBeNull();
    expect(await askBack()).toBe(false);
  });

  it("an arrow opens the menu in its place", async () => {
    await mount(trivia(30));
    await press("ArrowDown");
    expect(screen.queryByTestId("tv-menu")).not.toBeNull();
    await advance(1_000);
    expect(popup()).toBeNull();
  });
});

describe("a game starting", () => {
  it("pops up once, and the middle button shows it", async () => {
    await mount({ categoryBlitzLive: true });
    expect(popup()?.textContent).toContain("Category Blitz is on");
    expect(popup()?.textContent).toContain("on your remote to show it");
    await press("Enter");
    expect(lastView()).toBe("category-blitz");
    expect(window.localStorage.getItem(TV_VIEW_STORAGE_KEY)).toBe("pickem");
  });

  it("a poll tick doesn't bring it back", async () => {
    await mount({ snatchphraseLive: true });
    expect(popup()?.textContent).toContain("Snatchphrase is on");
    await advance(TV_POPUP_MS + 60_000);
    expect(popup()).toBeNull();
  });
});
