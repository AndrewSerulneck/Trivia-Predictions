import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  REVEAL_INTERVAL_MS,
  SOLVED_HOLD_MS,
  MATCH_STANDINGS_MS,
  STALE_MATCH_MS,
  snatchphraseChannelName,
} from "@/lib/snatchphraseShared";
import {
  S, T0, advance, answerOf, api, closeWorld, cookieFor, eventsSent, openWorld, query, setClock, uid, world, wrongFor, SECRET,
} from "./helpers/snatchphraseServer";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/snatchphraseServer")).fakeAdmin }));

// Prize campaigns: their own module and tests; here only who calls it, how often, and with what.
const campaign = vi.hoisted(() => ({ calls: [] as Record<string, unknown>[], multiplier: 1, crash: false }));
vi.mock("@/lib/challengeCampaigns", () => ({
  applyChallengeCampaignPoints: async (params: { basePoints: number } & Record<string, unknown>) => {
    campaign.calls.push(params);
    if (campaign.crash) throw new Error("campaigns are down");
    return { finalPoints: Math.round(params.basePoints * campaign.multiplier), multiplierApplied: campaign.multiplier, campaignUpdates: [] };
  },
}));

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  Object.assign(campaign, { calls: [], multiplier: 1, crash: false });
  await openWorld();
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const counts = async () =>
  (
    await query<{ matches: number; puzzles: number; attempts: number; steps: number; open: number }>(
      `select (select count(*)::int from snatchphrase_matches) matches, (select count(*)::int from snatchphrase_puzzles) puzzles,
        (select count(*)::int from snatchphrase_attempts) attempts,
        (select coalesce(sum(broadcast_step), 0)::int from snatchphrase_puzzles) steps,
        (select count(*)::int from snatchphrase_puzzles where status = 'open') open`,
    )
  )[0];
const pointsOf = async (n: number): Promise<number> => (await query<{ points: number }>(`select points from users where id = $1`, [uid(n)]))[0].points;

/** Starts a match at v1 by player 1's game page; returns the first puzzle. */
const start = async () => {
  const { body } = await api.state(1);
  expect(body.state.phase).toBe("open");
  const puzzle = body.state.puzzle!;
  return { puzzle, ...(await answerOf(puzzle.id)) };
};

describe("the switch", () => {
  it("off: every route is a 404 and reads nothing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "");
    expect((await api.state(1)).status).toBe(404);
    expect((await api.state(1, { peek: true })).status).toBe(404);
    expect((await api.kick(1)).status).toBe(404);
    expect((await api.guess(1, uid(700), "ANYTHING")).status).toBe(404);
    expect(world.calls).toEqual([]);
  });
});

describe("sleeping and waking (D1)", () => {
  it("peeks never create, start, advance or broadcast anything", async () => {
    for (const reply of [await api.state(1, { peek: true }), await api.state(null), await api.state(null, { peek: true })]) {
      expect(reply.status).toBe(200);
      expect(reply.body.state).toMatchObject({ phase: "idle", live: false, puzzle: null });
      expect(reply.headers.get("cache-control")).toBe("no-store");
    }
    expect(await counts()).toMatchObject({ matches: 0, puzzles: 0 });
    expect(world.calls.filter((c) => c === "snatchphrase_drive")).toEqual([]);

    await start();
    const before = await counts();
    world.sent = [];
    for (let t = 0; t < 400; t += 7) {
      await setClock(T0 + t * S);
      await api.state(2, { peek: true });
      await api.state(null);
    }
    expect(await counts()).toEqual(before);
    expect(world.sent).toEqual([]);
  });

  it("the open game page starts a match: puzzle 1, a blank board, one puzzle_started", async () => {
    const { body } = await api.state(1);
    const { state } = body;
    expect(state).toMatchObject({
      phase: "open",
      live: true,
      puzzlesPerMatch: 5,
      realtimeChannel: snatchphraseChannelName("v1"),
      viewer: { eliminated: false, solved: false, matchPoints: 0 },
      phaseEndsAtMs: T0 + REVEAL_INTERVAL_MS,
    });
    expect(state.puzzle).toMatchObject({ index: 1, startedAtMs: T0, revealed: [], step: 0, phrase: null, winner: null });
    expect(state.serverNowMs).toBeGreaterThanOrEqual(T0);
    expect(eventsSent()).toHaveLength(1);
    expect(eventsSent("puzzle_started")[0]).toMatchObject({
      topic: snatchphraseChannelName("v1"),
      payload: { matchId: state.matchId, puzzle: { id: state.puzzle!.id, revealed: [], phrase: null } },
    });
    // A second page at the same moment joins the same puzzle; nothing new starts.
    const second = await api.state(2);
    expect(second.body.state.puzzle?.id).toBe(state.puzzle!.id);
    expect(await counts()).toMatchObject({ matches: 1, puzzles: 1 });
    expect(eventsSent()).toHaveLength(1);
  });

  it("a venue that doesn't exist is a 404 to a driver and idle to a peek", async () => {
    expect((await api.state(1, { venueId: "nowhere" })).status).toBe(404);
    expect((await api.state(1, { venueId: "nowhere", peek: true })).body.state.phase).toBe("idle");
    expect((await api.state(1, { venueId: "" })).status).toBe(400);
  });

  it("an empty bank starts nothing", async () => {
    await query(`set role postgres`);
    await query(`update snatchphrase_bank set status = 'retired'`);
    await query(`set role service_role`);
    expect((await api.state(1)).body.state.phase).toBe("idle");
    expect(await counts()).toMatchObject({ matches: 0, puzzles: 0 });
  });
});

