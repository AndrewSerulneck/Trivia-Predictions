// @vitest-environment jsdom
// docs/crowd-sourced-pace-and-clarity-plan.md CR1.3: a TV showing a Crowd Sourced game night in play keeps asking the
// server to keep it over Live Trivia (D140) after a reload or a menu pick, from a marker it keeps in localStorage. Only an
// answer to a request that asked to keep the night, with no night in play in it, ends it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import { TV_PRELOAD_REST_MS } from "@/lib/tvScreenPreload";
import { TV_VIEWS } from "@/lib/tvView";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { getVenueScreenPollIntervalMs } from "@/lib/venueScreenTiming";
import type { VenueScreenState } from "@/lib/venueScreen";

vi.mock("@/components/venue-screen/LiveTriviaScreen", () => ({ LiveTriviaScreen: () => "live trivia" }));
vi.mock("@/components/venue-screen/LiveTriviaRevealScreen", () => ({ LiveTriviaRevealScreen: () => "live trivia" }));
vi.mock("@/components/venue-screen/LiveTriviaIntermissionScreen", () => ({ LiveTriviaIntermissionScreen: () => "live trivia" }));
vi.mock("@/components/venue-screen/CrowdSourcedTvScreen", () => ({ default: () => "game night" }));
vi.mock("@/components/venue-screen/TvGoLiveTakeover", () => ({ TvGoLiveTakeover: () => "takeover" }));

const KEY = "hc:tv:night-on-screen:venue-1";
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
const liveTrivia = applyVenueScreenDebugMode(idle, "live-trivia", 0);
const night = applyVenueScreenDebugMode(idle, "crowd-sourced-night", 0);

type Request = { url: URL; answer: (state: VenueScreenState) => void };
let requests: Request[] = [];
/** The server's answer to each request; `null` holds it until the test answers. */
let reply: (url: URL) => VenueScreenState | null = () => liveTrivia;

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
const mount = async (initialState: VenueScreenState) => {
  render(createElement(VenueScreenClient, { venueId: "venue-1", initialState, intro: false }));
  await advance(0);
};
const keeps = () => requests.map((r) => r.url.searchParams.get("keep") === "night");
const mark = (atMs = Date.now()) => window.localStorage.setItem(KEY, JSON.stringify({ nightId: "debug-night", atMs }));

