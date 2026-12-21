import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RULES_UNDER_TEST, hiddenWords } from "./helpers/crowdSourcedScan";
import { dueAt } from "@/lib/crowdSourced/seat";
import { openaiResponse } from "./helpers/openaiReply";
import {
  advanceClock, api, closeWorld, openWorld, passTime, query, runUntil, seatPlayers, secretBoards, serverNow, startGame, uid, world,
  type Reply, type Table,
} from "./helpers/crowdSourcedServer";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/crowdSourcedServer")).fakeAdmin }));
const judge = vi.hoisted(() => ({ crash: false }));
vi.mock("@/lib/crowdSourced/judge", async (original) => {
  const real = await original<typeof import("@/lib/crowdSourced/judge")>();
  return { ...real, judgeSubmissions: async (...args: Parameters<typeof real.judgeSubmissions>) => {
    if (judge.crash) throw new Error("the judge is down");
    return real.judgeSubmissions(...args);
  } };
});

// OpenAI never gets a real request: this answers for it.
const ai = vi.hoisted(() => ({ asked: [] as string[], status: 200, reply: { answerId: "none", unsafe: false } }));
const openai = async (url: unknown, init?: RequestInit): Promise<Response> => {
  expect(String(url)).toBe("https://api.openai.com/v1/responses");
  ai.asked.push((JSON.parse(String(init?.body)) as { input: string }).input);
  return ai.status === 200
    ? openaiResponse(JSON.stringify(ai.reply), { input: 400, output: 20 })
    : new Response("{}", { status: ai.status, headers: { "retry-after": "0.001" } });
};

const SECRET = "test-secret";
const cookie = (n: number): Record<string, string> => {
  const payload = Buffer.from(JSON.stringify({ uid: uid(n) })).toString("base64url");
  return { cookie: `tp_sess=${payload}.${createHmac("sha256", SECRET).update(payload).digest("base64url")}` };
};
const version = async (id: string): Promise<number> => (await query<{ version: number }>(`select version from crowd_sourced_games where id = $1`, [id]))[0].version;
const seatCount = async (id: string): Promise<number> => (await query(`select 1 from crowd_sourced_seats where game_id = $1`, [id])).length;

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "");
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  vi.stubGlobal("fetch", openai);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  judge.crash = false;
  Object.assign(ai, { asked: [], status: 200, reply: { answerId: "none", unsafe: false } });
  await openWorld();
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const everyRoute = (id: string, code: string, n: number): (() => Promise<Reply>)[] => [
  () => api.list(n), () => api.create(n), () => api.join(n, code), () => api.view(n, id),
  () => api.act(n, id, { type: "start" }), () => api.act(n, id, { type: "leave" }), () => api.act(n, id, { type: "return" }),
  () => api.act(n, id, { type: "submit", phaseKey: "turn:1", submissionId: "x", text: "y" }),
  () => api.suggest(n, id, { id: "x", turnKey: "t1", text: "y" }), () => api.advance(n, id), () => api.advance(n, id, "lobby:0"),
];

describe("the switch", () => {
  it("off: every route is a 404 and reads nothing", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    for (const call of everyRoute(uid(900), "BCDF", 1)) expect((await call()).status).toBe(404);
    expect(world.calls).toEqual([]);
  });

  it("rehearsal: only at a hidden bar", async () => {
    const { body } = await api.create(1);
    const hidden = await api.create(30);
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "true");
    expect((await api.view(30, hidden.body.gameId)).status).toBe(200);
    expect((await api.create(31)).status).toBe(200);
    for (const n of [1, 2]) {
      for (const call of everyRoute(body.gameId, body.code, n)) expect((await call()).status).toBe(404);
    }
  });
});

describe("who may do what", () => {
  it("refuses someone else's id, a missing session, and a made-up one", async () => {
    vi.stubEnv("SESSION_SECRET", SECRET);
    const ours = await api.create(1, "regulars", cookie(1));
    expect(ours.status).toBe(200);
    expect((await api.create(2, "regulars", cookie(1))).status).toBe(403);
    expect((await api.view(1, ours.body.gameId, cookie(2))).status).toBe(403);
    for (const call of everyRoute(ours.body.gameId, ours.body.code, 1)) expect((await call()).status).toBe(403);
    expect((await api.create(1, "regulars", { cookie: `${cookie(1).cookie}x` })).status).toBe(403);
    expect(await version(ours.body.gameId)).toBe(2);
  });

  it("answers 401 without an id, and 403 for an id nobody has", async () => {
    const { POST } = await import("@/app/api/crowd-sourced/lobbies/route");
    expect((await POST(api.raw.post({ team: "regulars" }))).status).toBe(401);
    expect((await POST(api.raw.post({ userId: "1 or 1=1", team: "regulars" }))).status).toBe(401);
    for (const call of [() => api.list(77), () => api.create(77), () => api.join(77, "BCDF")]) {
      expect(await call()).toMatchObject({ status: 403, body: { code: "no_profile" } });
    }
  });

  it("gives a player who isn't in the game nothing about it", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    const before = await version(table.id);
    for (const call of everyRoute(table.id, "ZZZZ", 3).slice(3)) {
      const reply = await call();
      expect(reply.status).toBe(403);
      expect(reply.text).toBe('{"ok":false,"code":"not_in_game"}');
    }
    expect(await version(table.id)).toBe(before);
  });

  it("keeps another bar out: the code isn't found, and neither lobby is listed", async () => {
    const { body } = await api.create(1);
    expect(await api.join(20, body.code)).toMatchObject({ status: 404, body: { code: "no_game" } });
    expect((await api.list(20)).body.lobbies).toEqual([]);
    expect((await api.list(3)).body.lobbies).toEqual([{
      code: body.code, host: "Player 1", regulars: 1, walkIns: 0, names: { regulars: null, walk_ins: null }, seats: [{ name: "Player 1", team: "regulars", away: false }],
    }]);
    expect(await seatCount(body.gameId)).toBe(1);
  });

  it("wants players at the bar for every move, but lets anyone leave", async () => {
    const table = await seatPlayers([1, 3], [2]);
    vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "true");
    const before = await version(table.id);
    const moves: (() => Promise<Reply>)[] = [
      () => api.create(4), () => api.join(4, table.code), () => api.act(1, table.id, { type: "start" }),
      () => api.act(1, table.id, { type: "switch_team", team: "walk_ins" }), () => api.act(1, table.id, { type: "return" }),
      () => api.act(1, table.id, { type: "submit", phaseKey: "x", submissionId: "x", text: "y" }),
      () => api.suggest(1, table.id, { id: "x", turnKey: "t1", text: "y" }),
    ];
    for (const move of moves) {
      const reply = await move();
      expect(reply).toMatchObject({ status: 403, body: { code: "VENUE_PRESENCE_REQUIRED" } });
      expect(reply.headers.get("cache-control")).toBe("private, no-store");
    }
    world.presence = { status: "active", expires_at: "2000-01-01T00:00:00Z" };
    expect((await moves[2]()).body.code).toBe("VENUE_PRESENCE_EXPIRED");
    expect(await version(table.id)).toBe(before);
    world.presence = null;
    expect((await api.act(3, table.id, { type: "leave" })).status).toBe(200);
    world.presence = { status: "active", expires_at: "2999-01-01T00:00:00Z" };
    expect((await api.act(1, table.id, { type: "start" })).status).toBe(200);
  });

  it("limits opening, joining and flooding a game", async () => {
    const table = await seatPlayers([1], [2]);
    world.limited = true;
    expect(await api.create(3)).toMatchObject({ status: 429, body: { code: "limited" } });
    expect(await api.join(3, table.code)).toMatchObject({ status: 429, body: { code: "limited" } });
    await query(`update crowd_sourced_seats set rate_calls = 120 where seat_id = $1`, [table.players[1].seatId]);
    // Everything done in a game but leaving it (the third of these; its own test is below).
    for (const call of everyRoute(table.id, table.code, 2).slice(3).filter((_, i) => i !== 2)) expect((await call()).status).toBe(429);
    expect((await api.view(1, table.id)).status).toBe(200);
    await advanceClock(61_000);
    expect((await api.view(2, table.id)).status).toBe(200);
  });

  it("never refuses a player who is leaving, however much their phone has sent (F9)", async () => {
    const table = await seatPlayers([1, 3], [2]);
    const { phaseKey } = await startGame(table);
    await query(`update crowd_sourced_seats set rate_calls = 500, rate_started_at = public.test_now() where game_id = $1`, [table.id]);

    for (const refused of [
      await api.act(1, table.id, { type: "submit", phaseKey, submissionId: "a1", text: "x" }),
      await api.act(1, table.id, { type: "start" }),
      await api.advance(1, table.id, phaseKey),
    ]) expect(refused).toMatchObject({ status: 429, body: { code: "limited" } });

    expect((await api.act(1, table.id, { type: "leave" })).status).toBe(200);
    expect((await api.list(1)).body.mine).toBeNull();

    // Saying it again costs a read and changes nothing.
    world.calls = [];
    expect(await api.act(1, table.id, { type: "leave" })).toMatchObject({ status: 403, body: { code: "not_in_game" } });
    expect(world.calls).not.toContain("crowd_sourced_commit");
  });

  it("fails closed when the limiter or the database is missing", async () => {
    const missing = { data: null, error: { code: "PGRST202", message: "no function" } };
    world.rpcOverride = (name) => (name === "claim_signup_attempt" ? missing : null);
    expect((await api.create(1)).status).toBe(503);
    world.rpcOverride = (name) => (name.startsWith("crowd_sourced") ? missing : null);
    for (const call of everyRoute(uid(900), "BCDF", 1)) {
      const reply = await call();
      expect(reply).toMatchObject({ status: 503, body: { ok: false, code: "unavailable" } });
      expect(reply.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  it("refuses nonsense", async () => {
    const table = await seatPlayers([1], [2]);
    const bad: (() => Promise<Reply>)[] = [
      () => api.create(3, "reds"), () => api.join(3, table.code, null), () => api.view(1, "1"), () => api.advance(1, "x"),
      () => api.act(1, table.id, { type: "win" }), () => api.act(1, table.id, { type: "switch_team", team: "reds" }),
      () => api.act(1, table.id, { type: "submit", phaseKey: "x", submissionId: "x" }),
      () => api.act(1, table.id, { type: "submit", phaseKey: "x".repeat(65), submissionId: "x", text: "y" }),
      () => api.act(1, table.id, { type: "submit", phaseKey: "x", submissionId: "x", text: "y".repeat(5000) }),
      () => api.suggest(1, table.id, { id: "x", turnKey: "t" }),
    ];
    for (const call of bad) expect([400, 401]).toContain((await call()).status);
    for (const code of ["", "BCD", "BCDFG", "ABCD", "B'DF", "%%%%"]) expect((await api.join(3, code)).status).toBe(404);
    expect((await api.join(3, ` ${table.code.toLowerCase()} `)).status).toBe(200);
  });

  it("takes only answer and idea ids a phone makes (CR1.3, F7)", async () => {
    const { table, up, mate, phaseKey, turnKey } = await atFirstTurn();
    for (const id of ["__proto__", "constructor.x", "a b", "x".repeat(65), "<script>", "ид"]) {
      expect((await api.act(up, table.id, { type: "submit", phaseKey, submissionId: id, text: "billfold" })).status, id).toBe(400);
      expect((await api.suggest(mate, table.id, { id, turnKey, text: "billfold" })).status, id).toBe(400);
    }
    expect(ai.asked).toEqual([]);
    // What `newId` makes, with and without `crypto.randomUUID`.
    expect((await api.suggest(mate, table.id, { id: "mk3f9x2a-4fzq1b8c0d", turnKey, text: "billfold" })).status).toBe(200);
    expect((await api.act(up, table.id, { type: "submit", phaseKey, submissionId: crypto.randomUUID(), text: "billfold" })).status).toBe(200);
  });

  it("a made-up id can't wipe the AI's verdicts, nor earn a free retry every turn (CR1.3, F7)", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "closing");
    const [board] = (await secretBoards(table.id)).slice(5);
    ai.reply = { answerId: (board.answers as unknown as { id: string }[])[0].id, unsafe: false };
    expect((await api.act(1, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: "__proto__", text: "nonsense" })).status).toBe(400);
    await api.act(1, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: "a1", text: "nonsense" });
    await api.act(2, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: "a2", text: "other words" });
    const shown = await runUntil(table, (v) => v.phase === "closing_reveal");
    expect(shown.closing?.result?.judged.every((j) => j.points > 0)).toBe(true);
  });
});

