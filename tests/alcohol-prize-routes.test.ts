import { beforeEach, describe, expect, it, vi } from "vitest";

// docs/instagram-growth-plan.md L1: when the server won't save an alcoholic prize, whoever is saving it reads the reason
// (400 with the sentence itself), from the Partner Dashboard and from both admin ways in.

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createReward: vi.fn(),
  createChallengeCampaign: vi.fn(),
  updateChallengeCampaign: vi.fn(),
}));

vi.mock("@/lib/requireOwnerAuth", () => ({ requireOwnerAuth: async () => ({ ownerId: "owner-1", venueIds: ["venue-1"] }) }));
vi.mock("@/lib/adminAuth", () => ({ requireAdminAuth: async () => ({ ok: true }) }));
vi.mock("@/lib/ads", () => ({ recordAdClick: vi.fn(), recordAdImpression: vi.fn() }));
vi.mock("@/lib/rewards", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rewards")>()),
  createReward: mocks.createReward,
}));
vi.mock("@/lib/challengeCampaigns", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/challengeCampaigns")>()),
  createChallengeCampaign: mocks.createChallengeCampaign,
  updateChallengeCampaign: mocks.updateChallengeCampaign,
}));

import { PATCH, POST as ADMIN_POST } from "@/app/api/admin/route";
import { POST as OWNER_POST } from "@/app/api/owner/rewards/route";
import { AlcoholPrizeError } from "@/lib/alcoholRules";

const SENTENCE = "Alcohol can't be a prize in New Jersey. State law doesn't allow it.";

const request = (path: string, method: string, body: Record<string, unknown>) =>
  new Request(`http://localhost${path}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const expectRefused = async (response: Response) => {
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ ok: false, error: SENTENCE });
};

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset().mockRejectedValue(new AlcoholPrizeError(SENTENCE));
});

describe("a refused alcoholic prize says why", () => {
  it("Partner Dashboard", async () => {
    await expectRefused(await OWNER_POST(request("/api/owner/rewards", "POST", { venueId: "venue-1", definitionId: "live_trivia_challenge" })));
    expect(mocks.createReward).toHaveBeenCalledTimes(1);
  });

  it("admin prize wizard", async () => {
    await expectRefused(await ADMIN_POST(request("/api/admin", "POST", { resource: "rewards", venueId: "venue-1" })));
    expect(mocks.createReward).toHaveBeenCalledTimes(1);
  });

  it("admin's older create and edit forms", async () => {
    await expectRefused(await ADMIN_POST(request("/api/admin", "POST", { resource: "challenge-campaigns", name: "Free beer" })));
    await expectRefused(await PATCH(request("/api/admin", "PATCH", { resource: "challenge-campaigns", id: "camp-1", name: "Free beer" })));
    expect(mocks.createChallengeCampaign).toHaveBeenCalledTimes(1);
    expect(mocks.updateChallengeCampaign).toHaveBeenCalledTimes(1);
  });

  it("any other failure stays a server error", async () => {
    mocks.createChallengeCampaign.mockRejectedValue(new Error("boom"));
    expect((await ADMIN_POST(request("/api/admin", "POST", { resource: "challenge-campaigns", name: "Race" }))).status).toBe(500);
  });
});
