import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ChallengeCampaign, ChallengeGameType } from "@/types";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));

const mocks = vi.hoisted(() => ({
  requireOwnerAuth: vi.fn(),
  listChallengeCampaigns: vi.fn(),
  createChallengeCampaign: vi.fn(),
  attachLeaderboardSnapshotsToCampaigns: vi.fn(),
  getChallengeCampaignOwnership: vi.fn(),
  deleteChallengeCampaign: vi.fn(),
  getChallengeCampaignRedemptionCounts: vi.fn(),
  getChallengeCampaignDefinitionId: vi.fn(),
  settleNightPrizeBeforeEnding: vi.fn(),
}));

vi.mock("@/lib/requireOwnerAuth", () => ({ requireOwnerAuth: mocks.requireOwnerAuth }));
vi.mock("@/lib/challengeCampaigns", () => ({
  listChallengeCampaigns: mocks.listChallengeCampaigns,
  createChallengeCampaign: mocks.createChallengeCampaign,
  attachLeaderboardSnapshotsToCampaigns: mocks.attachLeaderboardSnapshotsToCampaigns,
  getChallengeCampaignOwnership: mocks.getChallengeCampaignOwnership,
  deleteChallengeCampaign: mocks.deleteChallengeCampaign,
  getChallengeCampaignRedemptionCounts: mocks.getChallengeCampaignRedemptionCounts,
  getChallengeCampaignDefinitionId: mocks.getChallengeCampaignDefinitionId,
}));
// A game night's Prize on the real night SQL is tests/night-prize-awards.test.ts.
vi.mock("@/lib/nightPrizeCascade", () => ({ settleNightPrizeBeforeEnding: mocks.settleNightPrizeBeforeEnding }));

import { GET, POST } from "@/app/api/owner/competitions/route";
import { GET as GET_ONE, DELETE } from "@/app/api/owner/competitions/[id]/route";

const OWNER = { ownerId: "owner-1", venueIds: ["venue-1", "venue-2"] };

function makeCampaign(overrides: Partial<ChallengeCampaign> = {}): ChallengeCampaign {
  return {
    id: "camp-1",
    createdAt: "2026-07-30T00:00:00.000Z",
    name: "Pick'em Race",
    rules: "…",
    venueIds: ["venue-1"],
    scheduleType: "multi_day",
    activeDays: [],
    startDate: "2026-08-03",
    startTime: "18:00",
    endDate: "2026-08-09",
    endTime: "23:00",
    gameTypes: ["pickem"],
    challengeMode: "leaderboard",
    leaderboardDisplayLimit: 10,
    leaderboardTiebreaker: "first_to_score",
    pointMultiplier: 1,
    pointsRequiredToWin: 100,
    recurringType: "none",
    winCondition: "points_threshold",
    winnerQuota: 1,
    isActive: true,
    createdByOwnerId: "owner-1",
    ...overrides,
  };
}

const postRequest = (body: Record<string, unknown>) =>
  new Request("http://localhost/api/owner/competitions", { method: "POST", body: JSON.stringify(body) });

// Valid 5-hour window for a Prop Bingo Night at an owned venue.
const validCreateBody = {
  venueId: "venue-1",
  templateId: "prop_bingo_night",
  startDate: "2026-08-01",
  startTime: "18:00",
  endDate: "2026-08-01",
  endTime: "23:00",
  timezone: "America/New_York",
};

const paramsFor = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  mocks.requireOwnerAuth.mockReset();
  mocks.listChallengeCampaigns.mockReset();
  mocks.createChallengeCampaign.mockReset();
  mocks.attachLeaderboardSnapshotsToCampaigns.mockReset();
  mocks.getChallengeCampaignOwnership.mockReset();
  mocks.deleteChallengeCampaign.mockReset();
  mocks.getChallengeCampaignRedemptionCounts.mockReset();
  mocks.getChallengeCampaignDefinitionId.mockReset();
  mocks.settleNightPrizeBeforeEnding.mockReset();
  mocks.getChallengeCampaignDefinitionId.mockResolvedValue(null);

  mocks.deleteChallengeCampaign.mockResolvedValue({
    outcome: "archived",
    awarded: 0,
    unredeemed: 0,
    redeemed: 0,
    redeemedKept: 0,
  });
  mocks.getChallengeCampaignRedemptionCounts.mockResolvedValue({
    awarded: 0,
    unredeemed: 0,
    redeemed: 0,
  });
  mocks.requireOwnerAuth.mockResolvedValue(OWNER);
  mocks.listChallengeCampaigns.mockResolvedValue([]); // no active competitions by default
  mocks.createChallengeCampaign.mockResolvedValue(makeCampaign());
  mocks.attachLeaderboardSnapshotsToCampaigns.mockImplementation(
    async ({ campaigns }: { campaigns: unknown[] }) => campaigns,
  );
});

