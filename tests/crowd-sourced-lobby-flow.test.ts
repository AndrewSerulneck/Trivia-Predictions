import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceClock, closeWorld, openWorld, routeFetch, seatPlayers, uid, world,
} from "./helpers/crowdSourcedServer";
import { createCrowdSourcedApi, type ApiResult } from "@/lib/crowdSourced/client";
import { gameChannel, type GameBroadcast, type GamePayload } from "@/lib/crowdSourced/live";
import { lobbyMessage, lobbySides, matchup, pickSides, startButton } from "@/lib/crowdSourced/lobby";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

// Two phones in one lobby: the phone's real client and the lobby's real words, against the real routes and the real SQL
// (docs/crowd-sourced-plan.md Phase 6). What the screens do with them is in components.crowd-sourced-lobby.test.ts.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/crowdSourcedServer")).fakeAdmin }));

const phone = (n: number) => createCrowdSourcedApi(uid(n), routeFetch);

const body = <T>(result: ApiResult<T>): T => {
  if (!result.ok) throw new Error(`refused: ${result.code}`);
  return result.body;
};

const screen = (game: GamePayload) => {
  const sides = lobbySides(game, game.me?.seatId ?? null);
  return {
    title: matchup(sides),
    names: sides.map((s) => s.seats.filter((x) => x.taken).map((x) => (x.mine ? "You" : x.name))),
    cta: sides.map((s) => s.cta),
    start: startButton(game, sides),
  };
};

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await openWorld();
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the page", () => {
  const open = async () => {
    const { default: Page } = await import("@/app/crowd-sourced/page");
    return Page({ searchParams: Promise.resolve({ code: "KRVT" }) });
  };

  it("doesn't exist while the game is switched off", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    await expect(open()).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("gets the code from the link when the game is on", async () => {
    expect((await open()).props).toEqual({ initialCode: "KRVT", initialVenueId: null });
  });

  it("passes on the bar a TV's QR names, cleaned (CR1.1)", async () => {
    const { default: Page } = await import("@/app/crowd-sourced/page");
    const with_ = async (v: string) => (await Page({ searchParams: Promise.resolve({ code: "KRVT", v }) })).props;
    expect(await with_("venue-b")).toEqual({ initialCode: "KRVT", initialVenueId: "venue-b" });
    expect(await with_("//evil.example")).toEqual({ initialCode: "KRVT", initialVenueId: null });
  });
});

