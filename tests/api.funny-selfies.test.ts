import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SELFIE_LOOK_IDS } from "@/lib/socialShare/selfieFilters";

// Which venues may have the funny selfie filters (docs/funny-selfie-filters-plan.md F4, Q2): asked once per share sheet.

const mocks = vi.hoisted(() => ({
  off: [] as string[],
  readVenueState: vi.fn(async (_venueId: string): Promise<string | null | undefined> => "NY"),
}));
vi.mock("@/lib/alcoholPrizeGuard", () => ({ readVenueState: mocks.readVenueState }));
vi.mock("@/lib/faceFilters/faceLaw", async (original) => {
  const real = await original<typeof import("@/lib/faceFilters/faceLaw")>();
  return { FACE_LAW_STATES: mocks.off, isFaceTrackingFineIn: (state: string | null | undefined) => real.isFaceTrackingFineIn(state, mocks.off) };
});

const { GET } = await import("@/app/api/funny-selfies/route");
const ask = async (venueId = "a-bar") => {
  const response = await GET(new Request(`http://localhost/api/funny-selfies?venueId=${venueId}`));
  return [((await response.json()) as { allowed: boolean }).allowed, response.headers.get("cache-control")];
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_FUNNY_SELFIES", "all");
  mocks.off.length = 0;
  mocks.readVenueState.mockReset().mockResolvedValue("NY");
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/funny-selfies", () => {
  it("no state is off today (Andrew, 2026-12-30), Illinois included", async () => {
    const real = await vi.importActual<typeof import("@/lib/faceFilters/faceLaw")>("@/lib/faceFilters/faceLaw");
    expect(real.FACE_LAW_STATES).toEqual([]);
    for (const state of ["IL", "TX", "WA", "", null, undefined]) expect(real.isFaceTrackingFineIn(state)).toBe(true);
  });

  it("with no state off: yes, without a read", async () => {
    expect(await ask()).toEqual([true, "public, s-maxage=600"]);
    expect(mocks.readVenueState).not.toHaveBeenCalled();
  });

  it.each([
    ["NY", true],
    ["nj ", true],
    ["IL", false],
    ["il", false],
    ["Illinois", false],
    ["", false],
    [null, false],
  ])("with Illinois off, state %s: %s", async (state, allowed) => {
    mocks.off.push("IL");
    mocks.readVenueState.mockResolvedValue(state);
    expect(await ask()).toEqual([allowed, "public, s-maxage=600"]);
  });

  it("with a state off, one that can't be read is a no, and isn't remembered", async () => {
    mocks.off.push("IL");
    mocks.readVenueState.mockResolvedValue(undefined);
    expect(await ask()).toEqual([false, "no-store"]);
  });

  it.each([
    ["off", "venue-hightop-test"],
    ["own", "a-bar"],
    ["all", ""],
  ])("switch %s, venue “%s”: no, without a read", async (setting, venueId) => {
    vi.stubEnv("NEXT_PUBLIC_FUNNY_SELFIES", setting);
    mocks.off.push("IL");
    expect((await ask(venueId))[0]).toBe(false);
    expect(mocks.readVenueState).not.toHaveBeenCalled();
  });
});

it("the database takes every filter there is, and no other", () => {
  const folder = path.resolve(__dirname, "../supabase/migrations");
  const last = fs.readdirSync(folder).sort().filter((file) => fs.readFileSync(path.join(folder, file), "utf8").includes("story_share_events_selfie_filter_valid")).at(-1)!;
  const list = fs.readFileSync(path.join(folder, last), "utf8").match(/selfie_filter in \(([^)]*)\)/)![1];
  expect([...list.matchAll(/'([^']+)'/g)].map(([, id]) => id).sort()).toEqual([...SELFIE_LOOK_IDS].sort());
});

it("every filter has its round picture", () => {
  for (const look of SELFIE_LOOK_IDS) {
    expect(fs.statSync(path.resolve(__dirname, `../public/brand/web/selfie-${look}-v1.webp`)).size, look).toBeLessThan(12_000);
  }
});
