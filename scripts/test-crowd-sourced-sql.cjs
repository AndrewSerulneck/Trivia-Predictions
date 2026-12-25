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
const POINTS = "supabase/migrations/20261130210400_crowd_sourced_points.sql";
const CLEANUP = "supabase/migrations/20261130235000_crowd_sourced_cleanup.sql";
const NEW_FACES = "supabase/migrations/20261201140000_crowd_sourced_new_faces.sql";
const NIGHTS = "supabase/migrations/20261201150000_crowd_sourced_nights.sql";
const PRIZES = "supabase/migrations/20261201170000_crowd_sourced_night_prizes.sql";
const CHANGE = "supabase/migrations/20261202120000_crowd_sourced_schedule_change.sql";
const ANSWERS = "supabase/migrations/20261202140000_crowd_sourced_night_prize_answers.sql";
const TV = "supabase/migrations/20261205130000_crowd_sourced_tv.sql";
const TV_LOBBY = "supabase/migrations/20261214011217_crowd_sourced_tv_lobby.sql";
const TV_CHANNEL = "supabase/migrations/20261214011219_crowd_sourced_tv_channel.sql";
const TV_REMATCH = "supabase/migrations/20261214130753_crowd_sourced_tv_rematch.sql";
const SKIP_OFF = "supabase/migrations/20261220223430_crowd_sourced_rounds_skip_off_questions.sql";
const LOBBY_NAMES = "supabase/migrations/20261220224803_crowd_sourced_lobbies_names.sql";
const TEAM_NAMES = "supabase/migrations/20261221031020_crowd_sourced_lobbies_team_names.sql";
const ROUND_RULES = "supabase/migrations/20261222162355_crowd_sourced_round_rules.sql";
const REPORT_BLOCK = "supabase/migrations/20261222164952_crowd_sourced_report_block.sql";
const TV_PICK = "supabase/migrations/20261225171208_crowd_sourced_tv_pick.sql";
const BRACKETS = "supabase/migrations/20261019213121_bracket_prizes.sql";
const SESSIONS = "supabase/migrations/20261130233000_game_sessions_crowd_sourced.sql";
const SESSIONS_BEFORE = "supabase/migrations/20261019045030_seasonal_points_credits.sql";
const DELETION = "supabase/migrations/20261008044524_player_account_deletion.sql";
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

// The columns these migrations touch, with production's foreign keys, and the two pieces of Supabase Realtime the policy
// uses. `test_clock` is a clock a test can move: the migrations are applied with clock_timestamp() pointing at it.
const SCHEMA = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create table venues(id text primary key, hidden boolean not null default false,
    timezone text not null default 'America/New_York');
  create table accounts(id uuid primary key);
  create table users(id uuid primary key, venue_id text not null references venues(id) on delete cascade, username text not null,
    account_id uuid references accounts(id) on delete cascade, points integer not null default 0);
  create table notifications(id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade,
    message text not null, type text not null, read boolean not null default false, created_at timestamptz not null default now(),
    link_url text, pushed_at timestamptz);
  create table test_clock(ahead interval not null);
  insert into test_clock values ('0');
  create function test_now() returns timestamptz language sql volatile as 'select clock_timestamp() + ahead from public.test_clock';
  create table llm_usage_logs(id uuid primary key default gen_random_uuid(),
    provider text not null check (provider in ('anthropic', 'gemini', 'openai')), model text not null, feature text not null,
    input_tokens integer not null check (input_tokens >= 0), output_tokens integer not null check (output_tokens >= 0),
    cost_cents numeric(10,4) not null check (cost_cents >= 0), metadata jsonb, created_at timestamptz not null default now());
  grant select on llm_usage_logs to service_role;
  create table challenge_campaigns(id uuid primary key default gen_random_uuid(), game_types text[] not null default '{}');
  create schema realtime;
  create table realtime.messages(id bigint generated always as identity, topic text not null, extension text not null, payload jsonb);
  alter table realtime.messages enable row level security;
  grant usage on schema realtime to anon, authenticated, service_role;
  grant select, insert, update on realtime.messages to anon, authenticated, service_role;
  create function realtime.topic() returns text language sql stable as $f$ select nullif(current_setting('realtime.topic', true), '') $f$;
  create table crowd_survey_questions(id text primary key, ask boolean not null default true);
  grant select on crowd_survey_questions to service_role;
