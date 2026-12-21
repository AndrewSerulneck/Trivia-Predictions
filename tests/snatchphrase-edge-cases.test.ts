import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MATCH_STANDINGS_MS, PUZZLES_PER_MATCH, SOLVED_HOLD_MS } from "@/lib/snatchphraseShared";
import {
  S, T0, advance, answerOf, api, closeWorld, eventsSent, openWorld, query, setClock, uid, world, wrongFor,
} from "./helpers/snatchphraseServer";

// The edge cases of docs/snatchphrase-plan.md Phase 6 that need the real routes on the real SQL and aren't already in
// tests/api.snatchphrase.test.ts: arriving late, coming back after a strike (reload, second phone, second tab), and a
// player deleted in the middle of a match.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/snatchphraseServer")).fakeAdmin }));
vi.mock("@/lib/challengeCampaigns", () => ({
  applyChallengeCampaignPoints: async ({ basePoints }: { basePoints: number }) => ({ finalPoints: basePoints }),
}));

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  await openWorld();
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const start = async () => {
  const puzzle = (await api.state(1)).body.state.puzzle!;
  return { puzzle, ...(await answerOf(puzzle.id)) };
};

/** What account deletion does to the rows (the database's own role, not the server's). */
const deletePlayer = async (n: number): Promise<void> => {
  await world.db!.exec("reset role");
  await world.db!.query(`delete from users where id = $1`, [uid(n)]);
  await world.db!.exec("set role service_role");
};

const pointsOf = async (n: number): Promise<number | undefined> =>
  (await query<{ points: number }>(`select points from users where id = $1`, [uid(n)]))[0]?.points;

describe("late joiner", () => {
  it("gets the board and every letter due so far, even ones nobody was sent, and can answer at once", async () => {
    const { puzzle, answer, order } = await start();
    await setClock(T0 + 35 * S); // three letters are due; no phone has kicked since the start
    const { state } = (await api.state(2)).body;
    expect(state.puzzle).toMatchObject({ id: puzzle.id, layout: puzzle.layout, step: 3, status: "open", phrase: null });
    expect(state.puzzle?.revealed).toEqual(order.slice(0, 3).map((position) => ({ position, letter: answer[position] })));
    expect(state.viewer).toEqual({ eliminated: false, solved: false, matchPoints: 0 });
    // Their arrival brought everyone else up to date, with the full list.
    expect(eventsSent("letters_revealed").map((e) => e.payload.step)).toEqual([3]);

    const won = (await api.guess(2, puzzle.id, answer)).body;
    expect(won).toMatchObject({ outcome: "solved", hiddenAtSolve: answer.length - 3, points: 10 + answer.length - 3 });
  });

  it("arriving during the answer card sees the answer and who got it, and isn't marked out", async () => {
    const { puzzle, answer, phrase } = await start();
    await setClock(T0 + 12 * S);
    await api.guess(1, puzzle.id, answer);
    await advance(2 * S);
    const { state } = (await api.state(2)).body;
    expect(state).toMatchObject({ phase: "hold", puzzle: { id: puzzle.id, phrase, winner: { name: "player1", isMe: false } } });
    expect(state.viewer).toEqual({ eliminated: false, solved: false, matchPoints: 0 });
  });
});

describe("out stays out: reload, second phone, second tab", () => {
  it("every way back says out, and the right answer is refused", async () => {
    const { puzzle, answer } = await start();
    await setClock(T0 + 12 * S);
    expect((await api.guess(2, puzzle.id, wrongFor(answer))).body.outcome).toBe("wrong");

    // A reload or a second phone is just another GET for the same player; nothing about them is kept on the device.
    for (const reply of [await api.state(2), await api.state(2, { peek: true }), await api.kick(2)]) {
      expect(reply.body.state.viewer?.eliminated).toBe(true);
    }
    // A second tab that never heard: it submits, and learns from the reply.
    const tab = (await api.guess(2, puzzle.id, answer)).body;
    expect(tab).toMatchObject({ outcome: "eliminated", state: { viewer: { eliminated: true }, puzzle: { status: "open", phrase: null } } });
    expect((await query<{ n: number }>(`select count(*)::int n from snatchphrase_attempts`))[0].n).toBe(1);

    // Back in for the next puzzle.
    await api.guess(1, puzzle.id, answer);
    await advance(SOLVED_HOLD_MS);
    const next = (await api.state(2)).body.state;
    expect(next).toMatchObject({ phase: "open", puzzle: { index: 2 }, viewer: { eliminated: false } });
  });
});

describe("a player deleted mid-match", () => {
  it("the puzzle stays solved without a name, they leave the standings, and the match finishes", async () => {
    const first = await start();
    await setClock(T0 + 12 * S);
    expect((await api.guess(2, first.puzzle.id, first.answer)).body.outcome).toBe("solved");
    await deletePlayer(2);

    const card = (await api.state(1)).body.state;
    expect(card).toMatchObject({ phase: "hold", standings: [] });
    expect(card.puzzle?.winner).toMatchObject({ name: null, isMe: false, points: 10 + first.answer.length - 1 });
    // Their phone, still open: it can't guess any more.
    await advance(SOLVED_HOLD_MS);
    let state = (await api.state(1)).body.state;
    const second = await answerOf(state.puzzle!.id);
    expect((await api.guess(2, state.puzzle!.id, second.answer)).body.outcome).toBe("not_found");

    for (let index = 2; index <= PUZZLES_PER_MATCH; index += 1) {
      expect(state).toMatchObject({ phase: "open", puzzle: { index } });
      await advance(12 * S);
      const { answer } = await answerOf(state.puzzle!.id);
      expect((await api.guess(1, state.puzzle!.id, answer)).body.outcome).toBe("solved");
      await advance(SOLVED_HOLD_MS);
      state = (await api.kick(1)).body.state;
    }
    expect(state.phase).toBe("standings");
    expect(state.standings).toMatchObject([{ name: "player1", solves: PUZZLES_PER_MATCH - 1, isMe: true }]);
    await advance(MATCH_STANDINGS_MS);
    expect((await api.kick(1)).body.state).toMatchObject({ phase: "open", puzzle: { index: 1 } });
  });

  it("deleted before their points landed: nobody is paid and repair stops asking", async () => {
    const { puzzle, answer } = await start();
    world.rpcOverride = (name) => (name === "snatchphrase_credit_points" ? { data: null, error: { message: "timeout" } } : null);
    await setClock(T0 + 12 * S);
    expect((await api.guess(2, puzzle.id, answer)).body.outcome).toBe("solved");
    await deletePlayer(2);
    world.rpcOverride = null;

    await advance(31 * S);
    world.calls = [];
    expect((await api.kick(1)).status).toBe(200);
    expect(world.calls.filter((c) => c === "snatchphrase_credit_points")).toHaveLength(1);
    const [row] = await query<{ points_awarded: number }>(`select points_awarded from snatchphrase_puzzles where id = $1`, [puzzle.id]);
    expect(row.points_awarded).toBe(0);
    expect(await pointsOf(1)).toBe(0);

    world.calls = [];
    await advance(10 * S);
    await api.kick(1);
    expect(world.calls).not.toContain("snatchphrase_credit_points");
  });
});
