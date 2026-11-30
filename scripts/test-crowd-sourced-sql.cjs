#!/usr/bin/env node
// Isolated PostgreSQL check for the Crowd Sourced migrations (docs/crowd-sourced-plan.md Phase 4). No network, no
// application imports, never touches Supabase. Runs on PGlite (devDependency):
//   npm run test:crowd-sourced-sql
// tests/api.crowd-sourced.test.ts reuses `setup` to run the real routes on the real SQL.
//
// PGlite is one connection, so two commits can't truly overlap here. What is proven: the second of two commits from the
// same version changes nothing, which with the row lock is all that overlapping ones can come to.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const GAMES = "supabase/migrations/20261130132017_crowd_sourced_games.sql";
const REALTIME = "supabase/migrations/20261130132019_crowd_sourced_realtime.sql";
const VERDICTS = "supabase/migrations/20261130145805_crowd_sourced_verdicts.sql";
const DELETION = "supabase/migrations/20261008044524_player_account_deletion.sql";
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

// The columns these migrations touch, with production's foreign keys, and the two pieces of Supabase Realtime the policy
// uses. `test_clock` is a clock a test can move: the migrations are applied with clock_timestamp() pointing at it.
const SCHEMA = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create table venues(id text primary key, hidden boolean not null default false);
  create table accounts(id uuid primary key);
  create table users(id uuid primary key, venue_id text not null references venues(id) on delete cascade, username text not null,
    account_id uuid references accounts(id) on delete cascade);
  create table test_clock(ahead interval not null);
  insert into test_clock values ('0');
  create function test_now() returns timestamptz language sql volatile as 'select clock_timestamp() + ahead from public.test_clock';
  create table llm_usage_logs(id uuid primary key default gen_random_uuid(),
    provider text not null check (provider in ('anthropic', 'gemini', 'openai')), model text not null, feature text not null,
    input_tokens integer not null check (input_tokens >= 0), output_tokens integer not null check (output_tokens >= 0),
    cost_cents numeric(10,4) not null check (cost_cents >= 0), metadata jsonb, created_at timestamptz not null default now());
  grant select on llm_usage_logs to service_role;
  create schema realtime;
  create table realtime.messages(id bigint generated always as identity, topic text not null, extension text not null, payload jsonb);
  alter table realtime.messages enable row level security;
  grant usage on schema realtime to anon, authenticated, service_role;
  grant select, insert, update on realtime.messages to anon, authenticated, service_role;
  create function realtime.topic() returns text language sql stable as $f$ select nullif(current_setting('realtime.topic', true), '') $f$;