describe("the lobby", () => {
  it("opens, fills, switches and empties, telling everyone each time", async () => {
    const table = await seatPlayers([1, 3], [2]);
    expect(table.code).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/);
    const last = world.sent.at(-1);
    expect(last).toMatchObject({ event: "state", isPrivate: true, payload: { view: { phase: "lobby" } } });
    expect(Object.values(last?.payload.people as object).map((p) => (p as { name: string }).name).sort()).toEqual(["Player 1", "Player 2", "Player 3"]);
    expect(await api.act(3, table.id, { type: "switch_team", team: "walk_ins" })).toMatchObject({ status: 200, body: { changed: true, me: { team: "walk_ins" } } });
    expect((await api.act(3, table.id, { type: "leave" })).body.me).toBeNull();
    expect(await seatCount(table.id)).toBe(2);
    // The host passes on, and the last one out closes it.
    await api.act(1, table.id, { type: "leave" });
    expect((await api.view(2, table.id)).body.me?.isHost).toBe(true);
    expect((await api.act(2, table.id, { type: "leave" })).body.view.phase).toBe("abandoned");
    expect((await api.list(1)).body.lobbies).toEqual([]);
  });

  it("gives a player one seat however often they ask", async () => {
    const { body } = await api.create(1);
    const first = await api.join(2, body.code);
    const again = await api.join(2, body.code, "regulars");
    expect(again).toMatchObject({ status: 200, body: { changed: false, me: { seatId: first.body.me?.seatId, team: "walk_ins" } } });
    const results = await Promise.all([api.join(3, body.code), api.join(3, body.code), api.join(3, body.code)]);
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(new Set(results.map((r) => r.body.me?.seatId)).size).toBe(1);
    expect(await seatCount(body.gameId)).toBe(3);
  });

  it("keeps a player to one game, and says which", async () => {
    const { body } = await api.create(1);
    const other = await api.create(2);
    for (const reply of [await api.create(1), await api.join(1, other.body.code)]) {
      expect(reply).toMatchObject({ status: 409, body: { code: "in_another_game", other: { gameId: body.gameId, code: body.code } } });
    }
    expect((await api.list(1)).body.mine).toEqual({ gameId: body.gameId, code: body.code, phase: "lobby" });
    await api.act(1, body.gameId, { type: "leave" });
    expect((await api.join(1, other.body.code)).status).toBe(200);
  });

  it("fills a team at five and refuses a sixth", async () => {
    const table = await seatPlayers([1, 3, 4, 5, 6], [2]);
    expect(await api.join(7, table.code, "regulars")).toMatchObject({ status: 409, body: { code: "full" } });
    expect((await api.join(7, table.code, "regulars")).text).not.toContain("view");
    expect((await api.join(7, table.code, "walk_ins")).status).toBe(200);
    expect((await api.act(7, table.id, { type: "switch_team", team: "regulars" })).body.code).toBe("full");
  });

  it("starts only for the host, with both sides present and enough boards", async () => {
    const table = await seatPlayers([1], [2]);
    expect(await api.act(2, table.id, { type: "start" })).toMatchObject({ status: 403, body: { code: "not_host" } });
    expect(world.calls).not.toContain("crowd_sourced_start_data");
    await query(`update crowd_sourced_boards set active = false where id in ('b1', 'b2', 'b3', 'b4', 'b5')`);
    expect(await api.act(1, table.id, { type: "start" })).toMatchObject({ status: 409, body: { code: "no_boards" } });
    await query(`update crowd_sourced_boards set active = true`);
    expect(await api.act(1, table.id, { type: "start" })).toMatchObject({ status: 200, body: { view: { phase: "board_intro" } } });
    expect((await api.act(1, table.id, { type: "start" })).body.code).toBe("started");
    const alone = await api.create(3);
    expect((await api.act(3, alone.body.gameId, { type: "start" })).body.code).toBe("team_empty");
  });

  it("notices a host who has gone from the others' heartbeats", async () => {
    const table = await seatPlayers([1, 3], [2]);
    for (let i = 0; i < 3; i += 1) {
      await advanceClock(20_000);
      for (const n of [3, 2]) await api.advance(n, table.id);
    }
    const { body } = await api.view(3, table.id);
    expect(body.me?.isHost).toBe(true);
    expect(body.view.seats.find((s) => s.id === table.players[0].seatId)?.here).toBe(false);
  });

  it("refuses latecomers but takes a player back to their own seat", async () => {
    const table = await seatPlayers([1, 3], [2]);
    await startGame(table);
    expect(await api.join(4, table.code)).toMatchObject({ status: 409, body: { code: "started" } });
    await api.act(3, table.id, { type: "leave" });
    expect((await api.view(3, table.id)).body.me?.canSubmit).toBe(false);
    const other = await api.create(3);
    expect(await api.act(3, table.id, { type: "return" })).toMatchObject({ status: 409, body: { code: "in_another_game" } });
    await api.act(3, other.body.gameId, { type: "leave" });
    const back = await api.join(3, table.code, "walk_ins");
    expect(back).toMatchObject({ status: 200, body: { me: { seatId: table.players[1].seatId, team: "regulars" } } });
  });

  it("closes what nobody is in, when someone next opens or joins", async () => {
    const running = await seatPlayers([1], [2]);
    await startGame(running);
    const quiet = await api.create(3);
    await advanceClock(90_000);
    await api.create(4);
    const phase = async (id: string): Promise<string> => (await query<{ phase: string }>(`select phase from crowd_sourced_games where id = $1`, [id]))[0].phase;
    expect(await phase(running.id)).toBe("abandoned");
    expect(await phase(quiet.body.gameId)).toBe("lobby");
    await advanceClock(600_000);
    await api.create(5);
    expect(await phase(quiet.body.gameId)).toBe("abandoned");
    // Someone whose old game was left to die isn't held to it.
    expect((await api.create(1)).status).toBe(200);
  });
});

