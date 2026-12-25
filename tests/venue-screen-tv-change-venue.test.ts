// @vitest-environment jsdom
// docs/tv-remote-control-plan.md Phases 7 and 8: Change venue inside the TV's menu. A phone scan of the QR lists the
// venues near that phone for the remote to pick (Phase 8); a typed display code asks "Connect to <name>?" first; the venue is remembered through the shell's bridge too; Back
// and an expired code leave the TV on the venue it had.
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TV_CHANGE_VENUE_IDLE_MS } from "@/components/venue-screen/TvChangeVenue";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import { TV_CONNECTED_HOLD_MS } from "@/components/venue-screen/TvConnectScreen";
import { TV_PAIR_POLL_MS, TV_PAIR_TTL_MS, TV_VENUE_STORAGE_KEY, type TvDisplayCodeResult, type TvPairingStatus } from "@/lib/tvConnectShared";
import type { VenueScreenState } from "@/lib/venueScreen";

vi.mock("@/components/venue-screen/CategoryBlitzScreen", () => ({ CategoryBlitzScreen: () => null }));
vi.mock("@/components/venue-screen/TvGoLiveTakeover", () => ({ TvGoLiveTakeover: () => null }));

const BROWSER_UA = "Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 Silk/130.0 Safari/537.36";

const idle: VenueScreenState = {
  ok: true,
  mode: "idle",
  venue: { id: "venue-1", name: "Hightop Pub" },
  liveTrivia: null,
  categoryBlitz: null,
  idle: { nextLiveTrivia: null, sponsorSlots: [], pickEm: null, allTimeLeaderboard: null, prizes: null },
  updatedAt: 0,
};

type Call = { url: string; method: string; body: string | null };
let calls: Call[] = [];
let status: TvPairingStatus = { ok: true, state: "waiting", expiresAt: "" };
let codeReply: { status: number; body: TvDisplayCodeResult } = {
  status: 200,
  body: { ok: true, venueId: "venue-2", venueName: "Murphy's Taproom" },
};
let replace = vi.fn();
let bridge: { setVenueId: ReturnType<typeof vi.fn>; getVenueId: () => string } | null = null;

const setUserAgent = (userAgent: string) =>
  Object.defineProperty(window.navigator, "userAgent", { configurable: true, get: () => userAgent });

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const press = async (key: string, init: KeyboardEventInit = {}) => {
  await act(async () => {
    fireEvent.keyDown(document.activeElement ?? window, { key, ...init });
    await vi.advanceTimersByTimeAsync(0);
  });
};

const ask = async (button: "back" | "menu"): Promise<boolean | undefined> => {
  let answer: boolean | undefined;
  await act(async () => {
    answer = (window as unknown as { HightopTvRemote?: Record<string, () => boolean> }).HightopTvRemote?.[button]();
    await vi.advanceTimersByTimeAsync(0);
  });
  return answer;
};

const panel = () => screen.queryByTestId("tv-change-venue");
const menu = () => screen.queryByTestId("tv-menu");
const focusedMenuItem = () => menu()?.querySelector('[data-focused="true"]')?.textContent;
const count = (path: string, method = "GET") => calls.filter((call) => call.url === path && call.method === method).length;

/** Mount the display, then menu → Change venue. */
const openPanel = async () => {
  render(createElement(VenueScreenClient, { venueId: "venue-1", initialState: idle, intro: false }));
  await advance(0);
  // jsdom's location.replace can't be spied on; stand in for it once the display has read its URL.
  vi.stubGlobal("location", { search: window.location.search, pathname: window.location.pathname, replace, reload: vi.fn() });
  await press("Enter");
  // Two rows of tiles, then the buttons.
  await press("ArrowDown");
  await press("ArrowDown");
  await press("Enter");
  expect(panel()).not.toBeNull();
};

