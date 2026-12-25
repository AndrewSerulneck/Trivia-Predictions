// @vitest-environment jsdom
// docs/tv-channels-plan.md Phase 6: the "Which game?" list and the pick this TV keeps. The display is driven with the
// remote's keys against a stand-in for the state API that treats `game=` as the server does (Phase 5): it honours a game
// it knows, follows a rematch, and lets a pick go.
import { createElement, type ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followTvMenuList, openTvMenuList, TV_MENU_IDLE_MS } from "@/components/venue-screen/useTvMenu";
import { VenueScreenClient } from "@/components/venue-screen/VenueScreenClient";
import { readTvGroupGame, rememberTvGroupGame, TV_GROUP_GAME_STORAGE_KEY, TV_VIEW_STORAGE_KEY } from "@/lib/tvApp";
import type { TvGroupGame, TvGroupGames } from "@/lib/tvGroupGames";
import { TV_PRELOAD_FRESH_MS, TV_PRELOAD_REST_MS } from "@/lib/tvScreenPreload";
import type { TvView } from "@/lib/tvView";
import type { VenueScreenState } from "@/lib/venueScreen";
import { applyVenueScreenCrowdSourcedMessage } from "@/lib/venueScreenCrowdSourced";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { tvMenuKeys } from "./helpers/tvMenuKeys";