describe("the channels", () => {
  it("are private, unguessable, and a team's is given only to that team, only after the start", async () => {
    const table = await seatPlayers([1], [2]);
    const lobby = (await api.view(1, table.id)).body.channels;
    expect(lobby.game).toMatch(/^crowd-sourced:game:[A-Za-z0-9_-]{24}$/);
    expect(lobby.team).toBeNull();
    expect(JSON.stringify([await api.view(1, table.id), world.sent.map((s) => s.payload)])).not.toContain("crowd-sourced:team:");
    await startGame(table);
    const [mine, theirs] = [(await api.view(1, table.id)).body.channels, (await api.view(2, table.id)).body.channels];
    expect(mine.game).toBe(theirs.game);
    expect(mine.team).toMatch(/^crowd-sourced:team:[A-Za-z0-9_-]{24}$/);
    expect(mine.team).not.toBe(theirs.team);
    expect(world.sent.every((s) => s.isPrivate)).toBe(true);
  });

  it("carry exactly what the public view holds, at the version it was committed", async () => {
    const table = await seatPlayers([1], [2]);
    world.sent = [];
    const view = await startGame(table);
    expect(world.sent).toHaveLength(1);
    expect(Object.keys(world.sent[0].payload).sort()).toEqual(["people", "serverNowMs", "view"]);
    expect(world.sent[0].payload.view).toEqual(view);
    expect(view.version).toBe(await version(table.id));
  });

  it("a failed send never fails the move", async () => {
    const table = await seatPlayers([1], [2]);
    const { fakeAdmin } = await import("./helpers/crowdSourcedServer");
    vi.spyOn(fakeAdmin, "channel").mockImplementation(() => ({ httpSend: async () => Promise.reject(new Error("down")) }));
    expect((await api.act(1, table.id, { type: "start" })).status).toBe(200);
    expect((await api.view(2, table.id)).body.view.phase).toBe("board_intro");
  });
});

/** The game at its first turn: who is up, a teammate, and the other side. */
const atFirstTurn = async (): Promise<{ table: Table; up: number; mate: number; rival: number; phaseKey: string; turnKey: string; answers: string[] }> => {
  const table = await seatPlayers([1, 3], [2, 4]);
  await startGame(table);
  const view = await runUntil(table, (v) => v.phase === "turn");
  // The openers let the clock run out to get here; start the turn with a clean slate.
  await query(`update crowd_sourced_games set state = jsonb_set(state, '{seats}', (select jsonb_agg(jsonb_set(s, '{timeouts}', '0')) from jsonb_array_elements(state -> 'seats') s)) where id = $1`, [table.id]);
  const active = table.players.find((p) => p.seatId === view.board?.activeSeatId);
  const find = (same: boolean): number => table.players.find((p) => p !== active && (p.team === active?.team) === same)?.n ?? 0;
  const [first] = await secretBoards(table.id);
  return { table, up: active?.n ?? 0, mate: find(true), rival: find(false), phaseKey: view.phaseKey, turnKey: view.turnKey ?? "", answers: first.answers.map((a) => a.label) };
};

describe("a question counts as seen", () => {
  it("only once players reach it", async () => {
    const { table } = await atFirstTurn();
    const boards = await secretBoards(table.id);
    const [{ board_ids: ids }] = await query<{ board_ids: string[] }>(`select board_ids from crowd_sourced_games where id = $1`, [table.id]);
    expect(ids).toEqual([boards[0].id]);
  });
});

describe("nobody wins a game because the others weren't there to play it", () => {
  const ledger = (id: string): Promise<{ reason: string }[]> =>
    query(`select reason, points from crowd_sourced_points_ledger where game_id = $1 order by user_id`, [id]);
  /** Round 1 is over, so a forfeit would be paid. */
  const afterRoundOne = async (regulars: number[], walkIns: number[]): Promise<Table> => {
    const table = await seatPlayers(regulars, walkIns);
    await startGame(table);
    await runUntil(table, (v) => v.phase === "board_intro" && v.board?.number === 2);
    return table;
  };
  const key = async (n: number, id: string): Promise<string> => (await api.view(n, id)).body.view.phaseKey;
  const advance = async (n: number, id: string): Promise<Reply> => api.advance(n, id, await key(n, id));

  it.each([["121 seconds", 125_000], ["20 hours", 20 * 3_600_000]])(
    "everyone walks away and one player comes back after %s: called off, nobody is paid",
    async (_, ms) => {
      const table = await afterRoundOne([1, 3], [2, 4]);
      await advanceClock(ms);
      expect((await advance(2, table.id)).body.view).toMatchObject({ phase: "abandoned", result: null });
      expect(await ledger(table.id)).toEqual([]);
      for (const n of [1, 2, 3, 4]) expect((await api.list(n)).body.mine).toBeNull();
    },
  );

  it.each([
    ["leaving", async (id: string) => api.act(2, id, { type: "leave" })],
    ["coming back", async (id: string) => api.act(2, id, { type: "return" })],
    ["a late answer", async (id: string) => api.act(2, id, { type: "submit", phaseKey: await key(2, id), submissionId: "a1", text: "x" })],
    ["opening another game", async () => api.create(2)],
  ])("is called off the same when the first thing to arrive is %s", async (_, arrive) => {
    const table = await afterRoundOne([1], [2]);
    await advanceClock(10 * 60_000);
    await arrive(table.id);
    const [game] = await query<{ phase: string }>(`select phase from crowd_sourced_games where id = $1`, [table.id]);
    expect(game.phase).toBe("abandoned");
    expect(await ledger(table.id)).toEqual([]);
  });

  it("the bar's network drops for 50 s: the first phone back doesn't win, and the other plays on", async () => {
    const table = await afterRoundOne([1], [2]);
    await advanceClock(50_000);
    expect((await advance(1, table.id)).body.view).toMatchObject({ phase: "tip_off", result: null });
    await advanceClock(1_000);
    const { phaseKey } = (await api.view(2, table.id)).body.view;
    expect((await api.act(2, table.id, { type: "submit", phaseKey, submissionId: "a1", text: "still here" })).status).toBe(200);
    expect((await api.view(1, table.id)).body.view.board?.answered).toEqual(["walk_ins"]);
    expect(await ledger(table.id)).toEqual([]);
  });

  it("the same drop, and the other phone never returns: a forfeit, soon", async () => {
    const table = await afterRoundOne([1], [2]);
    await advanceClock(50_000);
    const back = await serverNow();
    let view = (await advance(1, table.id)).body.view;
    while (view.phase !== "complete") {
      await advanceClock(Math.max(0, (dueAt(view) ?? 0) - (await serverNow())) + 100);
      view = (await advance(1, table.id)).body.view;
    }
    expect(view.result).toEqual({ reason: "forfeit", winners: ["regulars"] });
    expect((await serverNow()) - back).toBeLessThan(80_000);
    expect((await ledger(table.id)).map((r) => r.reason)).toEqual(["win", "left"]);
  });
});