describe("letters (kick → one broadcast per step, D15)", () => {
  it("five phones kick at once; one letters_revealed goes out, with only due letters", async () => {
    const { puzzle, answer, order } = await start();
    world.sent = [];
    await setClock(T0 + 10 * S + 400);
    const replies = await Promise.all([1, 2, 3, 4, 5].map((n) => api.kick(n)));
    const letters = eventsSent("letters_revealed");
    expect(letters).toHaveLength(1);
    expect(letters[0].payload).toEqual({ puzzleId: puzzle.id, step: 1, revealed: [{ position: order[0], letter: answer[order[0]] }] });
    for (const { status, body } of replies) {
      expect(status).toBe(200);
      expect(body.state.puzzle?.revealed).toEqual([{ position: order[0], letter: answer[order[0]] }]);
      expect(body.state.phaseEndsAtMs).toBe(T0 + 20 * S);
    }
    // A late kick for the same step does nothing new.
    await advance(3 * S);
    await api.kick(6);
    expect(eventsSent("letters_revealed")).toHaveLength(1);
    // Two boundaries missed: the next kick sends the full list, not a delta.
    await setClock(T0 + 31 * S);
    await api.kick(1);
    expect(eventsSent("letters_revealed")[1].payload).toEqual({
      puzzleId: puzzle.id,
      step: 3,
      revealed: order.slice(0, 3).map((position) => ({ position, letter: answer[position] })),
    });
  });

  it("an ended, unsolved puzzle broadcasts puzzle_ended once, with the phrase", async () => {
    const { puzzle, phrase } = await start();
    await setClock(puzzle.endsAtMs + 200);
    await Promise.all([1, 2, 3].map((n) => api.kick(n)));
    const ended = eventsSent("puzzle_ended");
    expect(ended).toHaveLength(1);
    expect(ended[0].payload).toMatchObject({ puzzle: { id: puzzle.id, status: "unsolved", phrase, winner: null } });
    const { body } = await api.state(4);
    expect(body.state).toMatchObject({ phase: "hold", puzzle: { status: "unsolved", phrase } });
  });
});

