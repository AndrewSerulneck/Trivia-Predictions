// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CrowdSourcedApi } from "@/lib/crowdSourced/client";
import { createGame, reduce } from "@/lib/crowdSourced/engine";
import { HEARTBEAT_MS, type GamePayload, type LobbiesPayload } from "@/lib/crowdSourced/live";
import type { GameEvent, GameState, TeamId } from "@/lib/crowdSourced/types";
import { publicView, seatView } from "@/lib/crowdSourced/view";
import { makeBoard } from "./helpers/crowdSourcedSim";

// The lobby screens (docs/crowd-sourced-plan.md Phase 6), against a stand-in server that answers with views built by the
// real engine. createElement, not JSX (*.test.ts glob). Sizes at 289 px are checked in a browser: jsdom can't lay out.

const channel = vi.hoisted(() => ({
  message: null as ((m: { payload: unknown }) => void) | null,
  status: null as ((s: string) => void) | null,
  names: [] as string[],
  removed: 0,
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    realtime: { setAuth: async () => undefined, isDisconnecting: () => false },
    channel: (name: string) => {
      channel.names.push(name);
      const self = {
        on: (_: string, __: unknown, handler: (m: { payload: unknown }) => void) => {
          channel.message = handler;
          return self;
        },
        subscribe: (handler: (s: string) => void) => {
          channel.status = handler;
          return self;
        },
      };
      return self;
    },
    removeChannel: async () => {
      channel.removed += 1;
    },
  },
}));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));
const presence = vi.fn();
vi.mock("@/components/venue/VenuePresenceBoundary", () => ({
  useVenuePresence: () => ({ capturePresenceFailure: presence }),
}));
vi.mock("@/components/ui/HightopLoader", () => ({ HightopLoader: () => "loading" }));

const { CrowdSourcedScreens } = await import("@/components/crowd-sourced/CrowdSourcedScreens");

// ── A stand-in server: one game, run by the real engine ──────────────────────────────────────────────────────────────

const NOW = 1_000_000;
const NAMES: Record<string, string> = { me: "Casey", s2: "bigmike", s3: "tonyp", s4: "lala" };

const run = (state: GameState, ...events: GameEvent[]): GameState =>
  events.reduce((s, event) => reduce(s, event, NOW).state, state);

const join = (seatId: string, team: TeamId): GameEvent => ({ type: "join", seatId, team });

const lobbyOf = (...seats: [string, TeamId][]): GameState =>
  run(createGame({ seed: 1, nowMs: NOW }), ...seats.map(([id, team]) => join(id, team)));

const payload = (state: GameState, seatId = "me", showOnTv = true): GamePayload => ({
  ok: true,
  gameId: "g1",
  code: "KRVT",
  showOnTv,
  view: publicView(state),
  people: Object.fromEntries(state.seats.map((s) => [s.id, { name: NAMES[s.id] }])),
  serverNowMs: NOW,
  me: seatView(state, seatId, { turnKey: "", items: [] }),
  channels: { game: "crowd-sourced:game:abc", team: null },
  changed: true,
});

const open: LobbiesPayload["lobbies"] = [{ code: "KRVT", host: "bigmike", regulars: 2, walkIns: 1 }];

const ok = <T>(body: T) => ({ ok: true as const, body });
const refuse = (code: string, extra: object = {}) => ({ ok: false as const, status: 409, code, payload: { code }, ...extra });

const server = (state: GameState | null, mine = false) => {
  const world = { state, mine, tv: true };
  const current = () => payload(world.state as GameState, "me", world.tv);
  const api = {
    lobbies: vi.fn(async () =>
      ok<LobbiesPayload>({
        ok: true,
        lobbies: world.mine ? [] : open,
        mine: world.mine ? { gameId: "g1", code: "KRVT", phase: "lobby" } : null,
        serverNowMs: NOW,
      }),
    ),
    create: vi.fn(async (team: TeamId) => {
      world.state = lobbyOf(["me", team]);
      return ok(current());
    }),
    join: vi.fn(async (_code: string, team: TeamId) => {
      world.state = run(world.state ?? lobbyOf(["s2", "regulars"], ["s3", "walk_ins"]), join("me", team));
      return ok(current());
    }),
    view: vi.fn(async () => ok(current())),
    act: vi.fn(async (_id: string, action: { type: string; team?: TeamId; show?: boolean; name?: string }) => {
      const seatId = "me";
      if (action.type === "name_team") {
        if (action.name === "Rude") return refuse("blocked");
        world.state = run(world.state as GameState, { type: "name_team", seatId, name: action.name as string });
      }
      if (action.type === "tv") world.tv = action.show === true;
      if (action.type === "switch_team") world.state = run(world.state as GameState, { type: "switch_team", seatId, team: action.team as TeamId });
      if (action.type === "leave") {
        world.state = run(world.state as GameState, { type: "leave", seatId });
        // The real list stops naming a game once its seat is given up.
        world.mine = false;
      }
      if (action.type === "start") {
        const boards = Array.from({ length: 8 }, (_, i) => makeBoard(`b${i}`, [40, 25, 15, 8]));
        world.state = run(world.state as GameState, { type: "start", seatId, boards: boards.slice(0, 5), closingBoards: boards.slice(5) });
      }
      return ok(current());
    }),
    advance: vi.fn(async () => ok(current())),
  };
  return { world, api: api as typeof api & CrowdSourcedApi };
};

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await act(async () => { await Promise.resolve(); });
};