describe("the buzzer", () => {
  // Ten phones lock in around the moment Closing Time's clock runs out, and a phone asks to move on as soon as it may.
  it.each([[40, 300], [40, 0], [80, 300], [80, 0]])(
    "ten answers sent in time all count, %i ms to the database and back, %i ms before the end",
    { timeout: 30_000 },
    async (rttMs, beforeMs) => {
      const table = await seatPlayers([1, 3, 5, 7, 9], [2, 4, 6, 8, 10]);
      await startGame(table);
      const view = await runUntil(table, (v) => v.phase === "closing");
      await passTime(table, (view.deadlineAt ?? 0) - (await serverNow()) - beforeMs);
      world.latencyMs = rttMs / 2;
      world.calls = [];
      const answers = table.players.map((p) =>
        api.act(p.n, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: `a${p.n}`, text: `answer ${p.n}` }));
      const ask = async (): Promise<void> => {
        await new Promise((resolve) => setTimeout(resolve, (dueAt(view) ?? 0) - (view.deadlineAt ?? 0) + beforeMs));
        await api.advance(1, table.id, view.phaseKey);
      };
      const [replies] = await Promise.all([Promise.all(answers), ask()]);
      world.latencyMs = 0;
      if (process.env.CROWD_SOURCED_BUZZER_REPORT) {
        console.log(`rtt ${rttMs}, -${beforeMs}:`, replies.filter((r) => r.status === 200).length, "counted,",
          ["crowd_sourced_load", "crowd_sourced_commit"].map((c) => `${c} ${world.calls.filter((x) => x === c).length}`).join(", "));
      }
      expect(replies.map((r) => r.status)).toEqual(Array(10).fill(200));
      const after = await runUntil(table, (v) => v.phase === "closing_reveal");
      expect(after.closing?.result?.judged).toHaveLength(10);
    },
  );

  it("an answer that had to wait is judged for the full time, from when it went in", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    const { phaseKey } = await runUntil(table, (v) => v.phase === "closing");
    await api.act(1, table.id, { type: "submit", phaseKey, submissionId: "a1", text: "one" });
    world.sent = [];
    world.beforeCommit = async () => {
      await query(`update crowd_sourced_games set version = version + 1, state = jsonb_set(state, '{version}', to_jsonb(version + 1)) where id = $1`, [table.id]);
      await advanceClock(3_000);
    };
    await api.act(2, table.id, { type: "submit", phaseKey, submissionId: "a2", text: "two" });
    const judging = world.sent.map((m) => m.payload as unknown as { serverNowMs: number; view: { phase: string; deadlineAt: number } }).find((m) => m.view.phase === "judging");
    expect((judging?.view.deadlineAt ?? 0) - (judging?.serverNowMs ?? 0)).toBe(RULES_UNDER_TEST.ms.judging);
  });

  it("a phone can't say when its answer arrived", async () => {
    const { table, up, phaseKey, answers } = await atFirstTurn();
    await passTime(table, RULES_UNDER_TEST.ms.turn + 800);
    for (const at of [0, 1, null, "1", { valueOf: 1 }]) {
      expect(await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: answers[0], receivedAtMs: at })).toMatchObject({ status: 409, body: { code: "too_late" } });
    }
    // Nor if the route ever let it through.
    const { act } = await import("@/lib/crowdSourced/server/service");
    const smuggled = { type: "submit", phaseKey, submissionId: "a1", text: answers[0], receivedAtMs: 1 } as const;
    expect(await act(uid(up), table.id, smuggled)).toMatchObject({ ok: false, code: "too_late" });
  });
});

describe("a turn", () => {
  it("locks, judges and settles in one request, and tells everyone both times", async () => {
    const { table, up, phaseKey, answers } = await atFirstTurn();
    world.sent = [];
    const reply = await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: answers[1].toLowerCase() });
    expect(reply).toMatchObject({ status: 200, body: { changed: true, view: { phase: "turn_result", board: { pot: 25, turnResult: { outcome: "hit", label: answers[1] } } } } });
    expect(world.sent.map((s) => (s.payload.view as { phase: string }).phase)).toEqual(["judging", "turn_result"]);
    expect(JSON.stringify(world.sent[0].payload)).not.toContain(answers[1]);
    const miss = await runUntil(table, (v) => v.phase === "turn");
    const next = table.players.find((p) => p.seatId === miss.board?.activeSeatId)?.n ?? 0;
    expect((await api.act(next, table.id, { type: "submit", phaseKey: miss.phaseKey, submissionId: "a2", text: "not up there" })).body.view.board).toMatchObject({ misses: 1 });
  });

  it("refuses the wrong player, a stale phase and an empty answer, and sends the truth back", async () => {
    const { table, up, mate, rival, phaseKey } = await atFirstTurn();
    const submit = (n: number, key: string, text: string): Promise<Reply> => api.act(n, table.id, { type: "submit", phaseKey: key, submissionId: "a1", text });
    for (const n of [mate, rival]) expect(await submit(n, phaseKey, "x")).toMatchObject({ status: 403, body: { code: "not_your_turn", game: { view: { phaseKey } } } });
    expect(await submit(up, "turn:1", "x")).toMatchObject({ status: 409, body: { code: "stale" } });
    expect(await submit(up, phaseKey, "  ")).toMatchObject({ status: 400, body: { code: "empty" } });
  });

  it("counts an answer 750 ms late, not later, and nobody can end the turn before that", async () => {
    const { table, up, phaseKey, answers } = await atFirstTurn();
    const { deadlineAt } = (await api.view(up, table.id)).body.view;
    const now = (await api.view(up, table.id)).body.serverNowMs;
    await passTime(table, (deadlineAt ?? 0) - now + 300);
    expect(await api.advance(table.players[0].n, table.id, phaseKey)).toMatchObject({ status: 200, body: { changed: false, reason: "not_due" } });
    expect((await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: answers[0] })).body.view.phase).toBe("turn_result");
  });

  it("is too late after that", async () => {
    const { table, up, phaseKey, answers } = await atFirstTurn();
    await passTime(table, RULES_UNDER_TEST.ms.turn + 800);
    expect(await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: answers[0] })).toMatchObject({ status: 409, body: { code: "too_late" } });
  });

  it("judges an answer by when it arrived, even if another phone's commit made it wait", async () => {
    const { table, up, phaseKey, answers } = await atFirstTurn();
    const { view, serverNowMs } = (await api.view(up, table.id)).body;
    await passTime(table, (view.deadlineAt ?? 0) - serverNowMs + 400);
    // Between our read and our commit, another change lands and time runs out.
    world.beforeCommit = async () => {
      await query(`update crowd_sourced_games set version = version + 1, state = jsonb_set(state, '{version}', to_jsonb(version + 1)) where id = $1`, [table.id]);
      await advanceClock(600);
    };
    expect((await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: answers[0] })).body.view.phase).toBe("turn_result");
  });

  it("survives two phones advancing at once: one moves it, the other is told", async () => {
    const { table, phaseKey } = await atFirstTurn();
    await passTime(table, RULES_UNDER_TEST.ms.turn + 800);
    const before = await version(table.id);
    const replies = await Promise.all(table.players.map((p) => api.advance(p.n, table.id, phaseKey)));
    expect(replies.every((r) => r.status === 200)).toBe(true);
    expect(replies.filter((r) => r.body.changed)).toHaveLength(1);
    expect(await version(table.id)).toBe(before + 1);
  });

  it("retries when someone else's change lands first, and gives up politely if it never ends", { timeout: 20_000 }, async () => {
    const { table, up, phaseKey, answers } = await atFirstTurn();
    const startedAt = Date.now();
    world.rpcOverride = (name) => (name === "crowd_sourced_commit" ? { data: "conflict", error: null } : null);
    expect(await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: answers[0] })).toMatchObject({ status: 503, body: { code: "busy" } });
    // Longer than the phase waits for answers, so the clock decides who is out of time and never the number of tries.
    expect(Date.now() - startedAt).toBeGreaterThan(RULES_UNDER_TEST.submitGraceMs + RULES_UNDER_TEST.collectGraceMs);
    expect(Date.now() - startedAt).toBeLessThan(8_000);
    expect(vi.mocked(console.error).mock.calls.filter(([m]) => m === "[CrowdSourced] cas-exhausted"))
      .toEqual([["[CrowdSourced] cas-exhausted", { what: "submit", attempts: expect.any(Number) }]]);
    let first = true;
    world.rpcOverride = (name) => (name === "crowd_sourced_commit" && first ? ((first = false), { data: "conflict", error: null }) : null);
    expect((await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: answers[0] })).body.view.phase).toBe("turn_result");
  });

  it("recovers from a judge that crashed: any phone settles it, from local matching", async () => {
    const { table, up, rival, phaseKey, answers } = await atFirstTurn();
    judge.crash = true;
    const stuck = await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: answers[0] });
    expect(stuck).toMatchObject({ status: 200, body: { changed: true, view: { phase: "judging" } } });
    expect((await api.advance(rival, table.id, stuck.body.view.phaseKey)).body).toMatchObject({ changed: false });
    await passTime(table, RULES_UNDER_TEST.ms.judging);
    expect((await api.advance(rival, table.id, stuck.body.view.phaseKey)).body.view).toMatchObject({ phase: "turn_result", board: { turnResult: { outcome: "hit" } } });
  });

  it("never shows unsafe text to anyone else", async () => {
    const { table, up, rival, phaseKey } = await atFirstTurn();
    world.sent = [];
    await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: "penis" });
    const seen = [JSON.stringify(world.sent), (await api.view(rival, table.id)).text];
    for (const text of seen) expect(text).not.toContain("penis");
    expect((await api.view(rival, table.id)).body.view.board?.turnResult).toMatchObject({ outcome: "miss", text: null });
  });
});

