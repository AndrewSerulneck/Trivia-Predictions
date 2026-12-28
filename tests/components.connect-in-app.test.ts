// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://hightop.test/"}
import { createElement } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdvertiseAccounts } from "@/components/owner/advertise/AdvertiseAccounts";
import { SocialPostNowPanel } from "@/components/owner/social/SocialPostNowPanel";
import { safeOwnerReturnPath } from "@/lib/ownerAuthCodes";
import type { AdvertiseState } from "@/lib/social/advertiseChoices";

/** Every way to connect Instagram from inside Instagram's browser also offers the way out, on the same venue (D-CR.2, F29). */

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

const INSTAGRAM_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 389.0.0.35.71";
const VENUE = "venue-second bar";

/** Where "Open in browser" goes: sign-in, then back to this path. */
const returnPaths = () =>
  screen.queryAllByRole("link", { name: "Open in browser" }).map((link) => {
    const url = new URL(new URL(link.getAttribute("href")!).searchParams.get("url")!);
    return safeOwnerReturnPath(url.searchParams.get("next"));
  });
const back = (sheet: string) => `/owner/dashboard?sheet=${sheet}&socialVenue=${encodeURIComponent(VENUE)}`;

const NONE = { state: "not_connected" };
const BAR = { state: "connected", username: "bar" };
const PAGE = { state: "connected", pageName: "The Page" };

beforeEach(() => {
  vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(INSTAGRAM_UA);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Automatic posts", () => {
  const show = (instagram: unknown, facebook: unknown) =>
    render(
      createElement(AdvertiseAccounts, {
        venueId: VENUE,
        state: { instagram, facebook, pauseReason: null } as unknown as AdvertiseState,
        problem: null,
        onPicked: () => undefined,
      }),
    );

  it("names the venue when nothing is connected", () => {
    show(NONE, NONE);
    expect(returnPaths()).toEqual([back("advertise")]);
  });

  it("offers the way out beside Reconnect", () => {
    show({ state: "reconnect_needed", username: "bar" }, PAGE);
    expect(returnPaths()).toEqual([back("advertise")]);
  });

  it("offers nothing extra when all is well", () => {
    show(BAR, PAGE);
    expect(returnPaths()).toEqual([]);
  });
});

describe("Share to social", () => {
  const show = async (instagram: unknown, facebook: unknown) => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true, instagram, facebook, posts: [], postsLeftToday: 5 }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const props = { open: true, venueId: VENUE, format: "story", media: null, captionInput: null, templateId: null, scheduleId: null, prizeIds: [], musicId: null };
    render(createElement(SocialPostNowPanel, props as never));
    await waitFor(() => expect(screen.getByRole("region").textContent).toMatch(/left today|Connect/));
  };

  it("offers the way out when nothing is connected", async () => {
    await show(NONE, NONE);
    expect(returnPaths()).toEqual([back("social")]);
  });

  it.each([
    ["one isn't connected", NONE],
    ["one needs reconnecting", { state: "reconnect_needed" }],
  ])("offers it once when %s", async (_name, facebook) => {
    await show(BAR, facebook);
    expect(returnPaths()).toEqual([back("social")]);
  });

  it("offers nothing extra when both are connected", async () => {
    await show(BAR, PAGE);
    expect(returnPaths()).toEqual([]);
  });
});
