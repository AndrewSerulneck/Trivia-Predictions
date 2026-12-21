import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NightPayload } from "@/lib/crowdSourced/nights/live";
import { NIGHT_TEAM_NAMES, nightTeamLabel } from "@/lib/crowdSourced/nights/names";
import type { NightState } from "@/lib/crowdSourced/nights/shapes";
import type { GameState } from "@/lib/crowdSourced/types";
import { CROWD_SOURCED_NIGHT as NIGHT, CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { advanceClock, api, closeWorld, openWorld, query, serverNow, uid, world } from "./helpers/crowdSourcedServer";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/crowdSourcedServer")).fakeAdmin }));

// Game nights (docs/crowd-sourced-plan.md §9, Phase 13): the real routes on the real SQL.
const SCHEDULE = uid(9001);
const MIN = 60_000;

const schedule = async (startInMs: number, more: { venue?: string; type?: string; id?: string } = {}): Promise<void> => {
  // A partner picks a minute, so never a fraction of a second.
  const start = Math.floor(((await serverNow()) + startInMs) / 1000) * 1000;
  await world.db?.exec(`reset role`);
  await query(
    `insert into crowd_sourced_schedules (id, venue_id, title, start_time, timezone, recurring_type, window_minutes)
     values ($1, $2, 'Game night', to_timestamp($3::bigint / 1000.0), 'America/New_York', $4, $5)`,
    [more.id ?? SCHEDULE, more.venue ?? "v1", start, more.type ?? "none", NIGHT.windowMinutes],
  );
  await world.db?.exec(`set role service_role`);
};

interface Reply { status: number; body: NightPayload & { code: string; other?: { gameId: string; code: string } }; text: string; headers: Headers }
const read = async (response: Response): Promise<Reply> => {
  const text = await response.text();
  return { status: response.status, body: JSON.parse(text) as Reply["body"], text, headers: response.headers };
};
const look = async (n: number): Promise<Reply> => {
  const { GET } = await import("@/app/api/crowd-sourced/night/route");
  return read(await GET(new Request(`http://test/api?userId=${uid(n)}`)));
};
const post = async (n: number, body: Record<string, unknown>): Promise<Reply> => {
  const { POST } = await import("@/app/api/crowd-sourced/night/route");
  return read(await POST(api.raw.post({ userId: uid(n), ...body })));
};
const sit = (n: number, team: string | null = null): Promise<Reply> => post(n, { type: "sit", team });
const nightRow = async () => (await query<{ id: string; version: number; phase: string; state: NightState; result: NightState["result"] }>(`select * from crowd_sourced_nights`))[0];
const tick = async (n: number): Promise<Reply> => post(n, { type: "tick", nightId: (await nightRow()).id });
const teamOf = (reply: Reply): string => reply.body.me?.team ?? "";

/** Every phone in the room is open. */
const everyoneHere = async (): Promise<void> => {
  await query(`update crowd_sourced_night_members set last_seen_at = public.test_now(), rate_calls = 0 where live`);
  await query(`update crowd_sourced_seats set last_seen_at = public.test_now(), rate_calls = 0 where live`);
};
const pass = async (ms: number): Promise<void> => { await advanceClock(ms); await everyoneHere(); };

/** Every game being played ends, with these points for (Regulars, Walk-Ins). */
const endGames = async (points: (id: string) => [number, number] = () => [200, 100], more: Record<string, unknown> = {}): Promise<void> => {
  const games = await query<{ id: string; state: { seats: unknown[] } }>(`select g.id, g.state from crowd_sourced_games g join crowd_sourced_night_games n on n.game_id = g.id where g.ended_at is null`);
  for (const g of games) {
    const [a, b] = points(g.id);
    const summary = { phase: "complete", reason: "played", winners: ["regulars"], scores: { regulars: a, walk_ins: b }, closingPoints: { regulars: 10, walk_ins: 5 }, boardsFinished: 5, seats: g.state.seats, ...more };
    await query(`update crowd_sourced_games set phase = summary.p, summary = summary.s, ended_at = public.test_now() from (select $2::text p, $3::jsonb s) summary where id = $1`, [g.id, summary.phase, JSON.stringify(summary)]);
    await query(`update crowd_sourced_seats set live = false where game_id = $1`, [g.id]);
  }
};

const nextRound = async (n: number): Promise<Reply> => {
  let reply = await tick(n);
  for (let i = 0; i < 6 && reply.body.night?.phase === "break"; i += 1) {
    await pass(20_000);
    reply = await tick(n);
  }
  return reply;
};

/** Teams of one, at v1, seated and with the first round started. */
const playing = async (count: number): Promise<Reply> => {
  await schedule(5 * MIN);
  for (let n = 1; n <= count; n += 1) await sit(n);
  await pass(5 * MIN);
  return tick(1);
};

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "true");
  vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "true");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  await openWorld();
  await world.db?.exec(`reset role`);
  await world.db?.exec(`delete from crowd_sourced_boards`);
  const { makeBoard } = await import("./helpers/crowdSourcedSim");
  for (let i = 1; i <= 64; i += 1) {
    const b = makeBoard(`b${i}`, [40, 25, 15, 8], { style: i % 2 ? "spicy" : "standard" });
    await query(`insert into crowd_sourced_boards (id, question, style, topic, people, answers) values ($1, $2, $3, $4, $5, $6)`, [b.id, b.question, b.style, b.topic, b.people, JSON.stringify(b.answers)]);
  }
  await world.db?.exec(`set role service_role`);
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the switch", () => {
  const every = (): (() => Promise<Reply>)[] => [() => look(1), () => sit(1), () => post(1, { type: "tick", nightId: uid(5) }), () => post(1, { type: "leave", nightId: uid(5) })];

  it("off: there are no nights, whatever is on the calendar", async () => {
    await schedule(5 * MIN);
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
    for (const call of every()) expect((await call()).status).toBe(404);
    expect(await query(`select 1 from crowd_sourced_nights`)).toEqual([]);
  });

  it("off while a night is on: its players can't go on with it", async () => {
    await schedule(5 * MIN);
    await sit(1);
    const before = JSON.stringify(await nightRow());
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
    expect((await tick(1)).status).toBe(404);
    expect((await post(1, { type: "leave", nightId: (await nightRow()).id })).status).toBe(404);
    expect(JSON.stringify(await nightRow())).toBe(before);
  });

  it("on with the game off: nothing, and nothing is read", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    world.calls = [];
    for (const call of every()) expect((await call()).status).toBe(404);
    expect(world.calls).toEqual([]);
  });

  it("rehearsal: only at a hidden bar", async () => {
    await schedule(5 * MIN);
    await schedule(5 * MIN, { venue: "hidden", id: uid(9002) });
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "true");
    expect((await sit(30)).status).toBe(200);
    expect((await sit(1)).status).toBe(404);
  });

  it("a pick-up game never learns of it", async () => {
    await api.create(1);
    await api.list(1);
    expect(world.calls.filter((c) => c.includes("night"))).toEqual([]);
  });
});