describe("the AI judge in a game", () => {
  const nextUp = async (table: Table) => {
    const view = await runUntil(table, (v) => v.phase === "turn");
    return { n: table.players.find((p) => p.seatId === view.board?.activeSeatId)?.n ?? 0, view };
  };
  const say = (n: number, id: string, phaseKey: string, text: string, submissionId = "a1") =>
    api.act(n, id, { type: "submit", phaseKey, submissionId, text });
  const stored = () => query<{ answer_text: string; kind: string }>(`select answer_text, kind from crowd_sourced_verdicts`);
  const ledger = () => query<{ feature: string; calls: number }>(`select feature, (metadata ->> 'calls')::int as calls from llm_usage_logs`);

  it("counts an answer in other words, records the cost, and never pays for it twice", async () => {
    const { table, up, phaseKey } = await atFirstTurn();
    const secondId = (await secretBoards(table.id))[0];
    const answerId = (secondId.answers as unknown as { id: string }[])[1].id;
    ai.reply = { answerId, unsafe: false };
    const hit = await say(up, table.id, phaseKey, "Other Words!");
    expect(hit.body.view.board).toMatchObject({ pot: 25, turnResult: { outcome: "hit" } });
    expect(await stored()).toEqual([{ answer_text: "other words", kind: "match" }]);
    expect(await ledger()).toEqual([{ feature: "crowd_sourced_judge", calls: 1 }]);
    // The next player says the same: already on the stage, so they get their clock back, and nothing is asked.
    const next = await nextUp(table);
    const again = await say(next.n, table.id, next.view.phaseKey, "other words", "a2");
    expect(again.body.view.board).toMatchObject({ retry: "duplicate", misses: 0 });
    expect(ai.asked).toHaveLength(1);
  });

  it("is told nothing about who is playing", async () => {
    const { table, up, phaseKey } = await atFirstTurn();
    await say(up, table.id, phaseKey, "billfold");
    expect(ai.asked).toHaveLength(1);
    const people = await query<{ seat_id: string; user_id: string }>(`select seat_id, user_id from crowd_sourced_seats`);
    for (const word of [table.id, table.code, "v1", "Player ", ...people.flatMap((p) => [p.seat_id, p.user_id])]) {
      expect(ai.asked[0]).not.toContain(word);
    }
  });

  it.each([
    ["OpenAI is down", () => { ai.status = 500; }],
    ["it is switched off", () => vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "true")],
    ["there is no key", () => vi.stubEnv("OPENAI_API_KEY", "")],
    ["its tables aren't there", () => { world.rpcOverride = (name) => (/verdicts|_ai_/.test(name) ? { data: null, error: { code: "PGRST202", message: name } } : null); }],
  ])("gives one more try, then a miss, when %s", async (_name, arrange) => {
    const { table, up, phaseKey, answers } = await atFirstTurn();
    arrange();
    const retry = await say(up, table.id, phaseKey, "billfold");
    expect(retry.body.view).toMatchObject({ phase: "turn", board: { retry: "unavailable", misses: 0, activeSeatId: retry.body.me?.seatId } });
    const miss = await say(up, table.id, retry.body.view.phaseKey, "billfold", "a2");
    expect(miss.body.view.board).toMatchObject({ misses: 1 });
    expect(await stored()).toEqual([]);
    // The game's own words still count.
    const next = await nextUp(table);
    expect((await say(next.n, table.id, next.view.phaseKey, answers[0], "a3")).body.view.board).toMatchObject({ turnResult: { outcome: "hit" } });
  });

  it("asks nothing past the day's cap", async () => {
    const { table, up, phaseKey } = await atFirstTurn();
    await query(`reset role`);
    await query(`insert into crowd_sourced_ai_days (day, spent_micros) values ((public.test_now() at time zone 'utc')::date, 2000000)`);
    await query(`set role service_role`);
    expect((await say(up, table.id, phaseKey, "billfold")).body.view.board).toMatchObject({ retry: "unavailable" });
    expect(ai.asked).toEqual([]);
  });

  it("hides what the AI finds unsafe, and keeps none of it", async () => {
    const { table, up, rival, phaseKey } = await atFirstTurn();
    ai.reply = { answerId: "none", unsafe: true };
    world.sent = [];
    await say(up, table.id, phaseKey, "something vile");
    for (const text of [JSON.stringify(world.sent), (await api.view(rival, table.id)).text]) expect(text).not.toContain("vile");
    expect(await stored()).toEqual([{ answer_text: null, kind: "unsafe" }]);
  });

  it("with the AI off, a dodged crude word and an unchecked 'no' reach nobody else (CR1.3, F8)", async () => {
    vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "true");
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "closing");
    world.sent = [];
    await say(1, table.id, view.phaseKey, "f@ggot");
    await say(2, table.id, view.phaseKey, "TYPED unread", "a2");
    const shown = await runUntil(table, (v) => v.phase === "closing_reveal");
    expect(shown.closing?.result?.judged.map((j) => j.text)).toEqual([null, null]);
    for (const text of [JSON.stringify(world.sent), (await api.view(1, table.id)).text]) {
      expect(text).not.toContain("f@ggot");
      expect(text).not.toContain("TYPED unread");
    }
  });

  it("asks once when both openers say the same", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "tip_off");
    await say(1, table.id, view.phaseKey, "billfold");
    const done = await say(2, table.id, view.phaseKey, "Billfold", "a2");
    expect(done.body.view.phase).toBe("tip_off_reveal");
    expect(ai.asked).toHaveLength(1);
  });
});

