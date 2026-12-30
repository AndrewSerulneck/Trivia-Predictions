import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SELFIE_LOOK_IDS } from "@/lib/socialShare/selfieFilters";

// Which venues may have the funny selfie filters (docs/funny-selfie-filters-plan.md F4, Q2): asked once per share sheet.

const mocks = vi.hoisted(() => ({ readVenueState: vi.fn(async (_venueId: string): Promise<string | null | undefined> => "NY") }));
vi.mock("@/lib/alcoholPrizeGuard", () => ({ readVenueState: mocks.readVenueState }));

const { GET } = await import("@/app/api/funny-selfies/route");
const ask = async (venueId = "a-bar") => {
  const response = await GET(new Request(`http://localhost/api/funny-selfies?venueId=${venueId}`));
  return [((await response.json()) as { allowed: boolean }).allowed, response.headers.get("cache-control")];
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_FUNNY_SELFIES", "all");
  mocks.readVenueState.mockReset().mockResolvedValue("NY");
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/funny-selfies", () => {
  it.each([
    ["NY", true],
    ["nj ", true],
    ["IL", false],
    ["il", false],
    ["Illinois", false],
    ["", false],
    [null, false],
  ])("state %s: %s", async (state, allowed) => {
    mocks.readVenueState.mockResolvedValue(state);
    expect(await ask()).toEqual([allowed, "public, s-maxage=600"]);
  });

  it("a state that can't be read is a no, and isn't remembered", async () => {
    mocks.readVenueState.mockResolvedValue(undefined);
    expect(await ask()).toEqual([false, "no-store"]);
  });

  it.each([
    ["off", "venue-hightop-test"],
    ["own", "a-bar"],
    ["all", ""],
  ])("switch %s, venue “%s”: no, without a read", async (setting, venueId) => {
    vi.stubEnv("NEXT_PUBLIC_FUNNY_SELFIES", setting);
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
