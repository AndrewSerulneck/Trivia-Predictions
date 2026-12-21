// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CrowdSourcedApi } from "@/lib/crowdSourced/client";
import { HEARTBEAT_MS, type GamePayload } from "@/lib/crowdSourced/live";
import type { NightPayload, NightTeamView, NightView } from "@/lib/crowdSourced/nights/live";
import { countdown, nightHeadline } from "@/lib/crowdSourced/nights/words";

// The game night screens (docs/crowd-sourced-plan.md Phase 13). createElement, not JSX (*.test.ts glob). The game itself is
// a stand-in here; tests/crowd-sourced-night-flow.test.ts plays it for real.
const channel = vi.hoisted(() => ({ message: null as ((p: unknown) => void) | null, status: null as ((live: boolean) => void) | null, name: null as string | null }));
vi.mock("@/components/crowd-sourced/usePrivateChannel", () => ({
  usePrivateChannel: (name: string | null, _event: string, onMessage: (p: unknown) => void, onStatus: (live: boolean) => void) => Object.assign(channel, { name, message: onMessage, status: onStatus }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));
const presence = vi.fn();
vi.mock("@/components/venue/VenuePresenceBoundary", () => ({ useVenuePresence: () => ({ capturePresenceFailure: presence }) }));
vi.mock("@/components/ui/HightopLoader", () => ({ HightopLoader: () => "loading" }));
const room = vi.hoisted(() => ({ props: null as null | { initial: { gameId: string }; onGone: (code: string | null) => void; onOver: () => void; onRematch: unknown }, mounts: 0 }));
vi.mock("@/components/crowd-sourced/GameRoom", async () => {
  const { createElement: h, useEffect } = await import("react");
  return { GameRoom: (props: never) => {
    room.props = props;
    useEffect(() => { room.mounts += 1; }, []);
    return h("div", null, `GAME ${(props as { initial: { gameId: string } }).initial.gameId}`);
  } };
});
vi.mock("@/components/crowd-sourced/CrowdSourcedScreens", async () => {
  const { createElement: h } = await import("react");
  return { CrowdSourcedScreens: ({ offer }: { offer: never }) => h("div", null, "START", offer) };
});
const api = vi.hoisted(() => ({ look: vi.fn(), sit: vi.fn(), leave: vi.fn(), tick: vi.fn(), name: vi.fn() }));
vi.mock("@/lib/crowdSourced/nights/client", () => ({ createNightApi: () => api }));
const { NightScreens } = await import("@/components/crowd-sourced/night/NightScreens");
const { VERSUS_MS } = await import("@/components/crowd-sourced/night/NightRoom");
const { NIGHT_STAGGER_MS } = await import("@/components/crowd-sourced/night/useNight");

const NOW = Date.parse("2026-12-11T01:00:00Z");
const team = (id: string, name: string, members: [string, string][] = [], more: Partial<NightTeamView> = {}): NightTeamView => ({
  id, name, members: members.map(([m, n]) => ({ id: m, name: n, here: true })), named: false, namer: null, place: 1, total: 0, games: 0, owed: 3, gameId: null, against: null, extra: false, ...more,
});
const view = (more: Partial<NightView> = {}): NightView => ({
  id: "n1", version: 5, phase: "waiting", startsAt: NOW + 300_000, deadlineAt: NOW + 300_000, round: 0,
  teams: [team("t1", "Jukebox", [["m1", "Casey"], ["m2", "bigmike"]]), team("t2", "Dartboard", [["m3", "lala"]])], result: null, canAdd: true, ...more,
});
const payload = (night: NightView | null, seat: { memberId: string; team: string } | null = null, more: Partial<NightPayload> = {}): NightPayload => ({
  ok: true, night, next: null, me: seat, channel: seat ? "crowd-sourced:game:abc" : null, serverNowMs: Date.now(), ...more,
});
const ok = <T>(body: T) => ({ ok: true as const, body });
const refuse = (code: string, status = 409) => ({ ok: false as const, status, code, payload: { code } });
const ME = { memberId: "m1", team: "t1" };
const gameApi = { view: vi.fn(), act: vi.fn() };
const world = { now: payload(null) as NightPayload };

const wait = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const open = async () => {
  const shown = render(createElement(NightScreens, { api: gameApi as unknown as CrowdSourcedApi, userId: "u1", initialCode: null }));
  await wait(1);
  return shown;
};
const seated = async (night: NightView = view()) => { world.now = payload(night, ME); return open(); };
const text = (): string => document.body.textContent ?? "";
const button = (name: RegExp) => screen.getByRole("button", { name });
const tap = async (name: RegExp) => { await act(async () => { fireEvent.click(button(name)); await vi.advanceTimersByTimeAsync(1); }); };
const playingNight = (more: Partial<NightView> = {}, mine: Partial<NightTeamView> = {}) =>
  view({ version: 6, phase: "playing", round: 1, deadlineAt: null, teams: [team("t1", "Jukebox", [["m1", "Casey"]], { gameId: "g1", against: "Dartboard", ...mine }), team("t2", "Dartboard", [["m3", "lala"]], { gameId: "g1", against: "Jukebox" })], ...more });
const hear = (night: NightView) => act(async () => { channel.message?.({ night, serverNowMs: Date.now() }); await vi.advanceTimersByTimeAsync(1); });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  for (const fn of [...Object.values(api), ...Object.values(gameApi), presence]) fn.mockReset();
  // A new answer each time, as from a server.
  api.look.mockImplementation(async () => ok({ ...world.now }));
  api.tick.mockImplementation(async () => ok({ ...world.now }));
  api.leave.mockImplementation(async () => ok(payload(world.now.night)));
  gameApi.view.mockImplementation(async (id: string) => ok({ gameId: id } as GamePayload));
  Object.assign(room, { props: null, mounts: 0 });
  Object.assign(channel, { message: null, status: null, name: null });
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
  world.now = payload(null);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("the first screen", () => {
  it("is the game's own, with nothing about nights, when there is none", async () => {
    await open();
    expect(text()).toBe("START");
  });

  it("and when it can't be found out", async () => {
    api.look.mockResolvedValue(refuse("unavailable", 503));
    await open();
    expect(text()).toBe("START");
  });

  it("isn't shown before the answer: the game would seat them in tonight's as any other", async () => {
    api.look.mockImplementation(() => new Promise(() => undefined));
    await open();
    expect(text()).not.toContain("START");
  });

  it("says when the next one is, and offers it once its doors open", async () => {
    world.now = payload(null, null, { next: { startsAt: NOW + 20 * 60_000, timezone: "America/New_York" } });
    await open();
    expect(text()).toContain("Game night at 8:20 PM");
    world.now = payload(view());
    await wait(9 * 60_000);
    expect(api.look).toHaveBeenCalledTimes(1);
    await wait(61_000 + 1_000);
    expect(api.look).toHaveBeenCalledTimes(2);
    expect(button(/Game night/).textContent).toContain("Join");
  });

  it("asks again only on returning to the page", async () => {
    await open();
    await wait(10 * 60_000);
    expect(api.look).toHaveBeenCalledTimes(1);
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); await vi.advanceTimersByTimeAsync(1); });
    expect(api.look).toHaveBeenCalledTimes(2);
  });

  it("is skipped by a player who is in one, on arrival and never later", async () => {
    await seated();
    expect(text()).toContain("Jukebox");
    cleanup();
    world.now = payload(view());
    await open();
    world.now = payload(view(), ME);
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); await vi.advanceTimersByTimeAsync(1); });
    expect(text()).toContain("START");
  });
});