describe("guessing", () => {
  it("wrong knocks a player out of this puzzle only; a repeat costs nothing more; nobody is told", async () => {
    const { puzzle, answer } = await start();
    await setClock(T0 + 12 * S);
    world.sent = [];
    const wrong = wrongFor(answer);
    expect((await api.guess(2, puzzle.id, wrong)).body).toMatchObject({ outcome: "wrong", state: { viewer: { eliminated: true } } });
    expect((await api.guess(2, puzzle.id, wrong)).body.outcome).toBe("wrong");
    expect((await api.guess(2, puzzle.id, answer)).body.outcome).toBe("eliminated");
    expect((await api.state(2)).body.state.viewer?.eliminated).toBe(true);
    expect((await api.state(3)).body.state.viewer?.eliminated).toBe(false);
    // The page's GET revealed the 12 s letter; nothing about the wrong guess went out.
    expect(world.sent.map((s) => s.event)).toEqual(["letters_revealed"]);
    expect(JSON.stringify(world.sent)).not.toMatch(new RegExp(`${uid(2)}|player2|${wrong}`));
    expect(await pointsOf(2)).toBe(0);
  });

  it("an incomplete board is invalid and costs no strike", async () => {
    const { puzzle, answer } = await start();
    await setClock(T0 + 12 * S);
    expect((await api.guess(2, puzzle.id, answer.slice(1))).body.outcome).toBe("invalid");
    expect((await api.guess(2, puzzle.id, "")).body.outcome).toBe("invalid");
    expect((await api.guess(2, puzzle.id, answer)).body.outcome).toBe("solved");
  });

  it("the first right answer wins 10 + hidden letters, once; the Prize campaign is applied once", async () => {
    const { puzzle, answer, phrase } = await start();
    campaign.multiplier = 2;
    await setClock(T0 + 25 * S);
    world.sent = [];
    const hidden = answer.length - 2;
    // Typed loosely: case, spaces and punctuation don't matter (D4).
    const won = await api.guess(3, puzzle.id, ` ${phrase.toLowerCase()} `);
    expect(won.body).toMatchObject({ ok: true, outcome: "solved", hiddenAtSolve: hidden, points: (10 + hidden) * 2 });
    expect(won.body.state).toMatchObject({
      phase: "hold",
      viewer: { solved: true, matchPoints: (10 + hidden) * 2 },
      puzzle: { status: "solved", phrase, winner: { name: "player3", isMe: true, points: (10 + hidden) * 2 } },
    });
    expect(await pointsOf(3)).toBe((10 + hidden) * 2);
    expect(campaign.calls).toEqual([{ userId: uid(3), venueId: "v1", gameType: "snatchphrase", basePoints: 10 + hidden }]);
    const solved = eventsSent("puzzle_solved");
    expect(solved).toHaveLength(1);
    expect(solved[0].payload).toMatchObject({ puzzle: { phrase, winner: { name: "player3", isMe: false, points: (10 + hidden) * 2 } } });
    expect(JSON.stringify(solved[0].payload)).not.toContain(uid(3));

    // The winner's retry: same answer, no second payment, no second campaign accrual, no second broadcast.
    const retry = await api.guess(3, puzzle.id, answer);
    expect(retry.body).toMatchObject({ outcome: "solved", points: (10 + hidden) * 2 });
    expect(await pointsOf(3)).toBe((10 + hidden) * 2);
    expect(campaign.calls).toHaveLength(1);
    expect(eventsSent("puzzle_solved")).toHaveLength(1);

    // Everyone after: already solved, with the winner's name.
    expect((await api.guess(4, puzzle.id, answer)).body).toMatchObject({ outcome: "already_solved", winnerName: "player3" });
    expect((await api.guess(5, puzzle.id, wrongFor(answer))).body.outcome).toBe("already_solved");
    expect(await pointsOf(4)).toBe(0);
  });

  it("a crashed campaign still pays base points", async () => {
    const { puzzle, answer } = await start();
    campaign.crash = true;
    await setClock(T0 + 55 * S);
    const won = await api.guess(1, puzzle.id, answer);
    expect(won.body.points).toBe(10 + answer.length - 5);
    expect(await pointsOf(1)).toBe(10 + answer.length - 5);
  });

  it("a guess at the last letter's moment is closed; just before it counts", async () => {
    const { puzzle, answer } = await start();
    await setClock(puzzle.endsAtMs - 1);
    expect((await api.guess(1, puzzle.id, answer)).body).toMatchObject({ outcome: "solved", hiddenAtSolve: 1 });

    await setClock(puzzle.endsAtMs + SOLVED_HOLD_MS);
    const next = (await api.kick(1)).body.state.puzzle!;
    expect(next.index).toBe(2);
    const second = await answerOf(next.id);
    await setClock(next.endsAtMs);
    expect((await api.guess(2, next.id, second.answer)).body.outcome).toBe("closed");
    expect(await pointsOf(2)).toBe(0);
  });

  it("a guess for a puzzle the room has moved past is stale, with the fresh state", async () => {
    const { puzzle, answer } = await start();
    await setClock(T0 + 15 * S);
    await api.guess(1, puzzle.id, answer);
    await advance(SOLVED_HOLD_MS);
    const next = (await api.kick(2)).body.state.puzzle!;
    expect(next.index).toBe(2);
    const stale = await api.guess(3, puzzle.id, answer);
    expect(stale.body).toMatchObject({ outcome: "stale", state: { puzzle: { id: next.id, index: 2 } } });
    expect(stale.body.winnerName).toBeUndefined();
  });

  it("a player from another bar can't play this one", async () => {
    const { puzzle, answer } = await start();
    await setClock(T0 + 15 * S);
    expect((await api.guess(12, puzzle.id, answer)).body.outcome).toBe("not_found");
    expect((await api.guess(12, puzzle.id, answer, { venueId: "v2" })).body.outcome).toBe("not_found");
    expect(await pointsOf(12)).toBe(0);
  });

  it("rejects a malformed request before touching the database", async () => {
    const before = world.calls.length;
    expect((await api.guess(1, "not-a-uuid", "X")).status).toBe(400);
    expect((await api.guess(1, uid(1), "x".repeat(201))).status).toBe(400);
    expect(world.calls.length).toBe(before);
  });
});

