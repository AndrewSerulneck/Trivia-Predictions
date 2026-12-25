import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// docs/tv-channels-plan.md C6: switching between groups' games is one shared feature. A new team game adds its channel to
// TV_GROUP_GAME_VIEWS and its list to getVenueScreenState; the menu and the arrows never learn its name.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));

import { isTvGroupGameView, NO_GROUP_GAMES, parseTvGameId, TV_GROUP_GAME_VIEWS } from "@/lib/tvGroupGames";
import { TV_VIEWS } from "@/lib/tvView";
import { selectVenueScreenState, type VenueScreenSelectionInput } from "@/lib/venueScreen";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { parseVenueScreenDebugMode } from "@/lib/venueScreenTiming";

const input = {
  venue: { id: "v", name: "Pub", displayName: null, screenBrandImageUrl: null, screenBrandPrimary: null, screenBrandSecondary: null },
  liveTrivia: { isGameActive: false, nextSchedule: null } as unknown as VenueScreenSelectionInput["liveTrivia"],
  categoryBlitz: { session: null, round: null, leaderboard: null, nextRoundStartsAt: null },
  groupGames: Object.fromEntries(TV_GROUP_GAME_VIEWS.map((view) => [view, NO_GROUP_GAMES])) as VenueScreenSelectionInput["groupGames"],
  updatedAt: 0,
} satisfies VenueScreenSelectionInput;

describe("group games on the TV", () => {
  it("each is a channel with a list, and no other channel has one", () => {
    for (const view of TV_GROUP_GAME_VIEWS) expect(TV_VIEWS).toContain(view);
    for (const view of TV_VIEWS) {
      const state = selectVenueScreenState({ ...input, view });
      expect("groupGames" in state, view).toBe(isTvGroupGameView(view));
    }
    expect(selectVenueScreenState(input)).not.toHaveProperty("groupGames");
    // The server fills every entry: each one's key is in getVenueScreenState's `groupGames`.
    const server = /groupGames: \{([^}]*)\}/.exec(readFileSync("lib/venueScreen.ts", "utf8"))?.[1] ?? "";
    for (const view of TV_GROUP_GAME_VIEWS) expect(server).toContain(`"${view}":`);
  });

  it("the remote's code never names one", () => {
    for (const file of [
      "components/venue-screen/useTvMenu.ts",
      "components/venue-screen/useTvScreenPreload.ts",
      "components/venue-screen/TvGameList.tsx",
      "components/venue-screen/TvGameBar.tsx",
      "components/venue-screen/TvMenuParts.tsx",
    ]) {
      const source = readFileSync(file, "utf8");
      for (const view of TV_GROUP_GAME_VIEWS) expect(source, file).not.toContain(view);
      expect(source, file).not.toMatch(/crowdSourced|Crowd Sourced/);
    }
  });

  it("a pick is a game's id, or nothing", () => {
    const id = "0a1b2c3d-0000-4000-8000-00000000abcd";
    expect(parseTvGameId(id)).toBe(id);
    expect(parseTvGameId(` ${id.toUpperCase()} `)).toBe(id);
    for (const bad of [null, undefined, "", "debug", `${id}0`, `${id}' or 1=1`, "../x"]) expect(parseTvGameId(bad)).toBeNull();
    expect(readFileSync("app/api/venue-screen/state/route.ts", "utf8")).toContain('parseTvGameId(url.searchParams.get("game"))');
  });

  it("`?mode=crowd-sourced-games` is two games and a lobby, the first on screen", () => {
    expect(parseVenueScreenDebugMode("crowd-sourced-games")).toBe("crowd-sourced-games");
    const state = applyVenueScreenDebugMode(selectVenueScreenState(input), "crowd-sourced-games", 0);
    expect(state.groupGames?.games.map((g) => g.status)).toEqual(["playing", "playing", "lobby"]);
    expect(state.mode === "crowd-sourced" && state.crowdSourced.kind === "game" && state.crowdSourced.gameId).toBe(state.groupGames?.shownId);
  });
});
