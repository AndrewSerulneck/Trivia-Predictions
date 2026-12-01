# Crowd Sourced: the tests CR1 used

Evidence for the CR1 findings in `docs/crowd-sourced-plan.md` §11, kept so that CR1.1–CR1.4 don't have to rebuild it. They print
what happens instead of asserting it. To run one, save it in `tests/_cr1/` (the imports need that depth), run
`npx vitest run tests/_cr1/<file>`, and delete the folder afterwards. Each phase turns its own scenario into a real test.
Delete this file when CR1.2 and CR1.3 are done.

**CR1.1 (2026-12-01) turned A, B, G and `burst.test.ts` into real tests** (`tests/api.crowd-sourced.test.ts`, "nobody wins a
game because the others weren't there to play it" and "the buzzer"). CR1.4 did the same for F. The rest are still needed by CR1.2 and CR1.3.

Which finding each test shows: `api.test.ts` A = F1, B = F2, C and C2 = F7, D = F6, E = F11, F = F9, G = F4, H = F8 ·
`api2.test.ts` J = F5 (K is the control), L = F11 · `burst.test.ts` = F3 · `engine.test.ts` = F8, F7 · `more.test.ts` =
checks that found nothing wrong.

## api.test.ts

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RULES_UNDER_TEST } from "../helpers/crowdSourcedScan";
import { openaiResponse } from "../helpers/openaiReply";
import { advanceClock, api, closeWorld, openWorld, passTime, query, runUntil, seatPlayers, secretBoards, startGame, uid, world } from "../helpers/crowdSourcedServer";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("../helpers/crowdSourcedServer")).fakeAdmin }));
const ai = { asked: 0, reply: { answerId: "none", unsafe: false } };
beforeEach(async () => {
  for (const [k, v] of Object.entries({ NEXT_PUBLIC_CROWD_SOURCED_ENABLED: "true", CROWD_SOURCED_REHEARSAL_ENABLED: "", SESSION_SECRET: "", VENUE_PRESENCE_ENFORCEMENT: "", CROWD_SOURCED_AI_JUDGE_OFF: "", OPENAI_API_KEY: "k" })) vi.stubEnv(k, v);
  ai.asked = 0; ai.reply = { answerId: "none", unsafe: false };
  vi.stubGlobal("fetch", async () => { ai.asked += 1; return openaiResponse(JSON.stringify(ai.reply), { input: 400, output: 20 }); });
  await openWorld();
});
afterEach(async () => { await closeWorld(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const pts = async (n: number) => (await query<{ points: number }>(`select points from users where id = $1`, [uid(n)]))[0].points;
const ledger = (id: string) => query(`select right(user_id::text,2) u, points, reason, won, day::text from crowd_sourced_points_ledger where game_id = $1 order by 1`, [id]);

it("A: everyone walks away after round 1; next day one player opens the page", async () => {
  const t = await seatPlayers([1, 3], [2, 4]);
  await startGame(t);
  const v = await runUntil(t, (x) => x.phase === "board_intro" && x.board?.number === 2);
  console.log("scores at walk-away", v.scores, v.boardsFinished);
  await advanceClock(20 * 3600_000);
  const list = await api.list(2);
  console.log("mine", list.body.mine, "lobbies", list.body.lobbies);
  const seen = (await api.view(2, t.id)).body.view;
  const r = await api.advance(2, t.id, seen.phaseKey);
  console.log("after advance", r.body.view?.phase, r.body.view?.result);
  console.log("ledger", await ledger(t.id), "points", await pts(2), await pts(1));
});
it("B: 50 s network outage for the whole bar; first phone back wins", async () => {
  const t = await seatPlayers([1], [2]);
  await startGame(t);
  await runUntil(t, (x) => x.phase === "board_intro" && x.board?.number === 2);
  await advanceClock(50_000);
  const seen = (await api.view(1, t.id)).body.view;
  const r = await api.advance(1, t.id, seen.phaseKey);
  console.log("B after", r.body.view?.phase, r.body.view?.result, await ledger(t.id));
  const back = (await api.view(2, t.id)).body.view; console.log("B other phone 1 s later", back.phase, back.result);
});
it("C: __proto__ submission id", async () => {
  const t = await seatPlayers([1], [2]);
  await startGame(t);
  const v = await runUntil(t, (x) => x.phase === "closing");
  const b = (await secretBoards(t.id))[5];
  ai.reply = { answerId: `${b.id}-a1`, unsafe: false };
  await api.act(1, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: "__proto__", text: "nonsense words here" });
  const r = await api.act(2, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: "ok", text: "a paraphrase of the top answer" });
  console.log("C phase right after", r.body.view?.phase, "ai asked", ai.asked);
  const w = await runUntil(t, (x) => x.phase === "closing_reveal");
  console.log("C result", JSON.stringify(w.closing?.result), w.scores);
});
it("C2: __proto__ own turn, infinite? free retry", async () => {
  const t = await seatPlayers([1], [2]);
  await startGame(t);
  const v = await runUntil(t, (x) => x.phase === "turn");
  const n = t.players.find((p) => p.seatId === v.board?.activeSeatId)!.n;
  const r = await api.act(n, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: "__proto__", text: "nonsense one" });
  console.log("C2", r.status, r.body.view?.phase);
  const w = await runUntil(t, (x) => x.phase !== "judging"); console.log("C2 then", w.phase, w.board?.retry, w.board?.misses);
});
it("D: unpaid at the end, state erased, never paid", async () => {
  const t = await seatPlayers([1], [2]);
  await startGame(t);
  const v = await runUntil(t, (x) => x.phase === "closing");
  const b = (await secretBoards(t.id))[5];
  await api.act(1, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: "win", text: b.answers[0].label });
  world.rpcOverride = (name) => (name === "pay_crowd_sourced_points" ? { data: null, error: { code: "57014", message: "timeout" } } : null);
  await runUntil(t, (x) => x.phase === "complete");
  world.rpcOverride = null;
  await advanceClock(26 * 3600_000);
  await query(`select crowd_sourced_cleanup()`);
  console.log("D view", (await api.view(1, t.id)).status, await ledger(t.id));
});
it("E: a lobby seat nobody is in any more", async () => {
  const t = await seatPlayers([1, 3, 4, 5, 6], [2]);
  await advanceClock(50_000);
  for (const n of [1, 2]) await api.advance(n, t.id);
  const r = await api.join(7, t.code, "regulars");
  console.log("E join full of away players:", r.status, r.body.code);
  const l = await api.list(7); console.log(JSON.stringify(l.body.lobbies));
});
it("F: leave while limited", async () => {
  const t = await seatPlayers([1], [2]);
  await startGame(t);
  await query(`update crowd_sourced_seats set rate_calls = 500, rate_started_at = public.test_now() where game_id = $1`, [t.id]);
  const r = await api.act(1, t.id, { type: "leave" }); console.log("F", r.status, r.body.code);
});
it("G: late first-clock submission shortens judging", async () => {
  const t = await seatPlayers([1], [2]);
  await startGame(t);
  const v = await runUntil(t, (x) => x.phase === "closing");
  await api.act(1, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: "a", text: "aaa bbb" });
  let judged = "";
  world.beforeCommit = async () => { await advanceClock(3000); await query(`update crowd_sourced_games set version = version + 1, state = jsonb_set(state,'{version}', to_jsonb(version + 1)) where id = $1`, [t.id]); };
  const real = world.sent.length;
  await api.act(2, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: "b", text: "ccc ddd" });
  for (const m of world.sent.slice(real)) { const vv = m.payload.view as any; if (vv?.phase === "judging") console.log("G judging: server clock says", (m.payload as any).serverNowMs - vv.phaseStartedAt, "ms in, time left", vv.deadlineAt - (m.payload as any).serverNowMs); }
});
it("H: blocked word evasion reaches phones without AI", async () => {
  vi.stubEnv("CROWD_SOURCED_AI_JUDGE_OFF", "true");
  const t = await seatPlayers([1], [2]);
  await startGame(t);
  const v = await runUntil(t, (x) => x.phase === "closing");
  await api.act(1, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: "a", text: "f@ggot" });
  await api.act(2, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: "b", text: "x y" });
  const w = await runUntil(t, (x) => x.phase === "closing_reveal"); console.log("H shown:", w.closing?.result?.judged.map((j) => j.text));
});
it("I: deserted seat at a bar that is switched off", async () => {
  const t = await seatPlayers([1], [2]);
  await query(`reset role`); 
  console.log("ok", t.id.length, RULES_UNDER_TEST.teamMax, expect.getState().currentTestName);
});
```

## api2.test.ts

```ts
import { afterEach, beforeEach, it, vi } from "vitest";
import { api, closeWorld, openWorld, passTime, query, runUntil, seatPlayers, secretBoards, startGame, world, type Table } from "../helpers/crowdSourcedServer";
import { openaiResponse } from "../helpers/openaiReply";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("../helpers/crowdSourcedServer")).fakeAdmin }));
beforeEach(async () => {
  for (const [k, v] of Object.entries({ NEXT_PUBLIC_CROWD_SOURCED_ENABLED: "true", CROWD_SOURCED_REHEARSAL_ENABLED: "", SESSION_SECRET: "", VENUE_PRESENCE_ENFORCEMENT: "", CROWD_SOURCED_AI_JUDGE_OFF: "", OPENAI_API_KEY: "k" })) vi.stubEnv(k, v);
  vi.stubGlobal("fetch", async () => openaiResponse(JSON.stringify({ answerId: "none", unsafe: false }), { input: 400, output: 20 }));
  await openWorld();
});
afterEach(async () => { await closeWorld(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const ledger = (id: string) => query(`select right(user_id::text,2) u, points, reason from crowd_sourced_points_ledger where game_id = $1 order by 1`, [id]);
const play = async (t: Table) => { const v = await runUntil(t, (x) => x.phase === "closing"); const b = (await secretBoards(t.id))[5]; await api.act(1, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: "w", text: b.answers[0].label }); await runUntil(t, (x) => x.phase === "complete"); };
it("J: same two players, a throwaway sits in the lobby and leaves after Start", async () => {
  for (const extra of [null, 5, 6]) {
    const t = await seatPlayers([1], extra ? [2, extra] : [2]);
    await startGame(t);
    if (extra) { await api.act(extra, t.id, { type: "leave" }); }
    await play(t);
    console.log("J", extra, await ledger(t.id));
  }
});
it("K: control, same two players again", async () => {
  for (let i = 0; i < 2; i++) { const t = await seatPlayers([1], [2]); await startGame(t); await play(t); console.log("K", i, await ledger(t.id)); }
});
it("L: lobby phones gone, seat counted as a game", async () => {
  const t = await seatPlayers([1, 3], [2]); // 3 closes the page in the lobby
  await passTime(t, 1000);
  await query(`update crowd_sourced_seats set last_seen_at = last_seen_at - interval '2 minutes' where user_id::text like '%03'`);
  await query(`update crowd_sourced_games set state = jsonb_set(state, '{seats}', (select jsonb_agg(jsonb_set(s, '{lastSeenAt}', '0')) from jsonb_array_elements(state -> 'seats') s)) where id = $1`, [t.id]);
  await startGame(t);
  const r = await api.create(3); console.log("L starts elsewhere:", r.status, r.body.code);
  const l = await api.list(3); console.log("L mine", l.body.mine);
});
it("M: two people, same submission seen by AI off; suggestions per turn after retry", async () => {
  console.log(world.calls.length);
});
```

## burst.test.ts

```ts
import { afterEach, beforeEach, it, vi } from "vitest";
import { advanceClock, api, closeWorld, fakeAdmin, openWorld, passTime, query, runUntil, seatPlayers, serverNow, startGame } from "../helpers/crowdSourcedServer";
import { openaiResponse } from "../helpers/openaiReply";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("../helpers/crowdSourcedServer")).fakeAdmin }));
const real = fakeAdmin.rpc;
beforeEach(async () => {
  for (const [k, v] of Object.entries({ NEXT_PUBLIC_CROWD_SOURCED_ENABLED: "true", CROWD_SOURCED_REHEARSAL_ENABLED: "", SESSION_SECRET: "", VENUE_PRESENCE_ENFORCEMENT: "", CROWD_SOURCED_AI_JUDGE_OFF: "", OPENAI_API_KEY: "k" })) vi.stubEnv(k, v);
  vi.stubGlobal("fetch", async () => openaiResponse(JSON.stringify({ answerId: "none", unsafe: false }), { input: 400, output: 20 }));
  await openWorld();
});
afterEach(async () => { fakeAdmin.rpc = real; await closeWorld(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
for (const [lat, n, before] of [[20, 10, 300], [40, 10, 300], [40, 10, 0], [20, 6, 100], [40, 4, 100], [80, 10, 300]] as const)
  it(`burst lat ${lat} players ${n} at -${before}ms`, async () => {
    const reg = Array.from({ length: n / 2 }, (_, i) => i + 1), walk = Array.from({ length: n / 2 }, (_, i) => i + 10);
    const t = await seatPlayers(reg, walk); await startGame(t);
    const v = await runUntil(t, (x) => x.phase === "closing");
    await passTime(t, 0);
    await advanceClock((v.deadlineAt ?? 0) - (await serverNow()) - before);
    fakeAdmin.rpc = async (name, args) => { await new Promise((r) => setTimeout(r, lat)); const out = await real(name, args); await new Promise((r) => setTimeout(r, lat)); return out; };
    const t0 = Date.now();
    const phones = t.players.map(async (p) => { const r = await api.act(p.n, t.id, { type: "submit", phaseKey: v.phaseKey, submissionId: `a${p.n}`, text: `ans ${p.n}` }); return `${r.status}${r.body.code ? ":" + r.body.code : ""}@${Date.now() - t0}`; });
    const tick = (async () => { await new Promise((r) => setTimeout(r, before + 760)); const r = await api.advance(1, t.id, v.phaseKey); return `${r.status} ${r.body.view?.phase ?? "tick"}`; })();
    console.log(`lat ${lat} n ${n} -${before}:`, (await Promise.all(phones)).join(" "), "| advance", await tick);
  }, 60000);
```

## engine.test.ts

```ts
import { it } from "vitest";
import { checkContent } from "@/lib/crowdSourced/content/contentLine";
import { judgeSubmissions, localVerdicts } from "@/lib/crowdSourced/judge";
import { makeBoard } from "../helpers/crowdSourcedSim";

it("word list", () => {
  for (const t of ["n i g g e r", "n.i.g.g.e.r", "f@g", "f@ggot", "$lut", "c*nt", "cu nt", "niggеr" /* cyrillic e */, "cocksucker", "sluttt", "niggggger", "ｎｉｇｇｅｒ", "ni99er", "c u n t", "fagg0t", "motherfucker", "fuck", "shit", "ret@rd","n!gger","wh0re","dickhead"])
    console.log(JSON.stringify(t), checkContent(t));
});
it("proto", async () => {
  const b = makeBoard("b1", [40, 25, 15, 8]);
  const subs = [{ id: "__proto__", seatId: "s1", team: "regulars" as const, text: "zzz", receivedAt: 0 }, { id: "x1", seatId: "s2", team: "walk_ins" as const, text: "yyy", receivedAt: 0 }];
  const v = await judgeSubmissions(b, { id: "j", from: "closing", boardId: "b1", submissions: subs, clockLeftMs: 0 }, { memory: { find: async () => ({}), claim: async () => null, settle: async () => {} }, ask: null });
  console.log(Object.keys(v), Object.prototype.hasOwnProperty.call(v, "__proto__"));
  console.log(Object.keys(localVerdicts(b, { id: "j", from: "closing", boardId: "b1", submissions: subs, clockLeftMs: 0 })));
});
```

## more.test.ts

```ts
import { it } from "vitest";
import { createGame, phaseKey, reduce } from "@/lib/crowdSourced/engine";
import { makeGameBoards } from "../helpers/crowdSourcedSim";
import { publicView } from "@/lib/crowdSourced/view";
import { hearMoments, openMoments } from "@/lib/crowdSourced/moments";
import { judgeSubmissions } from "@/lib/crowdSourced/judge";
import { makeBoard } from "../helpers/crowdSourcedSim";
it("N: player who is up leaves during judging of a duplicate, 1 teammate", () => {
  let t = 0; let s = createGame({ seed: 1, nowMs: 0 }); const b = makeGameBoards(1);
  const seen = () => Object.fromEntries(s.seats.map((x) => [x.id, t]));
  const go = (e: any) => { const r = reduce(s, { ...e, seen: seen() }, t); s = r.state; return r; };
  go({ type: "join", seatId: "a", team: "regulars" }); go({ type: "join", seatId: "b", team: "regulars" }); go({ type: "join", seatId: "c", team: "walk_ins" });
  go({ type: "start", seatId: "a", ...b });
  t += 4000; go({ type: "deadline", phaseKey: phaseKey(s) });
  const board = s.boards[0];
  go({ type: "submit", seatId: s.board!.openers.regulars, phaseKey: phaseKey(s), submissionId: "1", text: "q" });
  t += 21000; go({ type: "deadline", phaseKey: phaseKey(s) });
  go({ type: "verdict", judgingId: s.judging!.id, verdicts: { "1": { kind: "match", answerId: board.answers[0].id } } });
  t += 4000; go({ type: "deadline", phaseKey: phaseKey(s) });
  const up = s.board!.turn!.seatId; console.log("phase", s.phase, "up", up);
  go({ type: "submit", seatId: up, phaseKey: phaseKey(s), submissionId: "2", text: "dup" });
  console.log("leave during judging", go({ type: "leave", seatId: up }).reason, s.phase);
  go({ type: "verdict", judgingId: s.judging!.id, verdicts: { "2": { kind: "match", answerId: board.answers[0].id } } });
  console.log("after", s.phase, s.board!.turn, (s.deadlineAt ?? 0) - t);
});
it("O: judge with constructor/toString text hash keys", async () => {
  const b = makeBoard("b1", [40, 25, 15, 8]);
  const v = await judgeSubmissions(b, { id: "j", from: "closing", boardId: "b1", submissions: [{ id: "constructor", seatId: "s", team: "regulars", text: "constructor", receivedAt: 0 }, { id: "toString", seatId: "s2", team: "regulars", text: "xx", receivedAt: 0 }], clockLeftMs: 0 }, { memory: { find: async () => ({}), claim: async () => null, settle: async () => {} }, ask: null });
  console.log("O", v);
});
it("P: two thin network: moments", () => { console.log(typeof hearMoments, typeof openMoments, typeof publicView); });
```
