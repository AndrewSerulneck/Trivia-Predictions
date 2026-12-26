import { beforeEach, describe, expect, it, vi } from "vitest";

// /api/cron/resolve-live-trivia-winners runs the game-winner sweep, then the weekly
// ranked-places sweep (docs/live-trivia-weekly-places-reward-plan.md Phase 2). Each
// is in its own try/catch so one throwing never stops the other. It also sends the "Live Trivia starts
// soon" phone pushes (docs/native-app-store-plan.md Phase 5.1), again in its own try/catch.

const resolveGameWinnerRewards = vi.hoisted(() => vi.fn());
const resolveRankedPlaceRewards = vi.hoisted(() => vi.fn());
const isCronAuthorized = vi.hoisted(() => vi.fn(() => true));
const sendLiveGameStartPushes = vi.hoisted(() => vi.fn());
const payNightPrizes = vi.hoisted(() => vi.fn());
const recordFinishedContests = vi.hoisted(() => vi.fn());
const sendPartnerAlertEmails = vi.hoisted(() => vi.fn());

vi.mock("@/lib/liveTriviaWinnerRewards", () => ({ resolveGameWinnerRewards }));
vi.mock("@/lib/liveTriviaRankedRewards", () => ({ resolveRankedPlaceRewards }));
vi.mock("@/lib/nightPrizeAwards", () => ({ payNightPrizes }));
vi.mock("@/lib/partnerAlerts/contestSweep", () => ({ recordFinishedContests }));
vi.mock("@/lib/partnerAlerts/alertEmails", () => ({ sendPartnerAlertEmails }));
vi.mock("@/lib/cronAuth", () => ({ isCronAuthorized }));
vi.mock("@/lib/push/gameReminders", () => ({ sendLiveGameStartPushes }));

import { GET, POST } from "@/app/api/cron/resolve-live-trivia-winners/route";

const gameReport = { occurrencesExamined: 2, campaignsExamined: 1, resolutions: [], belowMinimum: [], errors: [] };
const rankedReport = { campaignsExamined: 1, weeksDue: 1, weeksSettled: 1, settlements: [], errors: [] };
const pushReport = { skipped: "not-configured", upcoming: 0, claimed: 0, sent: 0, failed: 0, disabledDevices: 0 };
const contestReport = { games: 1, written: 1, corrected: 0, errors: [] };
const emailReport = { partners: 1, sent: 1, failed: 0 };
const request = () => new Request("https://example.test/api/cron/resolve-live-trivia-winners", { method: "POST" });

