// @vitest-environment jsdom
// docs/tv-app-smoothness-plan.md Phase 7: quick screen switching. The menu's focus resting on a tile preloads that
// screen; a pick shows it from the preload with no request of its own, through a short opacity fade with both screens
// overlapping; without a preload the old screen stays until the answer comes. What's shown is always the server's
// answer (D8): a live game wins over the picked screen.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import { TV_PRELOAD_FRESH_MS, TV_PRELOAD_REST_MS } from "@/lib/tvScreenPreload";
import type { TvView } from "@/lib/tvView";
import { getVenueScreenPollIntervalMs } from "@/lib/venueScreenTiming";
import type { VenueScreenState } from "@/lib/venueScreen";
import { tvMenuKeys } from "./helpers/tvMenuKeys";

vi.mock("@/components/venue-screen/CategoryBlitzScreen", () => ({ CategoryBlitzScreen: () => "blitz round" }));
vi.mock("@/components/venue-screen/TvGoLiveTakeover", () => ({ TvGoLiveTakeover: () => "takeover" }));

const read = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");

const venue = { id: "venue-1", name: "Hightop Pub" };

const idle: VenueScreenState = {
  ok: true,
  mode: "idle",
  venue,
  liveTrivia: null,
  categoryBlitz: null,
  idle: { nextLiveTrivia: null, sponsorSlots: [], pickEm: null, allTimeLeaderboard: null, prizes: null },
  updatedAt: 0,
};

const waiting: VenueScreenState = {
  ok: true,
  mode: "waiting",
  venue,
  liveTrivia: null,
  categoryBlitz: null,
  idle: null,
  waiting: { game: "category-blitz" },
  updatedAt: 0,
};

const liveBlitz = {
  ok: true,
  mode: "category-blitz",
  venue,
  liveTrivia: null,
  idle: null,
  categoryBlitz: { phase: "round", roundId: "r1", endsAt: new Date(0).toISOString(), secondsRemaining: 30 },
  updatedAt: 1,
} as unknown as VenueScreenState;

type Request = { view: string | null; signal: AbortSignal | undefined; answer: (state: VenueScreenState) => void };

let requests: Request[] = [];
/** The server's answer per view; `null` holds the request until the test answers it. */
let reply: (view: string | null) => VenueScreenState | null = () => idle;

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

/** Opens the menu (focus on Auto) and moves to a channel's tile without resting on the way. */
const focusTile = async (to: TvView) => {
  await press("Enter");
  for (const key of tvMenuKeys("auto", to)) await press(key);
};

const mount = async () => {
  render(createElement(VenueScreenClient, { venueId: "venue-1", initialState: idle, intro: false }));
  await advance(0);
};

const layers = () => Array.from(document.querySelectorAll<HTMLElement>('[data-testid="tv-screen-layer"]'));
const views = () => requests.map((r) => r.view);

const CATEGORY_BLITZ: TvView = "category-blitz";
const PICK_EM: TvView = "pickem";