describe("the doors", () => {
  it("shut: the time of the next one, if it is soon", async () => {
    await schedule(3 * 60 * MIN);
    const { body } = await look(1);
    expect(body).toMatchObject({ night: null, me: null, next: { timezone: "America/New_York" } });
    expect(body.next?.startsAt).toBeGreaterThan(await serverNow());
    expect(await sit(1)).toMatchObject({ status: 404, body: { code: "no_night" } });
    await advanceClock(-20 * 60 * MIN);
    expect((await look(1)).body.next).toBeNull();
  });

  it("open ten minutes before, and looking opens nothing", async () => {
    await schedule(NIGHT.opensBeforeMs + 1000);
    expect((await look(1)).body.night).toBeNull();
    await advanceClock(2000);
    expect((await look(1)).body.night).toMatchObject({ phase: "waiting", teams: [], canAdd: true });
    expect(await query(`select 1 from crowd_sourced_nights`)).toEqual([]);
  });

  it("another bar's night isn't there", async () => {
    await schedule(5 * MIN);
    await sit(1);
    expect((await look(20)).body).toMatchObject({ night: null, next: null });
    expect((await sit(20)).status).toBe(404);
    expect(await post(20, { type: "tick", nightId: (await nightRow()).id })).toMatchObject({ status: 403, body: { code: "not_in_night" } });
  });

  it("a repeating one opens again next time, as a new night", async () => {
    await schedule(5 * MIN, { type: "daily" });
    await sit(1);
    await advanceClock(24 * 60 * MIN);
    await sit(2);
    expect(await query(`select occurrence_date from crowd_sourced_nights`)).toHaveLength(2);
  });

  it("an evening that is over isn't offered again", async () => {
    await playing(2);
    await endGames();
    for (let i = 0; i < 2; i += 1) { await nextRound(1); await endGames(); }
    expect((await tick(1)).body.night?.phase).toBe("over");
    expect((await look(3)).body.night).toBeNull();
    expect((await sit(3)).status).toBe(404);
  });

  it("a team alone is called off an hour after the start, and the evening isn't offered after that (D141)", async () => {
    await schedule(5 * MIN);
    await sit(1);
    await pass(5 * MIN + NIGHT.firstRoundWithinMinutes * MIN - 20_000);
    expect((await tick(1)).body.night?.phase).toBe("waiting");
    expect((await look(2)).body.night).toMatchObject({ phase: "waiting" });
    await pass(20_000);
    expect((await tick(1)).body.night).toMatchObject({ phase: "over", result: { reason: "no_show" } });
    await advanceClock(MIN);
    expect((await look(2)).body).toMatchObject({ night: null, me: null });
    expect(await sit(2)).toMatchObject({ status: 404, body: { code: "no_night" } });
    expect(await query(`select phase from crowd_sourced_nights`)).toEqual([{ phase: "over" }]);
  });

  it("but a night that has started is still there for a latecomer after that hour", async () => {
    await playing(2);
    await pass(NIGHT.firstRoundWithinMinutes * MIN);
    expect((await look(3)).body.night).toMatchObject({ phase: "playing" });
    expect((await sit(3, teamOf(await look(1)))).status).toBe(200);
  });
});