describe("everybody at once", () => {
  it("a rush for nine seats fills nine and refuses the rest", { timeout: 20_000 }, async () => {
    const { body } = await api.create(1);
    const rush = Array.from({ length: 14 }, (_, i) => i + 2);
    const replies = await Promise.all(rush.map((n) => api.join(n, body.code, n % 2 ? "regulars" : "walk_ins")));
    expect(replies.filter((r) => r.status === 200)).toHaveLength(9);
    expect(replies.filter((r) => r.status === 409 && r.body.code === "full")).toHaveLength(5);
    expect(await seatCount(body.gameId)).toBe(10);
  });

  it("ten answers in the same instant all count", { timeout: 20_000 }, async () => {
    const table = await seatPlayers([1, 3, 5, 7, 9], [2, 4, 6, 8, 10]);
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "closing");
    world.calls = [];
    const calls = await query<{ rate_calls: number }>(`select rate_calls from crowd_sourced_seats where game_id = $1 order by joined_at`, [table.id]);
    const replies = await Promise.all(table.players.map((p) =>
      api.act(p.n, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: `a${p.n}`, text: `answer ${p.n}` })));
    expect(replies.map((r) => r.status)).toEqual(Array(10).fill(200));
    const after = (await api.view(1, table.id)).body.view;
    expect(after).toMatchObject({ phase: "closing_reveal" });
    expect(after.closing?.answered).toHaveLength(10);
    // Losing a race to a teammate is our problem, so it isn't counted as ten requests of theirs.
    expect(world.calls.filter((c) => c === "crowd_sourced_commit").length).toBeGreaterThan(11);
    const now = await query<{ rate_calls: number }>(`select rate_calls from crowd_sourced_seats where game_id = $1 order by joined_at`, [table.id]);
    expect(now.slice(1).map((r, i) => r.rate_calls - calls[i + 1].rate_calls)).toEqual(Array(9).fill(1));
  });
});

describe("suggestions", () => {
  it("an idea isn't an answer; a wrong answer is (what a game night's Prize counts, CR2.2)", async () => {
    const { table, up, mate, turnKey, phaseKey } = await atFirstTurn();
    const answers = async (): Promise<Record<number, number>> => {
      const [{ state }] = await query<{ state: { seats: { id: string; answers?: number }[] } }>(`select state from crowd_sourced_games where id = $1`, [table.id]);
      return Object.fromEntries(table.players.map((p) => [p.n, state.seats.find((s) => s.id === p.seatId)?.answers ?? 0]));
    };
    const before = await answers();
    expect((await api.suggest(mate, table.id, { id: "g1", turnKey, text: "an idea" })).status).toBe(200);
    expect(await answers()).toEqual(before);
    expect((await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "w1", text: "zzzz" })).status).toBe(200);
    expect(await answers()).toEqual({ ...before, [up]: before[up] + 1 });
  });

  it("reach the team and nobody else", async () => {
    const { table, up, mate, rival, turnKey } = await atFirstTurn();
    world.sent = [];
    const team = (await api.view(up, table.id)).body.channels.team;
    const gameVersion = await version(table.id);
    expect(await api.suggest(mate, table.id, { id: "g1", turnKey, text: "TYPED idea" })).toMatchObject({ status: 200, body: { changed: true, me: { suggestionsLeft: 2 } } });
    const mine = table.players.find((p) => p.n === mate);
    expect(world.sent).toEqual([{ topic: team, event: "suggestion", isPrivate: true, payload: { turnKey, suggestion: { id: "g1", seatId: mine?.seatId, text: "TYPED idea" } } }]);
    expect((await api.view(up, table.id)).body.me?.suggestions).toMatchObject([{ id: "g1", text: "TYPED idea" }]);
    expect((await api.view(rival, table.id)).text).not.toContain("TYPED idea");
    expect((await api.view(rival, table.id)).body.channels.team).not.toBe(team);
    expect(await version(table.id)).toBe(gameVersion);
  });

  it("refuse the other side, the player who is up, an old turn, a fourth, and blocked words", async () => {
    const { table, up, mate, rival, turnKey } = await atFirstTurn();
    const send = (n: number, id: string, text = "x", key = turnKey): Promise<Reply> => api.suggest(n, table.id, { id, turnKey: key, text });
    expect((await send(rival, "g1")).status).toBe(403);
    expect((await send(up, "g1")).status).toBe(403);
    expect((await send(mate, "g1", "x", "t0")).body.code).toBe("stale");
    world.sent = [];
    expect((await send(mate, "g1", "penis")).body.code).toBe("blocked");
    expect((await send(mate, "g1")).status).toBe(200);
    expect(await send(mate, "g1")).toMatchObject({ status: 200, body: { changed: false, reason: "already_answered" } });
    await send(mate, "g2");
    await send(mate, "g3");
    expect((await send(mate, "g4")).body.code).toBe("full");
    expect(world.sent).toHaveLength(3);
    expect(JSON.stringify(world.sent)).not.toContain("penis");
  });

  it("all land when teammates send at the same moment", async () => {
    const table = await seatPlayers([1, 3, 5, 7, 9], [2, 4, 6, 8, 10]);
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "turn");
    const active = table.players.find((p) => p.seatId === view.board?.activeSeatId);
    const mates = table.players.filter((p) => p.team === active?.team && p !== active);
    const replies = await Promise.all(mates.map((p) => api.suggest(p.n, table.id, { id: `g${p.n}`, turnKey: view.turnKey, text: `idea ${p.n}` })));
    expect(replies.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect((await api.view(active?.n ?? 0, table.id)).body.me?.suggestions).toHaveLength(4);
  });

  it("bring back a player skipped for timing out", async () => {
    const { table, mate, turnKey } = await atFirstTurn();
    const seatId = table.players.find((p) => p.n === mate)?.seatId;
    await query(`update crowd_sourced_games set state = jsonb_set(state, '{seats}', (select jsonb_agg(case when s ->> 'id' = $2 then jsonb_set(s, '{timeouts}', '2') else s end) from jsonb_array_elements(state -> 'seats') s)) where id = $1`, [table.id, seatId]);
    const skipped = async (): Promise<boolean | undefined> => (await api.view(mate, table.id)).body.view.seats.find((s) => s.id === seatId)?.skipped;
    expect(await skipped()).toBe(true);
    await api.suggest(mate, table.id, { id: "g1", turnKey, text: "x" });
    expect(await skipped()).toBe(false);
  });
});

describe("heartbeats", () => {
  it("are one small write in a running game, and say which version is current", async () => {
    const { table, up, phaseKey } = await atFirstTurn();
    world.calls = [];
    const reply = await api.advance(up, table.id);
    expect(world.calls).toEqual(["crowd_sourced_touch"]);
    expect(reply.body).toEqual({ ok: true, changed: false, version: await version(table.id), phaseKey, serverNowMs: expect.any(Number) });
    for (const key of ["turn:1", phaseKey]) await api.advance(up, table.id, key);
    // Out of time, but asking about a phase that's already over.
    await passTime(table, RULES_UNDER_TEST.ms.turn + 800);
    await api.advance(up, table.id, "turn:1");
    expect(world.calls).toEqual(["crowd_sourced_touch", "crowd_sourced_touch", "crowd_sourced_touch", "crowd_sourced_touch"]);
  });

  it("keep a quiet player in; without them the turn passes to a teammate on the same clock", async () => {
    const { table, up, mate, rival } = await atFirstTurn();
    await advanceClock(25_000);
    for (const n of [up, mate, rival]) await api.advance(n, table.id);
    const before = (await api.view(mate, table.id)).body.view;
    expect(before.seats.filter((s) => s.here)).toHaveLength(4);
    await query(`update crowd_sourced_seats set last_seen_at = last_seen_at - interval '60 seconds' where seat_id = $1`, [table.players.find((p) => p.n === up)?.seatId]);
    await query(`update crowd_sourced_games set state = jsonb_set(state, '{seats}', (select jsonb_agg(jsonb_set(s, '{lastSeenAt}', '0')) from jsonb_array_elements(state -> 'seats') s)) where id = $1`, [table.id]);
    // Any event notices: here the other side stepping out.
    await api.act(rival, table.id, { type: "leave" });
    const { view } = (await api.view(mate, table.id)).body;
    expect(view.board?.activeSeatId).toBe(table.players.find((p) => p.n === mate)?.seatId);
    expect(view.deadlineAt).toBe(before.deadlineAt);
  });

  it("end a game whose other team has gone", async () => {
    const table = await seatPlayers([1], [2]);
    let view = await startGame(table);
    for (let i = 0; i < 12 && view.phase !== "complete"; i += 1) {
      await advanceClock(Math.max(0, (dueAt(view) ?? 0) - (await serverNow())) + 50);
      const reply = await api.advance(1, table.id, view.phaseKey);
      view = reply.body.view ?? (await api.view(1, table.id)).body.view;
    }
    expect(view.result).toEqual({ reason: "forfeit", winners: ["regulars"] });
    expect((await api.list(1)).body.mine).toBeNull();
  });
});