`;

const setup = async (db) => {
  await db.exec(SCHEMA);
  await db.exec(read(GAMES).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(REALTIME));
  await db.exec(read(VERDICTS).replaceAll("clock_timestamp()", "public.test_now()"));
};

/** What supabase-js `.rpc` sends and gets back, for a function returning one value. */
const call = async (db, name, args = {}) => {
  const keys = Object.keys(args);
  const { rows } = await db.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, Object.values(args));
  return rows[0].r;
};

const advanceClock = (db, ms) => db.query(`update test_clock set ahead = ahead + make_interval(secs => $1 / 1000.0)`, [ms]);

module.exports = { setup, call, advanceClock };

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const KEYS = { regulars: "r".repeat(24), walk_ins: "w".repeat(24) };
const seat = (n, team = "regulars") => ({ id: `s${n}`, team });
const stateOf = (version, seats, phase = "lobby") => ({ version, phase, hostSeatId: seats[0]?.id ?? null, seats });

async function run() {
  const { PGlite } = require(process.env.CROWD_SOURCED_PGLITE_MODULE || "@electric-sql/pglite");
  const db = new PGlite();
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  const one = async (sql, params = []) => (await rows(sql, params))[0];
  const create = (n, user, code, seats = [seat(user)]) =>
    call(db, "crowd_sourced_create", {
      p_game_id: id(900 + n), p_user_id: id(user), p_seat_id: `s${user}`, p_team: "regulars", p_code: code, p_channel_key: "g".repeat(24),
      p_team_channel_keys: KEYS, p_state: stateOf(2, seats), p_phase_key: "lobby:0",
    });
  const commit = (n, from, state, seatChange = null, more = {}) =>
    call(db, "crowd_sourced_commit", {
      p_game_id: id(900 + n), p_expected_version: from, p_state: state, p_phase_key: `${state.phase}:1`, p_deadline_ms: null,
      p_content: more.content ?? null, p_board_ids: more.boardIds ?? [], p_summary: more.summary ?? null, p_seat: seatChange,
    });
  const joinAs = (user) => ({ op: "join", seat_id: `s${user}`, user_id: id(user) });
  const leaveAs = (user) => ({ op: "leave", seat_id: `s${user}`, user_id: id(user) });
  const load = (n, user) =>
    call(db, "crowd_sourced_load", { p_game_id: id(900 + n), p_user_id: user === null ? null : id(user), p_rate_max: 120, p_rate_seconds: 60 });
  const touch = (n, user, max = 120) =>
    call(db, "crowd_sourced_touch", { p_game_id: id(900 + n), p_user_id: id(user), p_rate_max: max, p_rate_seconds: 60 });
  const lobbies = (user) => call(db, "crowd_sourced_lobbies", { p_user_id: id(user), p_lobby_idle_ms: 600_000, p_away_ms: 45_000 });
  const version = async (n) => (await one(`select version from crowd_sourced_games where id = $1`, [id(900 + n)])).version;
  const seatRows = async (n) =>
    (await rows(`select seat_id, team, live from crowd_sourced_seats where game_id = $1 order by seat_id`, [id(900 + n)]))
      .map((s) => `${s.seat_id}:${s.team}:${s.live ? "live" : "gone"}`);

  try {
    await setup(db);
    // Every call below runs as the server's role, so a missing grant fails here as it would in production.
    await db.exec(`insert into venues values ('v1', false), ('v2', true); insert into accounts values ('${id(800)}');`);
    for (let n = 1; n <= 14; n += 1) {
      await db.query(`insert into users values ($1, $2, $3, null)`, [id(n), n === 14 ? "v2" : "v1", `player${n}`]);
    }
    await db.exec(`grant select, update on test_clock to service_role; grant usage on schema public to service_role; set role service_role;`);

    // ── Opening a lobby ──────────────────────────────────────────────────────────────────────────────────────────
    assert.equal(await create(1, 1, "BCDF"), "created");
    assert.deepEqual(await seatRows(1), ["s1:regulars:live"]);
    assert.equal(await create(2, 2, "BCDF"), "code_taken", "a code is unique among this bar's live games");
    assert.equal(await create(2, 14, "BCDF"), "created", "another bar may use the same code");
    assert.equal(await create(3, 1, "BCDG"), "in_another_game", "one live seat per player");
    assert.equal((await one(`select count(*)::int n from crowd_sourced_games where id = $1`, [id(903)])).n, 0, "and no game is left behind");
    assert.equal(await create(3, 99, "BCDG"), "user_not_found");
    await assert.rejects(create(3, 3, "ABCD"), /code_valid/, "no vowels");

    // ── Joining, and one version at a time ───────────────────────────────────────────────────────────────────────
    const two = [seat(1), seat(2, "walk_ins")];
    assert.equal(await commit(1, 2, stateOf(3, two), joinAs(2)), "committed");
    assert.equal(await commit(1, 2, stateOf(3, [seat(1), seat(3)]), joinAs(3)), "conflict", "the second commit from one version loses");
    assert.equal(await version(1), 3);
    assert.deepEqual(await seatRows(1), ["s1:regulars:live", "s2:walk_ins:live"], "and leaves nothing behind");
    await assert.rejects(commit(1, 3, stateOf(9, two)), /rise by one/);
    assert.equal(await commit(7, 1, stateOf(2, two)), "not_found");

    // Double join: the same player again under another seat id.
    assert.equal(
      await commit(1, 3, stateOf(4, [...two, seat(22)]), { op: "join", seat_id: "s22", user_id: id(2) }), "already_seated", "a player has one seat per game");
    assert.equal(await commit(1, 3, stateOf(4, two), joinAs(2)), "committed", "going back to your own seat is fine");
    assert.equal(await commit(1, 4, stateOf(5, [...two, seat(14)]), joinAs(14)), "wrong_venue");
    assert.equal(await commit(1, 4, stateOf(5, [...two, seat(99)]), joinAs(99)), "user_not_found");
    await assert.rejects(commit(1, 4, stateOf(5, two), { op: "stand", seat_id: "s1", user_id: id(1) }), /unknown seat change/);

    // Already live elsewhere.
    assert.equal(await create(4, 4, "BCDG"), "created");
    assert.equal(await commit(1, 4, stateOf(5, [...two, seat(4)]), joinAs(4)), "in_another_game");
    assert.equal(await version(1), 4, "a refused join changes nothing");

    // A full team.
    const five = [1, 3, 5, 6, 7].map((n) => seat(n));
    let v = 4;
    for (let n = 1; n < five.length; n += 1) {
      assert.equal(await commit(1, v, stateOf(v + 1, [...five.slice(0, n + 1), two[1]]), joinAs(Number(five[n].id.slice(1)))), "committed");
      v += 1;
    }
    assert.equal(await commit(1, v, stateOf(v + 1, [...five, two[1], seat(8)]), joinAs(8)), "full", "five a side, in SQL");
    assert.equal(await commit(1, v, stateOf(v + 1, [...five, two[1], seat(8, "walk_ins")]), joinAs(8)), "committed");
    v += 1;

    // Switching sides and leaving the lobby.
    const switched = [...five, two[1], seat(8, "walk_ins")].map((s) => (s.id === "s7" ? seat(7, "walk_ins") : s));
    assert.equal(await commit(1, v, stateOf(v + 1, switched)), "committed");
    v += 1;
    assert.ok((await seatRows(1)).includes("s7:walk_ins:live"), "the seats follow the game");
    const left = switched.filter((s) => s.id !== "s6");
    assert.equal(await commit(1, v, stateOf(v + 1, left), leaveAs(6)), "committed");
    v += 1;
    assert.ok(!(await seatRows(1)).some((s) => s.startsWith("s6")), "leaving a lobby frees the seat");

    // ── Reading ──────────────────────────────────────────────────────────────────────────────────────────────────
    const outsider = await load(1, 9);
    assert.deepEqual(Object.keys(outsider).sort(), ["hidden", "member", "now_ms"], "someone not in the game is told nothing about it");
    assert.equal(outsider.member, false);
    const member = await load(1, 2);
    assert.equal(member.seat_id, "s2");
    assert.equal(member.state.version, v);
    assert.equal(member.seats.find((s) => s.seat_id === "s2").name, "player2");
    assert.ok(!JSON.stringify(member.seats).includes(id(2)), "no player id leaves with the seats");
    assert.equal((await load(1, null)).member, true, "the server may read for itself");
    assert.equal(await load(7, 1), null);
    assert.equal(await touch(7, 1), null);
    assert.equal((await touch(1, 9)).seat_id, null);

    assert.deepEqual(await call(db, "crowd_sourced_find", { p_user_id: id(9), p_code: "BCDF" }), { venue_id: "v1", hidden: false, game_id: id(901) });
    assert.equal((await call(db, "crowd_sourced_find", { p_user_id: id(14), p_code: "BCDG" })).game_id, null, "a code from another bar isn't found");
    assert.equal(await call(db, "crowd_sourced_find", { p_user_id: id(99), p_code: "BCDF" }), null);

    let list = await lobbies(9);
    assert.deepEqual(list.lobbies, [
      { code: "BCDF", host: "player1", regulars: 3, walk_ins: 3 },
      { code: "BCDG", host: "player4", regulars: 1, walk_ins: 0 },
    ]);
    assert.equal(list.mine, null);
    assert.equal((await lobbies(4)).mine.code, "BCDG");
    assert.equal(await lobbies(99), null);

    // Rate limit, counted on the seat.
    const calls = [];
    for (let n = 0; n < 4; n += 1) calls.push((await touch(1, 2, 3)).limited);
    assert.equal(calls.at(-1), true, "over the cap");
    await advanceClock(db, 61_000);
    assert.equal((await touch(1, 2, 3)).limited, false, "a new minute");

    // ── Starting ─────────────────────────────────────────────────────────────────────────────────────────────────
    const started = stateOf(v + 1, left, "board_intro");
    assert.equal(await commit(1, v, started, null, { content: { boards: [1], closingBoards: [2] }, boardIds: ["cs-101"] }), "committed");
    v += 1;
    const game = await one(`select * from crowd_sourced_games where id = $1`, [id(901)]);
    assert.ok(game.started_at && !game.ended_at);
    assert.deepEqual(game.content, { boards: [1], closingBoards: [2] });
    assert.equal(await commit(1, v, stateOf(v + 1, [...left, seat(9, "walk_ins")], "turn"), joinAs(9)), "started", "nobody new after the start");
    assert.equal(await commit(1, v, stateOf(v + 1, left, "turn"), joinAs(9)), "started", "with or without a seat in the state");
    assert.equal(await commit(1, v, stateOf(v + 1, left, "turn"), leaveAs(3), { boardIds: ["cs-101", "cs-102"] }), "committed");
    v += 1;
    assert.ok((await seatRows(1)).includes("s3:regulars:gone"), "leaving mid-game keeps the seat");
    assert.deepEqual((await one(`select content from crowd_sourced_games where id = $1`, [id(901)])).content, { boards: [1], closingBoards: [2] }, "the boards are written once");
    assert.equal(await create(5, 3, "BCDH"), "created", "and frees the player");
    assert.equal(await commit(1, v, stateOf(v + 1, left, "turn"), joinAs(3)), "in_another_game", "who can't be back in two games");
    assert.equal(await commit(5, 2, stateOf(3, [], "abandoned"), leaveAs(3)), "committed");
    assert.equal(await commit(1, v, stateOf(v + 1, left, "turn"), joinAs(3), { boardIds: ["cs-101", "cs-102"] }), "committed", "but can come back after");
    v += 1;

    // ── Suggestions ──────────────────────────────────────────────────────────────────────────────────────────────
    const save = (rev, log) => call(db, "crowd_sourced_save_suggestions", { p_game_id: id(901), p_expected_rev: rev, p_log: log });
    assert.equal(await save(0, { turnKey: "t1", items: [1] }), true);
    assert.equal(await save(0, { turnKey: "t1", items: [2] }), false, "two at once: one reloads and tries again");
    assert.deepEqual((await load(1, 2)).suggestions, { turnKey: "t1", items: [1] });
    assert.equal(await version(1), v, "an idea never races the game");

    // ── Deserted games ───────────────────────────────────────────────────────────────────────────────────────────
    await advanceClock(db, 46_000);
    await touch(4, 4);
    assert.deepEqual((await lobbies(9)).stale, [id(901)], "a running game is deserted after 45 s");
    await touch(1, 2);
    assert.deepEqual((await lobbies(9)).stale, [], "not while anyone is there");
    await advanceClock(db, 100_000);
    list = await lobbies(9);
    assert.deepEqual(list.stale, [id(901)], "a quiet lobby isn't deserted yet");
    assert.deepEqual(list.lobbies, [], "but isn't offered either");
    await advanceClock(db, 600_000);
    assert.deepEqual((await lobbies(9)).stale.sort(), [id(901), id(904)], "ten minutes closes it");
    assert.deepEqual((await lobbies(14)).stale, [id(902)], "another bar's are its own");

    // ── Ending ───────────────────────────────────────────────────────────────────────────────────────────────────
    assert.equal(await commit(1, v, stateOf(v + 1, left, "complete"), null, { summary: { winners: ["regulars"] }, boardIds: ["cs-101", "cs-102"] }), "committed");
    v += 1;
    assert.ok((await seatRows(1)).every((s) => s.endsWith(":gone")), "everyone is free");
    assert.equal(await commit(1, v, stateOf(v + 1, left, "turn")), "over", "an ended game never changes");
    assert.equal(await save(1, { turnKey: "t2", items: [] }), false);
    assert.equal(await create(6, 1, "BCDF"), "created", "its code is free too");
    assert.ok((await load(1, 2)).state, "the result stays readable");
    await advanceClock(db, 25 * 3_600_000);
    assert.equal(await create(7, 8, "BCDJ"), "created");
    const emptied = await one(`select state, content, suggestions, summary, board_ids from crowd_sourced_games where id = $1`, [id(901)]);
    assert.deepEqual(emptied, { state: null, content: null, suggestions: null, summary: { winners: ["regulars"] }, board_ids: ["cs-101", "cs-102"] });
    assert.equal((await load(1, 2)).state, null);

    // ── Boards ───────────────────────────────────────────────────────────────────────────────────────────────────
    const board = (n, question = `Question ${n}?`) =>
      ({ id: `cs-${n}`, question, style: "spicy", topic: "t", people: 10, answers: [{ id: "a1", label: "Yes", aliases: [], people: 5 }], sources: "s" });
    const importBoards = (boards) => call(db, "crowd_sourced_import_boards", { p_boards: boards });
    assert.deepEqual(await importBoards([board(101), board(102), board(103)]), { saved: 3, switched_off: 0 });
    assert.deepEqual(await importBoards([board(101, "Changed?"), board(103)]), { saved: 2, switched_off: 1 });
    assert.deepEqual(await rows(`select id, question, active from crowd_sourced_boards order by id`), [
      { id: "cs-101", question: "Changed?", active: true },
      { id: "cs-102", question: "Question 102?", active: false },
      { id: "cs-103", question: "Question 103?", active: true },
    ]);
    assert.deepEqual(await importBoards([board(101), board(102), board(103)]), { saved: 3, switched_off: 0 }, "and back on");
    for (const nothing of [[], {}, null]) await assert.rejects(importBoards(nothing), /no boards/, "an empty file never switches everything off");
    await assert.rejects(importBoards([board(104), { ...board(105), people: 0 }]), /people_valid/);
    assert.equal((await one(`select count(*)::int n from crowd_sourced_boards where active`)).n, 3, "all or nothing");

    // What these players have seen: their own games, and the same account's at another bar.
    const startData = (n) => call(db, "crowd_sourced_start_data", { p_game_id: id(900 + n), p_days: 60 });
    let data = await startData(6);
    assert.deepEqual(data.boards.map((b) => b.id), ["cs-101", "cs-102", "cs-103"]);
    assert.deepEqual(Object.keys(data.boards[0]).sort(), ["answers", "id", "people", "question", "style", "topic"]);
    assert.deepEqual(Object.keys(data.last_seen).sort(), ["cs-101", "cs-102"]);
    assert.deepEqual((await startData(2)).last_seen, {}, "a stranger has seen nothing");
    await db.exec(`reset role; update users set account_id = '${id(800)}' where id in ('${id(2)}', '${id(14)}'); set role service_role;`);
    assert.deepEqual(Object.keys((await startData(2)).last_seen).sort(), ["cs-101", "cs-102"], "seen at another bar counts");
    await advanceClock(db, 61 * 24 * 3_600_000);
    assert.deepEqual((await startData(6)).last_seen, {}, "for 60 days");

    // ── The judge's budget and ledger ────────────────────────────────────────────────────────────────────────────
    const claim = (micros, cap = 1000) => call(db, "crowd_sourced_ai_claim", { p_micros: micros, p_cap_micros: cap });
    const settle = (day, hold, usage, verdict = null, model = "gpt-6-luna") =>
      call(db, "crowd_sourced_ai_settle", { p_day: day, p_hold_micros: hold, p_usage: usage, p_model: model, p_verdict: verdict });
    const billed = (micros) => ({ micros, input_tokens: 400, output_tokens: 20 });
    const spent = async (day) => Number((await one(`select spent_micros from crowd_sourced_ai_days where day = $1`, [day])).spent_micros);
    const ledger = () => rows(`select provider, model, feature, input_tokens, output_tokens, cost_cents::float8 as cents,
      (metadata ->> 'calls')::int as calls from llm_usage_logs order by created_at, model`);

    const day = await claim(300);
    assert.match(day, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(await claim(300), day);
    assert.equal(await claim(300), day);
    assert.equal(await claim(300), null, "a call that would pass the cap isn't made");
    assert.equal(await claim(100), day, "one that reaches it exactly is");
    assert.equal(await spent(day), 1000);
    assert.equal(await claim(2000), null, "nor one bigger than the whole cap");
    for (const bad of [0, -5, null]) await assert.rejects(claim(bad), /no amount/);
    await assert.rejects(claim(5, null), /no amount/);

    await settle(day, 300, billed(60));
    assert.equal(await spent(day), 760, "the hold comes back and the bill goes in");
    await settle(day, 300, billed(70));
    assert.deepEqual(await ledger(), [
      { provider: "openai", model: "gpt-6-luna", feature: "crowd_sourced_judge", input_tokens: 800, output_tokens: 40, cents: 0.013, calls: 2 },
    ], "one row a day");
    await settle(day, 300, null);
    assert.equal(await spent(day), 230, "an unbilled call gives all of it back");
    assert.equal((await ledger())[0].calls, 2);
    await settle(day, 100, billed(50), null, "gpt-5-mini");
    assert.equal((await ledger()).length, 2, "another model gets its own row");
    await settle("2001-01-01", 5, billed(5));
    assert.equal((await ledger()).length, 2, "a day nobody claimed changes nothing");
    await advanceClock(db, 24 * 3_600_000);
    const next = await claim(300);
    assert.notEqual(next, day, "a new day, a new cap");
    await settle(next, 300, billed(40));
    assert.equal((await ledger()).length, 3);

    // ── Stored verdicts ──────────────────────────────────────────────────────────────────────────────────────────
    const find = (hashes, board = "cs-101", boardHash = "h1") =>
      call(db, "crowd_sourced_verdicts_find", { p_board_id: board, p_board_hash: boardHash, p_text_hashes: hashes });
    const verdict = (textHash, kind, answerId = null, text = kind === "unsafe" ? null : `typed ${textHash}`) =>
      ({ board_id: "cs-101", board_hash: "h1", text_hash: textHash, answer_text: text, kind, answer_id: answerId });
    assert.deepEqual(await find(["t1"]), {});
    await settle(next, 0, null, verdict("t1", "match", "a2"));
    await settle(next, 0, null, verdict("t2", "none"));
    await settle(next, 0, null, verdict("t3", "unsafe"));
    await settle(next, 0, null, verdict("t1", "none"));
    assert.deepEqual(await find(["t1", "t2", "t3", "t4"]), {
      t1: { kind: "match", answer_id: "a2" }, t2: { kind: "none", answer_id: null }, t3: { kind: "unsafe", answer_id: null },
    }, "the first verdict stays");
    assert.deepEqual(await find(["t1"], "cs-101", "h2"), {}, "a changed board starts again");
    assert.deepEqual(await find(["t1"], "cs-102"), {});
    await assert.rejects(settle(next, 0, null, verdict("t5", "unsafe", null, "kept")), /unsafe_unwritten/, "unsafe text is never kept");
    await assert.rejects(settle(next, 0, null, verdict("t5", "match")), /match_has_answer/);
    await assert.rejects(settle(next, 0, null, verdict("t5", "maybe")), /kind_valid/);

    // ── A deleted player leaves the game playable and holds nothing ──────────────────────────────────────────────
    await db.exec(`reset role`);
    const before = await one(`select state from crowd_sourced_games where id = $1`, [id(906)]);
    await db.query(`delete from users where id = $1`, [id(1)]);
    assert.deepEqual(await seatRows(6), []);
    assert.deepEqual(await one(`select state from crowd_sourced_games where id = $1`, [id(906)]), before, "the game itself isn't edited");
    assert.ok(!read(DELETION).includes("crowd_sourced"), "cascade is enough: delete_player_account is unchanged");
    await db.query(`delete from venues where id = 'v1'`);
    assert.equal((await one(`select count(*)::int n from crowd_sourced_games where host_venue_id = 'v1'`)).n, 0, "deleting a venue works");

    // ── Grants and RLS ───────────────────────────────────────────────────────────────────────────────────────────
    const tables = ["boards", "games", "seats", "verdicts", "ai_days"].map((name) => `crowd_sourced_${name}`);
    for (const table of tables) {
      const rls = await one(`select relrowsecurity, relforcerowsecurity from pg_class where relname = $1`, [table]);
      assert.deepEqual(rls, { relrowsecurity: true, relforcerowsecurity: true }, `${table} RLS`);
      for (const role of ["anon", "authenticated"]) {
        for (const verb of ["select", "insert", "update", "delete"]) {
          assert.equal((await one(`select has_table_privilege($1, $2, $3) ok`, [role, table, verb])).ok, false, `${role} ${verb} ${table}`);
        }
      }
      assert.equal((await one(`select has_table_privilege('service_role', $1, 'select, insert, update, delete') ok`, [table])).ok, true);
    }
    const functions = await rows(`select p.oid::regprocedure::text as name from pg_proc p where p.proname like 'crowd_sourced%'`);
    assert.equal(functions.length, 14);
    for (const { name } of functions) {
      for (const role of ["anon", "authenticated"]) {
        assert.equal((await one(`select has_function_privilege($1, $2, 'execute') ok`, [role, name])).ok, false, `${role} cannot run ${name}`);
      }
      assert.equal((await one(`select has_function_privilege('service_role', $1, 'execute') ok`, [name])).ok, true, name);
    }

    // ── The channel policy ───────────────────────────────────────────────────────────────────────────────────────
    const key = "AbCdEfGhIjKlMnOpQrSt_-01";
    const topics = {
      [`crowd-sourced:game:${key}`]: 1, [`crowd-sourced:team:${key}`]: 1, "crowd-sourced:team:%": 0, "crowd-sourced:%": 0,
      [`crowd-sourced:host:${key}`]: 0, [`crowd-sourced:game:${key}x`]: 0, [`x:crowd-sourced:game:${key}`]: 0, "": 0,
    };
    await db.exec(`insert into realtime.messages(topic, extension) values ('t', 'broadcast'), ('t', 'presence')`);
    for (const role of ["anon", "authenticated"]) {
      for (const [topic, visible] of Object.entries(topics)) {
        await db.query(`select set_config('realtime.topic', $1, false)`, [topic]);
        await db.exec(`set role ${role}`);
        assert.equal((await rows(`select extension from realtime.messages`)).length, visible, `${role} on "${topic}"`);
        await assert.rejects(db.query(`insert into realtime.messages(topic, extension) values ($1, 'broadcast')`, [topic]), /row-level security/, `${role} can't send`);
        await db.exec(`reset role`);
      }
    }

    console.log("crowd sourced SQL: all checks passed");
  } finally {
    await db.close();
  }
}

if (require.main === module) {
  run().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