describe("POST /api/owner/competitions", () => {
  it("expands the template into a venue-scoped engine campaign", async () => {
    const res = await POST(postRequest(validCreateBody));
    expect(res.status).toBe(200);
    expect(mocks.createChallengeCampaign).toHaveBeenCalledOnce();

    const arg = mocks.createChallengeCampaign.mock.calls[0][0];
    // CRITICAL: venue_ids is exactly the one venue — never empty (empty = global).
    expect(arg.venueIds).toEqual(["venue-1"]);
    expect(arg.gameTypes).toEqual(["bingo"]); // prop_bingo_night template
    expect(arg.challengeMode).toBe("leaderboard");
    expect(arg.createdByOwnerId).toBe("owner-1");
    expect(arg.recurringType).toBe("none");
  });

  it("attaches a gift-certificate prize via the engine's prize fields", async () => {
    await POST(postRequest({ ...validCreateBody, prize: { type: "gift_certificate", amount: 25 } }));
    const arg = mocks.createChallengeCampaign.mock.calls[0][0];
    expect(arg.prizeType).toBe("gift_certificate");
    expect(arg.prizeGiftCertificateAmount).toBe(25);
  });

  it("folds a free-text prize into the rules (no engine prizeType)", async () => {
    await POST(
      postRequest({ ...validCreateBody, prize: { type: "description", description: "Round of drinks" } }),
    );
    const arg = mocks.createChallengeCampaign.mock.calls[0][0];
    expect(arg.prizeType).toBeNull();
    expect(arg.rules).toContain("Round of drinks");
  });

  it("rejects a venue the owner does not control with 403, never touching the engine", async () => {
    const res = await POST(postRequest({ ...validCreateBody, venueId: "venue-999" }));
    expect(res.status).toBe(403);
    expect(mocks.createChallengeCampaign).not.toHaveBeenCalled();
  });

  it("rejects an unknown template with 400", async () => {
    const res = await POST(postRequest({ ...validCreateBody, templateId: "not_a_template" }));
    expect(res.status).toBe(400);
    expect(mocks.createChallengeCampaign).not.toHaveBeenCalled();
  });

  it("rejects a too-short window with 400", async () => {
    const res = await POST(postRequest({ ...validCreateBody, endTime: "18:30" })); // 30 min
    expect(res.status).toBe(400);
    expect(mocks.createChallengeCampaign).not.toHaveBeenCalled();
  });

  it("rejects a too-long window (>31 days) with 400", async () => {
    const res = await POST(postRequest({ ...validCreateBody, endDate: "2026-09-15" }));
    expect(res.status).toBe(400);
    expect(mocks.createChallengeCampaign).not.toHaveBeenCalled();
  });

  it("409s when the venue is already at the competition cap", async () => {
    mocks.listChallengeCampaigns.mockResolvedValue([
      makeCampaign({ id: "a", gameTypes: ["pickem"] }),
      makeCampaign({ id: "b", gameTypes: ["fantasy"] }),
      makeCampaign({ id: "c", gameTypes: ["bingo"] }),
    ]);
    const res = await POST(postRequest(validCreateBody));
    expect(res.status).toBe(409);
    expect(mocks.createChallengeCampaign).not.toHaveBeenCalled();
  });

  it("409s a same-template same-window duplicate", async () => {
    // Existing Prop Bingo Night ([bingo]) at the exact same window.
    mocks.listChallengeCampaigns.mockResolvedValue([
      makeCampaign({
        id: "dup",
        gameTypes: ["bingo"],
        startDate: "2026-08-01",
        startTime: "18:00",
        endDate: "2026-08-01",
        endTime: "23:00",
      }),
    ]);
    const res = await POST(postRequest(validCreateBody));
    expect(res.status).toBe(409);
    expect(mocks.createChallengeCampaign).not.toHaveBeenCalled();
  });

  it("propagates the auth failure Response when unauthenticated", async () => {
    mocks.requireOwnerAuth.mockRejectedValue(
      new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
    );
    const res = await POST(postRequest(validCreateBody));
    expect(res.status).toBe(401);
    expect(mocks.createChallengeCampaign).not.toHaveBeenCalled();
  });
});

