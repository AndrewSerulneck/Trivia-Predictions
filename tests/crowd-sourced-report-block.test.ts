import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { advanceClock, api, closeWorld, openWorld, query, runUntil, seatPlayers, startGame, uid, world, type Table } from "./helpers/crowdSourcedServer";
import { cleanUpGames } from "@/lib/crowdSourced/server/cleanup";
import { hideSeats, noteTexts } from "@/lib/crowdSourced/safety";

// Report and block (docs/crowd-sourced-plan.md Phase 12.1, D154): the real routes on the real SQL. The email is a fake.
// The screens are in components.crowd-sourced-report.test.ts.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/crowdSourcedServer")).fakeAdmin }));
const mail = vi.hoisted(() => ({ sent: [] as { to: string; text: string }[], error: null as { message: string } | null }));
vi.mock("@/lib/email/resend", () => ({
  getEmailFromAddress: () => "from@test",
  resend: { emails: { send: async (email: { to: string; text: string }) => { mail.sent.push(email); return { error: mail.error }; } } },
}));

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "1");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  Object.assign(mail, { sent: [], error: null });
  await openWorld();
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const seatOf = (table: Table, n: number): string => table.players.find((p) => p.n === n)?.seatId ?? "";
const block = (n: number, table: Table, other: number, on = true) => api.act(n, table.id, { type: "block", seatId: seatOf(table, other), block: on });
const report = (n: number, table: Table, other: number, texts: unknown = []) => api.act(n, table.id, { type: "report", seatId: seatOf(table, other), texts });

describe("report", () => {
  it("is saved once with what was typed, and support is emailed once", async () => {
    const table = await seatPlayers([1, 3], [2]);
    await api.act(2, table.id, { type: "name_team", name: "Rude Crew" });
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "tip_off");
    await api.act(2, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: "a", text: "something rude" });

    expect(await report(1, table, 2, ["something rude", " seen  earlier ", 7, "x".repeat(500)])).toMatchObject({ status: 200, body: { changed: true } });
    expect(await report(1, table, 2)).toMatchObject({ status: 200, body: { changed: false } });
    const rows = await query<{ details: unknown; reported_user_id: string; reporter_user_id: string; venue_id: string }>(`select * from crowd_sourced_reports`);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      reported_user_id: uid(2), reporter_user_id: uid(1), venue_id: "v1",
      details: { name: "Player 2", teamName: "Rude Crew", typed: ["something rude"], seen: ["seen earlier", "x".repeat(80)] },
    });
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].to).toBe("support@hightopchallenge.com");
    for (const part of ["Player: Player 2", "Reported by: Player 1", "Rude Crew", "- something rude"]) expect(mail.sent[0].text).toContain(part);
  });

  it("tells the reporter nothing the game hasn't shown, and nobody else anything", async () => {
    const table = await seatPlayers([1], [2]);
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "tip_off");
    await api.act(2, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: "a", text: "still secret" });
    world.sent.length = 0;
    expect((await report(1, table, 2)).text).not.toContain("still secret");
    expect(world.sent).toEqual([]);
  });

  it("is kept when the email fails", async () => {
    mail.error = { message: "down" };
    const table = await seatPlayers([1], [2]);
    expect((await report(1, table, 2)).status).toBe(200);
    expect(await query(`select 1 from crowd_sourced_reports`)).toHaveLength(1);
  });

  it("refuses yourself, a stranger's seat, somebody not in the game, and more than a day's worth", async () => {
    const table = await seatPlayers([1], [2]);
    expect((await report(1, table, 1)).status).toBe(404);
    expect((await api.act(1, table.id, { type: "report", seatId: "nobody" })).status).toBe(404);
    expect((await api.act(1, table.id, { type: "report", seatId: "__proto__" })).status).toBe(400);
    expect((await api.act(3, table.id, { type: "report", seatId: seatOf(table, 2) })).status).toBe(403);
    await query(`reset role`);
    await query(`insert into crowd_sourced_reports (game_id, venue_id, reported_user_id, reporter_user_id, details, created_at)
      select $1, 'v1', u.id, $2, '{}', public.test_now() from users u where u.id not in ($2, $3) order by u.id limit 20`, [table.id, uid(1), uid(2)]);
    expect((await report(1, table, 2)).status).toBe(429);
    expect(mail.sent).toEqual([]);
  });

  it("goes after 90 days, and with either player's account", async () => {
    const table = await seatPlayers([1, 3], [2]);
    await report(1, table, 2);
    await report(2, table, 1);
    await report(1, table, 3);
    await query(`reset role`);
    await query(`delete from users where id = $1`, [uid(2)]);
    expect(await query(`select reported_user_id, reporter_user_id from crowd_sourced_reports`)).toEqual([{ reported_user_id: uid(3), reporter_user_id: uid(1) }]);
    await advanceClock(89 * 86_400_000);
    await cleanUpGames();
    expect(await query(`select 1 from crowd_sourced_reports`)).toHaveLength(1);
    await advanceClock(2 * 86_400_000);
    await cleanUpGames();
    expect(await query(`select 1 from crowd_sourced_reports`)).toEqual([]);
  });
});