`;

const setup = async (db) => {
  await db.exec(SCHEMA);
  await db.exec(read(GAMES).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(REALTIME));
  await db.exec(read(VERDICTS).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(POINTS).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(CLEANUP).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(NEW_FACES).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(NIGHTS).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(PRIZES).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(CHANGE).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(ANSWERS));
  await db.exec(read(TV).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(TV_LOBBY).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(TV_CHANNEL));
  await db.exec(read(TV_REMATCH).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(SKIP_OFF).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(LOBBY_NAMES).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(TEAM_NAMES).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(ROUND_RULES).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(REPORT_BLOCK).replaceAll("clock_timestamp()", "public.test_now()"));
  await db.exec(read(TV_PICK).replaceAll("clock_timestamp()", "public.test_now()"));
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
    assert.deepEqual(list.lobbies.map(({ seats, names, ...counts }) => counts), [
      { code: "BCDF", host: "player1", regulars: 3, walk_ins: 3 },
      { code: "BCDG", host: "player4", regulars: 1, walk_ins: 0 },
    ]);
    // D144: what the sides call themselves; null for a game whose state has no names.
    assert.deepEqual(list.lobbies.map((l) => l.names), [null, null]);
    await db.query(`update crowd_sourced_games set state = state || '{"teamNames":{"regulars":"Table Six","walk_ins":null}}' where id = $1`, [id(901)]);
    assert.deepEqual((await lobbies(9)).lobbies[0].names, { regulars: "Table Six", walk_ins: null });
    // D133: who sits where, before picking a side. Names, team and presence only.
    assert.deepEqual(list.lobbies[1].seats, [{ name: "player4", team: "regulars", away: false }]);
    assert.equal(list.lobbies[0].seats.length, 6);
    assert.ok(list.lobbies.every((l) => l.seats.every((s) => Object.keys(s).sort().join() === "away,name,team")));
    assert.ok(!JSON.stringify(list.lobbies).includes(id(1)), "no player id leaves with the open games");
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
    // The daily update's rules (D152): an import replaces the whole set and starts `found` again.
    const rulesNow = () => call(db, "crowd_sourced_rules_read");
    assert.deepEqual(await rulesNow(), {});
    assert.equal(await call(db, "crowd_sourced_rules_save", { p_rules: { "cs-1": { question: "One?" }, "cs-2": { question: "Two?" } } }), 2);
    assert.equal(await call(db, "crowd_sourced_found_save", { p_found: { "cs-1": { waiting: ["x"] }, "cs-9": { waiting: ["y"] } } }), 1);
    assert.deepEqual(await rulesNow(), {
      "cs-1": { rule: { question: "One?" }, found: { waiting: ["x"] } }, "cs-2": { rule: { question: "Two?" }, found: {} },
    });
    await assert.rejects(call(db, "crowd_sourced_rules_save", { p_rules: {} }), /no rules/);
    assert.equal(await call(db, "crowd_sourced_rules_save", { p_rules: { "cs-1": { question: "New?" } } }), 1);
    assert.deepEqual(await rulesNow(), { "cs-1": { rule: { question: "New?" }, found: {} } });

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

    // A survey question switched off is never a round; back on, it is again (D131). One that never was a survey
    // question (cs-101 here) or was deleted plays as before.
    const survey = (sql) => db.exec(`reset role; ${sql}; set role service_role;`);
    await survey(`insert into crowd_survey_questions (id, ask) values ('cs-102', false), ('cs-103', true)`);
    assert.deepEqual((await startData(6)).boards.map((b) => b.id), ["cs-101", "cs-103"], "an off question isn't dealt");
    assert.deepEqual((await rows(`select id from crowd_sourced_playable_boards order by id`)).map((r) => r.id), ["cs-101", "cs-103"]);
    await survey(`update crowd_survey_questions set ask = true where id = 'cs-102'`);
    assert.deepEqual((await startData(6)).boards.map((b) => b.id), ["cs-101", "cs-102", "cs-103"], "back on, back in");
    await survey(`update crowd_survey_questions set ask = false where id = 'cs-102'; delete from crowd_survey_questions where id = 'cs-103'`);
    assert.deepEqual((await startData(6)).boards.map((b) => b.id), ["cs-101", "cs-103"], "a deleted question's round still plays");
    await importBoards([board(101), board(102)]);
    assert.deepEqual((await startData(6)).boards.map((b) => b.id), ["cs-101"], "an inactive board stays out too");
    await importBoards([board(101), board(102), board(103)]);
    await survey(`delete from crowd_survey_questions`);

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

    // ── Points ───────────────────────────────────────────────────────────────────────────────────────────────────
    {
      // A bar of its own, and one in a zone ten hours behind. Players 101–119 sit in the first, 121–129 in the second.
      await db.exec(`reset role; insert into venues values ('p1', false, 'America/New_York'), ('p2', false, 'Pacific/Honolulu'), ('p3', false, 'Not/AZone')`);
      for (let n = 101; n < 140; n += 1) {
        await db.query(`insert into users values ($1, $2, $3, null)`, [id(n), n < 120 ? "p1" : n < 130 ? "p2" : "p3", `player${n}`]);
      }
      await db.exec(`grant select on users, notifications to service_role; set role service_role`);
      let made = 0;
      /** A game that has ended: who sat where, who won, when. `gone`/`away`: players who weren't there at the end. */
      const ended = async (regulars, walkIns, over = {}) => {
        made += 1;
        const game = id(5000 + made);
        const { winners = ["regulars"], reason = "played", boards = 5, gone = [], away = [], at = "2030-06-10T20:00:00Z", phase = "complete", scope = "p1", answers = null } = over;
        const seats = [...regulars.map((n) => [n, "regulars"]), ...walkIns.map((n) => [n, "walk_ins"])];
        const summary = {
          phase, reason, winners, scores: { regulars: 50, walk_ins: 40 }, boardsFinished: boards, bestRound: { regulars: 88, walk_ins: 61 },
          seats: seats.map(([n, team]) => ({ id: `s${n}`, team, left: gone.includes(n), away: away.includes(n), ...(answers ? { answers: answers[n] ?? 0 } : {}) })),
        };
        await db.query(
          `insert into crowd_sourced_games (id, host_venue_id, code, channel_key, team_channel_keys, version, phase, phase_key, summary, ended_at)
           values ($1, $2, 'BCDF', 'k', '{}', 9, $3, 'x', $4, $5)`, [game, scope, phase, summary, at]);
        for (const [n, team] of seats) {
          await db.query(`insert into crowd_sourced_seats (game_id, seat_id, user_id, venue_id, team, live)
            select $1, $2, u.id, u.venue_id, $3, false from users u where u.id = $4`, [game, `s${n}`, team, id(n)]);
        }
        return game;
      };
      const pay = (game, n = null) => call(db, "pay_crowd_sourced_points", { p_game_id: game, p_user_id: n === null ? null : id(n) });
      const paid = async (game) =>
        Object.fromEntries((await rows(`select user_id, points, reason, won from crowd_sourced_points_ledger where game_id = $1 order by user_id`, [game]))
          .map((r) => [Number(r.user_id.slice(-3)), `${r.points} ${r.reason}${r.won ? " won" : ""}`]));
      const points = async (n) => (await one(`select points from users where id = $1`, [id(n)])).points;
      const payAll = async (...args) => { const game = await ended(...args); await pay(game); return paid(game); };

      // Once, whoever asks and however often.
      let g = await ended([101, 102], [103]);
      assert.deepEqual(await pay(g, 101), { points: 20, reason: "win" });
      assert.deepEqual(await pay(g, 103), { points: 5, reason: "finish" }, "everyone was paid by the first call");
      assert.equal(await pay(g), null);
      assert.equal(await pay(g, 104), null, "someone who wasn't in it");
      assert.deepEqual([await points(101), await points(102), await points(103), await points(104)], [20, 20, 5, 0]);
      assert.deepEqual(await one(`select venue_id, day::text as day, best_round from crowd_sourced_points_ledger where game_id = $1 and user_id = $2`, [g, id(103)]),
        { venue_id: "p1", day: "2030-06-10", best_round: 61 });
      // Paid in full or not at all: if one person can't be paid, nobody is, and the next call pays everyone.
      g = await ended([105], [106], { at: "2030-05-01T20:00:00Z" });
      await db.exec(`reset role; create function boom() returns trigger language plpgsql as $f$ begin raise exception 'down'; end $f$;
        create trigger boom before insert on notifications for each row when (new.user_id = '${id(106)}') execute function boom(); set role service_role`);
      await assert.rejects(pay(g), /down/);
      assert.deepEqual([await paid(g), await points(105)], [{}, 0]);
      await db.exec(`reset role; drop trigger boom on notifications; set role service_role`);
      await pay(g);
      assert.deepEqual(await paid(g), { 105: "20 win won", 106: "5 finish" });

      // The activity list, already marked as pushed.
      assert.deepEqual(
        await rows(`select message, type, link_url, read, pushed_at is not null as pushed from notifications where user_id in ($1, $2) order by message`, [id(105), id(106)]),
        [
          { message: "You finished Crowd Sourced. +5 pts.", type: "success", link_url: "/crowd-sourced", read: false, pushed: true },
          { message: "You won Crowd Sourced. +20 pts.", type: "success", link_url: "/crowd-sourced", read: false, pushed: true },
        ]);

      // Nothing is owed by a game that isn't finished, or that nobody finished.
      for (const phase of ["abandoned", "turn"]) assert.deepEqual(await payAll([107], [108], { phase }), {}, phase);
      assert.equal(await pay(id(5999), 101), null);
      g = await ended([107], [108]);
      await db.query(`update crowd_sourced_games set ended_at = null, state = '{}' where id = $1`, [g]);
      assert.equal(await pay(g, 107), null, "or that hasn't ended");
      await db.query(`delete from crowd_sourced_games where id = $1`, [g]);

      // Ties, leavers, forfeits.
      const may = (day) => ({ at: `2030-05-${day}T20:00:00Z` });
      assert.deepEqual(await payAll([101], [102], { ...may("02"), winners: ["regulars", "walk_ins"] }), { 101: "20 win won", 102: "20 win won" });
      assert.deepEqual(await payAll([101, 103], [102, 104], { ...may("03"), gone: [103], away: [102] }),
        { 101: "20 win won", 102: "0 left", 103: "0 left", 104: "5 finish" }, "gone, whether or not they tapped Leave");
      assert.deepEqual(await payAll([101], [102], { ...may("04"), reason: "forfeit", boards: 0, away: [102] }), { 101: "0 no_round", 102: "0 left" });
      assert.deepEqual(await payAll([101], [102], { ...may("05"), reason: "forfeit", boards: 1, away: [102] }), { 101: "20 win won", 102: "0 left" });
      g = await ended([101], [102], may("06"));
      await db.query(`update crowd_sourced_games set summary = jsonb_set(summary, '{seats}', '[]') where id = $1`, [g]);
      await pay(g);
      assert.deepEqual(await paid(g), { 101: "0 left", 102: "0 left" }, "a seat the game doesn't know earned nothing");

      // Three paid games a day.
      const day = "2030-07-01";
      const foes = [102, 103, 104, 105, 106];
      const results = [];
      for (const [i, foe] of foes.entries()) results.push((await payAll([101], [foe], { at: `${day}T1${i}:00:00Z` }))[101]);
      assert.deepEqual(results, ["20 win won", "20 win won", "20 win won", "0 daily_limit won", "0 daily_limit won"]);
      assert.equal((await payAll([101], [102], { at: "2030-07-02T15:00:00Z" }))[101], "20 win won", "a new day");
      // Games that paid nothing don't use one up.
      for (let i = 0; i < 4; i += 1) await payAll([107], [108 + i], { at: `2030-07-03T1${i}:00:00Z`, gone: [107] });
      assert.equal((await payAll([107], [108], { at: "2030-07-03T15:00:00Z" }))[107], "20 win won");

      // Midnight, on the clock of the bar they sat in: 04:00 UTC in New York, 10:00 in Honolulu.
      const nights = async (me, others, times, scope) => {
        const out = [];
        for (const [i, at] of times.entries()) out.push((await payAll([me], [others[i]], { at, scope }))[me].split(" ")[1]);
        return out;
      };
      const around = (before, after) => [`2030-08-01T${before}:00Z`, `2030-08-01T${before}:10Z`, `2030-08-01T${before}:20Z`, `2030-08-01T${before}:30Z`, `2030-08-01T${after}:00Z`];
      assert.deepEqual(await nights(101, foes, around("03:59", "04:00"), "p1"), ["win", "win", "win", "daily_limit", "win"]);
      const west = [122, 123, 124, 125, 126];
      assert.deepEqual(await nights(121, west, around("09:59", "10:00"), "p2"), ["win", "win", "win", "daily_limit", "win"]);
      assert.deepEqual(await nights(127, west, ["2030-12-02T09:59:00Z", "2030-12-02T10:00:00Z"], "p2"), ["win", "win"]);
      assert.deepEqual(await nights(131, [132, 133], ["2030-08-01T03:00:00Z", "2030-08-01T05:00:00Z"], "p3"), ["win", "win"], "a zone nobody knows counts as New York");
      assert.deepEqual((await rows(`select distinct day::text as day from crowd_sourced_points_ledger where user_id = $1 order by 1`, [id(131)])).map((r) => r.day), ["2030-07-31", "2030-08-01"]);
      // A game paid late is paid for the day it was played.
      const late = [];
      for (const [i, foe] of foes.slice(0, 4).entries()) late.push(await ended([109], [foe], { at: `2030-08-05T1${i}:00:00Z` }));
      await advanceClock(db, 40 * 24 * 3_600_000);
      for (const game of late) await pay(game);
      assert.deepEqual(await Promise.all(late.map(async (game) => (await paid(game))[109])), ["20 win won", "20 win won", "20 win won", "0 daily_limit won"]);

      // Only the first game each day against the same people.
      const on = (d, h = 15) => ({ at: `2030-09-${d}T${h}:00:00Z` });
      await payAll([101], [102], on("01", 12));
      assert.deepEqual(await payAll([101], [102], on("01", 13)), { 101: "0 same_opponents won", 102: "0 same_opponents" });
      assert.deepEqual(await payAll([102], [101], { ...on("01", 14), winners: ["walk_ins"] }), { 101: "0 same_opponents won", 102: "0 same_opponents" }, "from either side");
      assert.equal((await payAll([101, 103], [102], on("01", 16)))[101], "0 same_opponents won", "a new teammate isn't a new opponent");
      assert.deepEqual(await payAll([101], [102, 104], on("01", 17)), { 101: "20 win won", 102: "0 same_opponents", 104: "5 finish" }, "one new face is enough, for those it's new to");
      assert.equal((await payAll([101], [104], on("01", 18)))[101], "0 same_opponents won", "met as part of a team is met");
      await payAll([101, 103], [102], on("05", 12));
      assert.equal((await payAll([101], [103], on("05", 13)))[101], "20 win won", "someone they were only on a team with is a new opponent");
      assert.equal((await payAll([101], [102], on("02")))[101], "20 win won", "tomorrow is fresh");
      await payAll([101], [102], { ...on("03", 12), reason: "forfeit", boards: 0, away: [102] });
      assert.equal((await payAll([101], [102], on("03", 13)))[101], "20 win won", "a game that paid them nothing doesn't count");
      g = await ended([101], [102], on("04", 12));
      const second = await ended([101], [102], on("04", 13));
      await pay(second);
      await pay(g);
      assert.deepEqual([(await paid(second))[101], (await paid(g))[101]], ["20 win won", "0 same_opponents won"], "paid out of order: still one of the two");

      // An extra phone on the other side makes it a new game only if its player answered (CR1.2, F5). These run with
      // `answers` in the summary; everything above is what a game that ended before they were counted is paid.
      const said = (d, h, answers, over = {}) => ({ ...on(d, h), answers, ...over });
      assert.deepEqual(await payAll([101], [102], said("20", 10, {})), { 101: "20 win won", 102: "5 finish" }, "the first time, even if nobody answered");
      assert.deepEqual(await payAll([101], [102, 104], said("20", 11, { 101: 4, 102: 4 })), { 101: "0 same_opponents won", 102: "0 same_opponents", 104: "5 finish" }, "a silent new face isn't one");
      assert.equal((await payAll([101], [102, 104], said("20", 12, { 101: 4, 104: 1 }, { gone: [104] })))[101], "20 win won", "one answer is enough, also from someone who left");
      assert.equal((await payAll([101], [102, 104], said("20", 13, { 101: 4, 104: 1 })))[101], "0 same_opponents won", "and now they've met");
      assert.equal((await payAll([101], [105], said("20", 14, { 101: 4 })))[101], "20 win won", "nobody there has been met: not the same opponents");
      await payAll([101], [102], on("21", 10));
      assert.equal((await payAll([101], [102, 104], on("21", 11)))[101], "20 win won", "ended before answers were counted: as it was");
      g = await ended([101], [102, 105], said("22", 11, { 101: 1, 102: 1 }));
      await payAll([101], [102], said("22", 10, { 101: 1, 102: 1 }));
      await db.query(`update crowd_sourced_games set summary = jsonb_set(summary, '{seats}', (select jsonb_agg(e) from jsonb_array_elements(summary -> 'seats') e where e ->> 'id' <> 's105')) where id = $1`, [g]);
      await pay(g);
      assert.equal((await paid(g))[101], "0 same_opponents won", "a seat the game doesn't know answered nothing");
      assert.deepEqual((await rows(`select grantee from information_schema.role_routine_grants where routine_name in ('pay_crowd_sourced_points', 'crowd_sourced_cleanup') and grantee in ('anon', 'authenticated', 'PUBLIC')`)), [], "only the server may call either");

      // One account at two bars is one player.
      await db.exec(`reset role; insert into accounts values ('${id(801)}'), ('${id(802)}');
        update users set account_id = '${id(801)}' where id in ('${id(110)}', '${id(128)}');
        update users set account_id = '${id(802)}' where id in ('${id(111)}', '${id(129)}'); set role service_role`);
      for (const [i, foe] of [101, 102].entries()) await payAll([110], [foe], on("10", 12 + i));
      assert.deepEqual(await payAll([128], [122], { ...on("10", 15), scope: "p2" }), { 122: "5 finish", 128: "20 win won" });
      assert.equal((await payAll([128], [123], { ...on("10", 16), scope: "p2" }))[128], "0 daily_limit won", "the limit follows the account");
      assert.equal((await payAll([110], [103], on("10", 17)))[110], "0 daily_limit won");
      await payAll([110], [111], on("11", 12));
      assert.deepEqual(await payAll([128], [129], { ...on("11", 15), scope: "p2" }), { 128: "0 same_opponents won", 129: "0 same_opponents" }, "and so do the opponents");
      assert.equal(await points(128), 20, "each bar's own row is the one paid");

      // Two games finishing at once, two phones reporting one game: PGlite is one connection, so what's checked is that
      // each is serialized by the locks and that neither order pays twice.
      const body = (await one(`select pg_get_functiondef('public.pay_crowd_sourced_points'::regproc) as def`)).def;
      assert.match(body, /for update;[\s\S]*pg_advisory_xact_lock[\s\S]*order by 1[\s\S]*from users u[\s\S]*order by u\.id\s+for update;[\s\S]*insert into crowd_sourced_points_ledger/);
      g = await ended([112], [113], on("12"));
      await Promise.all([pay(g), pay(g, 112), pay(g, 113), pay(g)]);
      assert.deepEqual([await points(112), await points(113)], [20, 5]);
      assert.equal((await one(`select count(*)::int n from notifications where user_id = $1`, [id(112)])).n, 1);

      // Career: this player's games and nobody else's.
      assert.equal(await points(112), 20);
      assert.equal((await payAll([112], [113], on("14")))[112], "20 win won");
      assert.equal(await points(112), 40, "on top of what they had");
      await payAll([112], [113], on("14", 16));
      assert.equal((await one(`select count(*)::int n from notifications where user_id = $1`, [id(112)])).n, 2, "nothing is said about nothing");
      const career = (n) => call(db, "crowd_sourced_career", { p_user_id: id(n) });
      assert.deepEqual(await career(112), { games: 3, wins: 3, best_round: 88, points: 40 });
      assert.deepEqual(await career(113), { games: 3, wins: 0, best_round: 61, points: 10 });
      assert.equal((await career(102)).best_round, 88, "the best of every game, on either side");
      // Where they sat, not where the game was opened (nothing lets them differ yet; X1 would).
      g = await ended([117], [127], on("15"));
      await pay(g);
      assert.deepEqual((await rows(`select venue_id from crowd_sourced_points_ledger where game_id = $1 order by user_id`, [g])).map((r) => r.venue_id), ["p1", "p2"]);
      assert.deepEqual(await career(114), { games: 0, wins: 0, best_round: 0, points: 0 });

      // A deleted player: the others are still paid, and nothing of theirs stays. With nobody left to have met, it pays.
      g = await ended([114, 115], [116], on("13"));
      await db.exec(`reset role`);
      await db.query(`delete from users where id = $1`, [id(115)]);
      await db.query(`delete from users where id = $1`, [id(116)]);
      await db.exec(`set role service_role`);
      await pay(g);
      assert.deepEqual(await paid(g), { 114: "20 win won" });
      await db.exec(`reset role`);
      await db.query(`delete from users where id = $1`, [id(112)]);
      assert.equal((await one(`select count(*)::int n from crowd_sourced_points_ledger where user_id = $1`, [id(112)])).n, 0);
      const ids = (await rows(`select * from crowd_sourced_points_ledger where user_id = $1`, [id(113)])).map((r) => JSON.stringify(r)).join();
      assert.ok(!ids.includes(id(112)), "a row names only its own player");
      await assert.rejects(db.query(`insert into crowd_sourced_points_ledger values ('${g}', '${id(101)}', 'p1', '2030-01-01', 20, 'left', false, 0, now())`), /paid_when_earned/);
      await assert.rejects(db.query(`insert into crowd_sourced_points_ledger values ('${g}', '${id(101)}', 'p1', '2030-01-01', 0, 'win', true, 0, now())`), /paid_when_earned/);
      await db.query(`delete from venues where id = 'p1'`);
      assert.equal((await one(`select count(*)::int n from crowd_sourced_points_ledger where venue_id = 'p1'`)).n, 0);
      await db.exec(`set role service_role`);
    }

    // ── A deleted player leaves the game playable and holds nothing ──────────────────────────────────────────────
    await db.exec(`reset role`);
    const before = await one(`select state from crowd_sourced_games where id = $1`, [id(906)]);
    await db.query(`delete from users where id = $1`, [id(1)]);
    assert.deepEqual(await seatRows(6), []);
    assert.deepEqual(await one(`select state from crowd_sourced_games where id = $1`, [id(906)]), before, "the game itself isn't edited");
    assert.ok(!read(DELETION).includes("crowd_sourced"), "cascade is enough: delete_player_account is unchanged");
    await db.query(`delete from venues where id = 'v1'`);
    assert.equal((await one(`select count(*)::int n from crowd_sourced_games where host_venue_id = 'v1'`)).n, 0, "deleting a venue works");

    // ── The hourly cleanup: typed text goes a day after the game, at a bar where nobody plays any more ────────────
    {
      const cleanup = () => call(db, "crowd_sourced_cleanup");
      const swept = async () => { const { closed, erased } = await cleanup(); return { closed, erased }; };
      const game = (n) => one(`select version, phase, phase_key, deadline_ms, state, content, suggestions, summary, board_ids, ended_at is not null as ended
        from crowd_sourced_games where id = $1`, [id(900 + n)]);
      const all = () => rows(`select * from crowd_sourced_games order by id`);
      await advanceClock(db, 48 * 3_600_000);
      await cleanup();
      const before = await all();
      assert.deepEqual(await swept(), { closed: 0, erased: 0 }, "a run with nothing to do changes nothing");
      assert.deepEqual(await all(), before);

      const H = 3_600_000;
      const start = async (n, user, code) => {
        assert.equal(await create(n, user, code), "created");
        assert.equal(await commit(n, 2, stateOf(3, [seat(user)], "turn"), null, { content: { boards: ["hidden"] }, boardIds: ["cs-101"] }), "committed");
        assert.equal(await call(db, "crowd_sourced_save_suggestions", { p_game_id: id(900 + n), p_expected_rev: 0, p_log: { items: ["typed"] } }), true);
      };
      const [a, b, c, d] = [501, 502, 503, 504];
      await db.exec(`reset role`);
      await db.exec(`insert into venues values ('v9', false)`);
      for (const n of [a, b, c, d]) await db.query(`insert into users values ($1, 'v9', $2, null)`, [id(n), `player${n}`]);
      await db.exec(`set role service_role`);
      await start(60, a, "BBBB"); // will finish
      await start(61, b, "CCCC"); // nobody will come back
      await start(62, c, "DDDD"); // somebody will look in
      assert.equal(await create(63, d, "FFFF"), "created"); // a lobby nobody will start
      const summary = { phase: "complete", winners: ["regulars"] };
      assert.equal(await commit(60, 3, stateOf(4, [seat(a)], "complete"), null, { summary, boardIds: ["cs-101"] }), "committed");

      await advanceClock(db, 23 * H);
      const early = await all();
      assert.deepEqual(await swept(), { closed: 0, erased: 0 }, "not before a day");
      assert.deepEqual(await all(), early);
      await touch(62, c);
      await advanceClock(db, 2 * H);
      assert.deepEqual(await swept(), { closed: 2, erased: 1 });

      const { ended: over, ...finished } = await game(60);
      assert.ok(over);
      assert.deepEqual(finished, {
        version: 4, phase: "complete", phase_key: "complete:1", deadline_ms: null, state: null, content: null, suggestions: null, summary, board_ids: ["cs-101"],
      }, "a finished game keeps its result and loses what was typed");
      for (const n of [61, 63]) {
        const g = await game(n);
        assert.deepEqual([g.phase, g.ended, g.state, g.content, g.suggestions, g.summary], ["abandoned", true, null, null, null, { phase: "abandoned" }], "closed and emptied");
      }
      assert.equal((await game(61)).version, 4, "a phone that comes back is told something changed");
      assert.deepEqual([(await touch(61, b)).ended, (await load(61, b)).state], [true, null]);
      assert.deepEqual(await seatRows(61), [`s${b}:regulars:gone`]);
      assert.equal(await commit(61, 3, stateOf(4, [seat(b)], "turn")), "over", "and can't go on");
      assert.equal(await call(db, "pay_crowd_sourced_points", { p_game_id: id(961), p_user_id: id(b) }), null, "nobody is paid for it");
      const kept = await game(62);
      assert.deepEqual([kept.ended, kept.phase, kept.state !== null, kept.suggestions !== null], [false, "turn", true, true], "a game someone is in is left alone");
      assert.deepEqual(await seatRows(62), [`s${c}:regulars:live`]);
      assert.equal(await create(64, b, "GGGG"), "created", "their player can sit down somewhere else");

      await touch(64, b);
      await advanceClock(db, 25 * H);
      assert.deepEqual(await swept(), { closed: 2, erased: 0 });
      assert.equal((await one(`select count(*)::int as n from crowd_sourced_games where state is not null`)).n, 0, "nothing typed is left anywhere");
      await db.exec(`reset role`);

      // Its only player has just deleted their account: no seat left to say when anyone was there, but it was today.
      await db.exec(`set role service_role`);
      assert.equal(await create(65, d, "HHHH"), "created");
      await db.exec(`reset role`);
      await db.query(`delete from users where id = $1`, [id(d)]);
      assert.deepEqual(await swept(), { closed: 0, erased: 0 });
      await advanceClock(db, 25 * H);
      assert.deepEqual(await swept(), { closed: 1, erased: 0 });
    }

    // ── The hourly cleanup names the finished games nobody paid (CR1.2, F6) ──────────────────────────────────────
    {
      await db.exec(`reset role; insert into venues values ('u1', false)`);
      for (const n of [651, 652]) await db.query(`insert into users values ($1, 'u1', $2, null)`, [id(n), `unpaid${n}`]);
      const at = async (hoursAgo) => (await one(`select public.test_now() - make_interval(hours => $1) as t`, [hoursAgo])).t;
      const over = async (n, hoursAgo, phase = "complete") => {
        await db.query(`insert into crowd_sourced_games (id, host_venue_id, code, channel_key, team_channel_keys, version, phase, phase_key, summary, ended_at)
          values ($1, 'u1', 'BCDF', 'k', '{}', 9, $2, 'x', $3, $4)`, [id(n), phase, { phase, winners: ["regulars"], boardsFinished: 5, bestRound: {},
          seats: [{ id: "s651", team: "regulars", left: false, away: false, answers: 1 }, { id: "s652", team: "walk_ins", left: false, away: false, answers: 1 }] }, await at(hoursAgo)]);
        for (const [user, team] of [[651, "regulars"], [652, "walk_ins"]]) {
          await db.query(`insert into crowd_sourced_seats (game_id, seat_id, user_id, venue_id, team, live) values ($1, $2, $3, 'u1', $4, false)`, [id(n), `s${user}`, id(user), team]);
        }
      };
      const unpaid = async () => (await call(db, "crowd_sourced_cleanup")).unpaid.filter((x) => x >= id(6000) && x < id(6100));
      const pay = (n) => call(db, "pay_crowd_sourced_points", { p_game_id: id(n), p_user_id: null });
      await over(6001, 2);
      await over(6002, 100);
      await over(6003, 3, "abandoned");
      await over(6004, 24 * 7 + 1);
      await over(6005, 24 * 7 - 1);
      assert.deepEqual(await unpaid(), [id(6005), id(6002), id(6001)], "finished, unpaid, of the last week, oldest first");
      await pay(6002);
      assert.deepEqual(await unpaid(), [id(6005), id(6001)]);
      await db.query(`delete from crowd_sourced_points_ledger where game_id = $1 and user_id = $2`, [id(6002), id(652)]);
      assert.deepEqual(await unpaid(), [id(6005), id(6002), id(6001)], "one player without a row is enough");
      for (const n of [6001, 6002, 6005]) await pay(n);
      assert.deepEqual(await unpaid(), []);
      for (let i = 0; i < 25; i += 1) await over(6010 + i, 50 - i);
      const twenty = await call(db, "crowd_sourced_cleanup");
      assert.equal(twenty.unpaid.length, 20, "20 at a time");
      // Finding them reads the small index, not every game there ever was.
      await db.exec(`analyze crowd_sourced_games; set enable_seqscan = off`);
      const plan = (await rows(`explain select g.id from crowd_sourced_games g where g.phase = 'complete' and g.ended_at > now() - interval '7 days' order by g.ended_at, g.id limit 20`))
        .map((r) => r["QUERY PLAN"]).join();
      assert.match(plan, /crowd_sourced_games_complete_idx/);
      await db.exec(`reset enable_seqscan; delete from venues where id = 'u1'`);
    }

    // ── Game nights ──────────────────────────────────────────────────────────────────────────────────────────────
    {
      await db.exec(`insert into venues values ('n1', false), ('n2', false)`);
      const n = { a: 601, b: 602, c: 603, d: 604, far: 605 };
      for (const [k, user] of Object.entries(n)) {
        await db.query(`insert into users values ($1, $2, $3, null)`, [id(user), k === "far" ? "n2" : "n1", `night${user}`]);
      }
      await db.exec(`grant select, insert, update on crowd_sourced_schedules to service_role; set role service_role`);
      const S = id(701);
      const N = id(702);
      const nowMs = async () => Number((await one(`select floor(extract(epoch from public.test_now()) * 1000)::bigint as ms`)).ms);
      const T = await nowMs();
      const base = { schema: 1, seed: 1, phase: "waiting", startsAt: T, endsAt: T + 5_400_000, deadlineAt: T, round: 0, teams: [], members: [], games: [], result: null };
      const team = (t) => ({ id: t, name: 0, target: 3, byes: 0, outRound: 0 });
      const member = (user, t, more = {}) => ({ id: `s${user}`, team: t, left: false, played: false, ...more });
      const st = (version, members, more = {}) => ({ ...base, version, teams: [...new Set(members.map((m) => m.team))].map(team), members, ...more });
      const open = (nightId, scheduleId = S, date = "2026-12-01") => call(db, "crowd_sourced_night_open", {
        p_night_id: nightId, p_schedule_id: scheduleId, p_occurrence_date: date, p_starts_ms: T, p_ends_ms: T + 5_400_000,
        p_channel_key: "k".repeat(24), p_state: { ...base, version: 1 } });
      const put = (from, state, change = null, games = [], result = null) => call(db, "crowd_sourced_night_commit", {
        p_night_id: N, p_expected_version: from, p_state: state, p_result: result, p_member: change, p_games: JSON.stringify(games) });
      const sit = (user) => ({ op: "sit", member_id: `s${user}`, user_id: id(user) });
      const loadN = (user = null, max = 120) => call(db, "crowd_sourced_night_load", { p_night_id: N, p_user_id: user === null ? null : id(user), p_rate_max: max, p_rate_seconds: 60 });
      const hereN = (user) => call(db, "crowd_sourced_night_here", { p_user_id: id(user) });
      const people = async () => (await rows(`select member_id, team_id, live, games, won from crowd_sourced_night_members order by member_id`)).map((m) => `${m.member_id}:${m.team_id}:${m.live ? "live" : "gone"}:${m.games}${m.won ? ":won" : ""}`);
      const gameOf = (g, code, regulars, walkIns, more = {}) => ({
        id: id(g), round: 1, code, channel_key: "g".repeat(24), team_channel_keys: KEYS, phase_key: "board_intro:1", board_ids: ["b1"], content: { boards: [] },
        state: { version: 2, phase: "board_intro", deadlineAt: T + 4000, hostSeatId: `s${regulars[0]}`,
          seats: [...regulars.map((u) => seat(u)), ...walkIns.map((u) => seat(u, "walk_ins"))] },
        regulars_team: "t1", walk_ins_team: "t2", extra_for: null, ...more });

      assert.equal(await open(N), null, "no schedule, no night");
      await db.query(`insert into crowd_sourced_schedules(id, venue_id, title, start_time, window_minutes) values ($1, 'n1', 'Game night', public.test_now(), 90)`, [S]);
      await assert.rejects(db.query(`insert into crowd_sourced_schedules(venue_id, title, start_time, window_minutes, recurring_type) values ('n1', 'x', now(), 90, 'monthly')`), /recurring_valid/);
      assert.equal(await open(N), N);
      assert.equal(await open(id(703)), N, "the second to walk in gets the same night");
      await assert.rejects(open(id(704), S, "12/01/2026"), /date_format/);
      assert.equal((await one(`select count(*)::int c from crowd_sourced_nights`)).c, 1);

      const one1 = [member(n.a, "t1")];
      assert.equal(await put(1, st(2, one1), sit(n.a)), "committed");
      assert.equal(await put(1, st(2, one1), sit(n.b)), "conflict");
      assert.equal(await put(2, st(3, [...one1, member(n.far, "t2")]), sit(n.far)), "wrong_venue", "only this bar's players");
      assert.equal(await put(2, st(3, [...one1, member(99, "t2")]), sit(99)), "user_not_found");
      assert.equal(await put(2, st(3, [...one1, member(6, "t2")]), { op: "sit", member_id: "s6", user_id: id(n.a) }), "already_seated");
      await assert.rejects(put(2, st(9, one1)), /rise by one/);
      await assert.rejects(put(2, st(3, one1), { ...sit(n.a), op: "stand" }), /unknown member change/);
      assert.equal(await put(2, st(3, Array.from({ length: 6 }, (_, i) => member(700 + i, "t1")))), "full");
      assert.equal(await put(2, st(3, Array.from({ length: 13 }, (_, i) => member(700 + i, `t${i + 1}`)))), "full");
      assert.equal(await create(71, n.b, "NNNN"), "created");
      assert.equal(await put(2, st(3, [...one1, member(n.b, "t2")]), sit(n.b)), "in_another_game", "a player in a pick-up game finishes it first");
      assert.equal((await loadN(n.b)).night.member_id, null);
      assert.equal(await commit(71, 2, stateOf(3, [], "abandoned"), leaveAs(n.b)), "committed");
      assert.equal(await put(2, st(3, [...one1, member(n.b, "t2")]), sit(n.b)), "committed");
      const three = [...one1, member(n.b, "t2"), member(n.c, "t1")];
      assert.equal(await put(3, st(4, three), sit(n.c)), "committed");
      assert.deepEqual(await people(), [`s${n.a}:t1:live:0`, `s${n.b}:t2:live:0`, `s${n.c}:t1:live:0`]);

      // Switching teams, leaving and coming back keep the one row.
      const moved = [...one1, member(n.b, "t2"), member(n.c, "t2")];
      assert.equal(await put(4, st(5, moved), sit(n.c)), "committed");
      assert.equal(await put(5, st(6, [...one1, member(n.b, "t2"), member(n.c, "t2", { left: true })]), { op: "leave", member_id: `s${n.c}`, user_id: id(n.c) }), "committed");
      assert.deepEqual((await people())[2], `s${n.c}:t2:gone:0`);
      assert.equal(await put(6, st(7, moved), sit(n.c)), "committed");
      assert.deepEqual((await people())[2], `s${n.c}:t2:live:0`);

      // What a night is told.
      const seen = await loadN(n.a);
      assert.deepEqual([seen.hidden, seen.limited, seen.night.member_id, seen.night.schedule.window_minutes, seen.night.members.map((m) => m.name)], [false, false, `s${n.a}`, 90, ["night601", "night602", "night603"]]);
      assert.equal((await loadN(n.a, 1)).limited, true, "requests are counted");
      assert.equal((await loadN(null)).night.member_id, null);
      assert.equal(await call(db, "crowd_sourced_night_load", { p_night_id: id(799), p_user_id: null, p_rate_max: 1, p_rate_seconds: 1 }), null);
      const bar = await hereN(n.d);
      assert.deepEqual([bar.venue_id, bar.schedules.length, bar.nights.length, bar.done], ["n1", 1, 1, []]);
      assert.deepEqual([(await hereN(n.far)).schedules, (await hereN(n.far)).nights], [[], []], "another bar hears nothing of it");
      assert.equal(await hereN(99), null);
      assert.equal(await create(72, n.b, "NNNP"), "created");
      assert.deepEqual((await loadN(null)).night.members.map((m) => m.busy), [false, true, false]);

      // A round: all of it, or none of it.
      const g1 = gameOf(711, "NGMM", [n.a], [n.b, n.c]);
      const playing = st(8, moved, { phase: "playing", deadlineAt: null, round: 1 });
      assert.equal(await put(7, playing, null, [g1]), "in_another_game", "somebody sat down in a pick-up game meanwhile");
      assert.equal(await commit(72, 2, stateOf(3, [], "abandoned"), leaveAs(n.b)), "committed");
      assert.equal(await put(7, playing, null, [gameOf(711, "NGMM", [n.a], [n.b, 9])]), "stale_member", "a seat for somebody who isn't there");
      assert.equal(await put(7, playing, null, [gameOf(711, "NGMM", [n.a, n.c], [n.b])]), "stale_member", "or who is on the other team");
      await db.query(`update crowd_sourced_night_members set live = false where member_id = $1`, [`s${n.c}`]);
      assert.equal(await put(7, playing, null, [g1]), "stale_member", "or who has left");
      await db.query(`update crowd_sourced_night_members set live = true where member_id = $1`, [`s${n.c}`]);
      assert.equal(await create(73, n.d, "NCDD"), "created");
      assert.equal(await put(7, playing, null, [g1, gameOf(712, "NCDD", [n.a], [n.b])]), "code_taken");
      assert.deepEqual([(await one(`select count(*)::int c from crowd_sourced_night_games`)).c, (await one(`select count(*)::int c from crowd_sourced_games where id = $1`, [id(711)])).c], [0, 0], "nothing of it is left");
      await assert.rejects(put(7, playing, null, [{ ...g1, extra_for: "t9" }]), /extra_for_one/);
      assert.deepEqual((await people()).map((p) => p.slice(-1)), ["0", "0", "0"]);
      assert.equal(await put(7, playing, null, [{ ...g1, extra_for: "t2" }]), "committed");
      assert.deepEqual(await people(), [`s${n.a}:t1:live:1`, `s${n.b}:t2:live:0`, `s${n.c}:t2:live:0`], "an extra game counts only for the other team");
      const stored = await one(`select phase, deadline_ms::text d, started_at is not null as started, board_ids, host_venue_id v from crowd_sourced_games where id = $1`, [id(711)]);
      assert.deepEqual(stored, { phase: "board_intro", d: String(T + 4000), started: true, board_ids: ["b1"], v: "n1" });
      assert.equal((await call(db, "crowd_sourced_load", { p_game_id: id(711), p_user_id: id(n.b), p_rate_max: 120, p_rate_seconds: 60 })).seat_id, `s${n.b}`);
      assert.equal(await create(74, n.a, "NNNQ"), "in_another_game", "one live seat anywhere");

      // A heartbeat to the game counts for the night.
      await advanceClock(db, 60_000);
      await call(db, "crowd_sourced_touch", { p_game_id: id(711), p_user_id: id(n.c), p_rate_max: 120, p_rate_seconds: 60 });
      const beat = (await loadN(null)).night;
      const late = Object.fromEntries(beat.members.map((m) => [m.member_id, m.last_seen_ms]));
      assert.ok(late[`s${n.c}`] - late[`s${n.a}`] > 50_000);
      assert.deepEqual(beat.members.map((m) => m.busy), [false, false, false], "their own night's game isn't another one");
      assert.deepEqual([beat.games.length, beat.games[0].ended, beat.games[0].summary], [1, false, null]);

      // Questions: what each table saw, and what the night has shown.
      const summary = { phase: "complete", reason: "played", winners: ["regulars"], scores: { regulars: 200, walk_ins: 100 }, closingPoints: { regulars: 40, walk_ins: 20 }, boardsFinished: 5, seats: g1.state.seats.map((x) => ({ ...x, left: false, away: false })) };
      const done = (v) => ({ version: v, phase: "complete", hostSeatId: `s${n.a}`, seats: g1.state.seats });
      await db.exec(`reset role`);
      await db.exec(`insert into accounts values ('${id(888)}'); update users set account_id = '${id(888)}' where id in ('${id(n.a)}', '${id(n.far)}')`);
      await db.exec(`set role service_role`);
      assert.equal(await call(db, "crowd_sourced_commit", { p_game_id: id(711), p_expected_version: 2, p_state: done(3), p_phase_key: "complete:9", p_deadline_ms: null, p_content: null, p_board_ids: ["b1", "b2"], p_summary: summary, p_seat: null }), "committed");
      const boards = await call(db, "crowd_sourced_night_boards", { p_night_id: N, p_tables: JSON.stringify([[`s${n.a}`], [`s${n.d}`], []]), p_days: 60 });
      assert.deepEqual([boards.last_seen.map((x) => Object.keys(x).sort()), boards.shown, boards.boards.length > 0], [[["b1", "b2"], [], []], ["b1", "b2"], true]);
      await db.exec(`reset role; insert into crowd_survey_questions (id, ask) values ('cs-102', false); set role service_role;`);
      const offIds = (await call(db, "crowd_sourced_night_boards", { p_night_id: N, p_tables: "[]", p_days: 60 })).boards.map((b) => b.id);
      assert.ok(offIds.length > 0 && !offIds.includes("cs-102"), "a night never deals an off question (D131)");
      await db.exec(`reset role; delete from crowd_survey_questions; set role service_role;`);
      // What the same account saw at another bar counts as seen.
      await db.query(`insert into crowd_sourced_games (id, host_venue_id, code, channel_key, team_channel_keys, version, phase, phase_key, ended_at, started_at, board_ids)
        values ($1, 'n2', 'NFRR', 'k', '{}', 1, 'complete', 'x', public.test_now(), public.test_now(), '{b9}')`, [id(730)]);
      await db.query(`insert into crowd_sourced_seats (game_id, seat_id, user_id, venue_id, team, live) values ($1, 'sf', $2, 'n2', 'regulars', false)`, [id(730), id(n.far)]);
      const again = await call(db, "crowd_sourced_night_boards", { p_night_id: N, p_tables: JSON.stringify([[`s${n.a}`], [`s${n.b}`]]), p_days: 60 });
      assert.deepEqual(again.last_seen.map((x) => Object.keys(x).sort()), [["b1", "b2", "b9"], ["b1", "b2"]]);
      assert.deepEqual(again.shown, ["b1", "b2"], "but the room here hasn't heard it");
      assert.deepEqual((await loadN(null)).night.games[0].summary.closingPoints, { regulars: 40, walk_ins: 20 });

      // The end. Points come from the game; the night only says who won.
      const result = { reason: "played", winners: ["t2"], standings: [], rounds: 1 };
      const over = st(9, moved, { phase: "over", deadlineAt: null, round: 1, result });
      await assert.rejects(put(8, over, null, [], null), /over_has_result/);
      await db.query(`update crowd_sourced_night_members set games = 1 where member_id = $1`, [`s${n.b}`]);
      assert.deepEqual(await call(db, "crowd_sourced_nights_due", { p_overdue_minutes: 30, p_limit: 5 }), []);
      await advanceClock(db, 3 * 3_600_000);
      assert.deepEqual(await call(db, "crowd_sourced_nights_due", { p_overdue_minutes: 30, p_limit: 5 }), [N]);
      assert.equal(await put(8, over, null, [], result), "committed");
      assert.deepEqual(await call(db, "crowd_sourced_nights_due", { p_overdue_minutes: 30, p_limit: 5 }), []);
      assert.deepEqual(await people(), [`s${n.a}:t1:live:1`, `s${n.b}:t2:live:1:won`, `s${n.c}:t2:live:0`], "and one who never played a game that counted didn't");
      assert.equal(await put(9, st(10, moved), sit(n.d)), "over");
      assert.equal(await open(id(705)), N, "the same evening can't be opened again");
      assert.deepEqual((await hereN(n.d)).done, [{ schedule_id: S, occurrence_date: "2026-12-01" }]);
      assert.deepEqual((await hereN(n.d)).nights, []);

      // The Prize sweep: a finished night is read until it is stamped, with the people in it and when they sat down.
      const unpaid = (venue = null, limit = 20) => call(db, "crowd_sourced_nights_unpaid", { p_venue_id: venue, p_limit: limit });
      const checked = (...ids) => call(db, "crowd_sourced_nights_prize_checked", { p_night_ids: ids });
      const underWay = () => call(db, "crowd_sourced_night_under_way", { p_schedule_id: S });
      const [finished, ...more] = await unpaid();
      assert.deepEqual([more.length, finished.id, finished.schedule_id, finished.occurrence_date, finished.venue_id, Number(finished.starts_ms)], [0, N, S, "2026-12-01", "n1", T]);
      assert.deepEqual(finished.result, result);
      assert.deepEqual(finished.members.map((m) => [m.user_id, m.team_id, m.games, m.live]), [[id(n.a), "t1", 1, true], [id(n.b), "t2", 1, true], [id(n.c), "t2", 0, true]]);
      assert.ok(finished.members.every((m) => Number(m.joined_ms) >= T));
      assert.deepEqual([(await unpaid("n1")).length, await unpaid("n2"), await unpaid(null, 0), await unpaid(null, -1)], [1, [], [], []]);
      assert.equal(await underWay(), false, "it is over");
      await db.query(`insert into crowd_sourced_nights (id, schedule_id, venue_id, occurrence_date, starts_at, ends_at, channel_key, version, phase, state)
        values ($1, $2, 'n1', '2026-12-08', public.test_now(), public.test_now(), $3, 1, 'waiting', '{}')`, [id(707), S, "k".repeat(24)]);
      assert.equal(await underWay(), false, "doors open, nothing played");
      for (const phase of ["playing", "break"]) {
        await db.query(`update crowd_sourced_nights set phase = $2 where id = $1`, [id(707), phase]);
        assert.equal(await underWay(), true, phase);
      }
      assert.equal((await unpaid()).length, 1, "one being played isn't paid");
      assert.equal(await checked(id(707)), 0, "nor stamped");
      await db.query(`delete from crowd_sourced_nights where id = $1`, [id(707)]);
      assert.deepEqual([await checked(N, N, id(799)), await checked(N), await unpaid(), await checked()], [1, 0, [], 0], "stamped once");

      // Reminders are claimed once an evening. A cancelled schedule has none, and no new night.
      const claim = (date) => call(db, "crowd_sourced_claim_reminders", { p_ids: [S], p_dates: [date] });
      assert.deepEqual([await claim("2026-12-01"), await claim("2026-12-01"), await claim("2026-12-08")], [[S], [], [S]]);
      await db.query(`update crowd_sourced_schedules set is_active = false`);
      assert.deepEqual([await claim("2026-12-15"), await open(id(706), S, "2026-12-15"), (await loadN(null)).night.schedule, (await hereN(n.d)).schedules], [[], null, null, []]);

      // An account that goes takes its place along; the night stays.
      await db.exec(`reset role`);
      await db.query(`delete from users where id = $1`, [id(n.a)]);
      assert.equal((await people()).length, 2);
      assert.equal((await one(`select count(*)::int c from crowd_sourced_nights`)).c, 1);
      await db.exec(`delete from venues where id in ('n1', 'n2')`);
      assert.deepEqual([(await one(`select count(*)::int c from crowd_sourced_nights`)).c, (await one(`select count(*)::int c from crowd_sourced_schedules`)).c], [0, 0]);
    }

    // ── A partner's change to a night (CR2.1) ────────────────────────────────────────────────────────────────────
    {
      await db.exec(`insert into venues values ('c1', false)`);
      await db.query(`insert into users values ($1, 'c1', 'changer', null)`, [id(621)]);
      const S = id(721);
      const N = id(722);
      await db.query(`insert into crowd_sourced_schedules(id, venue_id, title, start_time, recurring_type, recurring_days, window_minutes)
        values ($1, 'c1', 'Night', date_trunc('minute', public.test_now()), 'weekly', '{thu}', 90)`, [S]);
      await db.exec(`set role service_role`);
      const { start } = await one(`select start_time as start from crowd_sourced_schedules where id = $1`, [S]);
      const T = start.getTime();
      const was = { title: "Night", start_time: start.toISOString(), timezone: "America/New_York", recurring_type: "weekly", recurring_days: ["thu"], window_minutes: 90 };
      const change = (more, protect = true, schedule = S) =>
        call(db, "crowd_sourced_schedule_change", { p_schedule_id: schedule, p_change: more === null ? null : { ...was, ...more }, p_protect: protect });
      const later = { start_time: new Date(T + 3_600_000).toISOString() };
      const schedule = () => one(`select title, start_time, recurring_type, recurring_days, is_active from crowd_sourced_schedules where id = $1`, [S]);
      const night = () => one(`select version, (state ->> 'version')::int as state_version, phase from crowd_sourced_nights where id = $1`, [N]);
      const phase = (p) => db.query(`update crowd_sourced_nights set phase = $2 where id = $1`, [N, p]);
      const state = { schema: 1, version: 1, seed: 1, phase: "waiting", startsAt: T, endsAt: T + 5_400_000, deadlineAt: T, round: 0, teams: [], members: [], games: [], result: null };
      const open = (nightId, date = "2026-12-03") => call(db, "crowd_sourced_night_open", {
        p_night_id: nightId, p_schedule_id: S, p_occurrence_date: date, p_starts_ms: T, p_ends_ms: T + 5_400_000, p_channel_key: "k".repeat(24), p_state: state });

      assert.deepEqual(await change({}, true, id(799)), { outcome: "not_found" });
      assert.equal(await open(N), N);

      // Waiting: anything may change, and the night is told to read the calendar again.
      const moved = await change(later);
      assert.equal(moved.outcome, "changed");
      assert.equal(Date.parse(moved.schedule.start_time), T + 3_600_000);
      assert.deepEqual([moved.schedule.id, moved.schedule.window_minutes, moved.schedule.recurring_days, "reminded_date" in moved.schedule], [S, 90, ["thu"], false]);
      assert.deepEqual(await night(), { version: 2, state_version: 2, phase: "waiting" }, "the column and the state, together");

      // Being played, with a Prize: nothing changes, and nobody is told anything.
      for (const p of ["playing", "break"]) {
        await phase(p);
        for (const what of [{ start_time: was.start_time }, { timezone: "America/Chicago" }, { recurring_type: "daily", recurring_days: [] }, { recurring_days: ["fri"] }, null]) {
          assert.deepEqual(await change(what === null ? null : { ...later, ...what }), { outcome: "under_way" }, `${p} ${JSON.stringify(what)}`);
        }
        assert.deepEqual(await change({ ...later, start_time: new Date(T).toISOString() }, null), { outcome: "under_way" }, "no word is a Prize");
        assert.equal((await night()).version, 2, p);
      }
      assert.deepEqual([Date.parse((await schedule()).start_time), (await schedule()).is_active], [T + 3_600_000, true]);
      // Only the title may change.
      assert.equal((await change({ ...later, title: "Quiz night" })).outcome, "changed");
      assert.deepEqual([(await schedule()).title, (await night()).version], ["Quiz night", 3]);
      // Without a Prize, the partner's word counts, as before.
      assert.equal((await change({ ...later, title: "Quiz night", timezone: "America/Chicago" }, false)).outcome, "changed");
      assert.deepEqual([(await night()).version, (await night()).state_version], [4, 4]);
      await assert.rejects(change({ recurring_type: "monthly" }, false), /recurring_valid/);
      assert.deepEqual([(await schedule()).recurring_type, (await night()).version], ["weekly", 4], "a bad change changes nothing");

      // A night that is over neither stops a change nor is touched by one.
      await db.query(`update crowd_sourced_nights set phase = 'over', ended_at = public.test_now(), result = '{"reason":"played","winners":[],"standings":[],"rounds":1}', version = 9 where id = $1`, [N]);
      assert.equal((await change(was)).outcome, "changed");
      assert.equal((await night()).version, 9);

      // An evening isn't used up by a night that had no game.
      const here = async () => (await call(db, "crowd_sourced_night_here", { p_user_id: id(621) })).done.map((d) => d.occurrence_date);
      const end = (reason, endsInMs) => db.query(
        `update crowd_sourced_nights set phase = 'over', ended_at = public.test_now(), result = jsonb_build_object('reason', $1::text, 'winners', '[]'::jsonb, 'standings', '[]'::jsonb, 'rounds', 0),
           ends_at = public.test_now() + make_interval(secs => $2 / 1000.0) where occurrence_date = '2026-12-03'`, [reason, endsInMs]);
      assert.deepEqual(await here(), ["2026-12-03"], "a night with a result of 'played' is over for good");
      assert.equal(await open(id(723)), N);
      await db.query(`update crowd_sourced_nights set phase = 'waiting', ended_at = null, result = null where id = $1`, [N]);
      await db.query(`insert into crowd_sourced_night_members (night_id, member_id, user_id, venue_id, team_id) values ($1, 'm', $2, 'c1', 't1')`, [N, id(621)]);
      for (const reason of ["cancelled", "no_show"]) {
        await end(reason, 60_000);
        assert.deepEqual(await here(), [], `${reason}, before its end: not done`);
        await end(reason, -60_000);
        assert.deepEqual(await here(), ["2026-12-03"], `${reason}, after its end: done`);
      }
      await end("cancelled", 60_000);
      const again = await open(id(724));
      assert.equal(again, id(724), "opened again, as a new night");
      assert.deepEqual([(await rows(`select id from crowd_sourced_nights where occurrence_date = '2026-12-03'`)).length, (await rows(`select 1 from crowd_sourced_night_members`)).length], [1, 0]);
      assert.equal(await open(id(725)), id(724), "and the second to walk in gets that one");
      // One that had a game is over for good, however it ended.
      await db.query(`insert into crowd_sourced_games (id, host_venue_id, code, channel_key, team_channel_keys, version, phase, phase_key, ended_at) values ($1, 'c1', 'CCHH', 'k', '{}', 1, 'abandoned', 'x', public.test_now())`, [id(726)]);
      await db.query(`insert into crowd_sourced_night_games (game_id, night_id, round, regulars_team, walk_ins_team) values ($1, $2, 1, 't1', 't2')`, [id(726), id(724)]);
      await db.query(`update crowd_sourced_nights set phase = 'over', ended_at = public.test_now(), result = '{"reason":"cancelled","winners":[],"standings":[],"rounds":1}' where id = $1`, [id(724)]);
      assert.deepEqual([await here(), await open(id(727))], [["2026-12-03"], id(724)]);

      // Cancelling: switched off, never deleted; then there is nothing to change.
      assert.equal((await change(null)).outcome, "changed");
      assert.deepEqual([(await schedule()).is_active, await change(null), await open(id(728), "2026-12-10")], [false, { outcome: "not_found" }, null]);
      await db.exec(`reset role; delete from venues where id = 'c1'`);
    }

    // ── Grants and RLS ───────────────────────────────────────────────────────────────────────────────────────────
    const tables = ["boards", "games", "seats", "verdicts", "ai_days", "points_ledger", "schedules", "nights", "night_members", "night_games", "round_rules", "reports", "blocks"].map((name) => `crowd_sourced_${name}`);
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
    const functions = await rows(`select p.oid::regprocedure::text as name from pg_proc p where p.proname ~ '^(pay_)?crowd_sourced'`);
    // 32 since Phase 15: crowd_sourced_set_tv and crowd_sourced_tv (replaced in place by the TV plan's Phase 3). 35 since D152:
    // crowd_sourced_rules_read, crowd_sourced_rules_save, crowd_sourced_found_save. 39 since Phase 12.1: crowd_sourced_hidden_from, crowd_sourced_block,
    // crowd_sourced_report, crowd_sourced_reports_expire. 40 since docs/tv-channels-plan.md Phase 5: crowd_sourced_tv_pick.
    assert.equal(functions.length, 40);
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
      // A bar's TV (TV display plan Phase 3): the same shape, listen only.
      [`crowd-sourced:tv:${key}`]: 1, "crowd-sourced:tv:%": 0, [`crowd-sourced:tv:${key}x`]: 0, [`crowd-sourced:tv:${key.slice(1)}`]: 0,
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

    // ── Play sessions: one more game name, and every one that was allowed still is ───────────────────────────────
    const constraint = (file) => /alter table public\.game_sessions[\s\S]*game_type in \([^)]*\)\);/.exec(read(file))[0];
    await db.exec(`create table game_sessions(game_type text not null)`);
    await db.exec(constraint(SESSIONS_BEFORE));
    const allowed = [...constraint(SESSIONS_BEFORE).matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.equal(allowed.length, 10);
    for (const game of allowed) await db.query(`insert into game_sessions values ($1)`, [game]);
    await assert.rejects(db.query(`insert into game_sessions values ('crowd-sourced')`), /game_sessions_type_valid/);
    await db.exec(read(SESSIONS));
    for (const game of [...allowed, "crowd-sourced"]) await db.query(`insert into game_sessions values ($1)`, [game]);
    for (const game of ["crowd_sourced", "Crowd Sourced", ""]) {
      await assert.rejects(db.query(`insert into game_sessions values ($1)`, [game]), /game_sessions_type_valid/);
    }

    // ── Prizes: one more game a campaign may name, and every one that was allowed still is ───────────────────────
    const campaignTypes = (file) => [.../game_types <@ array\[([^\]]*)\]/.exec(read(file))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.equal(campaignTypes(BRACKETS).length, 9);
    assert.deepEqual(campaignTypes(PRIZES), [...campaignTypes(BRACKETS), "crowd-sourced"]);
    for (const game of campaignTypes(PRIZES)) await db.query(`insert into challenge_campaigns(game_types) values ($1)`, [[game]]);
    await db.exec(`insert into challenge_campaigns(game_types) values ('{}')`);
    for (const game of ["crowd_sourced", "Crowd Sourced", ""]) {
      await assert.rejects(db.query(`insert into challenge_campaigns(game_types) values ($1)`, [[game]]), /game_types_valid/);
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