beforeEach(() => {
  vi.useFakeTimers();
  requests = [];
  reply = () => idle;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/venue/venue-1/screen");
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    get: () => "Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 Silk/130.0 Safari/537.36 HightopChallengeTV/1.1.1",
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
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (url: string, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          const view = new URL(url, "http://tv").searchParams.get("view");
          const answer = (state: VenueScreenState) => resolve(new Response(JSON.stringify(state), { status: 200 }));
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
          requests.push({ view, signal: init?.signal ?? undefined, answer });
          const now = reply(view);
          if (now) answer(now);
        }),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("preloading the tile the focus rests on", () => {
  it("asks for the rested tile only, after 250 ms, with the poll's own parameters", async () => {
    await mount();
    await focusTile(CATEGORY_BLITZ);
    // Tiles passed on the way were never asked for.
    expect(views()).toEqual([]);
    await advance(TV_PRELOAD_REST_MS);
    expect(views()).toEqual(["category-blitz"]);
  });

  it("a move aborts the preload on its way", async () => {
    reply = () => null;
    await mount();
    await focusTile(PICK_EM);
    await advance(TV_PRELOAD_REST_MS);
    expect(views()).toEqual(["pickem"]);
    await press("ArrowLeft");
    expect(requests[0].signal?.aborted).toBe(true);
  });

  it("resting on the screen already on show asks for nothing", async () => {
    await mount();
    await press("Enter");
    await advance(1_000);
    expect(views()).toEqual([]);
  });
});

describe("picking", () => {
  it("a preloaded pick shows the new screen with no request of its own", async () => {
    reply = (view) => (view === "category-blitz" ? waiting : idle);
    await mount();
    await focusTile(CATEGORY_BLITZ);
    await advance(TV_PRELOAD_REST_MS);
    expect(views()).toEqual(["category-blitz"]);
    await press("Enter");
    expect(screen.getByTestId("waiting-title")).not.toBeNull();
    expect(views()).toEqual(["category-blitz"]);
  });

  it("the picked screen fades in over the old one, both on screen, then the old one goes", async () => {
    reply = (view) => (view === "category-blitz" ? waiting : idle);
    await mount();
    const before = layers()[0];
    expect(layers().map((l) => l.dataset.phase)).toEqual(["still"]);
    await focusTile(CATEGORY_BLITZ);
    await advance(TV_PRELOAD_REST_MS);
    await press("Enter");
    expect(layers().map((l) => l.dataset.phase)).toEqual(["out", "in"]);
    // The old screen is the same element (it keeps its carousel slide and clocks while it fades).
    expect(layers()[0]).toBe(before);
    expect(before.querySelector('[data-testid="tv-carousel"]')).not.toBeNull();
    await advance(1_000);
    expect(layers().map((l) => l.dataset.phase)).toEqual(["still"]);
    expect(screen.queryByTestId("tv-carousel")).toBeNull();
    expect(screen.getByTestId("waiting-title")).not.toBeNull();
  });

  it("without a preload the old screen stays until the answer comes (never an empty stage)", async () => {
    reply = () => null;
    await mount();
    await focusTile(CATEGORY_BLITZ);
    await press("Enter");
    expect(views()).toEqual(["category-blitz"]);
    expect(screen.getByTestId("tv-carousel")).not.toBeNull();
    expect(layers()).toHaveLength(1);
    await act(async () => {
      requests[0].answer(waiting);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByTestId("waiting-title")).not.toBeNull();
  });

  it("a pick made during the preload waits for that request instead of asking again", async () => {
    reply = () => null;
    await mount();
    await focusTile(CATEGORY_BLITZ);
    await advance(TV_PRELOAD_REST_MS);
    await press("Enter");
    expect(views()).toEqual(["category-blitz"]);
    expect(requests[0].signal?.aborted).toBe(false);
    await act(async () => {
      requests[0].answer(waiting);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByTestId("waiting-title")).not.toBeNull();
    expect(views()).toEqual(["category-blitz"]);
  });

  it("a preload that fails late leaves the pick's own request the full 10 s", async () => {
    reply = () => null;
    await mount();
    await focusTile(CATEGORY_BLITZ);
    await advance(TV_PRELOAD_REST_MS);
    await advance(5_000);
    await press("Enter");
    // The preload hits its own 10 s cap, 5 s after the pick.
    await advance(5_000);
    expect(views()).toEqual(["category-blitz", "category-blitz"]);
    await advance(9_999);
    expect(requests[1].signal?.aborted).toBe(false);
    await advance(1);
    expect(requests[1].signal?.aborted).toBe(true);
  });

  it("a preload older than 3 s isn't used: the pick asks again", async () => {
    reply = (view) => (view === "category-blitz" ? waiting : idle);
    await mount();
    await focusTile(CATEGORY_BLITZ);
    await advance(TV_PRELOAD_REST_MS + TV_PRELOAD_FRESH_MS + 1);
    await press("Enter");
    expect(views()).toEqual(["category-blitz", "category-blitz"]);
    expect(screen.getByTestId("waiting-title")).not.toBeNull();
  });

  it("the server's answer wins: a live game comes back in place of the picked screen, with no takeover", async () => {
    reply = (view) => (view === "pickem" ? liveBlitz : idle);
    await mount();
    await focusTile(PICK_EM);
    await advance(TV_PRELOAD_REST_MS);
    await press("Enter");
    expect(document.body.textContent).toContain("blitz round");
    // A menu press is not a game starting.
    expect(document.body.textContent).not.toContain("takeover");
  });

  it("a pick that lands on the same screen updates in place, with no fade", async () => {
    // Pick 'Em whose games couldn't be read falls back to Auto: the same rotating carousel.
    reply = () => idle;
    await mount();
    await focusTile(PICK_EM);
    await advance(TV_PRELOAD_REST_MS);
    await press("Enter");
    expect(views()).toEqual(["pickem"]);
    expect(layers().map((l) => l.dataset.phase)).toEqual(["still"]);
  });

  it("the poll carries on from the preloaded answer", async () => {
    reply = (view) => (view === "category-blitz" ? waiting : idle);
    await mount();
    await focusTile(CATEGORY_BLITZ);
    await advance(TV_PRELOAD_REST_MS);
    await press("Enter");
    // The next poll comes one usual interval after the preloaded answer, and asks for the picked screen.
    await advance(getVenueScreenPollIntervalMs(waiting) - 1);
    expect(views()).toEqual(["category-blitz"]);
    await advance(1);
    expect(views().length).toBeGreaterThan(1);
    expect(new Set(views())).toEqual(new Set(["category-blitz"]));
  });
});

describe("source pins", () => {
  it("poll-driven changes keep ScreenTransition's swap; only a pick uses the short fade", () => {
    const transition = read("components/venue-screen/ScreenTransition.tsx");
    expect(transition).toContain('<AnimatePresence mode="wait" initial={enterFirst}>');
    expect(transition).toContain("enterFirst = false");
    expect(transition).toContain("duration: 0.55");
    const client = read("components/venue-screen/VenueScreenClient.tsx");
    expect(client).toContain("const PICK_FADE_S = 0.25;");
    // While keeping a game night (CR1.3) a pick asks itself, with keep=night: the preload never asks to keep one.
    expect(client).toMatch(/if \(picked\) void load\(keepingNight\(\) \? null : preloader\.take\(stateUrl\(\)\)\);/);
  });

  it("the poll and the preload build their request in one place", () => {
    const client = read("components/venue-screen/VenueScreenClient.tsx");
    expect(client).not.toContain("/api/venue-screen/state?");
    expect(read("components/venue-screen/useTvScreenPreload.ts")).toContain("venueScreenStateUrl(");
  });
});