describe("block", () => {
  it("is known to the one who did it, in this game and the next, until it is undone", async () => {
    const table = await seatPlayers([1], [2]);
    expect((await api.view(1, table.id)).body.blocked).toEqual({ any: false, seats: [] });
    world.sent.length = 0;
    expect((await block(1, table, 2)).body.blocked).toEqual({ any: true, seats: [seatOf(table, 2)] });
    expect(world.sent).toEqual([]);
    expect((await api.view(2, table.id)).body.blocked).toEqual({ any: false, seats: [] });

    for (const n of [1, 2]) await api.act(n, table.id, { type: "leave" });
    const next = await seatPlayers([3, 1], []);
    expect((await api.view(1, next.id)).body.blocked).toEqual({ any: true, seats: [] });
    const joined = await api.join(2, next.code);
    const theirs = joined.body.me?.seatId ?? "";
    expect((await api.view(1, next.id)).body.blocked).toEqual({ any: true, seats: [theirs] });

    expect((await api.act(1, next.id, { type: "block", seatId: theirs, block: false })).body.blocked).toEqual({ any: false, seats: [] });
  });

  it("covers every bar profile on both accounts", async () => {
    await query(`reset role`);
    await query(`insert into accounts values ($1), ($2)`, [uid(501), uid(502)]);
    await query(`update users set account_id = $1 where id in ($2, $3)`, [uid(501), uid(1), uid(21)]);
    await query(`update users set account_id = $1 where id in ($2, $3)`, [uid(502), uid(2), uid(22)]);
    await block(1, await seatPlayers([1], [2]), 2);
    const away = await seatPlayers([21], [22]);
    expect((await api.view(21, away.id)).body.blocked).toEqual({ any: true, seats: [seatOf(away, 22)] });
    await block(21, away, 22, false);
    expect(await query(`select 1 from crowd_sourced_blocks`)).toEqual([]);
  });

  it("hides their name and their team's in the open games, from that player only", async () => {
    const old = await seatPlayers([1], [2]);
    await block(1, old, 2);
    for (const n of [1, 2]) await api.act(n, old.id, { type: "leave" });
    const table = await seatPlayers([2, 3], []);
    await api.act(2, table.id, { type: "name_team", name: "Rude Crew" });
    const listed = async (n: number) => ((await api.list(n)).body.lobbies as Record<string, unknown>[])[0];
    expect(await listed(1)).toMatchObject({ host: null, names: { regulars: null, walk_ins: null }, seats: [{ name: "Player" }, { name: "Player 3" }] });
    expect(await listed(4)).toMatchObject({ host: "Player 2", names: { regulars: "Rude Crew" }, seats: [{ name: "Player 2" }, { name: "Player 3" }] });
  });

  it("goes with either account, and refuses yourself and strangers", async () => {
    const table = await seatPlayers([1], [2]);
    expect((await block(1, table, 1)).status).toBe(404);
    expect((await api.act(1, table.id, { type: "block", seatId: seatOf(table, 2) })).status).toBe(400);
    await block(1, table, 2);
    await query(`reset role`);
    await query(`delete from users where id = $1`, [uid(2)]);
    expect(await query(`select 1 from crowd_sourced_blocks`)).toEqual([]);
  });

  it("an answer that doesn't know leaves it out, so a phone keeps what it knew", async () => {
    const table = await seatPlayers([1], [2]);
    await block(1, table, 2);
    expect((await api.advance(1, table.id)).body).not.toHaveProperty("blocked");
  });
});

describe("what the phone hides", () => {
  it("everything a hidden player typed, and nothing else", async () => {
    const table = await seatPlayers([1, 3], [2]);
    await api.act(2, table.id, { type: "name_team", name: "Rude Crew" });
    await startGame(table);
    const view = await runUntil(table, (v) => v.phase === "tip_off");
    for (const n of [1, 2, 3]) await api.act(n, table.id, { type: "submit", phaseKey: view.phaseKey, submissionId: `a${n}`, text: `typed by ${n}` });
    const { body } = await api.view(1, table.id);
    // With the AI off a "no" shows nobody's words, so put them back as the AI would have left them.
    const board = body.view.board;
    const said = [{ seatId: seatOf(table, 1), team: "regulars" as const, text: "mine" }, { seatId: seatOf(table, 2), team: "walk_ins" as const, text: "rude" }];
    const game = { ...body, view: { ...body.view, board: board && { ...board, tipOffResult: { judged: said.map((s) => ({ ...s, label: null, points: 0 })), winner: null } } } };
    const hidden = hideSeats(game, [seatOf(table, 2)]);
    for (const word of ["Rude Crew", '"rude"', "Player 2"]) expect(JSON.stringify(game)).toContain(word);
    expect(JSON.stringify([hidden.view, hidden.people])).not.toMatch(/Rude Crew|"rude"|Player 2/);
    expect(hidden.view.board?.tipOffResult?.judged.map((j) => j.text)).toEqual(["mine", null]);
    expect(hideSeats(game, [])).toBe(game);

    const seen = noteTexts({}, game);
    expect(seen).toEqual({ [seatOf(table, 1)]: ["mine"], [seatOf(table, 2)]: ["rude"] });
    expect(noteTexts(seen, game)).toBe(seen);
  });
});