describe("the points", () => {
  // Pay is per day on the bar's clock (America/New_York here). Start at the next local noon so a run near midnight can't
  // cross into a new day mid-test and pay a repeat game again.
  beforeEach(async () => {
    await query(`update test_clock set ahead = (
      ((date_trunc('day', clock_timestamp() at time zone 'America/New_York') + interval '1 day 12 hours') at time zone 'America/New_York')
      - clock_timestamp())`);
  });
  const points =async (n: number): Promise<number> => (await query<{ points: number }>(`select points from users where id = $1`, [uid(n)]))[0].points;
  const ledger = async (id: string): Promise<string[]> =>
    (await query<{ user_id: string; points: number; reason: string }>(`select user_id, points, reason from crowd_sourced_points_ledger where game_id = $1 order by user_id`, [id]))
      .map((r) => `${Number(r.user_id.slice(-3))}: ${r.points} ${r.reason}`);
  /** To the end, with player `winner` finding the best answer of the first Closing Time question. */
  const playOut = async (table: Table, winner: number): Promise<void> => {
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "closing");
    const board = (await secretBoards(table.id))[5];
    await api.act(winner, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: "win", text: board.answers[0].label });
    await runUntil(table, (v) => v.phase === "complete");
  };
  const missing = (name: string) => (name === "pay_crowd_sourced_points" ? { data: null, error: { code: "PGRST202", message: "no function" } } : null);

  it("are paid when the game ends, told to each player alone, and never twice", async () => {
    const table = await seatPlayers([1, 3], [2]);
    world.sent = [];
    await playOut(table, 2);
    expect(await ledger(table.id)).toEqual(["1: 5 finish", "2: 20 win", "3: 5 finish"]);
    expect([await points(1), await points(2), await points(3)]).toEqual([5, 20, 5]);
    expect((await api.view(2, table.id)).body.award).toEqual({ points: 20, reason: "win" });
    expect((await api.view(1, table.id)).body.award).toEqual({ points: 5, reason: "finish" });
    expect(JSON.stringify(world.sent)).not.toMatch(/award|"finish"/);
    await Promise.all([1, 2, 3, 2, 1].map((n) => api.view(n, table.id)));
    expect([await points(1), await points(2), await points(3)]).toEqual([5, 20, 5]);
    expect(await query(`select 1 from notifications`)).toHaveLength(3);
  });

  /** The same two people three times, the second and third with somebody else on player 2's side. */
  const thrice = async (extraDoes: { afterStart?: "leave"; inClosing?: "answer, then leave" }): Promise<string[][]> => {
    const out: string[][] = [];
    for (const extra of [0, 5, 6]) {
      const table = await seatPlayers([1], extra ? [2, extra] : [2]);
      await startGame(table);
      if (extra && extraDoes.afterStart) await api.act(extra, table.id, { type: "leave" });
      const { phaseKey } = await runUntil(table, (v) => v.phase === "closing");
      if (extra && extraDoes.inClosing) {
        expect((await api.act(extra, table.id, { type: "submit", phaseKey, submissionId: `x${extra}`, text: "something" })).body.changed).toBe(true);
        await api.act(extra, table.id, { type: "leave" });
      }
      await api.act(1, table.id, { type: "submit", phaseKey, submissionId: "w", text: (await secretBoards(table.id))[5].answers[0].label });
      await runUntil(table, (v) => v.phase === "complete");
      out.push((await ledger(table.id)).filter((row) => /^[12]:/.test(row)));
    }
    return out;
  };
  const FIRST = ["1: 20 win", "2: 5 finish"];
  const AGAIN = ["1: 0 same_opponents", "2: 0 same_opponents"];

  it("can't be had again from the same people by seating someone who leaves right after Start (F5)", async () => {
    expect(await thrice({ afterStart: "leave" })).toEqual([FIRST, AGAIN, AGAIN]);
  });

  it("nor by seating someone who stays and never answers", async () => {
    expect(await thrice({})).toEqual([FIRST, AGAIN, AGAIN]);
  });

  it("are paid again when a third player answered, even one who left afterwards", async () => {
    // Player 2 only ever meets player 1.
    const THIRD = ["1: 20 win", "2: 0 same_opponents"];
    expect(await thrice({ inClosing: "answer, then leave" })).toEqual([FIRST, THIRD, THIRD]);
  });

  it("are paid by the hourly cleanup when they couldn't be at the end, once, after the text is gone (F6)", async () => {
    const table = await seatPlayers([1], [2]);
    world.rpcOverride = missing;
    await playOut(table, 2);
    const { cleanUpGames } = await import("@/lib/crowdSourced/server/cleanup");
    expect(await cleanUpGames()).toMatchObject({ paid: 0, unpaid: 1 });
    expect(await points(2)).toBe(0);
    await advanceClock(26 * 3_600_000);
    world.rpcOverride = null;
    const [{ ended }] = await query<{ ended: string }>(`select (ended_at at time zone 'America/New_York')::date::text as ended from crowd_sourced_games where id = $1`, [table.id]);
    expect(await cleanUpGames()).toEqual({ closed: 0, erased: 1, paid: 1, unpaid: 0 });
    expect([await points(1), await points(2)]).toEqual([5, 20]);
    expect(await query(`select distinct day::text as day from crowd_sourced_points_ledger`)).toEqual([{ day: ended }]);
    expect(await cleanUpGames()).toEqual({ closed: 0, erased: 0, paid: 0, unpaid: 0 });
    expect([await points(1), await points(2)]).toEqual([5, 20]);
  });

  it("are paid by looking at a game whose text is gone", async () => {
    const table = await seatPlayers([1], [2]);
    world.rpcOverride = missing;
    await playOut(table, 2);
    await advanceClock(26 * 3_600_000);
    await query(`select crowd_sourced_cleanup()`);
    world.rpcOverride = null;
    expect((await api.view(3, table.id)).status).toBe(403);
    expect(await points(2)).toBe(0);
    expect(await api.view(1, table.id)).toMatchObject({ status: 404, body: { code: "gone" } });
    expect([await points(1), await points(2)]).toEqual([5, 20]);
  });

  it("say nothing while the game is on", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    expect((await api.view(1, table.id)).body).not.toHaveProperty("award");
    expect(world.calls).not.toContain("pay_crowd_sourced_points");
  });

  it.each([
    ["the migration isn't there", missing],
    ["the database refuses", (name: string) => (name === "pay_crowd_sourced_points" ? { data: null, error: { code: "40P01", message: "deadlock" } } : null)],
    ["the call blows up", (name: string) => { if (name === "pay_crowd_sourced_points") throw new Error("network"); return null; }],
  ])("wait when %s: the game ends as usual, and the next read pays", async (_, override) => {
    const table = await seatPlayers([1], [2]);
    world.rpcOverride = override;
    world.sent = [];
    await playOut(table, 2);
    expect(world.sent.at(-1)?.payload.view).toMatchObject({ phase: "complete" });
    expect((await api.view(2, table.id))).toMatchObject({ status: 200, body: { view: { phase: "complete" } } });
    expect((await api.view(2, table.id)).body).not.toHaveProperty("award");
    expect(await points(2)).toBe(0);
    world.rpcOverride = null;
    expect((await api.view(1, table.id)).body.award).toEqual({ points: 5, reason: "finish" });
    expect([await points(1), await points(2)]).toEqual([5, 20]);
  });

  it("give a leaver nothing, and pay a forfeit only after a whole round", async () => {
    const early = await seatPlayers([1, 3], [2]);
    await startGame(early);
    await api.act(2, early.id, { type: "leave" });
    for (let i = 0; i < 6; i += 1) {
      await passTime(early, 20_000);
      await api.advance(1, early.id, (await api.view(1, early.id)).body.view.phaseKey);
    }
    expect((await api.view(1, early.id)).body).toMatchObject({ view: { result: { reason: "forfeit" }, boardsFinished: 0 }, award: { points: 0, reason: "no_round" } });
    expect(await ledger(early.id)).toEqual(["1: 0 no_round", "2: 0 left", "3: 0 no_round"]);

    const table = await seatPlayers([4, 6], [5]);
    await startGame(table);
    await runUntil(table, (v) => v.boardsFinished === 1);
    await api.act(6, table.id, { type: "leave" });
    await api.act(5, table.id, { type: "leave" });
    for (let i = 0; i < 6; i += 1) {
      await passTime(table, 20_000);
      await api.advance(4, table.id, (await api.view(4, table.id)).body.view.phaseKey);
    }
    expect(await ledger(table.id)).toEqual(["4: 20 win", "5: 0 left", "6: 0 left"]);
    expect((await api.view(6, table.id)).body.award).toEqual({ points: 0, reason: "left" });
  });

  it("give nothing to a phone that was put down before the end", async () => {
    const table = await seatPlayers([1, 3], [2]);
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "closing" && v.closing?.number === 3);
    await query(`update crowd_sourced_seats set last_seen_at = last_seen_at - interval '50 seconds' where game_id = $1 and user_id = $2`, [table.id, uid(3)]);
    let now = view;
    for (let i = 0; i < 12 && now.phase !== "complete"; i += 1) {
      await advanceClock(Math.max(0, (dueAt(now) ?? 0) - (await serverNow())) + 50);
      await query(`update crowd_sourced_seats set last_seen_at = public.test_now(), rate_calls = 0 where game_id = $1 and user_id <> $2`, [table.id, uid(3)]);
      now = (await api.advance(1, table.id, now.phaseKey)).body.view ?? now;
    }
    expect(now.phase).toBe("complete");
    expect((await ledger(table.id)).map((x) => x.replace(/\d+ (win|finish)/, "paid"))).toEqual(["1: paid", "2: paid", "3: 0 left"]);
  });

  it("record each team's best round, for the career page", async () => {
    const { table, up, answers, phaseKey } = await atFirstTurn();
    await api.act(up, table.id, { type: "submit", phaseKey, submissionId: "a1", text: answers[0] });
    await runUntil(table, (v) => v.phase === "complete");
    const team = table.players.find((p) => p.n === up)?.team;
    const rows = await query<{ user_id: string; best_round: number }>(`select user_id, best_round from crowd_sourced_points_ledger where game_id = $1`, [table.id]);
    for (const p of table.players) expect(rows.find((r) => r.user_id === uid(p.n))?.best_round, String(p.n)).toBe(p.team === team ? 40 : 0);
    const { readCareer } = await import("@/lib/crowdSourced/server/points");
    expect(await readCareer(uid(up))).toMatchObject({ games: 1, bestRound: 40 });
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    world.calls = [];
    expect(await readCareer(uid(up))).toBeNull();
    expect(world.calls).toEqual([]);
  });

  it("pay each player at the bar they sat in, whatever bar the game is at", async () => {
    const table = await seatPlayers([1], [2]);
    await query(`update crowd_sourced_seats set venue_id = 'v2' where game_id = $1 and user_id = $2`, [table.id, uid(2)]);
    await playOut(table, 2);
    expect(await query(`select venue_id from crowd_sourced_points_ledger where game_id = $1 order by user_id`, [table.id])).toEqual([{ venue_id: "v1" }, { venue_id: "v2" }]);
  });
});

