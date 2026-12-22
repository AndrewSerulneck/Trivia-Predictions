// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readAdCounter } from "@/lib/adFrequency";
import { recordInvite, waitForVenueHomeAd } from "@/lib/crowdSourced/survey/invite";
import { isVenueTransitionGateActive } from "@/lib/venueGameTransition";
import { resetVenueHomeAd, setSurveyInviteOpen, subscribeVenueHomeAd, venueHomeAdPhase } from "@/lib/venueHomeAdGate";

// The real PopupAds beside the player survey (docs/player-survey-invite-plan.md "Right after an ad"): the survey waits its
// turn, and the ads never notice it.
const nav = vi.hoisted(() => ({ path: "/venue/venue-a" }));
const track = vi.hoisted(() => ({ view: vi.fn(), click: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
vi.mock("@/lib/analytics", () => ({ trackAdView: track.view, trackAdClick: track.click }));

const { PopupAds } = await import("@/components/ui/PopupAds");

const HOME = "/venue/venue-a";
const COUNTER = "popup:popup-on-entry:venue";
const AD = {
  id: "ad-1", slot: "popup-on-entry", pageKey: "venue", displayTrigger: "on-load", imageUrl: "/ad.png", altText: "Ad",
  width: 300, height: 500, frequencyInterval: 1, popupCooldownSeconds: 0,
};

type Slot = () => Promise<{ json: () => Promise<object> }>;
const served = (ad: object | null): Slot => async () => ({ json: async () => ({ ok: true, ad }) });
let slot: Slot = served(AD);
let requests: string[] = [];
let phases: string[] = [];
let unsubscribe = () => {};

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
  nav.path = HOME;
  slot = served(AD);
  requests = [];
  phases = [];
  track.view.mockClear();
  unsubscribe = subscribeVenueHomeAd(() => {
    const phase = venueHomeAdPhase(HOME);
    if (phases.at(-1) !== phase) phases.push(phase);
  });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("fetch", vi.fn((url: string) => {
    requests.push(url);
    return slot();
  }));
});

afterEach(() => {
  cleanup();
  unsubscribe();
  setSurveyInviteOpen(false);
  resetVenueHomeAd();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const ad = () => screen.queryByRole("button", { name: "Close advertisement" });
const closeAd = () => fireEvent.click(ad() as HTMLElement);

const land = async () => {
  const view = render(createElement(PopupAds));
  await pass(1_000);
  return view;
};

describe("what Venue Home is told", () => {
  it("an ad: open while it is up and while it slides away, clear only after", async () => {
    await land();
    expect(ad()).toBeTruthy();
    await pass(5 * 60_000);
    expect(venueHomeAdPhase(HOME)).toBe("open");
    closeAd();
    await pass(269);
    expect([Boolean(ad()), venueHomeAdPhase(HOME)]).toEqual([true, "open"]);
    await pass(1);
    expect([Boolean(ad()), venueHomeAdPhase(HOME)]).toEqual([false, "clear"]);
    expect(phases).toEqual(["waiting", "open", "clear"]);
  });

  it.each<[string, Slot]>([
    ["no ad to show", served(null)],
    ["a refused request", async () => ({ json: async () => ({ ok: false, error: "no" }) })],
    ["a lost connection", async () => Promise.reject(new Error("offline"))],
  ])("%s: clear", async (_, answer) => {
    slot = answer;
    await land();
    expect([Boolean(ad()), venueHomeAdPhase(HOME)]).toEqual([false, "clear"]);
    expect(phases).not.toContain("open");
  });

  it("an ad still cooling down: clear", async () => {
    slot = served({ ...AD, popupCooldownSeconds: 30 });
    sessionStorage.setItem("tp:popup-last-shown:popup-on-entry", String(Date.now()));
    await land();
    expect([Boolean(ad()), venueHomeAdPhase(HOME)]).toEqual([false, "clear"]);
  });

  it("a game opening instead of an ad: clear", async () => {
    sessionStorage.setItem("tp:venue:transition-gate-until:v1", String(Date.now() + 60_000));
    expect(isVenueTransitionGateActive()).toBe(true);
    await land();
    expect([requests.length, venueHomeAdPhase(HOME)]).toEqual([0, "clear"]);
  });

  it("a slow request: waiting until it answers", async () => {
    let answer = (_: { json: () => Promise<object> }) => {};
    slot = () => new Promise((resolve) => { answer = resolve; });
    await land();
    await pass(30_000);
    expect(venueHomeAdPhase(HOME)).toBe("waiting");
    answer({ json: async () => ({ ok: true, ad: null }) });
    await pass(0);
    expect(venueHomeAdPhase(HOME)).toBe("clear");
  });

  it("leaving forgets it, so the next landing starts over, even when the player left mid-request", async () => {
    slot = served(null);
    const { rerender } = await land();
    expect(venueHomeAdPhase(HOME)).toBe("clear");
    nav.path = "/bingo";
    rerender(createElement(PopupAds));
    expect(venueHomeAdPhase(HOME)).toBe("waiting");
    await pass(1_000);
    expect(venueHomeAdPhase(HOME)).toBe("waiting");

    let answer = (_: { json: () => Promise<object> }) => {};
    slot = () => new Promise((resolve) => { answer = resolve; });
    nav.path = HOME;
    rerender(createElement(PopupAds));
    expect(venueHomeAdPhase(HOME)).toBe("waiting");
    await pass(1_000);
    nav.path = "/pickem";
    rerender(createElement(PopupAds));
    answer({ json: async () => ({ ok: true, ad: null }) });
    await pass(0);
    expect(venueHomeAdPhase(HOME)).toBe("waiting");
  });
});

describe("the ads never notice the survey", () => {
  it("requests, counters and views are the same with it off, due and not due", async () => {
    const run = async (visit: "off" | "due" | "not due") => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("tp:account-id", "acct-1");
      requests = [];
      track.view.mockClear();
      if (visit === "not due") recordInvite("finished", Date.now());
      const ready = vi.fn();
      const stop = visit === "due" ? waitForVenueHomeAd(HOME, ready) : () => {};
      await land();
      const opened = Boolean(ad());
      closeAd();
      await pass(270);
      expect(ready).toHaveBeenCalledTimes(visit === "due" ? 1 : 0);
      stop();
      cleanup();
      return { opened, requests: [...requests], counter: readAdCounter(COUNTER), views: track.view.mock.calls.length };
    };
    const off = await run("off");
    expect(off).toMatchObject({ opened: true, counter: 1, views: 1 });
    expect(off.requests).toHaveLength(1);
    expect(await run("due")).toEqual(off);
    expect(await run("not due")).toEqual(off);
  });
});

describe("while the survey is open", () => {
  const scrollPage = async () => {
    const page = document.querySelector(".tp-page-main") as HTMLElement;
    page.scrollTop = 500;
    fireEvent.scroll(page);
    await pass(100);
  };

  it("no ad opens, nothing is counted, and the scroll ad is kept for after", async () => {
    const page = document.createElement("div");
    page.className = "tp-page-main";
    document.body.append(page);
    slot = served(null);
    await land();
    slot = served({ ...AD, slot: "popup-on-scroll", displayTrigger: "on-scroll" });
    setSurveyInviteOpen(true);
    await scrollPage();
    expect([requests.length, Boolean(ad()), readAdCounter("popup:popup-on-scroll:venue")]).toEqual([1, false, 0]);
    setSurveyInviteOpen(false);
    await scrollPage();
    expect([requests.length, Boolean(ad()), venueHomeAdPhase(HOME)]).toEqual([2, true, "open"]);
    page.remove();
  });

  it("an arrival ad isn't requested, and one already on its way doesn't open over it", async () => {
    setSurveyInviteOpen(true);
    await land();
    expect([requests.length, readAdCounter(COUNTER), Boolean(ad())]).toEqual([0, 0, false]);
    cleanup();

    setSurveyInviteOpen(false);
    let answer = (_: { json: () => Promise<object> }) => {};
    slot = () => new Promise((resolve) => { answer = resolve; });
    await land();
    setSurveyInviteOpen(true);
    answer({ json: async () => ({ ok: true, ad: AD }) });
    await pass(0);
    expect(ad()).toBeNull();
  });
});