beforeEach(() => {
  isCronAuthorized.mockReturnValue(true);
  resolveGameWinnerRewards.mockResolvedValue(gameReport);
  resolveRankedPlaceRewards.mockResolvedValue(rankedReport);
  sendLiveGameStartPushes.mockResolvedValue(pushReport);
  payNightPrizes.mockReset().mockResolvedValue(null);
  recordFinishedContests.mockReset().mockResolvedValue(contestReport);
  sendPartnerAlertEmails.mockReset().mockResolvedValue(emailReport);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("resolve-live-trivia-winners cron", () => {
  it("rejects an unauthorized request without running either sweep", async () => {
    isCronAuthorized.mockReturnValue(false);
    const res = await POST(request());
    expect(res.status).toBe(401);
    expect(resolveGameWinnerRewards).not.toHaveBeenCalled();
    expect(resolveRankedPlaceRewards).not.toHaveBeenCalled();
    expect(sendLiveGameStartPushes).not.toHaveBeenCalled();
    expect(payNightPrizes).not.toHaveBeenCalled();
  });

  it("pays Crowd Sourced game nights at every bar, and says nothing of them while they are switched off", async () => {
    expect(await (await GET(request())).json()).not.toHaveProperty("nightPrizes");
    const paid = { nights: 1, awarded: 3, errors: [] };
    payNightPrizes.mockResolvedValue(paid);
    const body = await (await GET(request())).json();
    expect([body.ok, body.nightPrizes]).toEqual([true, paid]);
    expect(payNightPrizes.mock.calls[1][0]).toEqual({ now: new Date(resolveGameWinnerRewards.mock.lastCall?.[0]) });
  });

  it("a game-night sweep that fails stops nothing else, and is reported", async () => {
    payNightPrizes.mockRejectedValue(new Error("nights down"));
    const res = await POST(request());
    expect([res.status, await res.json()]).toEqual([
      500,
      { ok: false, ...gameReport, rankedPlaces: rankedReport, gameStartPushes: pushReport, contestAlerts: contestReport, alertEmails: emailReport, nightPrizes: { error: "nights down" } },
    ]);
  });

  it("runs both sweeps on the same clock, game winners first, and keeps the old top-level shape", async () => {
    const res = await GET(request());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, ...gameReport, rankedPlaces: rankedReport, gameStartPushes: pushReport, contestAlerts: contestReport, alertEmails: emailReport });
    const gameNow = resolveGameWinnerRewards.mock.calls[0][0];
    // The cron sweeps every venue: no scope argument (Phase R1 adds one only for a partner's change).
    expect(resolveGameWinnerRewards.mock.calls[0]).toEqual([gameNow]);
    expect(resolveRankedPlaceRewards).toHaveBeenCalledWith(gameNow);
    expect(sendLiveGameStartPushes).toHaveBeenCalledWith(gameNow);
    expect(resolveGameWinnerRewards.mock.invocationCallOrder[0]).toBeLessThan(
      resolveRankedPlaceRewards.mock.invocationCallOrder[0],
    );
  });

  it("writes the partners' contest alerts last, and says whether every prize was awarded", async () => {
    await GET(request());
    expect(recordFinishedContests).toHaveBeenLastCalledWith({ nowMs: resolveGameWinnerRewards.mock.lastCall?.[0], liveTriviaPrizesSettled: true });
    for (const earlier of [resolveRankedPlaceRewards, payNightPrizes, sendLiveGameStartPushes]) {
      expect(earlier.mock.invocationCallOrder.at(-1)).toBeLessThan(recordFinishedContests.mock.invocationCallOrder.at(-1) ?? 0);
    }
    resolveGameWinnerRewards.mockResolvedValueOnce({ ...gameReport, errors: [{ scope: "x", message: "award failed" }] });
    await GET(request());
    expect(recordFinishedContests.mock.lastCall?.[0]).toMatchObject({ liveTriviaPrizesSettled: false });
    resolveGameWinnerRewards.mockRejectedValueOnce(new Error("down"));
    await GET(request());
    expect(recordFinishedContests.mock.lastCall?.[0]).toMatchObject({ liveTriviaPrizesSettled: false });
  });

  it("a contest-alert failure is reported and changes nothing that was paid or sent", async () => {
    recordFinishedContests.mockRejectedValue(new Error("alerts down"));
    const res = await POST(request());
    expect([res.status, await res.json()]).toEqual([
      500, { ok: false, ...gameReport, rankedPlaces: rankedReport, gameStartPushes: pushReport, contestAlerts: { error: "alerts down" }, alertEmails: emailReport },
    ]);
  });

  it("emails the new alerts after everything else, even when the contest alerts failed", async () => {
    recordFinishedContests.mockRejectedValue(new Error("alerts down"));
    await POST(request());
    expect(sendPartnerAlertEmails).toHaveBeenCalledTimes(1);
    expect(recordFinishedContests.mock.invocationCallOrder[0]).toBeLessThan(sendPartnerAlertEmails.mock.invocationCallOrder[0]);
  });

  it("an email failure is reported and changes nothing else", async () => {
    sendPartnerAlertEmails.mockRejectedValue(new Error("claim down"));
    const res = await POST(request());
    expect([res.status, await res.json()]).toEqual([
      500, { ok: false, ...gameReport, rankedPlaces: rankedReport, gameStartPushes: pushReport, contestAlerts: contestReport, alertEmails: { error: "claim down" } },
    ]);
  });

  it("still runs the weekly sweep when the game-winner sweep throws", async () => {
    resolveGameWinnerRewards.mockRejectedValue(new Error("schedules down"));
    const res = await POST(request());
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toBe("schedules down");
    expect(body.rankedPlaces).toEqual(rankedReport);
  });

  it("still reports the game-winner sweep when the weekly sweep throws", async () => {
    resolveRankedPlaceRewards.mockRejectedValue(new Error("ranked read failed"));
    const res = await POST(request());
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({
      ok: false,
      ...gameReport,
      rankedPlaces: { error: "ranked read failed" },
      gameStartPushes: pushReport, contestAlerts: contestReport, alertEmails: emailReport,
    });
  });

  it("a failing game-start push never stops the prize sweeps, and is reported", async () => {
    sendLiveGameStartPushes.mockRejectedValue(new Error("fcm down"));
    const res = await POST(request());
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({ ok: false, ...gameReport, rankedPlaces: rankedReport, gameStartPushes: { error: "fcm down" }, contestAlerts: contestReport, alertEmails: emailReport });
    expect(resolveGameWinnerRewards).toHaveBeenCalled();
    expect(resolveRankedPlaceRewards).toHaveBeenCalled();
  });
});