describe("a whole match", () => {
  it("five puzzles, cards between them, standings, then a new match only when a page drives", async () => {
    let { puzzle, answer } = await start();
    const winners = [1, 2, 1, null, 3];
    for (let i = 0; i < 5; i += 1) {
      expect(puzzle.index).toBe(i + 1);
      const winner = winners[i];
      if (winner) {
        await setClock(puzzle.startedAtMs + 35 * S);
        expect((await api.guess(winner, puzzle.id, answer)).body.outcome).toBe("solved");
      } else {
        await setClock(puzzle.endsAtMs);
        await api.kick(1);
      }
      const closedAt = winner ? puzzle.startedAtMs + 35 * S : puzzle.endsAtMs;
      await setClock(closedAt + SOLVED_HOLD_MS - 1);
      expect((await api.kick(1)).body.state.phase).toBe("hold");
      await setClock(closedAt + SOLVED_HOLD_MS);
      const { state } = (await api.kick(2)).body;
      if (i < 4) {
        expect(state.phase).toBe("open");
        puzzle = state.puzzle!;
        ({ answer } = await answerOf(puzzle.id));
      } else {
        expect(state.phase).toBe("standings");
        expect(state.standings[0]).toMatchObject({ name: "player1", solves: 2 });
        expect(state.standings.map((s) => s.name).sort()).toEqual(["player1", "player2", "player3"]);
        expect(state.standings.every((s, k, all) => k === 0 || all[k - 1].points >= s.points)).toBe(true);
        const complete = eventsSent("match_complete");
        expect(complete).toHaveLength(1);
        expect(complete[0].payload).toMatchObject({ matchId: state.matchId });
        expect(JSON.stringify(complete[0].payload)).not.toMatch(/00000000-0000-4000-8000/);
        const [match] = await query<{ status: string; completed_at: string }>(`select status, completed_at from snatchphrase_matches`);
        expect(match.status).toBe("complete");
        expect(Date.parse(match.completed_at)).toBe(closedAt);

        // Standings hold for 30 s, even for a page that drives; then the next drive starts a new match.
        await setClock(closedAt + SOLVED_HOLD_MS + MATCH_STANDINGS_MS - 1);
        expect((await api.state(4)).body.state.phase).toBe("standings");
        expect(await counts()).toMatchObject({ matches: 1, puzzles: 5 });
        // Nobody drives: a peek reads idle.
        await setClock(closedAt + SOLVED_HOLD_MS + MATCH_STANDINGS_MS);
        expect((await api.state(4, { peek: true })).body.state.phase).toBe("idle");
        const next = (await api.state(4)).body.state;
        expect(next).toMatchObject({ phase: "open", puzzle: { index: 1 } });
        expect(next.matchId).not.toBe(state.matchId);
      }
    }
    const shown = await query<{ bank_id: string }>(`select bank_id from snatchphrase_puzzles`);
    expect(new Set(shown.map((r) => r.bank_id)).size).toBe(6);
  });

  it("standings rank by points", async () => {
    const { puzzle, answer } = await start();
    await setClock(T0 + 15 * S);
    await api.guess(2, puzzle.id, answer);
    const { body } = await api.state(1);
    expect(body.state.standings).toEqual([{ name: "player2", solves: 1, points: 10 + answer.length - 1, isMe: false }]);
  });
});

