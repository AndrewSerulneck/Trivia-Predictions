// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setPopupPending, setPopupVisible } from "@/components/ui/popupBlocking";
import { playerSurveyInvite } from "@/lib/crowdSourced/flags";
import {
  type InviteInput, SURVEY_INVITE, inviteSource, isInviteDue, mayInvite, recordInvite, waitForVenueHomeAd,
} from "@/lib/crowdSourced/survey/invite";
import { resetVenueHomeAd, settleVenueHomeAd, venueHomeAdPhase } from "@/lib/venueHomeAdGate";

// Who is asked for 10 survey answers on Venue Home, and when (docs/player-survey-invite-plan.md Phase 1).
const player = vi.hoisted(() => ({ account: null as string | null, user: null as string | null }));
vi.mock("@/lib/storage", () => ({ getAccountId: () => player.account, getUserId: () => player.user }));

const NOW = 1_800_000_000_000;
const HOUR = 3_600_000;
const HOME = "/venue/venue-a";

beforeEach(() => {
  localStorage.clear();
  player.account = "acct-1";
  player.user = "user-1";
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetVenueHomeAd();
  setPopupVisible(false);
  setPopupPending(false);
});

describe("the switch", () => {
  it.each([
    ["web", "web"], ["all", "all"], [" Web ", "web"], ["off", "off"], ["true", "off"], ["1", "off"], ["", "off"], [undefined, "off"],
  ])("%s is %s", (value, expected) => {
    vi.stubEnv("CROWD_SURVEY_ENABLED", "true");
    vi.stubEnv("PLAYER_SURVEY_INVITE", value);
    expect(playerSurveyInvite()).toBe(expected);
  });

  it("is off while the survey itself is off", () => {
    vi.stubEnv("CROWD_SURVEY_ENABLED", "");
    vi.stubEnv("PLAYER_SURVEY_INVITE", "all");
    expect(playerSurveyInvite()).toBe("off");
  });
});

describe("when a player is due", () => {
  it("the first time, and never signed out", () => {
    expect(isInviteDue(NOW)).toBe(true);
    player.account = null;
    expect(isInviteDue(NOW)).toBe(true);
    player.user = null;
    expect(isInviteDue(NOW)).toBe(false);
    expect(recordInvite("shown", NOW)).toBe(false);
    expect(localStorage).toHaveLength(0);
  });

  it.each([["shown", 18 * HOUR], ["finished", 18 * HOUR], ["not-now", 7 * 24 * HOUR], ["none-left", 30 * 24 * HOUR]] as const)(
    "%s keeps it away for exactly its time", (outcome, away) => {
      expect(recordInvite(outcome, NOW)).toBe(true);
      expect(isInviteDue(NOW)).toBe(false);
      expect(isInviteDue(NOW + away - 1)).toBe(false);
      expect(isInviteDue(NOW + away)).toBe(true);
    },
  );

  it("each player on a phone has their own record, kept by account at every bar", () => {
    recordInvite("not-now", NOW);
    player.user = "user-1-at-another-bar";
    expect(isInviteDue(NOW)).toBe(false);
    player.account = "acct-2";
    expect(isInviteDue(NOW)).toBe(true);
    expect(Object.keys(localStorage)).toEqual(["tp_survey_invite:acct-1"]);
  });

  it("doesn't ask when the phone can't remember", () => {
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(isInviteDue(NOW)).toBe(false);
    get.mockRestore();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(recordInvite("shown", NOW)).toBe(false);
  });

  it.each(["not json", "null", "{}", '{"nextAt":"soon"}'])("a broken record (%s) is replaced, not obeyed", (raw) => {
    localStorage.setItem("tp_survey_invite:acct-1", raw);
    expect(isInviteDue(NOW)).toBe(true);
  });
});