beforeEach(() => {
  vi.useFakeTimers();
  requests = [];
  reply = () => liveTrivia;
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
          const parsed = new URL(url, "http://tv");
          const answer = (state: VenueScreenState) => resolve(new Response(JSON.stringify(state), { status: 200 }));
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
          requests.push({ url: parsed, answer });
          const now = reply(parsed);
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

describe("the TV remembers a game night on screen (CR1.3)", () => {
  it("after a reload under Live Trivia, the first request still asks to keep the night", async () => {
    mark();
    reply = (url) => (url.searchParams.get("keep") === "night" ? night : liveTrivia);
    await mount(liveTrivia);
    expect(requests).toHaveLength(0);
    await advance(getVenueScreenPollIntervalMs(liveTrivia));
    expect(keeps()).toEqual([true]);
    // The header's game chip says the night is on screen (its body loads on its own through next/dynamic).
    expect(document.body.textContent).toContain("Crowd Sourced");
    expect(document.body.textContent).not.toContain("live trivia");
  });

  it("each answer showing the night renews the marker; a reload then keeps it", async () => {
    const start = Date.now();
    reply = () => night;
    await mount(idle);
    await advance(getVenueScreenPollIntervalMs(idle));
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? "null")).toEqual({ nightId: "debug-night", atMs: expect.any(Number) });
    const first = (JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as { atMs: number }).atMs;
    expect(first).toBeGreaterThanOrEqual(start);
    await advance(getVenueScreenPollIntervalMs(night));
    expect((JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as { atMs: number }).atMs).toBeGreaterThan(first);

    // The TV app restarts while Live Trivia has begun.
    cleanup();
    requests = [];
    reply = (url) => (url.searchParams.get("keep") === "night" ? night : liveTrivia);
    await mount(liveTrivia);
    await advance(getVenueScreenPollIntervalMs(liveTrivia));
    expect(keeps()).toEqual([true]);
  });

  it("an answer to a keep request with no night in play forgets it: the night is over", async () => {
    mark();
    reply = () => liveTrivia;
    await mount(liveTrivia);
    await advance(getVenueScreenPollIntervalMs(liveTrivia));
    expect(keeps()).toEqual([true]);
    expect(window.localStorage.getItem(KEY)).toBeNull();
    await advance(getVenueScreenPollIntervalMs(liveTrivia));
    expect(keeps()).toEqual([true, false]);
  });

  it("a failed keep request forgets nothing", async () => {
    mark();
    reply = () => null;
    await mount(liveTrivia);
    await advance(getVenueScreenPollIntervalMs(liveTrivia));
    await act(async () => {
      requests[0].answer({ ok: false, error: "boom" } as unknown as VenueScreenState);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(window.localStorage.getItem(KEY)).not.toBeNull();
  });

  it("another venue's marker is never sent", async () => {
    window.localStorage.setItem("hc:tv:night-on-screen:venue-2", JSON.stringify({ nightId: "n", atMs: Date.now() }));
    await mount(liveTrivia);
    await advance(getVenueScreenPollIntervalMs(liveTrivia));
    expect(keeps()).toEqual([false]);
  });

  it("a TV switched on with a night on its first paint (CR1.4) asks to keep it and remembers it, with no marker yet", async () => {
    reply = (url) => (url.searchParams.get("keep") === "night" ? night : liveTrivia);
    await mount(night);
    await advance(getVenueScreenPollIntervalMs(night));
    expect(keeps()).toEqual([true]);
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? "null")).toEqual({ nightId: "debug-night", atMs: expect.any(Number) });
  });

  it("Auto → Pick 'Em → Auto still keeps the night: only Auto asks (docs/tv-channels-plan.md C13)", async () => {
    mark();
    reply = (url) =>
      url.searchParams.get("view") !== "auto" ? idle : url.searchParams.get("keep") === "night" ? night : liveTrivia;
    await mount(night);
    // The menu's focus rests on Pick 'Em: its preload is the pick's answer.
    await press("Enter");
    for (let i = 0; i < TV_VIEWS.indexOf("pickem"); i += 1) await press("ArrowRight");
    await advance(TV_PRELOAD_REST_MS);
    await press("Enter");
    await advance(getVenueScreenPollIntervalMs(idle));
    expect(requests.map((r) => r.url.searchParams.get("view"))).toEqual(["pickem", "pickem"]);
    expect(keeps()).toEqual([false, false]);
    expect(window.localStorage.getItem(KEY)).not.toBeNull();

    // Back to Auto: rested on long enough to preload, but that answer (made without keep) is never shown.
    requests = [];
    await press("Enter");
    for (let i = 0; i < TV_VIEWS.indexOf("pickem"); i += 1) await press("ArrowLeft");
    await advance(TV_PRELOAD_REST_MS);
    await press("Enter");
    expect(requests.map((r) => r.url.searchParams.get("view"))).toEqual(["auto", "auto"]);
    expect(keeps()).toEqual([false, true]);
    expect(document.body.textContent).toContain("Crowd Sourced");
    expect(document.body.textContent).not.toContain("live trivia");
  });

  it("a debug fixture never writes or reads the marker", async () => {
    // Old enough to be dropped if read, and another night's: a write would replace it.
    const marker = JSON.stringify({ nightId: "real-night", atMs: 1 });
    window.localStorage.setItem(KEY, marker);
    render(createElement(VenueScreenClient, { venueId: "venue-1", initialState: night, intro: false, debugMode: "crowd-sourced-night" }));
    await advance(0);
    await advance(getVenueScreenPollIntervalMs(night));
    expect(requests[0].url.searchParams.get("mode")).toBe("crowd-sourced-night");
    expect(window.localStorage.getItem(KEY)).toBe(marker);
  });
});

describe("source pins", () => {
  it("the server's read gate and precedence are untouched: the TV only says what to ask for", () => {
    const client = readFileSync(path.join(process.cwd(), "components/venue-screen/VenueScreenClient.tsx"), "utf8");
    expect(client).toContain("tvNightKeep(");
    expect(client).not.toContain("hc:tv:night-on-screen");
  });
});