describe("staleness, repair, no-repeat", () => {
  it("a room nobody drove for 10 minutes is abandoned and starts fresh; a peek reads idle meanwhile", async () => {
    const { puzzle } = await start();
    await setClock(T0 + STALE_MATCH_MS + S);
    expect((await api.state(1, { peek: true })).body.state.phase).toBe("idle");
    const { state } = (await api.state(1)).body;
    expect(state).toMatchObject({ phase: "open", puzzle: { index: 1 } });
    expect(state.puzzle?.id).not.toBe(puzzle.id);
    const matches = await query<{ status: string }>(`select status from snatchphrase_matches order by started_at`);
    expect(matches.map((m) => m.status)).toEqual(["abandoned", "active"]);
    const [old] = await query<{ status: string }>(`select status from snatchphrase_puzzles where id = $1`, [puzzle.id]);
    expect(old.status).toBe("unsolved");
  });

  it("a solve whose payment failed is paid base points by a later drive, once", async () => {
    const { puzzle, answer } = await start();
    campaign.multiplier = 3;
    world.rpcOverride = (name) => (name === "snatchphrase_credit_points" ? { data: null, error: { message: "timeout" } } : null);
    await setClock(T0 + 15 * S);
    expect((await api.guess(1, puzzle.id, answer)).body.outcome).toBe("solved");
    expect(await pointsOf(1)).toBe(0);
    world.rpcOverride = null;

    await advance(29 * S);
    await api.kick(2);
    expect(await pointsOf(1)).toBe(0);
    await advance(2 * S);
    await Promise.all([api.kick(2), api.kick(3)]);
    const base = 10 + answer.length - 1;
    expect(await pointsOf(1)).toBe(base);
    await advance(10 * S);
    await api.kick(2);
    expect(await pointsOf(1)).toBe(base);
  });

  it("doesn't repeat a puzzle at a venue within 30 days while the bank lasts, then reuses the oldest", async () => {
    // 30 fixtures = 6 matches without a repeat.
    let t = T0;
    const seen: string[] = [];
    for (let m = 0; m < 7; m += 1) {
      for (let i = 0; i < 5; i += 1) {
        const { state } = (await api.state(1)).body;
        expect(state.phase).toBe("open");
        const [row] = await query<{ bank_id: string; slug: string }>(
          `select p.bank_id, b.slug from snatchphrase_puzzles p join snatchphrase_bank b on b.id = p.bank_id where p.id = $1`,
          [state.puzzle!.id],
        );
        seen.push(row.bank_id);
        t = state.puzzle!.endsAtMs + SOLVED_HOLD_MS + (i === 4 ? MATCH_STANDINGS_MS : 0);
        await setClock(t);
      }
    }
    expect(new Set(seen.slice(0, 30)).size).toBe(30);
    // The 31st is the one shown longest ago: the first.
    expect(seen[30]).toBe(seen[0]);
    // Another venue has its own history.
    const other = (await api.state(10, { venueId: "v2" })).body.state;
    expect(other.phase).toBe("open");
  }, 30_000);
});

describe("who may drive and guess", () => {
  it("with sessions on: kick and guess need the session's own player; GET falls back to look-only", async () => {
    vi.stubEnv("SESSION_SECRET", SECRET);
    expect((await api.kick(null)).status).toBe(401);
    expect((await api.kick(1)).status).toBe(403);
    expect((await api.kick(1, { headers: cookieFor(2) })).status).toBe(403);
    expect((await api.guess(1, uid(700), "X", { headers: cookieFor(2) })).status).toBe(403);
    expect((await api.guess(1, uid(700), "X")).status).toBe(403);
    expect((await api.state(1, { headers: cookieFor(2) })).body.state.phase).toBe("idle");
    expect(await counts()).toMatchObject({ matches: 0 });
    expect((await api.state(1, { headers: cookieFor(1) })).body.state.phase).toBe("open");
    expect((await api.kick(1, { headers: cookieFor(1) })).status).toBe(200);
  });

  it("with presence enforced: a player not at the bar looks but can't drive or guess", async () => {
    vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "true");
    expect((await api.state(1)).body.state.phase).toBe("idle");
    expect((await api.kick(1)).body.state.phase).toBe("idle");
    expect(await counts()).toMatchObject({ matches: 0 });

    world.presence = { status: "active", expires_at: new Date(Date.now() + 60_000).toISOString() };
    const { puzzle, answer } = await start();
    world.presence = null;
    await setClock(T0 + 15 * S);
    const refused = await api.guess(1, puzzle.id, answer);
    expect(refused.status).toBeGreaterThanOrEqual(400);
    expect(refused.headers.get("cache-control")).toBe("no-store");
    expect(await counts()).toMatchObject({ attempts: 0 });
  });
});