describe("a deleted account", () => {
  it("leaves the game playing without the person", async () => {
    const table = await seatPlayers([1, 3], [2]);
    await startGame(table);
    await world.db?.exec("reset role");
    await query(`delete from users where id = $1`, [uid(3)]);
    await world.db?.exec("set role service_role");
    const { body, text } = await api.view(1, table.id);
    expect(text).not.toContain("Player 3");
    expect(body.view.seats).toHaveLength(3);
    expect((await api.view(3, table.id)).status).toBe(403);
    expect((await runUntil(table, (v) => v.phase === "turn_result")).phase).toBe("turn_result");
    expect(JSON.stringify(await query(`select state from crowd_sourced_games where id = $1`, [table.id]))).not.toContain(uid(3));
  });
});

describe("a whole game through the API", () => {
  it("ten phones, start to finish: nothing leaks, everything adds up", { timeout: 120_000 }, async () => {
    const table = await seatPlayers([1, 3, 5, 7, 9], [2, 4, 6, 8, 10]);
    await startGame(table);
    const boards = await secretBoards(table.id);
    const leaks: string[] = [];
    let messages = 0;
    let texts = 0;
    world.sent = [];

    /** Everything that could reach a phone, checked against what that phone may know. */
    const scan = async (): Promise<void> => {
      const [{ state }] = await query<{ state: Parameters<typeof hiddenWords>[0] }>(`select state from crowd_sourced_games where id = $1`, [table.id]);
      for (const p of table.players) {
        const reply = await api.view(p.n, table.id);
        leaks.push(...hiddenWords(state, boards, reply.text, p.seatId).map((w) => `player ${p.n} saw ${w}`));
        for (const secret of ["SECRETSOURCE", '"seed"', uid(p.n), "aliases", table.players.find((x) => x.team !== p.team)?.n === undefined ? "?" : "channel_key"]) {
          if (reply.text.includes(secret)) leaks.push(`player ${p.n} saw ${secret}`);
        }
      }
      for (const message of world.sent.filter((s) => s.event === "state")) {
        const view = message.payload.view as { version: number };
        if (view.version === (state as { version: number }).version) leaks.push(...hiddenWords(state, boards, JSON.stringify(message.payload), null).map((w) => `broadcast showed ${w}`));
      }
      messages += world.sent.length;
      world.sent = [];
    };

    let { view } = (await api.view(1, table.id)).body;
    for (let guard = 0; guard < 600 && view.phase !== "complete"; guard += 1) {
      const asked = table.players.filter((p) =>
        view.phase === "closing" || view.board?.activeSeatId === p.seatId || (view.phase === "tip_off" && Object.values(view.board?.openers ?? {}).includes(p.seatId)));
      if (["tip_off", "turn", "swing", "closing"].includes(view.phase) && guard % 7 !== 0) {
        const board = view.closing ? boards[5 + view.closing.number - 1] : boards[(view.board?.number ?? 1) - 1];
        const shown = new Set((view.board?.answers ?? []).map((a) => a.shown?.label));
        for (const [i, p] of asked.entries()) {
          const hidden = board.answers.filter((a) => !shown.has(a.label));
          const right = (texts + i) % 3 !== 0 && hidden.length > 0;
          const text = right ? hidden[(texts + i) % hidden.length].label : `TYPED ${(texts += 1)}`;
          texts += 1;
          const reply = await api.act(p.n, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: `a${texts}`, text });
          expect(reply.status).toBe(200);
          if (guard % 3 === 0) await scan();
        }
        view = (await api.view(1, table.id)).body.view;
        await passTime(table, 500);
        continue;
      }
      if (view.turnKey) for (const p of table.players) await api.suggest(p.n, table.id, { id: `g${p.n}`, turnKey: view.turnKey, text: `TYPED idea ${p.team} ${p.n}` });
      await scan();
      view = await runUntil(table, (v) => v.phaseKey !== view.phaseKey);
    }

    expect(leaks).toEqual([]);
    expect(view.phase).toBe("complete");
    expect(view.result?.reason).toBe("played");
    expect(messages).toBeGreaterThan(60);
    const [game] = await query<{ summary: Record<string, unknown>; board_ids: string[]; ended_at: string; version: number }>(`select * from crowd_sourced_games where id = $1`, [table.id]);
    expect(game.ended_at).toBeTruthy();
    // The ninth is the tiebreaker: seen only if it was played.
    const played = view.closing?.tiebreaker ? 9 : 8;
    expect(game.board_ids).toEqual(boards.slice(0, played).map((b) => b.id));
    expect(game.summary).toMatchObject({ phase: "complete", reason: "played", winners: view.result?.winners, scores: view.scores, boardsFinished: 5 });
    expect(JSON.stringify(game.summary)).not.toMatch(/TYPED|HIDDEN/);
    expect((await api.list(1)).body.mine).toBeNull();
    expect((await api.act(1, table.id, { type: "leave" })).body.code).toBe("over");

    // The same people next time: what they've just seen comes up only once everything else has.
    const again = await seatPlayers([1], [2]);
    await startGame(again);
    const fresh = (await secretBoards(again.id)).slice(0, 8).map((b) => b.id).filter((id) => !game.board_ids.includes(id));
    expect(fresh.length).toBe(12 - game.board_ids.length);
  });
});

describe("routes", () => {
  it("never cache", async () => {
    const table = await seatPlayers([1], [2]);
    for (const call of everyRoute(table.id, table.code, 1)) expect((await call()).headers.get("cache-control")).toBe("private, no-store");
  });
});