describe("GET /api/owner/competitions", () => {
  it("lists the owner's competitions for an owned venue (scoped by creator)", async () => {
    mocks.listChallengeCampaigns.mockResolvedValue([makeCampaign()]);
    const res = await GET(new Request("http://localhost/api/owner/competitions?venueId=venue-1"));
    const body = (await res.json()) as { ok: boolean; competitions: unknown[] };
    expect(res.status).toBe(200);
    expect(body.competitions).toHaveLength(1);
    // The engine list is scoped to THIS owner — admin campaigns never appear.
    expect(mocks.listChallengeCampaigns).toHaveBeenCalledWith(
      expect.objectContaining({ createdByOwnerId: "owner-1", venueId: "venue-1" }),
    );
  });

  it("returns 403 for a venue the owner does not control", async () => {
    const res = await GET(new Request("http://localhost/api/owner/competitions?venueId=venue-999"));
    expect(res.status).toBe(403);
    expect(mocks.listChallengeCampaigns).not.toHaveBeenCalled();
  });

  it("returns 400 when venueId is missing", async () => {
    const res = await GET(new Request("http://localhost/api/owner/competitions"));
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/owner/competitions/[id]", () => {
  it("archives by default, so a request with no mode can never destroy coupons", async () => {
    mocks.getChallengeCampaignOwnership.mockResolvedValue({
      id: "camp-1",
      createdByOwnerId: "owner-1",
      venueIds: ["venue-1"],
    });
    const res = await DELETE(
      new Request("http://localhost/api/owner/competitions/camp-1", { method: "DELETE" }),
      paramsFor("camp-1"),
    );
    expect(res.status).toBe(200);
    expect(mocks.deleteChallengeCampaign).toHaveBeenCalledWith("camp-1", { mode: "archive" });
  });

  it("hard-deletes only when ?mode=delete is asked for explicitly", async () => {
    mocks.getChallengeCampaignOwnership.mockResolvedValue({
      id: "camp-1",
      createdByOwnerId: "owner-1",
      venueIds: ["venue-1"],
    });
    mocks.deleteChallengeCampaign.mockResolvedValue({
      outcome: "deleted",
      awarded: 2,
      unredeemed: 1,
      redeemed: 1,
      redeemedKept: 1,
    });

    const res = await DELETE(
      new Request("http://localhost/api/owner/competitions/camp-1?mode=delete", {
        method: "DELETE",
      }),
      paramsFor("camp-1"),
    );

    expect(res.status).toBe(200);
    expect(mocks.deleteChallengeCampaign).toHaveBeenCalledWith("camp-1", { mode: "delete" });
    // The outcome is reported, not inferred from the requested mode.
    const body = (await res.json()) as { outcome: string; redeemedKept: number };
    expect(body.outcome).toBe("deleted");
    expect(body.redeemedKept).toBe(1);
  });

  it("treats an unrecognized mode as archive rather than guessing", async () => {
    mocks.getChallengeCampaignOwnership.mockResolvedValue({
      id: "camp-1",
      createdByOwnerId: "owner-1",
      venueIds: ["venue-1"],
    });
    await DELETE(
      new Request("http://localhost/api/owner/competitions/camp-1?mode=DELETE%20EVERYTHING", {
        method: "DELETE",
      }),
      paramsFor("camp-1"),
    );
    expect(mocks.deleteChallengeCampaign).toHaveBeenCalledWith("camp-1", { mode: "archive" });
  });

  it("enforces ownership before a hard delete, not just before an archive", async () => {
    // Delete must never be the looser path.
    mocks.getChallengeCampaignOwnership.mockResolvedValue({
      id: "camp-1",
      createdByOwnerId: "someone-else",
      venueIds: ["venue-1"],
    });
    const res = await DELETE(
      new Request("http://localhost/api/owner/competitions/camp-1?mode=delete", {
        method: "DELETE",
      }),
      paramsFor("camp-1"),
    );
    expect(res.status).toBe(403);
    expect(mocks.deleteChallengeCampaign).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown competition", async () => {
    mocks.getChallengeCampaignOwnership.mockResolvedValue(null);
    const res = await DELETE(
      new Request("http://localhost/api/owner/competitions/missing", { method: "DELETE" }),
      paramsFor("missing"),
    );
    expect(res.status).toBe(404);
    expect(mocks.deleteChallengeCampaign).not.toHaveBeenCalled();
  });

  it("returns 403 for an admin-created (or another owner's) competition", async () => {
    mocks.getChallengeCampaignOwnership.mockResolvedValue({
      id: "camp-1",
      createdByOwnerId: null, // admin-created
      venueIds: ["venue-1"],
    });
    const res = await DELETE(
      new Request("http://localhost/api/owner/competitions/camp-1", { method: "DELETE" }),
      paramsFor("camp-1"),
    );
    expect(res.status).toBe(403);
    expect(mocks.deleteChallengeCampaign).not.toHaveBeenCalled();
  });

  it("returns 403 when the competition's venue isn't one the owner controls", async () => {
    mocks.getChallengeCampaignOwnership.mockResolvedValue({
      id: "camp-1",
      createdByOwnerId: "owner-1",
      venueIds: ["venue-999"],
    });
    const res = await DELETE(
      new Request("http://localhost/api/owner/competitions/camp-1", { method: "DELETE" }),
      paramsFor("camp-1"),
    );
    expect(res.status).toBe(403);
    expect(mocks.deleteChallengeCampaign).not.toHaveBeenCalled();
  });

  describe("a Crowd Sourced game night's Prize (CR2.1, F25)", () => {
    const remove = () =>
      DELETE(new Request("http://localhost/api/owner/competitions/camp-1", { method: "DELETE" }), paramsFor("camp-1"));
    beforeEach(() => {
      mocks.getChallengeCampaignOwnership.mockResolvedValue({ id: "camp-1", createdByOwnerId: "owner-1", venueIds: ["venue-1"] });
      mocks.getChallengeCampaignDefinitionId.mockResolvedValue("crowd_sourced_challenge");
    });

    it("is settled first, then ended", async () => {
      mocks.settleNightPrizeBeforeEnding.mockResolvedValue(undefined);
      expect((await remove()).status).toBe(200);
      expect(mocks.settleNightPrizeBeforeEnding).toHaveBeenCalledWith("camp-1", ["venue-1"]);
      expect(mocks.settleNightPrizeBeforeEnding.mock.invocationCallOrder[0]).toBeLessThan(mocks.deleteChallengeCampaign.mock.invocationCallOrder[0]);
    });

    it("is refused, with the partner's words, while its night is played or what it owes can't be paid", async () => {
      const refusal = Object.assign(new Error("This game night has a prize and is being played. Try again when it's over."), { name: "ScheduleChangeSettlementError" });
      mocks.settleNightPrizeBeforeEnding.mockRejectedValue(refusal);
      const res = await remove();
      expect([res.status, await res.json()]).toEqual([409, { ok: false, error: refusal.message }]);
      expect(mocks.deleteChallengeCampaign).not.toHaveBeenCalled();
    });

    it("other Prizes are ended as before", async () => {
      mocks.getChallengeCampaignDefinitionId.mockResolvedValue("live_trivia_challenge");
      expect((await remove()).status).toBe(200);
      expect(mocks.settleNightPrizeBeforeEnding).not.toHaveBeenCalled();
    });
  });
});

describe("GET /api/owner/competitions/[id] — prize counts for the remove dialog", () => {
  it("returns the counts for a competition the owner created", async () => {
    mocks.getChallengeCampaignOwnership.mockResolvedValue({
      id: "camp-1",
      createdByOwnerId: "owner-1",
      venueIds: ["venue-1"],
    });
    mocks.getChallengeCampaignRedemptionCounts.mockResolvedValue({
      awarded: 3,
      unredeemed: 1,
      redeemed: 2,
    });

    const res = await GET_ONE(
      new Request("http://localhost/api/owner/competitions/camp-1"),
      paramsFor("camp-1"),
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as { counts: { awarded: number; unredeemed: number } };
    expect(body.counts).toEqual({ awarded: 3, unredeemed: 1, redeemed: 2 });
  });

  it("is gated by the same ownership boundary as the delete", async () => {
    // Otherwise it would leak another venue's prize activity.
    mocks.getChallengeCampaignOwnership.mockResolvedValue({
      id: "camp-1",
      createdByOwnerId: "owner-1",
      venueIds: ["venue-999"],
    });
    const res = await GET_ONE(
      new Request("http://localhost/api/owner/competitions/camp-1"),
      paramsFor("camp-1"),
    );
    expect(res.status).toBe(403);
    expect(mocks.getChallengeCampaignRedemptionCounts).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown competition", async () => {
    mocks.getChallengeCampaignOwnership.mockResolvedValue(null);
    const res = await GET_ONE(
      new Request("http://localhost/api/owner/competitions/missing"),
      paramsFor("missing"),
    );
    expect(res.status).toBe(404);
    expect(mocks.getChallengeCampaignRedemptionCounts).not.toHaveBeenCalled();
  });
});