describe("two phones in a lobby", () => {
  it("one opens a game, the other finds it, picks a side and both see it", async () => {
    const one = phone(1);
    const two = phone(2);
    const created = body(await one.create("regulars"));
    expect(screen(created)).toMatchObject({ title: "1 on 0", start: { kind: "short", label: "Both teams need a player" } });

    const [listed] = body(await two.lobbies()).lobbies;
    expect(listed).toEqual({
      code: created.code, host: "Player 1", regulars: 1, walkIns: 0,
      seats: [{ name: "Player 1", team: "regulars", away: false }],
      names: { regulars: null, walk_ins: null },
    });
    expect(pickSides(listed).map((s) => [s.count, s.cta])).toEqual([[1, "Join"], [0, "Join"]]);

    const joined = body(await two.join(listed.code, "walk_ins"));
    expect(screen(joined)).toEqual({
      title: "1 on 1",
      names: [["Player 1"], ["You"]],
      cta: ["Switch", "Your team"],
      start: { kind: "waiting", label: "Player 1 starts the game" },
    });
    // The first phone hears it on the game's channel, as a newer view.
    const message = world.sent.filter((s) => s.topic === created.channels.game).at(-1);
    const heard = message?.payload as unknown as GameBroadcast;
    expect(message?.isPrivate).toBe(true);
    expect(heard.view.version).toBeGreaterThan(created.view.version);
    expect(screen({ ...created, ...heard }).start).toEqual({ kind: "ready", label: "Start", uneven: false });
    expect(created.channels.game).toMatch(new RegExp(`^${gameChannel("")}`));
  });

  it("shows who is on each side before picking one, in the order they sat down, and who is away (D133)", async () => {
    const created = body(await phone(1).create("regulars"));
    await advanceClock(1_000);
    body(await phone(2).join(created.code, "walk_ins"));
    await advanceClock(1_000);
    body(await phone(3).join(created.code, "regulars"));
    // Players 1 and 2 keep their phones open; player 3 puts theirs down.
    await advanceClock(RULES.awayAfterMs + 1_000);
    body(await phone(1).view(created.gameId));
    body(await phone(2).view(created.gameId));

    const [listed] = body(await phone(9).lobbies()).lobbies;
    expect(listed.seats).toEqual([
      { name: "Player 1", team: "regulars", away: false },
      { name: "Player 2", team: "walk_ins", away: false },
      { name: "Player 3", team: "regulars", away: true },
    ]);
    expect([listed.regulars, listed.walkIns]).toEqual([2, 1]);
    // Names only: no account or seat id reaches a phone that isn't seated.
    const sent = JSON.stringify(listed);
    expect(sent).not.toMatch(/00000000-0000-4000-8000/);
    expect(Object.keys(listed.seats?.[0] ?? {}).sort()).toEqual(["away", "name", "team"]);

    const sides = pickSides(listed);
    expect(sides.map((s) => s.seats.filter((x) => x.taken).map((x) => [x.name, x.away]))).toEqual([
      [["Player 1", false], ["Player 3", true]],
      [["Player 2", false]],
    ]);
    expect(sides.map((s) => [s.count, s.here, s.cta])).toEqual([[2, 1, "Join"], [1, 1, "Join"]]);
  });

  it("a refresh finds the same seat on the same side", async () => {
    const table = await seatPlayers([1], [2]);
    const again = phone(2);
    const { mine } = body(await again.lobbies());
    expect(mine).toMatchObject({ gameId: table.id, code: table.code, phase: "lobby" });
    const seat = body(await again.view(table.id)).me;
    expect(seat).toMatchObject({ seatId: table.players[1].seatId, team: "walk_ins", isHost: false });
    // Even tapping the code again.
    expect(body(await again.join(table.code, "regulars")).me).toMatchObject({ seatId: seat?.seatId, team: "walk_ins" });
  });

  it("switches sides, and counts an uneven start", async () => {
    const table = await seatPlayers([1], [2, 3]);
    expect(screen(body(await phone(1).view(table.id))).start).toEqual({ kind: "ready", label: "Start 1 on 2", uneven: true });
    const moved = body(await phone(3).act(table.id, { type: "switch_team", team: "regulars" }));
    expect(screen(moved)).toMatchObject({ title: "2 on 1", names: [["Player 1", "You"], ["Player 2"]], cta: ["Your team", "Switch"] });
  });

  it("the host leaving passes Start to the next player", async () => {
    const table = await seatPlayers([1], [2, 3]);
    body(await phone(1).act(table.id, { type: "leave" }));
    expect(body(await phone(1).lobbies()).mine).toBeNull();
    const next = body(await phone(2).view(table.id));
    expect(next.me?.isHost).toBe(true);
    expect(screen(next).start).toEqual({ kind: "short", label: "Both teams need a player" });
  });

  it("a host who goes quiet is shown away and loses Start to a heartbeat, and comes back with one", async () => {
    const table = await seatPlayers([1], [2]);
    await advanceClock(30_000);
    body(await phone(2).advance(table.id));
    await advanceClock(20_000);
    const beat = body(await phone(2).advance(table.id)) as GamePayload;
    expect(beat.me?.isHost).toBe(true);
    expect(lobbySides(beat, beat.me?.seatId ?? null)[0].seats[0]).toMatchObject({ name: "Player 1", away: true });
    expect(startButton(beat, lobbySides(beat, beat.me?.seatId ?? null))).toMatchObject({ kind: "short" });

    // What the phone does on its return: read, see itself away, send a heartbeat.
    const read = body(await phone(1).view(table.id));
    expect(read.view.seats.find((s) => s.id === read.me?.seatId)?.here).toBe(false);
    const back = body(await phone(1).advance(table.id)) as GamePayload;
    expect(back.view.seats.every((s) => s.here)).toBe(true);
    expect(back.view.hostSeatId).toBe(beat.view.hostSeatId);
  });

  it("refuses a code from another bar as if it didn't exist", async () => {
    const table = await seatPlayers([1], []);
    const elsewhere = phone(20);
    expect(body(await elsewhere.lobbies()).lobbies).toEqual([]);
    const refused = await elsewhere.join(table.code, "walk_ins");
    expect(refused).toMatchObject({ ok: false, status: 404, code: "no_game" });
    expect(lobbyMessage("no_game")).toBe("Game not found.");
    expect(refused.ok ? "" : refused.game).toBeUndefined();
  });

  it("says a side is full, and that a started game has started", async () => {
    const table = await seatPlayers([1, 2, 3, 4, 5], [6]);
    expect(pickSides(body(await phone(7).lobbies()).lobbies[0])[0]).toMatchObject({ cta: "Full", canTap: false });
    expect(await phone(7).join(table.code, "regulars")).toMatchObject({ ok: false, code: "full" });
    body(await phone(1).act(table.id, { type: "start" }));
    expect(await phone(7).join(table.code, "walk_ins")).toMatchObject({ ok: false, code: "started" });
  });

  it("points a player who is already in a game at it", async () => {
    const first = body(await phone(1).create("regulars"));
    body(await phone(2).join(first.code, "walk_ins"));
    const second = body(await phone(3).create("regulars"));
    const refused = await phone(1).join(second.code, "walk_ins");
    expect(refused).toMatchObject({ ok: false, code: "in_another_game", other: { gameId: first.gameId } });
  });

  it("answers a dropped connection instead of throwing", async () => {
    const dead = createCrowdSourcedApi(uid(1), (async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch);
    expect(await dead.lobbies()).toEqual({ ok: false, status: 0, code: "network", payload: null });
  });
});

describe("the pick screen's sides (D133)", () => {
  const lobby = { code: "KRVT", host: "Ana", regulars: 2, walkIns: 1 };

  it("names each side's players in the order they sat down", () => {
    const sides = pickSides({
      ...lobby,
      seats: [
        { name: "Ana", team: "regulars", away: false },
        { name: "Bo", team: "walk_ins", away: true },
        { name: "Cy", team: "regulars", away: false },
      ],
    });
    expect(sides.map((s) => s.seats.map((x) => [x.name, x.taken, x.away]))).toEqual([
      [["Ana", true, false], ["Cy", true, false], ...Array(RULES.teamMax - 2).fill([null, false, false])],
      [["Bo", true, true], ...Array(RULES.teamMax - 1).fill([null, false, false])],
    ]);
    expect(sides.map((s) => [s.count, s.here])).toEqual([[2, 2], [1, 0]]);
    expect(sides.every((s) => s.seats.every((x) => !x.mine))).toBe(true);
  });

  it("falls back to figures without names from a server that sends only counts", () => {
    const sides = pickSides(lobby);
    expect(sides.map((s) => s.seats.filter((x) => x.taken).map((x) => x.name))).toEqual([[null, null], [null]]);
  });

  it("a new game is empty", () => {
    expect(pickSides().map((s) => s.count)).toEqual([0, 0]);
  });
});

describe("a side names itself (D144)", () => {
  it("its first player names it; the lobby, the other phone and the pick screen's read get it", async () => {
    const one = phone(1);
    const two = phone(2);
    const created = body(await one.create("regulars"));
    const { gameId } = created;
    body(await two.join(created.code, "walk_ins"));

    const named = body(await one.act(gameId, { type: "name_team", name: "  Table  Six " }));
    expect(named.view.teamNames).toEqual({ regulars: "Table Six", walk_ins: null });
    expect(body(await two.view(gameId)).view.teamNames.regulars).toBe("Table Six");
    expect(body(await two.lobbies()).lobbies[0].names).toEqual({ regulars: "Table Six", walk_ins: null });

    expect(await two.act(gameId, { type: "name_team", name: "table six" })).toMatchObject({ ok: false, status: 409, code: "taken" });
    expect(await two.act(gameId, { type: "name_team", name: "Shit Heads" })).toMatchObject({ ok: false, status: 409, code: "blocked" });
    expect(await two.act(gameId, { type: "name_team", name: "!!" })).toMatchObject({ ok: false, status: 400, code: "empty" });
    expect(await two.act(gameId, { type: "name_team", name: "a".repeat(17) })).toMatchObject({ ok: false, status: 400 });
    expect(body(await one.view(gameId)).view.teamNames.walk_ins).toBeNull();
  });
});
