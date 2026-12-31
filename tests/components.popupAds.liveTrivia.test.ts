// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isLandingPopupGateActive } from "@/components/ui/adPriority";
import { readAdCounter } from "@/lib/adFrequency";

// docs/live-trivia-phone-hierarchy-plan.md CR1.11 (C36): Live Trivia shows its own sponsor pop-up, after Join and never over
// a question, so the site-wide one stays off that page.
const nav = vi.hoisted(() => ({ path: "/trivia/live" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
vi.mock("@/lib/analytics", () => ({ trackAdView: vi.fn(), trackAdClick: vi.fn() }));

const { PopupAds } = await import("@/components/ui/PopupAds");

const AD = {
  id: "ad-1", slot: "popup-on-entry", pageKey: "live-trivia", displayTrigger: "on-load", imageUrl: "/ad.png", altText: "Ad",
  width: 300, height: 500, frequencyInterval: 1, popupCooldownSeconds: 0,
};

let requests: string[] = [];
let served: object | null = AD;
let page: HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
  requests = [];
  served = AD;
  page = document.createElement("div");
  page.className = "tp-page-main";
  document.body.append(page);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    requests.push(url);
    return { json: async () => ({ ok: true, ad: served }) };
  }));
});

afterEach(() => {
  cleanup();
  page.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const ad = () => screen.queryByRole("button", { name: "Close advertisement" });
const land = async (path: string) => {
  nav.path = path;
  const view = render(createElement(PopupAds));
  await pass(1_000);
  return view;
};
const scrollPage = async () => {
  page.scrollTop = 500;
  fireEvent.scroll(page);
  await pass(100);
};
const endRound = async () => {
  sessionStorage.setItem("tp:trivia:round-ended-active:v1", "1");
  window.dispatchEvent(new CustomEvent("tp:trivia-round-complete", { detail: { roundNumber: 1 } }));
  await pass(1_000);
};

describe("the site-wide pop-up on Live Trivia", () => {
  it("asks for no ad on arrival, on a scroll or at a round's end, and holds no other ad back", async () => {
    await land("/trivia/live");
    expect(isLandingPopupGateActive()).toBe(false);
    await scrollPage();
    await endRound();
    expect(requests).toEqual([]);
    expect(ad()).toBeNull();
    expect(readAdCounter("popup:popup-on-entry:live-trivia")).toBe(0);
  });

  it("an ad left open on Venue Home doesn't follow the player in", async () => {
    const view = await land("/venue/venue-a");
    expect(ad()).toBeTruthy();
    nav.path = "/trivia/live";
    view.rerender(createElement(PopupAds));
    await pass(1_000);
    expect(ad()).toBeNull();
    expect(requests).toHaveLength(1);
  });
});

describe("Speed Trivia is unchanged", () => {
  it("asks on arrival, on a scroll and at a round's end", async () => {
    served = null;
    await land("/trivia");
    await scrollPage();
    await endRound();
    const asked = requests.map((url) => new URL(url, "https://x.test").searchParams);
    expect(asked.every((params) => params.get("pageKey") === "speed-trivia")).toBe(true);
    expect([...new Set(asked.map((params) => params.get("displayTrigger")))]).toEqual(["on-load", "on-scroll", "round-end"]);
  });
});
