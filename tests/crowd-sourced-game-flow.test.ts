import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceClock, closeWorld, openWorld, passTime, query, routeFetch, runUntil, seatPlayers, serverNow, startGame, uid, world,
} from "./helpers/crowdSourcedServer";
import { createCrowdSourcedApi, newId, type ApiResult, type CrowdSourcedApi } from "@/lib/crowdSourced/client";
import type { GamePayload } from "@/lib/crowdSourced/live";
import { rematch } from "@/lib/crowdSourced/rematch";
import { askKey, dueAt, seatNow } from "@/lib/crowdSourced/seat";
import { wordsFor } from "@/lib/crowdSourced/words";

// The game screens' client and words against the real routes and the real SQL (docs/crowd-sourced-plan.md Phase 7). What
// the screens do is in components.crowd-sourced-game.test.ts.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/crowdSourcedServer")).fakeAdmin }));

const phone = (n: number): CrowdSourcedApi => createCrowdSourcedApi(uid(n), routeFetch);
const body = <T>(result: ApiResult<T>): T => {
  if (!result.ok) throw new Error(`refused: ${result.code}`);
  return result.body;
};
const here = (game: GamePayload, seatId: string) => game.view.seats.find((s) => s.id === seatId)?.here;

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await openWorld();
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("answers and ideas", () => {
  it("a lost reply is sent again as the same answer, and counts once", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "tip_off");
    const mine = { phaseKey: view.phaseKey, submissionId: newId(), text: "TYPED one" };
    body(await phone(1).submit(table.id, mine));
    const again = await phone(1).submit(table.id, mine);
    expect(again).toMatchObject({ ok: false, code: "already_answered", game: { me: { myAnswer: "TYPED one", canSubmit: false } } });
    const read = body(await phone(1).view(table.id));
    expect(read.view.board?.answered).toEqual(["regulars"]);
    expect(seatNow(read.view, read.me?.seatId ?? "", [], { askKey: askKey(read.view), text: "TYPED one" })).toEqual(read.me);
  });

  it("an idea sent twice counts once, and reaches the player who is up", async () => {
    const table = await seatPlayers([1, 3], [2]);
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "turn" && v.board?.holder === "regulars" || v.phase === "complete");
    const up = table.players.find((p) => p.seatId === view.board?.activeSeatId);
    const mate = table.players.find((p) => p.team === up?.team && p !== up);
    const idea = { id: newId(), turnKey: view.turnKey ?? "", text: "Karaoke" };
    body(await phone(mate?.n ?? 0).suggest(table.id, idea));
    const twice = body(await phone(mate?.n ?? 0).suggest(table.id, idea));
    expect(twice.me).toMatchObject({ suggestionsLeft: 2 });
    const read = body(await phone(up?.n ?? 0).view(table.id));
    expect(read.me?.suggestions.map((s) => s.text)).toEqual(["Karaoke"]);
    expect(wordsFor(read)?.headline).toBe("Your turn");
  });
});

describe("gone and back", () => {
  it("a player taken for gone says so and is here for everyone at once", async () => {
    const table = await seatPlayers([1, 3], [2]);
    await startGame(table);
    const gone = table.players[1];
    // The others play on without them.
    let moved = body(await phone(1).view(table.id));
    for (let i = 0; i < 6 && here(moved, gone.seatId); i += 1) {
      await advanceClock(Math.max(0, (dueAt(moved.view) ?? 0) - (await serverNow())) + 50);
      await query(`update crowd_sourced_seats set last_seen_at = public.test_now() where game_id = $1 and seat_id <> $2`, [table.id, gone.seatId]);
      moved = body(await phone(1).advance(table.id, moved.view.phaseKey)) as GamePayload;
    }
    expect(here(moved, gone.seatId)).toBe(false);

    // What the phone does on returning: reads, sees itself away, says it's back.
    expect(here(body(await phone(gone.n).view(table.id)), gone.seatId)).toBe(false);
    world.sent = [];
    const back = body(await phone(gone.n).act(table.id, { type: "return" }));
    expect(here(back, gone.seatId)).toBe(true);
    expect(back.changed).toBe(true);
    expect(world.sent.filter((s) => s.event === "state")).toHaveLength(1);
    // Already here: nothing to save, nothing to tell.
    expect(body(await phone(gone.n).act(table.id, { type: "return" })).changed).toBe(false);
    expect(world.sent.filter((s) => s.event === "state")).toHaveLength(1);
  });
});

describe("rematch", () => {
  const finished = async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    await phone(2).act(table.id, { type: "leave" });
    let end = body(await phone(1).view(table.id)) as GamePayload;
    // Seen missing at 45 s, forfeit on a later move once 75 s have passed; moves come as each clock runs out.
    for (let i = 0; i < 8 && end.view.phase !== "complete"; i += 1) {
      await advanceClock(Math.max(0, (dueAt(end.view) ?? 0) - (await serverNow())) + 100);
      const moved = body(await phone(1).advance(table.id, end.view.phaseKey)) as GamePayload;
      end = moved.view ? moved : (body(await phone(1).view(table.id)) as GamePayload);
    }
    expect(end.view.phase).toBe("complete");
    return new Set(Object.values(end.people).map((p) => p.name));
  };

  it("the first to tap opens a game, the next joins it on their own side", async () => {
    const names = await finished();
    const first = body(await rematch(phone(1), "regulars", names));
    expect(first.view).toMatchObject({ phase: "lobby" });
    const second = body(await rematch(phone(2), "walk_ins", names));
    expect(second.gameId).toBe(first.gameId);
    expect(second.view.seats.map((s) => s.team)).toEqual(["regulars", "walk_ins"]);
  });

  it("leaves other people's open games alone", async () => {
    const names = await finished();
    const stranger = body(await phone(5).create("regulars"));
    expect(body(await rematch(phone(1), "regulars", names)).gameId).not.toBe(stranger.gameId);
  });

  it("two taps at once end in one game", async () => {
    const names = await finished();
    const one = phone(1);
    const two = phone(2);
    // Both look before either has opened one.
    const raced: CrowdSourcedApi = { ...one, lobbies: vi.fn(one.lobbies).mockImplementationOnce(async () => {
      const list = body(await one.lobbies());
      body(await rematch(two, "walk_ins", names));
      await passTime({ id: "00000000-0000-4000-8000-000000000000", code: "", players: [] }, 10);
      return { ok: true, body: list };
    }) };
    const met = body(await rematch(raced, "regulars", names));
    expect(met.view.seats.map((s) => s.team).sort()).toEqual(["regulars", "walk_ins"]);
    expect(body(await phone(6).lobbies()).lobbies).toHaveLength(1);
  });

  it("says so when their side of it is full, and gives nobody a seat twice", async () => {
    const names = await finished();
    const open = body(await rematch(phone(1), "regulars", names));
    for (const n of [5, 6, 7, 8, 9]) body(await phone(n).join(open.code, "walk_ins"));
    expect(await rematch(phone(2), "walk_ins", names)).toMatchObject({ ok: false, code: "full" });
    expect(body(await phone(2).lobbies()).mine).toBeNull();
  });
});
