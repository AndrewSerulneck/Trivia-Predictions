// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SponsorAd } from "@/components/live-trivia/SponsorAd";
import { MobileAdhesionAd } from "@/components/ui/MobileAdhesionAd";

// Sponsor ads are counted when somebody can see them (docs/live-trivia-phone-hierarchy-plan.md, CR1.5: C17, C18).

const { trackAdView, trackAdClick } = vi.hoisted(() => ({ trackAdView: vi.fn(), trackAdClick: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/trivia/live" }));
vi.mock("@/lib/analytics", () => ({ trackAdView, trackAdClick }));

const AD = { id: "a1", imageUrl: "/a.jpg", clickUrl: "https://example.test/", altText: "Local Brewing", advertiserName: "Local Brewing" };
let impressions: Record<string, unknown>[];

const settle = () => act(async () => { await new Promise((done) => setTimeout(done, 20)); });
const questionUp = async (isUp: boolean) => {
  document.documentElement.toggleAttribute("data-live-question", isUp);
  await settle();
};

beforeEach(() => {
  impressions = [];
  trackAdView.mockClear();
  trackAdClick.mockClear();
  sessionStorage.clear();
  localStorage.clear();
  localStorage.setItem("tp:venue-id", "v1");
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => {
    if (String(url).includes("/api/ads/impression")) impressions.push(JSON.parse(init?.body ?? "{}"));
    return { json: async () => ({ ok: true, ad: { ...AD, slot: "mobile-adhesion", pageKey: "live-trivia", dismissDelaySeconds: 3 } }) };
  }));
});
afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-live-question");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the sponsor banner", () => {
  it("that arrives during a question isn't counted until it can be seen (C17)", async () => {
    await questionUp(true);
    render(createElement(MobileAdhesionAd));
    await settle();
    expect(screen.queryByAltText("Local Brewing")).toBeNull();
    expect(impressions).toHaveLength(0);
    await questionUp(false);
    expect(screen.getByAltText("Local Brewing")).toBeTruthy();
    expect(impressions).toHaveLength(1);
  });

  it("once shown, stays in the page while a question is up, so it is counted once", async () => {
    render(createElement(MobileAdhesionAd));
    await settle();
    const picture = screen.getByAltText("Local Brewing");
    await questionUp(true);
    await questionUp(false);
    expect(screen.getByAltText("Local Brewing")).toBe(picture);
    expect(impressions).toHaveLength(1);
  });
});

describe("the sponsor pop-up", () => {
  it("counts a view and a click, as a banner does (C18)", async () => {
    render(createElement(SponsorAd, { ad: AD, isInBreak: false, onClose: () => undefined }));
    await settle();
    expect(impressions).toEqual([{ adId: "a1", pageKey: "live-trivia", venueId: "v1" }]);
    expect(trackAdView).toHaveBeenCalledTimes(1);
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("/api/ads/click?id=a1&pageKey=live-trivia&venueId=v1");
    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(link);
    expect(trackAdClick).toHaveBeenCalledTimes(1);
  });
});