const typeCode = async (value: string) => {
  await press("Enter"); // the middle button opens the keyboard
  const input = screen.getByTestId("tv-change-venue-code") as HTMLInputElement;
  expect(document.activeElement).toBe(input);
  await act(async () => {
    fireEvent.change(input, { target: { value } });
    await vi.advanceTimersByTimeAsync(0);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  status = { ok: true, state: "waiting", expiresAt: "" };
  codeReply = { status: 200, body: { ok: true, venueId: "venue-2", venueName: "Murphy's Taproom" } };
  replace = vi.fn();
  bridge = null;
  window.localStorage.clear();
  window.localStorage.setItem(TV_VENUE_STORAGE_KEY, "venue-1");
  window.history.replaceState(null, "", "/venue/venue-1/screen");
  setUserAgent(`${BROWSER_UA} HightopChallengeTV/1.1.0`);
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, "http://tv").pathname;
      calls.push({ url, method: init?.method ?? "GET", body: typeof init?.body === "string" ? init.body : null });
      if (url === "/api/tv-app/pairings") {
        return Response.json({ ok: true, pairCode: "ABC123", pollSecret: "s".repeat(43), expiresAt: "" });
      }
      if (url === "/api/tv-app/pairings/status") return Response.json(status);
      if (url === "/api/tv-app/display-code") return Response.json(codeReply.body, { status: codeReply.status });
      return Response.json(idle);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (window as unknown as { HightopTV?: unknown }).HightopTV;
});

const installBridge = () => {
  bridge = { setVenueId: vi.fn(), getVenueId: () => "venue-1" };
  (window as unknown as { HightopTV?: unknown }).HightopTV = bridge;
};

describe("the panel (frame 3A)", () => {
  it("shows the QR and the code boxes, makes one code and never prints OK (D16)", async () => {
    await openPanel();
    expect(menu()).toBeNull();
    expect(screen.getByTestId("tv-connect-qr")).not.toBeNull();
    expect(panel()?.textContent).toContain("Scan with your phone");
    expect(panel()?.textContent).toContain("to see the venues near you");
    expect(panel()?.textContent).toContain("Type the display code");
    expect(panel()?.textContent).not.toMatch(/\bOK\b/);
    expect(count("/api/tv-app/pairings", "POST")).toBe(1);
  });

  it("Back returns to the menu on Change venue; the TV keeps its venue", async () => {
    await openPanel();
    expect(await ask("back")).toBe(true);
    expect(panel()).toBeNull();
    expect(focusedMenuItem()).toBe("Change venue");
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-1");
    expect(replace).not.toHaveBeenCalled();
  });

  it("☰ closes it straight back to the display", async () => {
    await openPanel();
    expect(await ask("menu")).toBe(true);
    expect(panel()).toBeNull();
    expect(menu()).toBeNull();
  });

  it("stops asking about its code once closed", async () => {
    await openPanel();
    await advance(TV_PAIR_POLL_MS);
    const polls = count("/api/tv-app/pairings/status");
    expect(polls).toBe(1);
    await ask("menu");
    await advance(TV_PAIR_POLL_MS * 5);
    expect(count("/api/tv-app/pairings/status")).toBe(polls);
  });

  it("an expired code closes it and makes no new one", async () => {
    await openPanel();
    status = { ok: true, state: "expired" };
    await advance(TV_PAIR_POLL_MS);
    expect(panel()).toBeNull();
    expect(count("/api/tv-app/pairings", "POST")).toBe(1);
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-1");
  });

  it("closes itself after 10 minutes untouched when no code could be made", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = new URL(String(input), "http://tv").pathname;
      calls.push({ url, method: "POST", body: null });
      if (url === "/api/tv-app/pairings") return Response.json({ ok: false }, { status: 503 });
      return Response.json(idle);
    });
    await openPanel();
    expect(panel()?.textContent).toContain("Press the middle button to try again");
    // The middle button tries again, once.
    await press("Enter");
    expect(count("/api/tv-app/pairings", "POST")).toBe(2);
    await advance(TV_CHANGE_VENUE_IDLE_MS - 1_000);
    expect(panel()).not.toBeNull();
    await advance(1_000);
    expect(panel()).toBeNull();
  });
});