describe("the room", () => {
  it("shows every team and lets a visitor look, join or make one", async () => {
    world.now = payload(view());
    await open();
    await tap(/Game night/);
    expect(text()).toContain("Pick a team");
    expect(text()).toContain("Casey, bigmike");
    expect(api.tick).not.toHaveBeenCalled();
    api.sit.mockResolvedValue(ok(payload(view({ version: 6, teams: [team("t2", "Dartboard", [["m3", "lala"], ["m9", "me"]])] }), { memberId: "m9", team: "t2" })));
    await tap(/Join Dartboard, 1 of 5/);
    expect(api.sit).toHaveBeenCalledWith("t2");
    expect(text()).toContain("lala, You");
    expect(text()).toContain("Your team");
    expect(channel.name).toBe("crowd-sourced:game:abc");
  });

  it("a visitor keeps looking, without a place to keep alive", async () => {
    world.now = payload(view());
    await open();
    await tap(/Game night/);
    const looks = api.look.mock.calls.length;
    await wait(HEARTBEAT_MS + 10);
    expect(api.look.mock.calls.length).toBe(looks + 1);
    expect(api.tick).not.toHaveBeenCalled();
    api.sit.mockResolvedValue(refuse("too_late"));
    await tap(/New team/);
    expect(api.sit).toHaveBeenCalledWith(null);
    expect(text()).toContain("Too late for a new team");
  });

  it("a full team can't be tapped", async () => {
    world.now = payload(view({ teams: [team("t1", "Jukebox", [["a", "a"], ["b", "b"], ["c", "c"], ["d", "d"], ["e", "e"]])] }));
    await open();
    await tap(/Game night/);
    expect(screen.queryByRole("button", { name: /Jukebox/ })).toBeNull();
    expect(text()).toContain("Full");
  });

  it("away from the bar: the overlay says it, not the screen", async () => {
    world.now = payload(view());
    await open();
    await tap(/Game night/);
    const failure = { code: "VENUE_PRESENCE_REQUIRED", ok: false, error: "x" };
    api.sit.mockResolvedValue({ ...refuse("VENUE_PRESENCE_REQUIRED", 403), payload: failure });
    await tap(/New team/);
    expect(presence).toHaveBeenCalledWith(failure);
  });

  it("is in a game elsewhere: told so", async () => {
    world.now = payload(view());
    await open();
    await tap(/Game night/);
    api.sit.mockResolvedValue(refuse("in_another_game"));
    await tap(/New team/);
    expect(text()).toContain("You’re already in a game.");
  });

  it("leaving asks once; staying stays", async () => {
    await seated();
    await tap(/Back|Venue/);
    expect(text()).toContain("Leave game night?");
    await tap(/^Stay$/);
    expect(api.leave).not.toHaveBeenCalled();
    await tap(/Back|Venue/);
    world.now = payload(view());
    await tap(/^Leave$/);
    expect(api.leave).toHaveBeenCalledWith("n1");
    expect(text()).toContain("START");
  });

  it("taken off the calendar while they look: back to the first screen, and told", async () => {
    world.now = payload(view());
    await open();
    await tap(/Game night/);
    world.now = payload(null);
    await wait(HEARTBEAT_MS + 10);
    expect(text()).toContain("START");
    expect(text()).toContain("Game night is over.");
  });

  it("once their team has played, there is no other to join and none to make", async () => {
    await seated(view({ phase: "break", round: 1, teams: [team("t1", "Jukebox", [["m1", "Casey"]], { games: 1, total: 210 }), team("t2", "Dartboard", [["m3", "lala"]], { games: 1, total: 90, place: 2 })] }));
    expect(screen.queryByRole("button", { name: /Join|New team/ })).toBeNull();
    expect(text()).toContain("1. Jukebox");
    expect(text()).toContain("210");
  });
});

