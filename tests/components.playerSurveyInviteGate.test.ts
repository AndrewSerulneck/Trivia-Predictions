// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setPopupPending, setPopupVisible } from "@/components/ui/popupBlocking";
import type { PlayerSurveyInviteGateProps } from "@/components/venue/PlayerSurveyInviteGate";
import { resetVenueHomeAd, settleVenueHomeAd } from "@/lib/venueHomeAdGate";

// When the Venue Home survey pop up opens, and when it must not (docs/player-survey-invite-plan.md CR1.1). The ad gate is
// the real one; the pop up itself is a marker. createElement, not JSX (*.test.ts glob).
const nav = vi.hoisted(() => ({ search: "" }));
const push = vi.hoisted(() => ({ holds: vi.fn(async () => false) }));

vi.mock("next/navigation", () => ({ usePathname: () => "/venue/venue-a", useSearchParams: () => new URLSearchParams(nav.search) }));
vi.mock("@/lib/nativePush", () => ({ pushWelcomeHoldsPopupAds: push.holds }));
vi.mock("@/components/ask/PlayerSurveyInvite", () => ({ PlayerSurveyInvite: () => createElement("p", null, "survey") }));

const { PlayerSurveyInviteGate } = await import("@/components/venue/PlayerSurveyInviteGate");
await import("@/components/ask/PlayerSurveyInvite");

const HOME = "/venue/venue-a";
const KEY = "tp_survey_invite:u1";
const recheck = vi.fn(async () => true);
let props: PlayerSurveyInviteGateProps;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  localStorage.setItem("tp:user-id", "u1");
  nav.search = "";
  push.holds.mockReset().mockImplementation(async () => false);
  recheck.mockReset().mockImplementation(async () => true);
  props = {
    invite: "web",
    ready: true,
    isAway: false,
    checkingAccess: false,
    presenceKnown: true,
    liveTrivia: { live: false, label: "Next Game: TBD", nextStartAtMs: null, failureReason: "missing_next_start" },
    roundsKnown: true,
    roundInPlay: false,
    busy: false,
    recheckRounds: recheck,
  };
});

afterEach(() => {
  cleanup();
  setPopupVisible(false);
  setPopupPending(false);
  resetVenueHomeAd();
  vi.useRealTimers();
});

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const survey = () => screen.queryByText("survey");

const land = (change: Partial<PlayerSurveyInviteGateProps> = {}) => {
  props = { ...props, ...change };
  const view = render(createElement(PlayerSurveyInviteGate, props));
  return {
    change: async (next: Partial<PlayerSurveyInviteGateProps> = {}) => {
      props = { ...props, ...next };
      view.rerender(createElement(PlayerSurveyInviteGate, props));
      await pass(0);
    },
  };
};

const adUp = () =>
  act(async () => {
    setPopupPending(true);
    setPopupVisible(true);
  });
const adGone = async () => {
  await act(async () => {
    setPopupVisible(false);
    setPopupPending(false);
  });
  await pass(0);
};

describe("with no ad", () => {
  it("opens once everything is clear", async () => {
    settleVenueHomeAd(HOME);
    land();
    await pass(599);
    expect(survey()).toBeNull();
    await pass(1);
    expect(survey()).toBeTruthy();
    expect(recheck).not.toHaveBeenCalled();
  });
});

describe("F1: where the player is", () => {
  it("waits while this landing's location is unknown, and never asks one who turns out to be away", async () => {
    settleVenueHomeAd(HOME);
    const home = land({ presenceKnown: false });
    await pass(5_000);
    expect(survey()).toBeNull();
    await home.change({ presenceKnown: true, isAway: true });
    await pass(5_000);
    expect(survey()).toBeNull();
  });

  it("asks once the player is known to be at the bar", async () => {
    settleVenueHomeAd(HOME);
    const home = land({ presenceKnown: false });
    await pass(5_000);
    await home.change({ presenceKnown: true });
    await pass(600);
    expect(survey()).toBeTruthy();
  });
});

describe("F3: a round that started behind the ad", () => {
  const afterAnAd = async () => {
    settleVenueHomeAd(HOME);
    await adUp();
    land();
    await pass(3 * 60_000);
    await adGone();
    await pass(1_000);
  };

  it("looks once more after an ad, and opens when nothing is on", async () => {
    await afterAnAd();
    expect([recheck.mock.calls.length, Boolean(survey())]).toEqual([1, true]);
  });

  it.each<[string, () => Promise<boolean>]>([
    ["a round is on", async () => false],
    ["the look failed", async () => Promise.reject(new Error("offline"))],
  ])("doesn't open when %s", async (_, answer) => {
    recheck.mockImplementation(answer);
    await afterAnAd();
    expect([survey(), localStorage.getItem(KEY)]).toEqual([null, null]);
  });
});

describe("F4: something that arrives while Venue Home is up", () => {
  it.each(["message=abc", "panel=prizes"])("?%s holds it back, even after it leaves the URL", async (search) => {
    settleVenueHomeAd(HOME);
    await adUp();
    const home = land();
    await pass(1_000);
    nav.search = search;
    await home.change();
    nav.search = "";
    await home.change();
    await adGone();
    await pass(1_000);
    expect(survey()).toBeNull();
  });
});

describe("F5: an ad that turns up while the pop up is being fetched", () => {
  it("waits for that ad too, and keeps nothing until it opens", async () => {
    let answer = (_: boolean) => {};
    push.holds.mockImplementationOnce(() => new Promise<boolean>((resolve) => { answer = resolve; }));
    settleVenueHomeAd(HOME);
    land();
    await pass(600);
    await adUp();
    await act(async () => answer(false));
    await pass(10_000);
    expect([survey(), localStorage.getItem(KEY)]).toEqual([null, null]);
    await adGone();
    await pass(1_000);
    expect([Boolean(survey()), recheck.mock.calls.length]).toEqual([true, 1]);
  });
});

describe("F6: something of Venue Home's own in front", () => {
  it("doesn't open once Venue Home is busy", async () => {
    settleVenueHomeAd(HOME);
    const home = land();
    await home.change({ busy: true });
    await pass(1_000);
    expect(survey()).toBeNull();
  });
});

describe("what Venue Home passes in", () => {
  const source = readFileSync(join(process.cwd(), "components/venue/VenueHubClient.tsx"), "utf8");
  const mount = source.slice(source.indexOf("<PlayerSurveyInviteGate"), source.indexOf("</Suspense>", source.indexOf("<PlayerSurveyInviteGate")));

  it("a failed location check counts as away, and an unfinished one as unknown (F1)", () => {
    expect(mount).toContain("isAway={isAway || venuePresence.lastFailure !== null}");
    expect(mount).toContain("presenceKnown={venuePresence.isPresenceKnown}");
  });

  it("the fresh look never starts a match (F3)", () => {
    expect(mount).toContain("recheckRounds={recheckSnatchphrase}");
    expect(source).toContain("/api/snatchphrase/state?venueId=${encodeURIComponent(venue.id)}&peek=1");
  });

  it("a prize that is opening is busy (F6)", () => {
    expect(mount).toContain("pendingChallengeRedeemId !== null");
  });
});
