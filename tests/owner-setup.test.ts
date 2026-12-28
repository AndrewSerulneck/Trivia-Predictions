import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ownerSetupSteps, ownerWelcomePath, pendingSetupStep } from "@/lib/ownerSetup";
import { safeOwnerReturnPath } from "@/lib/ownerAuthCodes";

// The setup steps after a partner's first payment (docs/instagram-growth-plan.md Phase D3): which a venue has, which is
// still to do, and what it costs the dashboard to know.

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({ created: null as string | null, hidden: false as boolean | null, error: null as { message: string } | null }));
const mocks = vi.hoisted(() => ({ getVenueBrand: vi.fn(), listVenueRules: vi.fn(), from: vi.fn() }));

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      mocks.from(table);
      const builder = {
        select: () => builder,
        eq: () => builder,
        maybeSingle: async () => ({ data: { self_serve_created_at: state.created, hidden: state.hidden }, error: state.error }),
      };
      return builder;
    },
  },
}));
vi.mock("@/lib/venueBrandStore", () => ({ getVenueBrand: mocks.getVenueBrand }));
vi.mock("@/lib/social/autopostRules", () => ({ listVenueRules: mocks.listVenueRules }));

const { readOwnerSetupFacts } = await import("@/lib/ownerSetupFacts");

const NOW = new Date("2027-01-15T12:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60_000).toISOString();

beforeEach(() => {
  state.created = daysAgo(2);
  state.error = null;
  state.hidden = false;
  mocks.from.mockReset();
  mocks.getVenueBrand.mockReset().mockResolvedValue({ logo: null, photos: [], color: null });
  mocks.listVenueRules.mockReset().mockResolvedValue([]);
});
afterEach(() => vi.unstubAllEnvs());

describe("the steps", () => {
  it("has Instagram only where the venue can connect it", () => {
    expect(ownerSetupSteps(false)).toEqual(["game", "logo"]);
    expect(ownerSetupSteps(true)).toEqual(["game", "logo", "instagram"]);
  });

  it("names the first one still to do", () => {
    expect(pendingSetupStep(false, { logo: true, advertise: true })).toBe("game");
    expect(pendingSetupStep(true, { logo: false, advertise: false })).toBe("logo");
    expect(pendingSetupStep(true, { logo: true, advertise: false })).toBe("instagram");
    expect(pendingSetupStep(true, { logo: true, advertise: null })).toBeNull();
    expect(pendingSetupStep(true, { logo: true, advertise: true })).toBeNull();
  });

  it("links to a screen the sign-in page will return to", () => {
    const path = ownerWelcomePath("venue-the bar&co", "logo");
    expect(path).toBe("/owner/welcome?venueId=venue-the%20bar%26co&at=logo");
    expect(safeOwnerReturnPath(path)).toBe(path);
  });
});

describe("what the dashboard reads", () => {
  it("says what a new venue has done, without reading rules where Instagram isn't offered", async () => {
    expect(await readOwnerSetupFacts("venue-new", NOW)).toEqual({ logo: false, advertise: null });
    expect(mocks.listVenueRules).not.toHaveBeenCalled();
  });

  it("counts a logo, and posting turned on", async () => {
    vi.stubEnv("NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED", "1");
    mocks.getVenueBrand.mockResolvedValue({ logo: { path: "p", url: "u" }, photos: [], color: null });
    expect(await readOwnerSetupFacts("venue-pacific-street", NOW)).toEqual({ logo: true, advertise: false });
    mocks.listVenueRules.mockResolvedValue([{ id: "rule-1" }]);
    expect(await readOwnerSetupFacts("venue-pacific-street", NOW)).toEqual({ logo: true, advertise: true });
  });

  it.each([
    ["an admin-activated venue", null],
    ["a venue over 30 days old", daysAgo(31)],
  ])("reads one row and nothing else for %s", async (_name, created) => {
    state.created = created;
    expect(await readOwnerSetupFacts("venue-old", NOW)).toBeNull();
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith("venues");
    expect(mocks.getVenueBrand).not.toHaveBeenCalled();
    expect(mocks.listVenueRules).not.toHaveBeenCalled();
  });

  it.each([true, null])("says nothing to a bar that hasn't paid (hidden: %s)", async (hidden) => {
    state.hidden = hidden;
    expect(await readOwnerSetupFacts("venue-unpaid", NOW)).toBeNull();
    expect(mocks.getVenueBrand).not.toHaveBeenCalled();
  });

  it("throws on a failed read, so the route can drop the line", async () => {
    state.error = { message: "down" };
    await expect(readOwnerSetupFacts("venue-new", NOW)).rejects.toThrow("down");
  });
});