describe("naming the team (D144)", () => {
  const mineNamed = (name: string, more: Partial<NightTeamView> = {}) =>
    view({ version: 7, teams: [team("t1", name, [["m1", "Casey"], ["m2", "bigmike"]], { namer: "m1", named: true, ...more }), team("t2", "Dartboard", [["m3", "lala"]])] });
  const box = () => screen.queryByRole("textbox", { name: "Name your team" }) as HTMLInputElement | null;
  const save = async (name: string) => {
    await act(async () => {
      fireEvent.change(box() as HTMLInputElement, { target: { value: name } });
      fireEvent.click(button(/^Save$/));
      await vi.advanceTimersByTimeAsync(1);
    });
  };

  it("its first member gets the box, filled with the list name; saving shows the name, and a tap on it changes it", async () => {
    await seated(view({ teams: [team("t1", "Jukebox", [["m1", "Casey"]], { namer: "m1" }), team("t2", "Dartboard", [["m3", "lala"]])] }));
    expect(box()?.value).toBe("Jukebox");
    expect(document.activeElement, "the keyboard doesn't open by itself").not.toBe(box());
    api.name.mockResolvedValue(ok(payload(mineNamed("Back Row"), ME)));
    world.now = payload(mineNamed("Back Row"), ME);
    await save("Back Row");
    expect(api.name).toHaveBeenCalledWith("n1", "Back Row");
    expect(box()).toBeNull();
    await tap(/Rename Back Row/);
    expect(box()?.value).toBe("Back Row");
  });

  it("says why a name wasn't taken, in the box", async () => {
    await seated(view({ teams: [team("t1", "Jukebox", [["m1", "Casey"]], { namer: "m1" }), team("t2", "Dartboard", [["m3", "lala"]])] }));
    api.name.mockResolvedValue(refuse("blocked"));
    await save("Rude");
    expect(text()).toContain("Keep it clean.");
    api.name.mockResolvedValue(refuse("taken"));
    await save("dartboard");
    expect(text()).toContain("Another team has that name.");
    expect(box()).not.toBeNull();
  });

  it("nobody else, and nobody once the team's first game has started", async () => {
    await seated(view({ teams: [team("t1", "Jukebox", [["m1", "Casey"], ["m2", "bigmike"]], { namer: "m2" }), team("t2", "Dartboard", [["m3", "lala"]])] }));
    expect(box()).toBeNull();
    expect(screen.queryByRole("button", { name: /Rename/ })).toBeNull();
    cleanup();
    await seated(mineNamed("Back Row", { namer: null }));
    expect(box()).toBeNull();
    expect(screen.queryByRole("button", { name: /Rename/ })).toBeNull();
    expect(text()).toContain("Back Row");
  });
});