vi.mock("@/components/venue-screen/CrowdSourcedTvScreen", async () => {
  const { createElement: h } = await import("react");
  return {
    default: ({ state }: { state: { crowdSourced: { gameId: string } } }) =>
      h("div", { "data-testid": "game-screen" }, state.crowdSourced.gameId),
  };
});
// A change a poll brings swaps after the old screen's exit, which needs a real frame loop; not what this file is about.
vi.mock("@/components/venue-screen/ScreenTransition", () => ({
  ScreenTransition: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("next/dynamic", async () => {
  const screenModule = await import("@/components/venue-screen/CrowdSourcedTvScreen");
  return { default: () => screenModule.default };
});

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
const C = "cccccccc-0000-4000-8000-000000000003";
const REMATCH = "dddddddd-0000-4000-8000-000000000004";

const idle: VenueScreenState = {
  ok: true,
  mode: "idle",
  venue: { id: "venue-1", name: "Hightop Pub" },
  liveTrivia: null,
  categoryBlitz: null,
  idle: { nextLiveTrivia: null, sponsorSlots: [], pickEm: null, allTimeLeaderboard: null, prizes: null },
  updatedAt: 0,
};
const round = applyVenueScreenDebugMode(idle, "crowd-sourced-games", 0);

const game = (id: string, players: string[], status: TvGroupGame["status"] = "playing"): TvGroupGame => ({
  id,
  teams: [{ name: "Regulars", players }, { name: "Walk-Ins", players: ["Mo"] }],
  status,
});

/** One group's game on screen, beside the list. */
const showing = (id: string, groupGames?: TvGroupGames): VenueScreenState => {
  if (round.mode !== "crowd-sourced" || round.crowdSourced.kind !== "game") throw new Error("no fixture");
  return {
    ...round,
    crowdSourced: { ...round.crowdSourced, gameId: id, channel: `tv-${id}` },
    ...(groupGames ? { groupGames } : {}),
  };
};

let games: TvGroupGame[] = [];
/** The server's answer for a pick, when a test wants another than "honour it if it is listed". */
let honour: (asked: string | null) => { shownId: string | null; pickedId: string | null };
let urls: URL[] = [];
let held: { url: URL; answer: () => void }[] | null = null;

const server = (url: URL): VenueScreenState => {
  if (url.searchParams.get("view") !== "crowd-sourced") return idle;
  const groupGames = { games, ...honour(url.searchParams.get("game")) };
  return groupGames.shownId ? showing(groupGames.shownId, groupGames) : { ...idle, groupGames };
};

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const press = async (key: string, init: KeyboardEventInit = {}) => {
  await act(async () => {
    fireEvent.keyDown(window, { key, ...init });
    await vi.advanceTimersByTimeAsync(0);
  });
};
const remote = async (button: "back" | "menu") => {
  await act(async () => {
    (window as unknown as { HightopTvRemote?: Record<string, () => boolean> }).HightopTvRemote?.[button]();
    await vi.advanceTimersByTimeAsync(0);
  });
};
const mount = async (initialState: VenueScreenState = idle) => {
  render(createElement(VenueScreenClient, { venueId: "venue-1", initialState, intro: false }));
  await advance(0);
};
/** From Auto: open the menu, rest on the channel's tile so its games arrive, and press the middle button. */
const openList = async () => {
  await press("Enter");
  for (const key of tvMenuKeys("auto", "crowd-sourced")) await press(key);
  await advance(TV_PRELOAD_REST_MS);
  await press("Enter");
};
/** The TV already on the channel, by a kept choice. */
const mountOnChannel = async (pick: string | null = null) => {
  window.localStorage.setItem(TV_VIEW_STORAGE_KEY, "crowd-sourced");
  if (pick) rememberTvGroupGame("venue-1", "crowd-sourced", pick);
  await mount();
};

const list = () => screen.queryByTestId("tv-game-list");
const menu = () => screen.queryByTestId("tv-menu");
const rows = () => Array.from(list()?.querySelectorAll("button") ?? []);
const focusedRow = () => rows().find((row) => row.dataset.focused === "true")?.textContent;
const checkedRow = () => rows().find((row) => row.getAttribute("aria-checked") === "true")?.textContent;
const onScreen = () => screen.queryAllByTestId("game-screen").map((el) => el.textContent);
const asked = () => urls.map((url) => `${url.searchParams.get("view")}:${url.searchParams.get("game") ?? "-"}`);
const kept = () => readTvGroupGame("venue-1", "crowd-sourced");
const layers = () => screen.getAllByTestId("tv-screen-layer").map((el) => el.dataset.phase);

beforeEach(() => {
  vi.useFakeTimers();
  urls = [];
  held = null;
  games = [game(A, ["Casey"]), game(B, ["Sam"]), game(C, ["Lee"], "lobby")];
  honour = (id) => {
    const known = games.some((g) => g.id === id);
    return { shownId: known ? id : (games[0]?.id ?? null), pickedId: known ? id : null };
  };
  window.localStorage.clear();
  window.history.replaceState(null, "", "/venue/venue-1/screen");
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    get: () => "Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 Silk/130.0 Safari/537.36 HightopChallengeTV/1.1.1",
  });
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (raw: string, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          const url = new URL(raw, "http://tv");
          urls.push(url);
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
          const answer = () => resolve(new Response(JSON.stringify(server(url)), { status: 200 }));
          if (held) held.push({ url, answer });
          else answer();
        }),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("opening the list", () => {
  it("the channel's tile lists its games, from the menu's own preload: no request more", async () => {
    await mount();
    await openList();
    expect(rows().map((row) => row.textContent)).toEqual([
      "RegularsCaseyvsWalk-InsMo",
      "RegularsSamvsWalk-InsMo",
      "RegularsLeevsWalk-InsMoWaiting for players",
    ]);
    expect(list()?.textContent).toContain("Which game?");
    // The game the channel would show has the focus. None of them is on this TV now, so none has the check.
    expect(focusedRow()).toContain("Casey");
    expect(checkedRow()).toBeUndefined();
    await advance(5_000);
    expect(asked()).toEqual(["crowd-sourced:-"]);
  });

  it("still opens from a preload too old to show", async () => {
    await mount();
    await press("Enter");
    for (const key of tvMenuKeys("auto", "crowd-sourced")) await press(key);
    await advance(TV_PRELOAD_REST_MS + TV_PRELOAD_FRESH_MS + 1_000);
    await press("Enter");
    expect(rows()).toHaveLength(3);
  });

  it("with the TV on the channel, it opens from the screen, the check and the focus on the game showing", async () => {
    await mountOnChannel(B);
    urls = [];
    await press("Enter");
    await press("Enter");
    expect(checkedRow()).toContain("Sam");
    expect(focusedRow()).toContain("Sam");
    expect(urls).toEqual([]);
  });

  it("one game: straight to the channel", async () => {
    games = games.slice(0, 1);
    await mount();
    await openList();
    expect(menu()).toBeNull();
    expect(onScreen()).toContain(A);
    expect(asked()).toEqual(["crowd-sourced:-"]);
  });

  it("no answer yet: straight to the channel, never a wait", async () => {
    held = [];
    await mount();
    await openList();
    expect(menu()).toBeNull();
    expect(window.localStorage.getItem(TV_VIEW_STORAGE_KEY)).toBe("crowd-sourced");
    expect(held).toHaveLength(1);
  });

  it("a held middle button opens the list and never picks from it", async () => {
    await mount();
    await openList();
    await press("Enter", { repeat: true });
    await press("Enter", { repeat: true });
    expect(list()).not.toBeNull();
    expect(kept()).toBeNull();
  });

  it("long names are cut, so one never hides the rest of the team", async () => {
    games = [game(A, ["BartholomewTheGreat", "Jess"]), game(B, ["Sam"])];
    await mount();
    await openList();
    expect(rows()[0].textContent).toContain("Bartholomew…, Jess");
  });
});

describe("moving and leaving", () => {
  it("Up and Down move and stop at the ends; Left and Right do nothing", async () => {
    await mount();
    await openList();
    await press("ArrowUp");
    expect(focusedRow()).toContain("Casey");
    await press("ArrowRight");
    await press("ArrowDown");
    expect(focusedRow()).toContain("Sam");
    await press("ArrowLeft");
    await press("ArrowDown");
    await press("ArrowDown");
    expect(focusedRow()).toContain("Lee");
  });

  it("Back returns to the tiles on the channel's tile, then closes; ☰ closes it all", async () => {
    await mount();
    await openList();
    await remote("back");
    expect(list()).toBeNull();
    expect(menu()?.querySelector('[data-focused="true"]')?.textContent).toBe("Crowd Sourced");
    await press("Enter");
    expect(list()).not.toBeNull();
    await remote("menu");
    expect(menu()).toBeNull();
    // Nothing was picked.
    expect(window.localStorage.getItem(TV_VIEW_STORAGE_KEY)).toBeNull();
  });

  it("closes by itself after 20 s without a press, even while polls bring it up to date", async () => {
    await mountOnChannel();
    await press("Enter");
    await press("Enter");
    await advance(TV_MENU_IDLE_MS - 1);
    expect(list()).not.toBeNull();
    await advance(1);
    expect(menu()).toBeNull();
  });
});

describe("the list while it is open", () => {
  const openOnSam = async () => {
    await mountOnChannel();
    await press("Enter");
    await press("Enter");
    await press("ArrowDown");
    expect(focusedRow()).toContain("Sam");
  };

  it("a game that ends loses its row; the focus stays on the same game", async () => {
    await openOnSam();
    games = games.slice(1);
    await advance(12_000);
    expect(rows()).toHaveLength(2);
    expect(focusedRow()).toContain("Sam");
    expect(checkedRow()).toContain("Sam");
  });

  it("one game left: the list closes on the channel", async () => {
    await openOnSam();
    games = games.slice(0, 1);
    await advance(12_000);
    expect(menu()).toBeNull();
    expect(onScreen()).toContain(A);
  });

  it("the game in focus ends: the focus goes to the row that took its place", () => {
    const at = (ids: string[]): TvGroupGames => ({ games: ids.map((id) => game(id, [])), shownId: A, pickedId: null });
    const open = openTvMenuList("crowd-sourced", { groupGames: at([A, B, C, REMATCH]), onScreenId: A });
    const onB = { ...open!, gameId: B };
    expect(followTvMenuList(onB, { groupGames: at([A, C, REMATCH]), onScreenId: A })?.gameId).toBe(C);
    expect(followTvMenuList(onB, { groupGames: at([C, REMATCH]), onScreenId: C })?.gameId).toBe(C);
    expect(followTvMenuList({ ...onB, gameId: REMATCH }, { groupGames: at([A, C]), onScreenId: A })?.gameId).toBe(C);
    expect(followTvMenuList(onB, { groupGames: at([B]), onScreenId: B })).toBeNull();
  });
});

describe("the pick", () => {
  it("from another channel: the TV goes to that group's game, keeps the pick and sends it with every poll", async () => {
    await mount();
    await openList();
    await press("ArrowDown");
    await press("Enter");
    expect(menu()).toBeNull();
    expect(asked()).toEqual(["crowd-sourced:-", `crowd-sourced:${B}`]);
    expect(onScreen()).toContain(B);
    expect(kept()).toBe(B);
    expect(window.localStorage.getItem(TV_VIEW_STORAGE_KEY)).toBe("crowd-sourced");
    await advance(30_000);
    expect(new Set(asked().slice(1))).toEqual(new Set([`crowd-sourced:${B}`]));
  });

  it("another group's game fades in over the one showing; the same game doesn't fade", async () => {
    await mountOnChannel();
    await advance(1_000);
    expect(onScreen()).toEqual([A]);
    // The game on screen, now picked: one request to say so, nothing moves on screen.
    urls = [];
    await press("Enter");
    await press("Enter");
    await press("Enter");
    expect(asked()).toEqual([`crowd-sourced:${A}`]);
    expect(layers()).toEqual(["still"]);
    expect(kept()).toBe(A);

    await press("Enter");
    await press("Enter");
    await press("ArrowDown");
    await press("Enter");
    expect(layers()).toEqual(["out", "in"]);
    expect(onScreen()).toEqual([A, B]);
    await advance(1_000);
    expect(onScreen()).toEqual([B]);
  });

  it("a reload keeps it; another venue, another channel or broken storage is no pick", async () => {
    await mountOnChannel(B);
    expect(asked()).toEqual([`crowd-sourced:${B}`]);
    expect(onScreen()).toContain(B);
    expect(readTvGroupGame("venue-2", "crowd-sourced")).toBeNull();
    expect(readTvGroupGame("venue-1", "auto")).toBeNull();
    for (const broken of ["{", "null", "7", '"x"', `{"venueId":"venue-1","view":"crowd-sourced"}`]) {
      window.localStorage.setItem(TV_GROUP_GAME_STORAGE_KEY, broken);
      expect(readTvGroupGame("venue-1", "crowd-sourced"), broken).toBeNull();
    }
  });

  it("choosing another channel forgets it", async () => {
    await mountOnChannel(B);
    await press("Enter");
    for (const key of tvMenuKeys("crowd-sourced", "leaderboard" satisfies TvView)) await press(key);
    await press("Enter");
    expect(asked().at(-1)).toBe("leaderboard:-");
    expect(window.localStorage.getItem(TV_GROUP_GAME_STORAGE_KEY)).toBeNull();
  });

  it("follows the server to the group's rematch without a request or a fade of its own", async () => {
    await mountOnChannel(B);
    games = [game(A, ["Casey"]), game(REMATCH, ["Sam"])];
    honour = (id) => (id === B || id === REMATCH ? { shownId: REMATCH, pickedId: REMATCH } : { shownId: A, pickedId: null });
    const before = urls.length;
    // The next poll brings the rematch.
    while (kept() === B) await advance(1_000);
    expect(asked().slice(before)).toEqual([`crowd-sourced:${B}`]);
    expect(kept()).toBe(REMATCH);
    expect(layers()).toEqual(["still"]);
    await advance(900);
    expect(urls).toHaveLength(before + 1);
    await advance(12_000);
    expect(asked().at(-1)).toBe(`crowd-sourced:${REMATCH}`);
  });

  it("lets go of a game that is over", async () => {
    await mountOnChannel(B);
    games = [game(A, ["Casey"])];
    await advance(12_000);
    expect(kept()).toBeNull();
    expect(asked().at(-1)).toBe("crowd-sourced:-");
    expect(onScreen()).toContain(A);
  });

  it("an answer asked for before the pick never undoes it", async () => {
    await mountOnChannel();
    held = [];
    while (held.length === 0) await advance(1_000);
    const old = held[0];
    expect(old.url.searchParams.get("game")).toBeNull();
    await press("Enter");
    await press("Enter");
    await press("ArrowDown");
    await press("Enter");
    await act(async () => {
      old.answer();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(kept()).toBe(B);
    expect(onScreen()).toEqual([A]);
    await act(async () => {
      held?.at(-1)?.answer();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(onScreen()).toContain(B);
  });

  it("a failed request says nothing about it", async () => {
    await mountOnChannel(B);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: false, error: "boom" }), { status: 500 })));
    await advance(12_000);
    expect(kept()).toBe(B);
  });

  it("a late message from the game it left is dropped", () => {
    const after = showing(B);
    const late = showing(A);
    if (late.mode !== "crowd-sourced" || late.crowdSourced.kind !== "game") throw new Error("no fixture");
    const message = { ...late.crowdSourced, view: { ...late.crowdSourced.view, version: 9_999 } };
    expect(applyVenueScreenCrowdSourcedMessage(after, message)).toBe(after);
  });
});
