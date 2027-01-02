import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { advanceClock, api, closeWorld, openWorld, seatPlayers, startGame, uid, world } from "./helpers/crowdSourcedServer";

// The state route, the engine and the real SQL together: `&game=` on the Crowd Sourced channel (docs/tv-channels-plan.md
// Phase 5). Everything that isn't Crowd Sourced is off.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/crowdSourcedServer")).fakeAdmin }));
vi.mock("@/lib/venues", () => ({ getVenueById: vi.fn(async (id: string) => ({ id, name: "Hightop Pub" })) }));
vi.mock("@/lib/liveShowdownEngine", () => ({ getLiveShowdownState: vi.fn(async () => ({ isGameActive: false, nextSchedule: null })) }));
vi.mock("@/lib/categoryBlitz", () => ({ driveVenueCategoryBlitz: vi.fn(async () => null), getRoundResults: vi.fn(), peekCategoryBlitz: vi.fn(async () => null) }));
vi.mock("@/lib/venueScreenCarousel", async (original) => ({
  ...(await original<typeof import("@/lib/venueScreenCarousel")>()),
  getVenueScreenCarousel: vi.fn(async () => ({ pickEm: null, allTime: null, prizes: null, ticker: null })),
}));

import { GET } from "@/app/api/venue-screen/state/route";
import { venueScreenStateUrl } from "@/lib/tvScreenPreload";
import type { TvView } from "@/lib/tvView";
import type { VenueScreenState } from "@/lib/venueScreen";

const ask = async (view: TvView, game: string | null = null, venueId = "v1") => {
  const response = await GET(new Request(`http://test${venueScreenStateUrl({ venueId, debugMode: null, view, game })}`));
  const text = await response.text();
  const state = JSON.parse(text) as VenueScreenState;
  const shown = state.mode === "crowd-sourced" && state.crowdSourced.kind === "game" ? state.crowdSourced.gameId : state.mode;
  return { status: response.status, cache: response.headers.get("Cache-Control"), state, text, shown };
};

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
  vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "true");
  await openWorld();
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
});

it("shows the picked game on the Crowd Sourced channel only; anything that isn't a pick here is ignored", async () => {
  const empty = await ask("crowd-sourced");
  expect(empty).toMatchObject({ status: 200, shown: "idle", cache: "s-maxage=15, stale-while-revalidate=15" });
  expect(empty.state.groupGames).toEqual({ games: [], shownId: null, pickedId: null });

  const first = await seatPlayers([1], [2]);
  await startGame(first);
  await advanceClock(1_000);
  const second = await seatPlayers([3], [4]);
  await startGame(second);
  const hidden = await seatPlayers([5], [6]);
  await api.act(5, hidden.id, { type: "tv", show: false });

  const picked = await ask("crowd-sourced", second.id);
  expect(picked).toMatchObject({ status: 200, shown: second.id, cache: "no-store" });
  expect(picked.state.groupGames).toMatchObject({ shownId: second.id, pickedId: second.id });
  expect(picked.state.groupGames?.games.map((g) => g.id)).toEqual([first.id, second.id]);

  for (const other of [null, uid(777), "not-an-id", hidden.id]) {
    const read = await ask("crowd-sourced", other);
    expect([read.status, read.shown, read.state.groupGames?.pickedId], String(other)).toEqual([200, first.id, null]);
    expect(read.text).not.toMatch(/Player 5|Player 6/);
  }
  const auto = await ask("auto", second.id);
  expect(auto.shown).toBe(first.id);
  expect(auto.state).not.toHaveProperty("groupGames");
  expect(await ask("crowd-sourced", second.id, "v2")).toMatchObject({ shown: "idle" });
});

it("an answer asked for right after the schedule changed is never shared (docs/tv-live-game-polish-plan.md Phase 8)", async () => {
  const cacheOf = async (query: string) =>
    (await GET(new Request(`http://test/api/venue-screen/state?venueId=v1&view=auto${query}`))).headers.get("Cache-Control");
  expect(await cacheOf("")).toBe("s-maxage=15, stale-while-revalidate=15");
  expect(await cacheOf("&fresh=1")).toBe("no-store");
});

it("a failed read answers in plain words, never with the name of what failed, which the TV would show", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  world.rpcOverride = (name) => (name === "crowd_sourced_tv_pick" ? { data: null, error: { message: "boom" } } : null);
  const read = await ask("crowd-sourced");
  expect(read.status).toBe(500);
  expect(JSON.parse(read.text)).toEqual({ ok: false, error: "Unable to refresh venue screen. Keeping the last venue screen live." });
  // The real error is in the log.
  expect(logged.mock.calls.at(-1)?.[1]).toMatchObject({ message: "crowd_sourced_tv_pick" });
  logged.mockRestore();
});