describe("time", () => {
  it("says it is here every twenty seconds, and nothing from a hidden page", async () => {
    await seated();
    const first = api.tick.mock.calls.length;
    await wait(HEARTBEAT_MS * 2);
    expect(api.tick.mock.calls.length).toBe(first + 2);
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    await wait(HEARTBEAT_MS * 3);
    expect(api.tick.mock.calls.length).toBe(first + 2);
  });

  it("asks for the round when the clock runs out, in its turn", async () => {
    const deadlineAt = NOW + 5_000;
    const at = async (memberId: string) => {
      vi.setSystemTime(NOW);
      world.now = payload(view({ deadlineAt }), { memberId, team: "t1" });
      await open();
      await wait(1);
      const before = api.tick.mock.calls.length;
      await wait(deadlineAt - Date.now() - 1);
      expect(api.tick.mock.calls.length).toBe(before);
      await wait(2);
      const first = api.tick.mock.calls.length > before;
      await wait(NIGHT_STAGGER_MS);
      const second = api.tick.mock.calls.length > before;
      cleanup();
      return [first, second];
    };
    expect(await at("m1")).toEqual([true, true]);
    expect(await at("m2")).toEqual([false, true]);
  });

  it("a round held for a team that has just gone quiet: counts down to the new time and asks again then (CR2.3)", async () => {
    await seated(view({ deadlineAt: NOW + 5_000 }));
    const asked: number[] = [];
    api.tick.mockImplementation(async () => {
      asked.push(Date.now() - NOW);
      return ok(payload(view({ version: 6, deadlineAt: NOW + 35_000 }), ME));
    });
    await wait(5_001);
    expect(text()).toContain("Game 1 in 0:30");
    await wait(30_000);
    const besides = asked.filter((ms) => ms % HEARTBEAT_MS !== 1).map((ms) => Math.round(ms / 1000));
    expect(besides, "besides its heartbeat, at each time, in seconds").toEqual([5, 35]);
  });

  it("a clock that is wrong is the server's, not the phone's", async () => {
    world.now = payload(view({ deadlineAt: NOW + 65_000 }), ME, { serverNowMs: NOW + 60_000 });
    await open();
    expect(text()).toContain("Game 1 in 0:05");
  });

  it("no request without end: one that changes nothing is asked again slowly", async () => {
    await seated(view({ deadlineAt: NOW - 1000 }));
    const before = api.tick.mock.calls.length;
    // In small steps: the screen only redraws between them.
    for (let i = 0; i < 100; i += 1) await wait(100);
    expect(api.tick.mock.calls.length - before).toBeLessThanOrEqual(6);
    expect(api.tick.mock.calls.length - before, "but asked again").toBeGreaterThan(2);
  });

  it("an older answer never replaces a newer message", async () => {
    await seated();
    await hear(view({ version: 9, teams: [team("t1", "Jukebox", [["m1", "Casey"], ["m4", "new"]])] }));
    expect(text()).toContain("new");
    world.now = payload(view({ version: 8 }), ME);
    await wait(HEARTBEAT_MS);
    expect(text()).toContain("new");
    await hear(view({ version: 7 }));
    expect(text()).toContain("new");
  });

  it("a cut connection says so, and mends", async () => {
    await seated();
    api.tick.mockResolvedValue({ ok: false, status: 0, code: "network", payload: null });
    await wait(HEARTBEAT_MS);
    expect(text()).toContain("Reconnecting…");
    api.tick.mockImplementation(async () => ok(world.now));
    await wait(HEARTBEAT_MS);
    expect(text()).not.toContain("Reconnecting…");
  });

  it("countdown", () => {
    expect([countdown(65_400), countdown(60_000), countdown(5_000), countdown(1), countdown(-5)]).toEqual(["1:06", "1:00", "0:05", "0:01", "0:00"]);
  });
});