describe("who may do what", () => {
  it("refuses a made-up id, a missing one and nonsense", async () => {
    await schedule(5 * MIN);
    expect((await look(77)).body.code).toBe("no_profile");
    const { POST } = await import("@/app/api/crowd-sourced/night/route");
    expect((await POST(api.raw.post({ type: "sit", team: null }))).status).toBe(401);
    for (const body of [{}, { type: "win" }, { type: "sit" }, { type: "sit", team: 3 }, { type: "tick" }, { type: "tick", nightId: "x" }, { type: "leave", nightId: "' or 1=1" }]) {
      expect((await post(1, body)).status, JSON.stringify(body)).toBe(400);
    }
    expect(await sit(1, "t9")).toMatchObject({ status: 404, body: { code: "no_team" } });
  });

  it("someone else's id needs their session", async () => {
    await schedule(5 * MIN);
    vi.stubEnv("SESSION_SECRET", "test-secret");
    for (const call of [() => look(1), () => sit(1)]) expect((await call()).status).toBe(403);
  });

  it("wants players at the bar to sit down, and lets anyone leave", async () => {
    await schedule(5 * MIN);
    await sit(1);
    vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "true");
    expect(await sit(2)).toMatchObject({ status: 403, body: { code: "VENUE_PRESENCE_REQUIRED" } });
    expect((await tick(1)).status).toBe(200);
    expect((await post(1, { type: "leave", nightId: (await nightRow()).id })).status).toBe(200);
  });

  it("limits a phone that asks too much, but never its leaving", async () => {
    await schedule(5 * MIN);
    await sit(1);
    await query(`update crowd_sourced_night_members set rate_calls = 500, rate_started_at = public.test_now()`);
    expect((await tick(1)).status).toBe(429);
    expect((await post(1, { type: "leave", nightId: (await nightRow()).id })).status).toBe(200);
    world.limited = true;
    expect((await sit(2)).status).toBe(429);
  });

  it("answers 503 when the database has none of this yet", async () => {
    world.rpcOverride = (name) => (name.startsWith("crowd_sourced_night") ? { data: null, error: { code: "PGRST202", message: `Could not find the function public.${name}` } } : null);
    expect((await look(1)).status).toBe(503);
    expect((await sit(1)).status).toBe(503);
  });

  it("is never cached", async () => {
    expect((await look(1)).headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("sitting down", () => {
  it("tells the room, names only, on a private channel", async () => {
    await schedule(5 * MIN);
    const one = await sit(1);
    const two = await sit(2, teamOf(one));
    expect(two.body.night?.teams).toHaveLength(1);
    expect(two.body.night?.teams[0].members.map((m) => m.name)).toEqual(["Player 1", "Player 2"]);
    const last = world.sent.at(-1);
    expect(last).toMatchObject({ topic: one.body.channel, event: "night", isPrivate: true });
    expect(JSON.stringify(last?.payload)).toContain("Player 2");
    expect(JSON.stringify(world.sent)).not.toMatch(/seed|00000000-0000-4000-8000-0000000000(01|02)/);
    expect(one.text).not.toMatch(/seed|user_?id/i);
    expect((await look(3)).body, "a visitor sees the room and not its channel").toMatchObject({ me: null, channel: null });
  });

  it("keeps a player's one place through switching, leaving and coming back", async () => {
    await schedule(5 * MIN);
    const [one, two] = [await sit(1), await sit(2)];
    expect(teamOf(await sit(1, teamOf(two)))).toBe(teamOf(two));
    await post(1, { type: "leave", nightId: (await nightRow()).id });
    expect((await look(1)).body.me).toBeNull();
    const back = await sit(1, teamOf(two));
    expect(back.body.me).toEqual({ memberId: one.body.me?.memberId, team: teamOf(two) });
    expect(await query(`select 1 from crowd_sourced_night_members`)).toHaveLength(2);
  });

  it("two taps at once are one place", async () => {
    await schedule(5 * MIN);
    await sit(9);
    const [a, b] = await Promise.all([sit(1), sit(1)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await query(`select 1 from crowd_sourced_night_members`)).toHaveLength(2);
  });

  it("a whole room at once all get a place", async () => {
    await schedule(5 * MIN);
    const replies = await Promise.all(Array.from({ length: 10 }, (_, i) => sit(i + 1)));
    expect(replies.map((r) => r.status)).toEqual(Array.from({ length: 10 }, () => 200));
    const { state } = await nightRow();
    expect([state.members.length, new Set(state.teams.map((t) => t.name)).size]).toEqual([10, 10]);
  });

  it("a player in a pick-up game is sent back to it; one everybody has left is closed for them", async () => {
    await schedule(5 * MIN);
    const game = await api.create(1);
    expect(await sit(1)).toMatchObject({ status: 409, body: { code: "in_another_game", other: { gameId: game.body.gameId } } });
    await advanceClock(RULES.staleLobbyAfterMs + 1000);
    expect((await sit(1)).status).toBe(200);
  });
});

describe("naming a team (D144)", () => {
  const name = async (n: number, text: string): Promise<Reply> => post(n, { type: "name", nightId: (await nightRow()).id, name: text });

  it("its first member names it, by the word lists; nobody else; once played, nobody; the night's games use it", async () => {
    await schedule(5 * MIN);
    const one = await sit(1);
    await sit(2);
    await sit(3, teamOf(one));
    const other = (await nightRow()).state.teams.find((t) => t.id !== teamOf(one));
    const otherName = NIGHT_TEAM_NAMES[other?.name ?? 0];
    expect(await name(3, "Back Row")).toMatchObject({ status: 403, body: { code: "not_namer" } });
    expect(await name(1, "Fuck Off")).toMatchObject({ status: 409, body: { code: "blocked" } });
    expect(await name(1, "   ")).toMatchObject({ status: 400, body: { code: "empty" } });
    expect(await name(1, "x".repeat(RULES.teamNameMaxChars + 1))).toMatchObject({ status: 400, body: { code: "bad_event" } });
    expect(await name(1, otherName.toUpperCase())).toMatchObject({ status: 409, body: { code: "taken" } });
    expect((await post(1, { type: "name", nightId: "nope", name: "Back Row" })).status).toBe(400);
    world.sent = [];
    const named = await name(1, "  Back   Row\u2019s ");
    expect(named.status).toBe(200);
    expect(named.body.night?.teams.find((t) => t.id === teamOf(one))).toMatchObject({ name: "Back Row's", named: true, namer: named.body.me?.memberId });
    expect(JSON.stringify(world.sent), "the room is told").toContain("Back Row's");
    expect((await look(3)).body.night?.teams.find((t) => t.id === teamOf(one))?.name).toBe("Back Row's");

    await pass(5 * MIN);
    expect((await tick(1)).body.night?.phase).toBe("playing");
    const [game] = await query<{ state: GameState; regulars_team: string }>(
      `select g.state, n.regulars_team from crowd_sourced_games g join crowd_sourced_night_games n on n.game_id = g.id`);
    const mineSide = game.regulars_team === teamOf(one) ? "regulars" : "walk_ins";
    expect(game.state.teamNames[mineSide]).toBe("Back Row's");
    expect(game.state.teamNames[mineSide === "regulars" ? "walk_ins" : "regulars"]).toBe(otherName);
    expect(game.state.teamNamers, "nobody in the game names a side").toEqual({ regulars: null, walk_ins: null });
    expect(await name(1, "Too Late")).toMatchObject({ status: 409, body: { code: "started" } });
  });

  it("the end keeps the name for the partner's Results and forgets who typed it", async () => {
    await schedule(5 * MIN);
    const one = await sit(1);
    await sit(2);
    expect((await post(1, { type: "name", nightId: (await nightRow()).id, name: "Back Row" })).status).toBe(200);
    await pass(5 * MIN);
    await tick(1);
    for (let round = 1; round <= 3; round += 1) {
      const row = await nightRow();
      await endGames((id) => (row.state.games.find((g) => g.id === id)?.teams.indexOf(teamOf(one)) === 1 ? [10, 300] : [300, 10]));
      await nextRound(1);
    }
    const row = await nightRow();
    expect(row).toMatchObject({ phase: "over", result: { reason: "played", winners: [teamOf(one)] } });
    expect(row.state.teams.find((t) => t.id === teamOf(one))).toMatchObject({ chosen: "Back Row", namer: null });
    expect(row.state.teams.every((t) => t.namer === null)).toBe(true);
    // What the Results page reads (lib/crowdSourced/server/nightResults.ts: `teams:state->teams`).
    const [{ teams }] = await query<{ teams: NightState["teams"] }>(`select state -> 'teams' as teams from crowd_sourced_nights`);
    expect(teams.filter((t) => row.result?.winners.includes(t.id)).map(nightTeamLabel)).toEqual(["Back Row"]);
  });
});

describe("a night", () => {
  it("starts on a request once it is time, with everyone in their seat and no word of the answers", async () => {
    await schedule(5 * MIN);
    const [one] = [await sit(1), await sit(2), await sit(3)];
    await sit(4, teamOf(one));
    expect((await tick(1)).body.night?.phase).toBe("waiting");
    await pass(5 * MIN);
    world.sent = [];
    const { body, text } = await tick(1);
    expect(body.night).toMatchObject({ phase: "playing", round: 1 });
    expect(text).not.toMatch(/HIDDEN|(?<![0-9a-f])b\d+-a\d/);
    expect(JSON.stringify(world.sent)).not.toMatch(/HIDDEN|(?<![0-9a-f])b\d+-a\d/);
    const busy = body.night?.teams.filter((t) => t.gameId) ?? [];
    expect(busy).toHaveLength(2);
    expect(body.night?.teams.filter((t) => !t.gameId)).toHaveLength(1);
    expect(busy.map((t) => t.against).sort()).toEqual(busy.map((t) => t.name).sort());
    const player = busy[0].members[0].name.replace("Player ", "");
    const game = await api.view(Number(player), busy[0].gameId ?? "");
    expect(game.body.view).toMatchObject({ phase: "board_intro", boardsFinished: 0 });
    expect(game.text).not.toMatch(/HIDDEN/);
    const out = body.night?.teams.find((t) => !t.gameId)?.members[0].name.replace("Player ", "") ?? "";
    expect((await api.view(Number(out), busy[0].gameId ?? "")).status, "a team sitting out sees nothing of it").toBe(403);
  });

  it("ten phones asking at the same moment start one round", async () => {
    await schedule(5 * MIN);
    for (let n = 1; n <= 10; n += 1) await sit(n);
    await pass(5 * MIN);
    const replies = await Promise.all(Array.from({ length: 10 }, (_, i) => tick(i + 1)));
    expect(replies.every((r) => r.status === 200 && r.body.night?.phase === "playing")).toBe(true);
    expect(await query(`select 1 from crowd_sourced_games`)).toHaveLength(5);
  });

  it("an ordinary game from then on: played by the same routes, paid by the same rule", async () => {
    const { body } = await playing(2);
    const id = body.night?.teams[0].gameId ?? "";
    let { view } = (await api.view(1, id)).body;
    for (let guard = 0; guard < 200 && view.phase !== "complete"; guard += 1) {
      await pass(Math.max(0, (view.deadlineAt ?? 0) - (await serverNow())) + 800);
      view = (await api.advance(1, id, view.phaseKey)).body.view;
    }
    expect(view.result).toEqual({ reason: "played", winners: ["regulars", "walk_ins"] });
    expect((await api.view(1, id)).body.award).toEqual({ points: 20, reason: "win" });
    const after = await tick(1);
    expect(after.body.night).toMatchObject({ phase: "break", teams: [{ games: 1, owed: 2 }, { games: 1, owed: 2 }] });
    const { state } = await nightRow();
    expect(state.games[0].result).toMatchObject({ reason: "played", scores: [0, 0], closing: [0, 0] });
  });

  it("three games, then it says who won, and who was on that team", async () => {
    await playing(4);
    for (let round = 1; round <= 3; round += 1) {
      const row = await nightRow();
      expect(row.state.round).toBe(round);
      const strong = row.state.members.find((m) => m.id)?.team;
      await endGames((id) => (row.state.games.find((g) => g.id === id)?.teams.indexOf(strong ?? "") === 1 ? [10, 300] : [300, 10]));
      await nextRound(1);
    }
    const row = await nightRow();
    expect(row).toMatchObject({ phase: "over", result: { reason: "played", rounds: 3 } });
    expect(row.result?.standings.map((s) => [s.games, s.finished])).toEqual([[3, 3], [3, 3], [3, 3], [3, 3]]);
    expect(row.result?.winners).toEqual([row.state.members[0].team]);
    expect(await query(`select user_id, games, won from crowd_sourced_night_members where won`)).toEqual([{ user_id: uid(1), games: 3, won: true }]);
    expect((await tick(2)).body.night?.result).toEqual({ reason: "played", winners: row.result?.winners });
  });

  it("no two tables are asked the same question, and nobody is asked one twice", async () => {
    await playing(4);
    const asked: string[] = [];
    for (let round = 1; round <= 3; round += 1) {
      for (const { content } of await query<{ content: { boards: { id: string }[]; closingBoards: { id: string }[] } }>(
        `select g.content from crowd_sourced_games g join crowd_sourced_night_games n on n.game_id = g.id where n.round = $1`, [round])) {
        asked.push(...[...content.boards, ...content.closingBoards].map((b) => b.id));
      }
      // Every question of the round was reached.
      await query(`update crowd_sourced_games g set board_ids = array(select b ->> 'id' from jsonb_array_elements((g.content -> 'boards') || (g.content -> 'closingBoards')) b)`);
      await endGames();
      await nextRound(1);
    }
    expect(asked).toHaveLength(6 * 9);
    expect(new Set(asked).size).toBe(asked.length);
  });

  it("nor one the other end of the bar had a round ago: they may have heard it", async () => {
    await playing(6);
    const asked = async (round: number) => (await query<{ ids: string[] }>(
      `select array(select b ->> 'id' from jsonb_array_elements((g.content -> 'boards') || (g.content -> 'closingBoards')) b) ids
       from crowd_sourced_games g join crowd_sourced_night_games n on n.game_id = g.id where n.round = $1`, [round])).flatMap((r) => r.ids);
    const first = await asked(1);
    await query(`update crowd_sourced_games g set board_ids = array(select b ->> 'id' from jsonb_array_elements((g.content -> 'boards') || (g.content -> 'closingBoards')) b)`);
    await endGames();
    await nextRound(1);
    const second = await asked(2);
    expect([first.length, second.length]).toEqual([27, 27]);
    expect(second.filter((id) => first.includes(id))).toEqual([]);
  });

  it("a game both teams walked out of is closed by the rest of the room, and the night goes on", async () => {
    const { body } = await playing(4);
    const mine = body.night?.teams.find((t) => t.members[0].name === "Player 1");
    const other = body.night?.teams.find((t) => t.gameId && t.gameId !== mine?.gameId);
    await endGames((id) => (id === mine?.gameId ? [200, 100] : [0, 0]), {});
    // Put the other table's game back, as it was when both its phones went dark.
    await query(`update crowd_sourced_games set ended_at = null, summary = null, phase = 'board_intro' where id = $1`, [other?.gameId]);
    await query(`update crowd_sourced_seats set live = true where game_id = $1`, [other?.gameId]);
    await advanceClock(NIGHT.deadGameMs + 5000);
    const after = await tick(1);
    expect(after.body.night?.phase).toBe("break");
    expect((await nightRow()).state.games.map((g) => g.result?.reason).sort()).toEqual(["abandoned", "played"]);
  });

  it("a cancelled schedule ends a waiting night, and lets a round finish", async () => {
    await schedule(5 * MIN);
    await sit(1);
    await world.db?.exec(`reset role; update crowd_sourced_schedules set is_active = false; set role service_role`);
    expect((await tick(1)).body.night).toMatchObject({ phase: "over", result: { reason: "cancelled", winners: [] } });
  });

  it("moved away while a team waits, then moved back: the evening can be played after all (CR2.1)", async () => {
    await schedule(5 * MIN, { type: "weekly" });
    await sit(1);
    const { updateNightSchedule } = await import("@/lib/crowdSourced/server/schedules");
    const [{ start }] = await query<{ start: Date }>(`select start_time as start from crowd_sourced_schedules`);
    const move = (ms: number) => updateNightSchedule(SCHEDULE, {
      title: "Game night", startTimeIso: new Date(start.getTime() + ms).toISOString(), timezone: "America/New_York", recurringType: "weekly", recurringDays: [],
    }, false);
    const first = await nightRow();
    await move(7 * 24 * 60 * MIN);
    expect((await tick(1)).body.night?.result?.reason).toBe("cancelled");
    expect((await sit(2)).status, "nothing on tonight").toBe(404);
    await move(0);
    expect((await look(2)).body.night?.phase).toBe("waiting");
    expect([(await sit(1)).status, (await sit(2)).status]).toEqual([200, 200]);
    const again = await query<{ id: string; phase: string; members: number }>(
      `select n.id, n.phase, (select count(*)::int from crowd_sourced_night_members m where m.night_id = n.id) members from crowd_sourced_nights n`);
    expect(again).toEqual([{ id: expect.not.stringMatching(first.id), phase: "waiting", members: 2 }]);
  });

  it("a night that had a game uses up its evening for good, however it ended", async () => {
    await playing(2);
    await world.db?.exec(`reset role; update crowd_sourced_schedules set is_active = false; set role service_role`);
    await endGames();
    expect((await tick(1)).body.night?.result?.reason).toBe("cancelled");
    await world.db?.exec(`reset role; update crowd_sourced_schedules set is_active = true; set role service_role`);
    expect([(await look(3)).body.night, (await sit(3)).status]).toEqual([null, 404]);
  });

  it("a forfeit is told apart from a game that was played", async () => {
    await playing(2);
    await endGames(() => [120, 10], { reason: "forfeit", winners: ["walk_ins"] });
    await tick(1);
    const { state } = await nightRow();
    expect(state.games[0].result).toMatchObject({ reason: "forfeit", stayed: state.games[0].teams[1], scores: [120, 10] });
  });

  it("with too few questions nothing starts, and nothing is lost", async () => {
    await schedule(5 * MIN);
    await sit(1);
    await sit(2);
    await world.db?.exec(`reset role; update crowd_sourced_boards set active = false; set role service_role`);
    await pass(5 * MIN);
    expect(await tick(1)).toMatchObject({ status: 409, body: { code: "no_boards" } });
    expect((await nightRow()).phase).toBe("waiting");
    expect(await query(`select 1 from crowd_sourced_games`)).toEqual([]);
  });

  it("somebody sits down in a pick-up game just as the round starts: it starts without them", async () => {
    await schedule(5 * MIN);
    const one = await sit(1);
    await sit(2);
    await sit(3, teamOf(one));
    await pass(5 * MIN);
    let once = false;
    world.rpcOverride = (name) => {
      if (name === "crowd_sourced_night_commit" && !once) {
        once = true;
        return { data: "in_another_game", error: null };
      }
      return null;
    };
    await api.create(3);
    expect((await tick(1)).body.night?.phase).toBe("playing");
    expect(await query(`select user_id from crowd_sourced_seats s join crowd_sourced_night_games g on g.game_id = s.game_id order by 1`)).toEqual([{ user_id: uid(1) }, { user_id: uid(2) }]);
  });

  it("a deleted account leaves the night playing", async () => {
    await playing(4);
    await world.db?.exec(`reset role`);
    await query(`delete from users where id = $1`, [uid(4)]);
    await world.db?.exec(`set role service_role`);
    await endGames();
    const { body } = await nextRound(1);
    expect(body.night).toMatchObject({ phase: "playing", round: 2 });
    expect(JSON.stringify(body)).not.toContain("Player 4");
  });
});

// CR2.3 (F19, F27): a quiet room, on the real routes and the real night SQL.
describe("a quiet room", () => {
  /** Only these players' phones have the page open. */
  const seen = async (ns: number[]): Promise<void> => {
    await query(`update crowd_sourced_night_members set last_seen_at = public.test_now(), rate_calls = 0 where live and user_id = any($1)`, [ns.map(uid)]);
  };
  const startMs = async (): Promise<number> =>
    Number((await query<{ ms: string }>(`select (extract(epoch from start_time) * 1000)::bigint::text ms from crowd_sourced_schedules where id = $1`, [SCHEDULE]))[0].ms);
  /** Two teams of one into the break after round 2. */
  const secondBreak = async (): Promise<void> => {
    await playing(2);
    for (let round = 1; round <= 2; round += 1) {
      await endGames();
      await pass(10 * MIN);
      if (round === 1) await nextRound(1);
      else await tick(1);
    }
    expect(await nightRow()).toMatchObject({ phase: "break", state: { round: 2 } });
  };

  it("U: every phone away for 2 minutes 10 between rounds: the first back doesn't end the night, and it is played to the end", async () => {
    await secondBreak();
    await advanceClock(130_000);
    expect((await tick(1)).body.night?.phase).toBe("break");
    await advanceClock(1000);
    expect((await tick(2)).body.night?.phase).toBe("break");
    expect((await nextRound(1)).body.night).toMatchObject({ phase: "playing", round: 3 });
    await endGames();
    await tick(1);
    expect(await nightRow()).toMatchObject({ phase: "over", result: { reason: "played", rounds: 3 } });
    expect((await nightRow()).result?.standings.map((r) => r.games)).toEqual([3, 3]);
  });

  it("U3: one team really gone, the other watching: over two minutes after it was first seen missing", async () => {
    await secondBreak();
    let waited = 0;
    while ((await nightRow()).phase === "break" && waited < 300_000) {
      await advanceClock(10_000);
      waited += 10_000;
      await tick(1);
    }
    expect((await nightRow()).phase).toBe("over");
    expect(waited).toBe(50_000 + NIGHT.noShowMs);
  });

  /** Four teams of one; player 4's phone locked a minute before the start. */
  const quiet = async (): Promise<number> => {
    await schedule(5 * MIN);
    for (let n = 1; n <= 4; n += 1) await sit(n);
    const start = await startMs();
    await advanceClock(start - 60_000 - (await serverNow()));
    await everyoneHere();
    await advanceClock(60_000);
    await seen([1, 2, 3]);
    const reply = await tick(1);
    expect(reply.body.night).toMatchObject({ phase: "waiting", deadlineAt: start + NIGHT.holdMs });
    return start;
  };
  const inAGame = async (n: number): Promise<boolean> => {
    const row = await nightRow();
    const team = row.state.members.find((m) => row.state.members.indexOf(m) === n - 1)?.team;
    return row.state.games.some((g) => g.teams.includes(team ?? ""));
  };

  it("W: the first round waits for a team whose phone is locked, and it plays when it's back", async () => {
    await quiet();
    await advanceClock(10_000);
    await seen([1, 2, 3]);
    expect((await tick(4)).body.night).toMatchObject({ phase: "playing", round: 1 });
    expect(await inAGame(4)).toBe(true);
    expect(await query(`select count(*)::int n from crowd_sourced_seats where user_id = $1`, [uid(4)])).toEqual([{ n: 1 }]);
  });

  it("W2: not back in 30 s: the round starts without it", async () => {
    const start = await quiet();
    await advanceClock(start + NIGHT.holdMs - (await serverNow()) - 1000);
    await seen([1, 2, 3]);
    expect((await tick(1)).body.night?.phase).toBe("waiting");
    await advanceClock(1000);
    expect((await tick(2)).body.night).toMatchObject({ phase: "playing", round: 1 });
    expect(await inAGame(4)).toBe(false);
  });
});

describe("nights nobody closed", () => {
  it("are ended by the server, which starts nothing", async () => {
    const { settleDueNights } = await import("@/lib/crowdSourced/server/nights");
    await playing(2);
    await endGames(() => [50, 20]);
    expect(await settleDueNights()).toEqual({ due: 0, settled: 0, failed: [] });
    await advanceClock((NIGHT.windowMinutes + NIGHT.overdueMinutes + 1) * MIN);
    // Even with the nights switched off since.
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "");
    expect(await settleDueNights()).toEqual({ due: 1, settled: 1, failed: [] });
    const row = await nightRow();
    expect(row).toMatchObject({ phase: "over", result: { reason: "played", winners: [row.state.games[0].teams[0]], rounds: 1 } });
    expect(await settleDueNights()).toEqual({ due: 0, settled: 0, failed: [] });
  });

  it("(e) one still being played after its calendar block and the sweep's 30 minutes is left alone, and plays on (D138)", async () => {
    const { settleDueNights } = await import("@/lib/crowdSourced/server/nights");
    await playing(2);
    // Slow games: everyone is still at it, their phones asking all along.
    for (let m = 0; m <= NIGHT.windowMinutes + NIGHT.overdueMinutes; m += 10) await pass(10 * MIN);
    expect(await settleDueNights()).toEqual({ due: 1, settled: 0, failed: [] });
    expect((await nightRow()).phase).toBe("playing");
    await endGames();
    expect((await nextRound(1)).body.night).toMatchObject({ phase: "playing", round: 2 });
    expect(await settleDueNights()).toEqual({ due: 1, settled: 0, failed: [] });
  });

  it("everyone gone in a break: the sweep ends it, as played", async () => {
    const { settleDueNights } = await import("@/lib/crowdSourced/server/nights");
    await playing(3);
    await endGames(() => [50, 20]);
    await tick(1);
    expect((await nightRow()).phase).toBe("break");
    await advanceClock((NIGHT.windowMinutes + NIGHT.overdueMinutes + 1) * MIN);
    expect(await settleDueNights()).toEqual({ due: 1, settled: 1, failed: [] });
    expect((await nightRow()).result).toMatchObject({ reason: "played", rounds: 1 });
  });

  it("with a game still open: the game is closed first", async () => {
    const { settleDueNights } = await import("@/lib/crowdSourced/server/nights");
    await playing(2);
    await advanceClock((NIGHT.windowMinutes + NIGHT.overdueMinutes + 1) * MIN);
    expect(await settleDueNights()).toEqual({ due: 1, settled: 1, failed: [] });
    expect((await nightRow()).result).toMatchObject({ reason: "played" });
  });
});