describe("who may be asked", () => {
  const quiet = { live: false, label: "Next Game: TBD", nextStartAtMs: null, failureReason: "missing_next_start" };
  const input = (change: Partial<InviteInput> = {}): InviteInput => ({
    invite: "web", isApp: false, ready: true, isAway: false, due: true, liveTrivia: quiet, roundInPlay: false,
    landingSearch: "", pushWelcomeHolds: false, nowMs: NOW, ...change,
  });
  const startingIn = (ms: number) => input({ liveTrivia: { live: false, label: "Fri 7pm", nextStartAtMs: NOW + ms, failureReason: null } });

  it("a player at the bar with nothing about to start", () => {
    expect(mayInvite(input())).toBe(true);
    expect(mayInvite(input({ landingSearch: "?utm_source=qr" }))).toBe(true);
  });

  it.each<[string, Partial<InviteInput>]>([
    ["switched off", { invite: "off" }],
    ["in the app while it is the website only", { isApp: true }],
    ["Venue Home hasn't settled", { ready: false }],
    ["away from the bar", { isAway: true }],
    ["asked too recently", { due: false }],
    ["Live Trivia is live", { liveTrivia: { live: true, label: "Live Now", nextStartAtMs: null, failureReason: null } }],
    ["Live Trivia hasn't answered yet", { liveTrivia: { live: false, label: "", nextStartAtMs: null, failureReason: null } }],
    ["Live Trivia couldn't be read", { liveTrivia: { live: false, label: "Status unavailable", nextStartAtMs: null, failureReason: "network" } }],
    ["a round is in play", { roundInPlay: true }],
    ["here for a partner's message", { landingSearch: "?message=abc" }],
    ["here from a push", { landingSearch: "?panel=prizes" }],
    ["here on the way to a game", { landingSearch: "?x=1&cs=venue-a" }],
    ["the push welcome has this visit", { pushWelcomeHolds: true }],
  ])("not when %s", (_, change) => {
    expect(mayInvite(input(change))).toBe(false);
  });

  it("in the app only once the switch is `all`, and never when it's off", () => {
    expect(mayInvite(input({ invite: "all", isApp: true }))).toBe(true);
    expect(mayInvite(input({ invite: "all" }))).toBe(true);
    expect(mayInvite(input({ invite: "off", isApp: true }))).toBe(false);
  });

  it("not within 10 minutes of Live Trivia, or once its start has passed", () => {
    expect(mayInvite(startingIn(10 * 60_000 + 1))).toBe(true);
    expect(mayInvite(startingIn(10 * 60_000))).toBe(false);
    expect(mayInvite(startingIn(-1))).toBe(false);
  });

  it("the tag says website or app, and nothing about the player", () => {
    expect([inviteSource(false), inviteSource(true)]).toEqual(["player-web", "player-app"]);
  });
});

describe("waiting for the ad", () => {
  const start = () => {
    vi.useFakeTimers();
    const ready = vi.fn();
    return { ready, stop: waitForVenueHomeAd(HOME, ready) };
  };

  it("no ad: 600 ms after Venue Home settles, however soon that was known", () => {
    settleVenueHomeAd(HOME);
    const { ready } = start();
    vi.advanceTimersByTime(599);
    expect(ready).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(ready).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it("no ad, known only later: at once", () => {
    const { ready } = start();
    vi.advanceTimersByTime(3_000);
    expect(ready).not.toHaveBeenCalled();
    settleVenueHomeAd(HOME);
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it("an ad holds it for as long as it is up, then it comes at once", () => {
    const { ready } = start();
    setPopupPending(true);
    setPopupVisible(true);
    settleVenueHomeAd(HOME);
    vi.advanceTimersByTime(20 * 60_000);
    expect(ready).not.toHaveBeenCalled();
    setPopupVisible(false);
    setPopupPending(false);
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it("an ad on its way holds it too (the scroll ad)", () => {
    settleVenueHomeAd(HOME);
    const { ready } = start();
    setPopupPending(true);
    vi.advanceTimersByTime(700);
    expect([venueHomeAdPhase(HOME), ready.mock.calls.length]).toEqual(["waiting", 0]);
    setPopupPending(false);
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it("gives up on this landing after 8 s of not knowing", () => {
    const { ready } = start();
    vi.advanceTimersByTime(8_000);
    settleVenueHomeAd(HOME);
    vi.advanceTimersByTime(60_000);
    expect(ready).not.toHaveBeenCalled();
    expect(SURVEY_INVITE.adWaitMs).toBe(8_000);
  });

  it("says whether an ad was up first", () => {
    settleVenueHomeAd(HOME);
    const plain = start();
    vi.advanceTimersByTime(600);
    expect(plain.ready.mock.calls).toEqual([[false]]);

    setPopupVisible(true);
    const behind = vi.fn();
    waitForVenueHomeAd(HOME, behind);
    setPopupVisible(false);
    expect(behind.mock.calls).toEqual([[true]]);
  });

  it("stops when the player leaves", () => {
    const { ready, stop } = start();
    stop();
    settleVenueHomeAd(HOME);
    vi.advanceTimersByTime(60_000);
    expect(ready).not.toHaveBeenCalled();
  });

  it("never reads another landing's result", () => {
    settleVenueHomeAd("/venue/venue-b");
    expect(venueHomeAdPhase(HOME)).toBe("waiting");
    settleVenueHomeAd(HOME);
    expect(venueHomeAdPhase(HOME)).toBe("clear");
    resetVenueHomeAd();
    expect(venueHomeAdPhase(HOME)).toBe("waiting");
  });
});