describe("a round", () => {
  const start = async () => {
    await seated();
    world.now = payload(playingNight(), ME);
    await hear(playingNight());
  };

  it("says who it's against, then goes to the game", async () => {
    await start();
    expect(text()).toContain("Game 1");
    expect(text()).toContain("You play Dartboard");
    await wait(VERSUS_MS - 100);
    expect(text(), "long enough to read").toContain("You play Dartboard");
    await wait(110);
    expect(text()).toBe("GAME g1");
    expect(room.mounts).toBe(1);
    expect(room.props?.onRematch).toBeNull();
  });

  it("an extra game says so", async () => {
    await seated();
    await hear(playingNight({}, { extra: true }));
    expect(text()).toContain("Only theirs counts");
  });

  it("the game's own heartbeats count: none go to the night until it is over", async () => {
    await start();
    await wait(VERSUS_MS + 10);
    const before = api.tick.mock.calls.length;
    await wait(HEARTBEAT_MS * 3);
    expect(api.tick.mock.calls.length).toBe(before);
    await act(async () => { room.props?.onOver(); await vi.advanceTimersByTimeAsync(1); });
    expect(api.tick.mock.calls.length).toBe(before + 1);
    expect(text()).toBe("GAME g1");
  });

  it("from the finish to the standings, and not back in by itself", async () => {
    await start();
    await wait(VERSUS_MS + 10);
    await act(async () => { room.props?.onOver(); room.props?.onGone(null); await vi.advanceTimersByTimeAsync(1); });
    expect(text()).toContain("Playing Dartboard");
    await wait(HEARTBEAT_MS + VERSUS_MS);
    expect(room.mounts).toBe(1);
  });

  it("the next round takes a finished game's place by itself", async () => {
    await start();
    await wait(VERSUS_MS + 10);
    await act(async () => { room.props?.onOver(); await vi.advanceTimersByTimeAsync(1); });
    const next = playingNight({ version: 12, round: 2 }, { gameId: "g2", against: "Coasters" });
    world.now = payload(next, ME);
    await hear(next);
    expect(text()).toContain("You play Coasters");
    await wait(VERSUS_MS + 10);
    expect(text()).toBe("GAME g2");
  });

  it("leaving a game leaves the night's place, and there is a way back in", async () => {
    await start();
    await wait(VERSUS_MS + 10);
    await act(async () => { room.props?.onGone(null); await vi.advanceTimersByTimeAsync(1); });
    expect(text()).toContain("Back to your game");
    expect(room.mounts).toBe(1);
    gameApi.act.mockResolvedValue(ok({ gameId: "g1" }));
    await tap(/Back to your game/);
    expect(gameApi.act).toHaveBeenCalledWith("g1", { type: "return" });
    expect(text()).toBe("GAME g1");
  });

  it("not given a seat: in from the next one", async () => {
    gameApi.view.mockResolvedValue(refuse("not_in_game", 403));
    await start();
    await wait(VERSUS_MS + 10);
    expect(text()).toContain("You’re in from the next game.");
    expect(text()).not.toContain("Back to your game");
    await wait(HEARTBEAT_MS * 2);
    expect(gameApi.view).toHaveBeenCalledTimes(1);
  });

  it("couldn't be reached: tried three times, then a button", async () => {
    gameApi.view.mockResolvedValue({ ok: false, status: 0, code: "network", payload: null });
    await start();
    await wait(10_000);
    expect(gameApi.view).toHaveBeenCalledTimes(3);
    expect(text()).toContain("Back to your game");
  });

  it("a refresh mid-game goes straight back to it", async () => {
    await seated(playingNight());
    await wait(VERSUS_MS + 10);
    expect(text()).toBe("GAME g1");
  });

  it("a phone that closes meanwhile does nothing more", async () => {
    await start();
    cleanup();
    await wait(10_000);
    expect(room.mounts).toBe(0);
  });

  it("sits one out", async () => {
    await seated(playingNight({}, { gameId: null, against: null }));
    expect(text()).toContain("You’re next");
    expect(text()).toContain("You sit this game out.");
  });
});