const scan = async (venues: Array<{ venueId: string; name: string }>, at = "2026-12-14T20:00:00.000Z") => {
  status = { ok: true, state: "waiting", expiresAt: "", nearby: { at, venues } };
  await advance(TV_PAIR_POLL_MS);
};
const step = () => panel()?.getAttribute("data-step");
const focusedRow = () => screen.getByTestId("tv-venue-list").querySelector('[data-focused="true"]')?.textContent;

// Phase 8 (D22): the scan lists venues on the TV; the remote confirms.
describe("a phone scans the QR: the nearby list", () => {
  it("one venue: asks 'Connect to <name>?' and switches only on Connect", async () => {
    installBridge();
    await openPanel();
    await scan([{ venueId: "venue-2", name: "Murphy's Taproom" }]);
    expect(step()).toBe("confirm");
    expect(screen.getByTestId("tv-venue-confirm").textContent).toContain("Murphy's Taproom?");
    expect(bridge?.setVenueId).not.toHaveBeenCalled();
    await press("Enter");
    expect(bridge?.setVenueId).toHaveBeenCalledWith("venue-2");
    await advance(TV_CONNECTED_HOLD_MS);
    expect(replace).toHaveBeenCalledWith("/venue/venue-2/screen?intro=skip");
  });

  it("one venue: Back returns to the QR and code, and the same poll doesn't reopen it", async () => {
    await openPanel();
    await scan([{ venueId: "venue-2", name: "Murphy's Taproom" }]);
    expect(await ask("back")).toBe(true);
    expect(step()).toBe("entry");
    await advance(TV_PAIR_POLL_MS * 2);
    expect(step()).toBe("entry");
    // A new scan shows it again.
    await scan([{ venueId: "venue-2", name: "Murphy's Taproom" }], "2026-12-14T20:01:00.000Z");
    expect(step()).toBe("confirm");
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-1");
  });

  it("several: a list, nearest first; arrows move, the middle button asks, Back walks out", async () => {
    await openPanel();
    const venues = Array.from({ length: 7 }, (_, i) => ({ venueId: `v${i}`, name: `Bar ${i}` }));
    await scan(venues);
    expect(step()).toBe("list");
    expect([...screen.getByTestId("tv-venue-list").querySelectorAll("button")].map((b) => b.textContent)).toEqual(
      venues.map((v) => v.name),
    );
    expect(focusedRow()).toBe("Bar 0");
    await press("ArrowDown");
    await press("ArrowDown");
    expect(focusedRow()).toBe("Bar 2");
    await press("ArrowRight"); // second column: five rows on
    expect(focusedRow()).toBe("Bar 2");
    await press("ArrowUp");
    await press("ArrowRight");
    expect(focusedRow()).toBe("Bar 6");
    await press("Enter");
    expect(step()).toBe("confirm");
    expect(screen.getByTestId("tv-venue-confirm").textContent).toContain("Bar 6?");
    // Back: confirm → the list (same row) → the QR and code → (panel closes).
    expect(await ask("back")).toBe(true);
    expect(step()).toBe("list");
    expect(focusedRow()).toBe("Bar 6");
    expect(await ask("back")).toBe(true);
    expect(step()).toBe("entry");
    expect(await ask("back")).toBe(true);
    expect(panel()).toBeNull();
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-1");
  });

  it("several: Cancel on the confirm goes back to the list; Connect switches", async () => {
    installBridge();
    await openPanel();
    await scan([
      { venueId: "v1", name: "Bar 1" },
      { venueId: "v2", name: "Bar 2" },
    ]);
    await press("ArrowDown");
    await press("Enter");
    await press("ArrowRight");
    await press("Enter");
    expect(step()).toBe("list");
    await press("Enter");
    await press("Enter");
    expect(bridge?.setVenueId).toHaveBeenCalledWith("v2");
  });

  it("none (or no location): says so by the code boxes, which still work", async () => {
    await openPanel();
    await scan([]);
    expect(step()).toBe("entry");
    expect(panel()?.textContent).toContain("No venues found nearby");
    await typeCode("K7M2");
    expect(step()).toBe("confirm");
  });

  it("Phase 7's expiry rule stays: the code running out closes the panel, list and all", async () => {
    await openPanel();
    await scan([
      { venueId: "v1", name: "Bar 1" },
      { venueId: "v2", name: "Bar 2" },
    ]);
    status = { ok: true, state: "expired" };
    await advance(TV_PAIR_POLL_MS);
    expect(panel()).toBeNull();
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-1");
  });
});

