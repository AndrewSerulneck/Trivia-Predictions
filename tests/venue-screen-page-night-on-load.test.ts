// docs/crowd-sourced-pace-and-clarity-plan.md CR1.4: a TV first switched on while a Crowd Sourced game night runs late into
// Live Trivia has no marker (CR1.3) to say a night is on screen. Its page load checks once (D140's `nightOnScreen`), so
// the night is on its first paint; its polls then keep it from the screen it shows, as CR1.3 does. One read per load,
// never per poll.
import { afterEach, describe, expect, it, vi } from "vitest";
import VenueScreenPage from "@/app/venue/[venueId]/screen/page";
import { getVenueScreenState } from "@/lib/venueScreen";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import type { VenueScreenState } from "@/lib/venueScreen";

vi.mock("@/lib/venueScreen", () => ({ getVenueScreenState: vi.fn() }));
vi.mock("@/components/venue-screen/VenueScreenClient", () => ({ VenueScreenClient: () => null }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));

const idle: VenueScreenState = {
  ok: true,
  mode: "idle",
  venue: { id: "venue-1", name: "Hightop Pub" },
  liveTrivia: null,
  categoryBlitz: null,
  idle: { nextLiveTrivia: null, sponsorSlots: [], pickEm: null, allTimeLeaderboard: null, prizes: null },
  updatedAt: 0,
};

afterEach(() => {
  vi.mocked(getVenueScreenState).mockReset();
});

describe("the TV page's first render (CR1.4)", () => {
  it("asks once whether a game night is in play, on Auto, so a TV switched on late shows it", async () => {
    const night = applyVenueScreenDebugMode(idle, "crowd-sourced-night", 0);
    vi.mocked(getVenueScreenState).mockResolvedValue(night);
    const page = await VenueScreenPage({ params: Promise.resolve({ venueId: "venue-1" }) });
    expect(getVenueScreenState).toHaveBeenCalledTimes(1);
    expect(getVenueScreenState).toHaveBeenCalledWith("venue-1", undefined, "auto", true);
    expect((page.props as { initialState: VenueScreenState }).initialState).toBe(night);
  });
});