const show = async (api: CrowdSourcedApi, initialCode: string | null = null) => {
  const view = render(createElement(CrowdSourcedScreens, { api, initialCode }));
  await flush();
  return view;
};

const button = (name: string | RegExp): HTMLButtonElement => screen.getByRole("button", { name }) as HTMLButtonElement;
const tap = async (name: string | RegExp) => {
  fireEvent.click(button(name));
  await flush();
};
const heading = (): string => screen.getByRole("heading", { level: 1 }).textContent ?? "";
const side = (name: "Regulars" | "Walk-Ins") => button(new RegExp(`^${name}:`));

const setHidden = async (hidden: boolean) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: hidden ? "hidden" : "visible" });
  document.dispatchEvent(new Event("visibilitychange"));
  await flush();
};

const wait = async (ms: number) => {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  await flush();
};

const hear = async (state: GameState) => {
  const { view, people, serverNowMs } = payload(state);
  await act(async () => { channel.message?.({ payload: { view, people, serverNowMs } }); });
  await flush();
};

beforeEach(() => {
  Object.assign(channel, { message: null, status: null, names: [], removed: 0 });
  push.mockReset();
  presence.mockReset();
  window.history.replaceState(null, "", "/crowd-sourced");
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("getting in", () => {
  it("lists the open games here, and picking a side joins one", async () => {
    const { api } = server(null);
    await show(api);
    expect(button("Start a game")).toBeTruthy();
    expect(heading()).toBe("Open games here");
    await tap(/bigmike’s game/);
    expect(heading()).toBe("Pick your side");
    expect(side("Regulars").getAttribute("aria-label")).toBe("Regulars: 2 of 5. Join");
    expect(api.join).not.toHaveBeenCalled();
    await tap(/^Walk-Ins:/);
    expect(api.join).toHaveBeenCalledWith("KRVT", "walk_ins");
    expect(heading()).toBe("1 on 2");
    expect(side("Walk-Ins").getAttribute("aria-label")).toBe("Walk-Ins: tonyp, You. Your team");
    expect(side("Walk-Ins").disabled).toBe(true);
    expect(button("bigmike starts the game").disabled).toBe(true);
  });

  it("starts a new game on the side tapped; its QR is for friends, waits for a tap, and never shows the code", async () => {
    const { api } = server(null);
    await show(api);
    await tap("Start a game");
    expect(api.create).not.toHaveBeenCalled();
    await tap(/^Regulars:/);
    expect(api.create).toHaveBeenCalledWith("regulars");
    expect(heading()).toBe("1 on 0");
    // Alone in a new lobby is no reason to show it: a QR on your own phone reads as one for you to scan (D146).
    expect(screen.queryByTitle("QR code to join")).toBeNull();
    await tap("QR for friends");
    expect(screen.getByTitle("QR code to join")).toBeTruthy();
    expect(document.body.textContent).not.toContain("Scan to join");
    expect(document.body.innerHTML).not.toMatch(/KRVT|K R V T/);
    expect(button("Both teams need a player").disabled).toBe(true);
  });

  it("whoever opened the lobby can keep the game off the bar's TV (Phase 15); nobody else sees the switch", async () => {
    const { api } = server(null);
    await show(api);
    await tap("Start a game");
    await tap(/^Regulars:/);
    const tv = screen.getByRole("switch", { name: "Show on TV" });
    expect(tv.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(tv);
    await flush();
    expect(api.act).toHaveBeenCalledWith("g1", { type: "tv", show: false });
    expect(screen.getByRole("switch", { name: "Show on TV" }).getAttribute("aria-checked")).toBe("false");
    cleanup();

    const joiner = server(null);
    await show(joiner.api);
    await tap(/bigmike’s game/);
    await tap(/^Walk-Ins:/);
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("never asks for a code: games here are listed, and friends scan (D127)", async () => {
    const { api } = server(null);
    api.lobbies.mockResolvedValueOnce(ok<LobbiesPayload>({ ok: true, lobbies: [], mine: null, serverNowMs: NOW }));
    await show(api);
    expect(button("Start a game")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/code/i);
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("names who is on each side before a side is picked, read again the moment a game is opened (D133)", async () => {
    const { api } = server(null);
    await show(api);
    expect(api.lobbies).toHaveBeenCalledTimes(1);
    api.lobbies.mockResolvedValueOnce(ok<LobbiesPayload>({
      ok: true,
      lobbies: [{
        ...open[0],
        seats: [
          { name: "bigmike", team: "regulars", away: false },
          { name: "tonyp", team: "walk_ins", away: false },
          { name: "a_really_long_username_here", team: "regulars", away: true },
        ],
      }],
      mine: null,
      serverNowMs: NOW,
    }) as never);
    await tap(/bigmike’s game/);
    expect(api.lobbies).toHaveBeenCalledTimes(2);
    expect(heading()).toBe("Pick your side");
    expect(side("Regulars").getAttribute("aria-label")).toBe("Regulars: bigmike, a_really_long_username_here, away. Join");
    expect(side("Walk-Ins").getAttribute("aria-label")).toBe("Walk-Ins: tonyp. Join");
    expect(api.join).not.toHaveBeenCalled();
  });

  it("the QR can be shown and hidden once a friend is in", async () => {
    const { api } = server(lobbyOf(["s2", "regulars"], ["me", "walk_ins"]), true);
    await show(api);
    expect(screen.queryByTitle("QR code to join")).toBeNull();
    await tap("QR for friends");
    expect(screen.getByTitle("QR code to join")).toBeTruthy();
    await tap("Hide QR");
    expect(screen.queryByTitle("QR code to join")).toBeNull();
  });

  it("says so when a link's game isn't there", async () => {
    const { api } = server(null);
    api.join.mockResolvedValueOnce(refuse("no_game") as never);
    await show(api, "bbbb");
    expect(heading()).toBe("Pick your side");
    await tap(/^Walk-Ins:/);
    expect(screen.getByRole("status").textContent).toBe("Game not found.");
  });

  it("a scanned link goes to picking a side, and is used only once", async () => {
    window.history.replaceState(null, "", "/crowd-sourced?code=krvt");
    const { api } = server(null);
    await show(api, "krvt");
    expect(heading()).toBe("Pick your side");
    expect(window.location.search).toBe("");
  });

  it("a refresh goes straight back to the seat", async () => {
    const { api } = server(lobbyOf(["s2", "regulars"], ["me", "walk_ins"]), true);
    await show(api);
    expect(api.view).toHaveBeenCalledWith("g1");
    expect(heading()).toBe("1 on 1");
    expect(api.join).not.toHaveBeenCalled();
  });

  it("finds the seat again when the first read was lost", async () => {
    vi.useFakeTimers();
    const { api } = server(lobbyOf(["me", "regulars"]), true);
    api.lobbies.mockResolvedValueOnce(refuse("network", { status: 0 }) as never);
    await show(api);
    expect(screen.getByRole("status").textContent).toBe("Couldn’t connect. Try again.");
    await wait(15_000);
    expect(heading()).toBe("1 on 0");
  });

  it("a link to another game keeps the player in theirs and says why", async () => {
    const { api } = server(lobbyOf(["me", "regulars"]), true);
    await show(api, "BBBB");
    expect(heading()).toBe("1 on 0");
    expect(screen.getByRole("status").textContent).toBe("You’re already in a game.");
  });

  it("hands a venue presence refusal to the overlay", async () => {
    const { api } = server(null);
    api.create.mockResolvedValueOnce(refuse("VENUE_OUT_OF_RANGE", { status: 403 }) as never);
    await show(api);
    await tap("Start a game");
    await tap(/^Regulars:/);
    expect(presence).toHaveBeenCalledWith({ code: "VENUE_OUT_OF_RANGE" });
    expect(screen.queryByRole("status")?.textContent ?? "").toBe("");
  });

  it("reads the open games again every 15 s while looked at, and stops when left alone", async () => {
    vi.useFakeTimers();
    const { api } = server(null);
    await show(api);
    expect(api.lobbies).toHaveBeenCalledTimes(1);
    await wait(15_000);
    expect(api.lobbies).toHaveBeenCalledTimes(2);
    await setHidden(true);
    await wait(60_000);
    expect(api.lobbies).toHaveBeenCalledTimes(2);
    await setHidden(false);
    expect(api.lobbies).toHaveBeenCalledTimes(3);
    await wait(10 * 60_000);
    // The return, then at most one every 15 s for five minutes.
    expect(api.lobbies.mock.calls.length).toBeLessThanOrEqual(3 + 20);
  });
});

describe("in the lobby", () => {
  const inLobby = async (...seats: [string, TeamId][]) => {
    const s = server(lobbyOf(...seats), true);
    const view = await show(s.api);
    return { ...s, view };
  };

  it("moves to the side tapped", async () => {
    const { api } = await inLobby(["me", "regulars"], ["s2", "walk_ins"], ["s3", "walk_ins"]);
    expect(side("Walk-Ins").getAttribute("aria-label")).toContain("Switch");
    await tap(/^Walk-Ins:/);
    expect(api.act).toHaveBeenCalledWith("g1", { type: "switch_team", team: "walk_ins" });
    expect(heading()).toBe("0 on 3");
  });

  it("won't move to a full side", async () => {
    await inLobby(["me", "regulars"], ["a", "walk_ins"], ["b", "walk_ins"], ["c", "walk_ins"], ["d", "walk_ins"], ["e", "walk_ins"]);
    expect(side("Walk-Ins").disabled).toBe(true);
    expect(side("Walk-Ins").getAttribute("aria-label")).toContain("Full");
  });

  it("the host starts even teams with one tap", async () => {
    const { api } = await inLobby(["me", "regulars"], ["s2", "walk_ins"]);
    await tap("Start");
    expect(api.act).toHaveBeenCalledWith("g1", { type: "start" });
    expect(heading()).toBe("Question b0?");
  });

  it("uneven teams take one more tap, asked again if the teams change", async () => {
    const { api, world } = await inLobby(["me", "regulars"], ["s2", "walk_ins"], ["s3", "walk_ins"]);
    await tap("Start 1 on 2");
    expect(api.act).not.toHaveBeenCalled();
    expect(button("Tap again to start")).toBeTruthy();
    world.state = run(world.state as GameState, join("s4", "walk_ins"));
    await hear(world.state);
    await tap("Start 1 on 3");
    expect(api.act).not.toHaveBeenCalled();
    await tap("Tap again to start");
    expect(api.act).toHaveBeenCalledWith("g1", { type: "start" });
  });

  it("shows what the channel says, and ignores anything older", async () => {
    const { api, world } = await inLobby(["me", "regulars"]);
    expect(channel.names).toEqual(["crowd-sourced:game:abc"]);
    const before = world.state as GameState;
    const after = run(before, join("s2", "walk_ins"));
    await hear(after);
    expect(heading()).toBe("1 on 1");
    await hear(before);
    expect(heading()).toBe("1 on 1");
    expect(api.view).toHaveBeenCalledTimes(1);
  });

  it("passes Start on when the host goes", async () => {
    const { world } = await inLobby(["s2", "regulars"], ["me", "walk_ins"]);
    expect(button("bigmike starts the game").disabled).toBe(true);
    await hear(run(world.state as GameState, { type: "leave", seatId: "s2" }));
    expect(button("Both teams need a player")).toBeTruthy();
  });

  it("reads the game when it starts under a player", async () => {
    const { api, world } = await inLobby(["s2", "regulars"], ["me", "walk_ins"]);
    const boards = Array.from({ length: 8 }, (_, i) => makeBoard(`b${i}`, [40, 25, 15, 8]));
    world.state = run(world.state as GameState, { type: "start", seatId: "s2", boards: boards.slice(0, 5), closingBoards: boards.slice(5) });
    await hear(world.state);
    expect(heading()).toBe("Question b0?");
    expect(api.view).toHaveBeenCalledTimes(2);
  });

  it("asks once before leaving, and Stay changes nothing", async () => {
    const { api } = await inLobby(["me", "regulars"], ["s2", "walk_ins"]);
    await tap("Back");
    expect(screen.getByRole("dialog").textContent).toContain("Leave this game?");
    await tap("Stay");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.act).not.toHaveBeenCalled();
    await tap("Back");
    await tap("Leave");
    expect(api.act).toHaveBeenCalledTimes(1);
    expect(api.act).toHaveBeenCalledWith("g1", { type: "leave" });
    expect(button("Start a game")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    expect(channel.removed).toBe(1);
  });

  it("leaves a presence refusal to the overlay", async () => {
    const { api } = await inLobby(["me", "regulars"], ["s2", "walk_ins"]);
    api.act.mockResolvedValueOnce(refuse("VENUE_OUT_OF_RANGE", { status: 403 }) as never);
    await tap("Start");
    expect(presence).toHaveBeenCalledWith({ code: "VENUE_OUT_OF_RANGE" });
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("keeps the seat when leaving can't reach the server", async () => {
    const { api } = await inLobby(["me", "regulars"], ["s2", "walk_ins"]);
    api.act.mockResolvedValueOnce(refuse("network", { status: 0 }) as never);
    await tap("Back");
    await tap("Leave");
    expect(screen.getByRole("dialog").textContent).toContain("Reconnecting…");
    await tap("Stay");
    expect(heading()).toBe("1 on 1");
  });

  it("goes back to the open games when the seat is gone", async () => {
    const { api, world } = await inLobby(["s2", "regulars"], ["me", "walk_ins"]);
    api.view.mockResolvedValueOnce(refuse("not_in_game", { status: 403 }) as never);
    world.mine = false;
    await hear(run(world.state as GameState, { type: "leave", seatId: "me" }));
    expect(button("Start a game")).toBeTruthy();
  });

  it("sends a heartbeat after 20 quiet seconds, and none from a hidden page", async () => {
    vi.useFakeTimers();
    const { api } = await inLobby(["me", "regulars"]);
    await act(async () => { channel.status?.("SUBSCRIBED"); });
    await flush();
    await wait(HEARTBEAT_MS - 1);
    expect(api.advance).not.toHaveBeenCalled();
    await wait(1);
    expect(api.advance).toHaveBeenCalledTimes(1);
    expect(api.advance).toHaveBeenCalledWith("g1");
    await setHidden(true);
    await wait(HEARTBEAT_MS * 3);
    expect(api.advance).toHaveBeenCalledTimes(1);
    await setHidden(false);
    // The first read, the one on subscribing, and the one on coming back.
    expect(api.view).toHaveBeenCalledTimes(3);
  });

  it("says it's back at once when the others took it for gone", async () => {
    const { api, world } = await inLobby(["me", "regulars"], ["s2", "walk_ins"]);
    const away = payload(world.state as GameState);
    away.view = { ...away.view, version: away.view.version + 1, seats: away.view.seats.map((s) => ({ ...s, here: s.id !== "me" })) };
    api.view.mockResolvedValueOnce(ok(away));
    await setHidden(true);
    await setHidden(false);
    expect(api.advance).toHaveBeenCalledTimes(1);
  });

  it("polling never puts a heartbeat off", async () => {
    vi.useFakeTimers();
    const { api } = await inLobby(["me", "regulars"]);
    await wait(HEARTBEAT_MS);
    expect(api.view).toHaveBeenCalledTimes(3);
    expect(api.advance).toHaveBeenCalledTimes(1);
  });

  it("polls every 10 s only while the channel is down", async () => {
    vi.useFakeTimers();
    const { api } = await inLobby(["me", "regulars"]);
    await wait(10_000);
    expect(api.view).toHaveBeenCalledTimes(2);
    await act(async () => { channel.status?.("SUBSCRIBED"); });
    await flush();
    expect(api.view).toHaveBeenCalledTimes(3);
    await wait(40_000);
    expect(api.view).toHaveBeenCalledTimes(3);
    await act(async () => { channel.status?.("CHANNEL_ERROR"); });
    await wait(10_000);
    expect(api.view).toHaveBeenCalledTimes(4);
  });
});

describe("naming a team (D144)", () => {
  const box = (): HTMLInputElement | null => screen.queryByLabelText("Name your team") as HTMLInputElement | null;

  it("asks the first player on a side, and lets them rename from the name", async () => {
    const { api } = server(null);
    await show(api);
    await tap("Start a game");
    await tap(/^Regulars:/);
    expect(box()?.value).toBe("Regulars");
    fireEvent.change(box() as HTMLInputElement, { target: { value: "Rude" } });
    await tap("Save");
    expect(screen.getByText("Keep it clean.")).toBeTruthy();
    fireEvent.change(box() as HTMLInputElement, { target: { value: "Table Six" } });
    await tap("Save");
    expect(api.act).toHaveBeenLastCalledWith("g1", { type: "name_team", name: "Table Six" });
    expect(box()).toBeNull();
    await tap("Rename Table Six");
    expect(box()?.value).toBe("Table Six");
    await tap("Save");
    expect(box()).toBeNull();
  });

  it("doesn't ask anyone else on the side", async () => {
    const { api } = server(lobbyOf(["s2", "regulars"], ["s3", "walk_ins"]));
    await show(api, "KRVT");
    await tap(/^Walk-Ins:/);
    expect(box()).toBeNull();
    expect(screen.queryByRole("button", { name: /^Rename/ })).toBeNull();
  });
});