describe("an old phone page claims the code (kept one release, D25)", () => {
  it("switches the TV to the phone's venue, through the shell's bridge too", async () => {
    installBridge();
    await openPanel();
    status = { ok: true, state: "connected", venueId: "venue-2" };
    await advance(TV_PAIR_POLL_MS);
    expect(screen.getByTestId("tv-connected")).not.toBeNull();
    expect(bridge?.setVenueId).toHaveBeenCalledWith("venue-2");
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-2");
    expect(replace).not.toHaveBeenCalled();
    await advance(TV_CONNECTED_HOLD_MS);
    expect(replace).toHaveBeenCalledWith("/venue/venue-2/screen?intro=skip");
  });
});

describe("typing the display code (frame 3C)", () => {
  it("asks 'Connect to <name>?' first, then switches on the middle button", async () => {
    installBridge();
    await openPanel();
    await typeCode("k7m2");
    const lookup = calls.find((call) => call.url === "/api/tv-app/display-code");
    expect(lookup?.method).toBe("POST");
    expect(JSON.parse(lookup?.body ?? "{}")).toEqual({ code: "K7M2" });
    const confirm = screen.getByTestId("tv-venue-confirm");
    expect(confirm.textContent).toContain("Connect to");
    expect(confirm.textContent).toContain("Murphy's Taproom?");
    expect(confirm.querySelector('[data-focused="true"]')?.textContent).toBe("Connect");
    // Nothing is switched until Connect.
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-1");
    expect(bridge?.setVenueId).not.toHaveBeenCalled();
    await press("Enter");
    expect(bridge?.setVenueId).toHaveBeenCalledWith("venue-2");
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-2");
    await advance(TV_CONNECTED_HOLD_MS);
    expect(replace).toHaveBeenCalledWith("/venue/venue-2/screen?intro=skip");
  });

  it("Cancel, or Back, goes back to the code and keeps the venue", async () => {
    await openPanel();
    await typeCode("K7M2");
    await press("ArrowRight");
    expect(screen.getByTestId("tv-venue-confirm").querySelector('[data-focused="true"]')?.textContent).toBe("Cancel");
    await press("Enter");
    expect(panel()?.getAttribute("data-step")).toBe("entry");
    await typeCode("K7M2");
    expect(await ask("back")).toBe(true);
    expect(panel()?.getAttribute("data-step")).toBe("entry");
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-1");
    expect(replace).not.toHaveBeenCalled();
  });

  it("an unknown code says so and waits for another", async () => {
    codeReply = { status: 404, body: { ok: false, error: "Code not found." } };
    await openPanel();
    await typeCode("ZZZZ");
    expect(panel()?.getAttribute("data-step")).toBe("entry");
    expect(panel()?.textContent).toContain("Code not found.");
    expect((screen.getByTestId("tv-change-venue-code") as HTMLInputElement).value).toBe("");
    expect(window.localStorage.getItem(TV_VENUE_STORAGE_KEY)).toBe("venue-1");
  });

  it("a malformed code costs no lookup", async () => {
    await openPanel();
    await typeCode("K7");
    expect(count("/api/tv-app/display-code", "POST")).toBe(0);
  });
});

describe("test mode", () => {
  it("M typed into the code is a letter, not ☰ (keyboard test mode)", async () => {
    setUserAgent(BROWSER_UA);
    window.history.replaceState(null, "", "/venue/venue-1/screen?tvtest=1");
    await openPanel();
    await press("Enter");
    const input = screen.getByTestId("tv-change-venue-code");
    await act(async () => {
      fireEvent.keyDown(input, { key: "m" });
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(panel()).not.toBeNull();
  });
});

describe("the Connect screen's own deadline", () => {
  it("matches the panel's: one code lasts as long as the panel waits", () => {
    expect(TV_CHANGE_VENUE_IDLE_MS).toBe(TV_PAIR_TTL_MS);
  });
});