describe("the end", () => {
  const over = (winners: string[], reason: "played" | "cancelled" | "no_show" = "played") => view({ phase: "over", version: 20, deadlineAt: null, round: 3, result: { reason, winners }, teams: [team("t1", "Jukebox", [["m1", "Casey"]], { games: 3, total: 700, owed: 0 }), team("t2", "Dartboard", [["m3", "lala"]], { games: 3, total: 500, place: 2, owed: 0 })] });

  it("says who won, and asks nothing more", async () => {
    await seated(over(["t1"]));
    expect(text()).toContain("You won the night!");
    const calls = api.tick.mock.calls.length;
    await wait(HEARTBEAT_MS * 3);
    expect(api.tick.mock.calls.length).toBe(calls);
    expect(channel.name).toBeNull();
    world.now = payload(null);
    await tap(/Done/);
    expect(text()).toBe("START");
  });

  it("in every way it can end", () => {
    const n = (winners: string[], reason?: "played" | "cancelled" | "no_show") => over(winners, reason);
    const mine = n([]).teams[0];
    const title = (night: NightView, team: NightTeamView | null) => nightHeadline(night, team, null).title;
    expect(title(n(["t1"]), mine)).toBe("You won the night!");
    expect(title(n(["t2"]), mine)).toBe("Dartboard won the night");
    expect(title(n(["t1", "t2"]), mine)).toBe("You tied for first!");
    expect(title(n(["t1", "t2"]), null)).toBe("Jukebox and Dartboard tied for first");
    expect(title(n([], "no_show"), mine)).toBe("Not enough teams tonight");
    expect(title(n([], "cancelled"), mine)).toBe("Game night was called off");
    expect(title(n(["t1"], "cancelled"), mine)).toBe("Game night was called off");
  });

  it("between rounds: the time to the next, or who it waits for", () => {
    const night = view({ phase: "break", round: 1 });
    expect(nightHeadline(night, night.teams[0], 32_000).title).toBe("Game 2 in 0:32");
    expect(nightHeadline(night, night.teams[0], null).title).toBe("Waiting for another team");
    expect(nightHeadline({ ...night, phase: "playing" }, { ...night.teams[0], owed: 0 }, null)).toEqual({ title: "That’s all your games", sub: null });
  });
});
