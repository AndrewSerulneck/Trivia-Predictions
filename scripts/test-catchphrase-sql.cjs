#!/usr/bin/env node
// Isolated PostgreSQL check for the Catchphrase migration (docs/catchphrase-plan.md Phase 1). No network, no application
// imports, never touches Supabase. Runs on PGlite (devDependency):
//   npm run test:catchphrase-sql
// or point at another copy: CATCHPHRASE_PGLITE_MODULE=/path/to/node_modules/@electric-sql/pglite
//
// The tables below are minimal stand-ins for the ones the migration references. `test_clock` is a clock a test sets to
// an exact instant: the migration is applied with now() pointing at it, so "a guess at ends_at" means exactly that.
//
// PGlite is one connection, so two guesses can't truly overlap here. What is proven: once a puzzle is solved every later
// guess, right or wrong, gets already_solved — which, with the row lock the RPC takes, is all overlapping ones can come
// to. The real-Postgres race (25 connections) is scripts/test-catchphrase-race.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const MIGRATION = "supabase/migrations/20261207144209_catchphrase.sql";
// Phase 2's engine (drive, peek, bank pick, bank layout). tests/lib.catchphrase-engine.test.ts tests it.
const ENGINE_MIGRATION = "supabase/migrations/20261207150621_catchphrase_engine.sql";
// The Snatchphrase rename (docs/snatchphrase-rename-plan.md Phase 1): new names, plus old-name wrappers and views.
const RENAME_MIGRATION = "supabase/migrations/20261221200551_snatchphrase_rename.sql";
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

/** lib/catchphraseNormalize.ts buildLayout for a one-word phrase of `letters` letters. */
const oneWordLayout = (letters) => [{ word: Array.from({ length: letters }, (_, i) => ({ kind: "letter", i })) }];

const SCHEMA = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create table venues(id text primary key);
  create table users(id uuid primary key, venue_id text not null references venues(id) on delete cascade,
    username text not null, points integer not null default 0, constraint users_points_non_negative check (points >= 0));
  create table game_sessions(id uuid primary key default gen_random_uuid(), game_type text not null);
  create table challenge_campaigns(id uuid primary key default gen_random_uuid(), game_types text[] not null default '{}',
    reward_definition_id text);
  create table test_clock(at timestamptz not null);
  insert into test_clock values ('2026-12-07T20:00:00Z');
  create function test_now() returns timestamptz language sql stable as 'select at from public.test_clock';
  grant usage on schema public to service_role, anon, authenticated;
  grant select on test_clock to service_role;
`;

/** `renamed`: also apply the Snatchphrase rename, as production has it from 2026-12-21. */
const setup = async (db, { renamed = false } = {}) => {
  await db.exec(SCHEMA);
  const files = renamed ? [MIGRATION, ENGINE_MIGRATION, RENAME_MIGRATION] : [MIGRATION, ENGINE_MIGRATION];
  for (const file of files) await db.exec(read(file).replaceAll("now()", "public.test_now()"));
};

module.exports = { setup, SCHEMA, MIGRATION, ENGINE_MIGRATION, RENAME_MIGRATION, oneWordLayout };

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const T0 = Date.parse("2026-12-07T20:00:00Z");
const iso = (ms) => new Date(ms).toISOString();
const TABLES = [
  "catchphrase_bank",
  "catchphrase_matches",
  "catchphrase_puzzles",
  "catchphrase_puzzle_secrets",
  "catchphrase_attempts",
];
const GUESS_FN = "public.catchphrase_submit_guess(uuid, uuid, text, text)";
const CREDIT_FN = "public.catchphrase_credit_points(uuid, integer)";
/** catchphrase_drive's p_shuffle: any permutation of 0..19 (lib/catchphrase.ts randomShuffle). */
const SHUFFLE = Array.from({ length: 20 }, (_, k) => k);

const loadPGlite = () => require(process.env.CATCHPHRASE_PGLITE_MODULE || "@electric-sql/pglite").PGlite;

/**
 * Every check below, on the names `name` gives: "catchphrase" runs them on the 2026-12-07 migrations alone,
 * "snatchphrase" on those plus the rename, with every catchphrase in the SQL and the expected constraint names
 * read as snatchphrase.
 */
async function run(name = "catchphrase") {
  const PGlite = loadPGlite();
  const raw = new PGlite();
  const t = (text) => text.replaceAll("catchphrase", name);
  const re = (constraint) => new RegExp(t(constraint));
  const db = { query: (sql, params) => raw.query(t(sql), params), exec: (sql) => raw.exec(t(sql)), close: () => raw.close() };
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  const one = async (sql, params = []) => (await rows(sql, params))[0];
  const setClock = (ms) => db.query(`update test_clock set at = $1`, [iso(ms)]);

  /** Runs one statement as `role` (the server is service_role), like supabase-js would. */
  const as = async (role, sql, params = []) => {
    await db.exec(`set role ${role}`);
    try {
      return (await db.query(sql, params)).rows;
    } finally {
      await db.exec(`reset role`);
    }
  };
  const guess = async (puzzle, user, venue, text) =>
    (await as("service_role", `select public.catchphrase_submit_guess($1, $2, $3, $4) as r`, [puzzle, user, venue, text]))[0].r;
  const credit = async (puzzle, points) =>
    (await as("service_role", `select public.catchphrase_credit_points($1, $2) as r`, [puzzle, points]))[0].r;
  const points = async (user) => (await one(`select points from users where id = $1`, [user])).points;
  const attempts = async (puzzle) =>
    (await one(`select count(*)::int n from catchphrase_attempts where puzzle_id = $1`, [puzzle])).n;
  const puzzleRow = (puzzle) => one(`select * from catchphrase_puzzles where id = $1`, [puzzle]);

  let matchSeq = 0;
  const newMatch = async (venue) => {
    matchSeq += 1;
    const matchId = id(500 + matchSeq);
    await db.query(`insert into catchphrase_matches (id, venue_id) values ($1, $2)`, [matchId, venue]);
    return matchId;
  };
  // A made-up 10-letter phrase; reveal order is a fixed permutation of 0..9.
  const ANSWER = "TESTPHRASE";
  const ORDER = [3, 0, 9, 1, 8, 2, 7, 4, 6, 5];
  let puzzleSeq = 0;
  const newPuzzle = async (matchId, venue, startMs, index = 1, answer = ANSWER, order = ORDER) => {
    puzzleSeq += 1;
    const puzzleId = id(700 + puzzleSeq);
    const L = answer.length;
    await db.query(
      `insert into catchphrase_puzzles (id, match_id, venue_id, puzzle_index, category, layout, letter_count, started_at, ends_at)
       values ($1, $2, $3, $4, 'Phrase', '[]'::jsonb, $5, $6, $7)`,
      [puzzleId, matchId, venue, index, L, iso(startMs), iso(startMs + L * 10_000)]
    );
    await db.query(
      `insert into catchphrase_puzzle_secrets (puzzle_id, phrase, answer_normalized, reveal_order) values ($1, $2, $3, $4)`,
      [puzzleId, answer, answer, order]
    );
    return puzzleId;
  };

  try {
    await setup(raw, { renamed: name !== "catchphrase" });
    await db.exec(`insert into venues values ('v1'), ('v2');`);
    for (let n = 1; n <= 6; n += 1) {
      await db.query(`insert into users (id, venue_id, username) values ($1, $2, $3)`, [id(n), n === 6 ? "v2" : "v1", `player${n}`]);
    }
    const [P1, P2, P3, P4, P5, P6] = [1, 2, 3, 4, 5, 6].map(id);

    // ── Grants: the browser roles can't touch anything; the server can ───────────────────────────────────────────
    for (const role of ["anon", "authenticated"]) {
      for (const table of TABLES.map(t)) {
        for (const verb of ["select", "insert", "update", "delete"]) {
          assert.equal((await one(`select has_table_privilege($1, $2, $3) ok`, [role, `public.${table}`, verb])).ok, false, `${role} ${verb} ${table}`);
        }
      }
      for (const fn of [GUESS_FN, CREDIT_FN].map(t)) {
        assert.equal((await one(`select has_function_privilege($1, $2, 'execute') ok`, [role, fn])).ok, false, `${role} executes ${fn}`);
      }
      await assert.rejects(as(role, `select public.catchphrase_submit_guess(null, null, null, null)`), /permission denied/);
      await assert.rejects(as(role, `select public.catchphrase_credit_points(null, 0)`), /permission denied/);
      await assert.rejects(as(role, `select * from public.catchphrase_puzzle_secrets`), /permission denied/);
    }
    for (const table of TABLES.map(t)) {
      assert.equal((await one(`select has_table_privilege('service_role', $1, 'select') ok`, [`public.${table}`])).ok, true, table);
      const rls = await one(`select relrowsecurity, relforcerowsecurity from pg_class where oid = $1::regclass`, [`public.${table}`]);
      assert.deepEqual(rls, { relrowsecurity: true, relforcerowsecurity: true }, `RLS forced on ${table}`);
      assert.equal((await one(`select count(*)::int n from pg_policies where tablename = $1`, [table])).n, 0, `no policies on ${table}`);
    }
    for (const fn of [GUESS_FN, CREDIT_FN].map(t)) {
      assert.equal((await one(`select has_function_privilege('service_role', $1, 'execute') ok`, [fn])).ok, true);
      assert.equal((await one(`select prosecdef from pg_proc where oid = $1::regprocedure`, [fn])).prosecdef, true, `${fn} is SECURITY DEFINER`);
    }

    // ── Bank rules ───────────────────────────────────────────────────────────────────────────────────────────────
    const bank = (slug, answer, status = "active", letters = answer.length) =>
      db.query(
        `insert into catchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, status, layout)
         values ($1, 'Phrase', $2, $2, $3, 1, $4, $5)`,
        [slug, answer, letters, status, JSON.stringify(oneWordLayout(letters))]
      );
    await bank("made-up-one", "MADEUPONE");
    await assert.rejects(bank("made-up-two", "MADEUPONE"), re("catchphrase_bank_active_answer_key"), "two live puzzles can't share an answer");
    await bank("made-up-two", "MADEUPONE", "retired");
    await assert.rejects(bank("Bad Slug", "ANOTHERONE"), re("catchphrase_bank_slug_valid"));
    await assert.rejects(bank("too-short", "SHORT"), re("catchphrase_bank_letters_valid"));
    await assert.rejects(bank("wrong-count", "ANOTHERONE", "active", 11), re("catchphrase_bank_answer_valid"));
    await assert.rejects(bank("bad-status", "ANOTHERONE", "hidden"), re("catchphrase_bank_status_valid"));

    // ── Match and puzzle shape ───────────────────────────────────────────────────────────────────────────────────
    const m1 = await newMatch("v1");
    await assert.rejects(newMatch("v1"), re("catchphrase_matches_one_active_per_venue"), "one active match per venue");
    await assert.rejects(
      db.query(`update catchphrase_matches set status = 'complete' where id = $1`, [m1]),
      re("catchphrase_matches_completed_when_done")
    );
    const p1 = await newPuzzle(m1, "v1", T0);
    await assert.rejects(newPuzzle(m1, "v1", T0, 1), re("catchphrase_puzzles_match_index_key"), "one puzzle per index");
    await assert.rejects(newPuzzle(m1, "v1", T0, 6), re("catchphrase_puzzles_index_valid"));
    await assert.rejects(
      db.query(`update catchphrase_puzzles set ends_at = ends_at + interval '1 second' where id = $1`, [p1]),
      re("catchphrase_puzzles_ends_valid"),
      "ends_at is held to started_at + L × 10 s"
    );
    await assert.rejects(
      db.query(`update catchphrase_puzzles set winner_user_id = $2 where id = $1`, [p1, P1]),
      re("catchphrase_puzzles_solve_shape"),
      "an open puzzle has no winner"
    );
    for (const bad of [[0, 1, 2], [0, 1, 2, 3, 4, 5, 6, 7, 8, 8], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]]) {
      await assert.rejects(
        db.query(`update catchphrase_puzzle_secrets set reveal_order = $2 where puzzle_id = $1`, [p1, bad]),
        re("catchphrase_puzzle_secrets_order_valid"),
        `reveal order ${bad} is not a permutation of 0..9`
      );
    }

    // ── Before the clock starts ──────────────────────────────────────────────────────────────────────────────────
    await setClock(T0 - 1);
    assert.deepEqual(await guess(p1, P1, "v1", ANSWER), { outcome: "not_started" });
    assert.equal(await attempts(p1), 0);

    // ── Wrong, then out of this puzzle ───────────────────────────────────────────────────────────────────────────
    await setClock(T0 + 25_000);
    assert.deepEqual(await guess(p1, P1, "v1", "WRONGWRONG"), { outcome: "wrong" });
    assert.deepEqual(await guess(p1, P1, "v1", "WRONGWRONG"), { outcome: "wrong", repeat: true }, "the same guess again: the stored outcome");
    assert.deepEqual(await guess(p1, P1, "v1", ANSWER), { outcome: "eliminated" }, "one strike: the right answer is too late");
    assert.equal(await attempts(p1), 1, "and no second attempt row");
    await assert.rejects(
      db.query(
        `insert into catchphrase_attempts (puzzle_id, user_id, venue_id, guess_normalized, is_correct) values ($1, $2, 'v1', 'OTHERGUESS', false)`,
        [p1, P1]
      ),
      re("catchphrase_attempts_one_per_player"),
      "the table itself allows one attempt per player per puzzle"
    );

    // ── Not a guess at all: no strike ────────────────────────────────────────────────────────────────────────────
    assert.deepEqual(await guess(p1, P2, "v1", "testphrase"), { outcome: "invalid" });
    assert.deepEqual(await guess(p1, P2, "v1", "TEST PHRASE"), { outcome: "invalid" });
    assert.deepEqual(await guess(p1, P2, "v1", "TESTPHRAS"), { outcome: "invalid" }, "wrong length");
    assert.deepEqual(await guess(p1, P2, "v1", ""), { outcome: "invalid" });
    assert.equal(await attempts(p1), 1);

    // ── Wrong place ──────────────────────────────────────────────────────────────────────────────────────────────
    assert.deepEqual(await guess(p1, P6, "v1", ANSWER), { outcome: "not_found" }, "a player from another venue");
    assert.deepEqual(await guess(p1, P6, "v2", ANSWER), { outcome: "not_found" }, "a puzzle from another venue");
    assert.deepEqual(await guess(id(999), P2, "v1", ANSWER), { outcome: "not_found" });
    assert.deepEqual(await guess(p1, id(998), "v1", ANSWER), { outcome: "not_found" });

    // ── First right answer wins; hidden letters on the database's clock ──────────────────────────────────────────
    // 25 s in: 2 letters out, 8 hidden → 10 + 8.
    const solved = await guess(p1, P2, "v1", ANSWER);
    assert.equal(solved.outcome, "solved");
    assert.equal(solved.hidden_at_solve, 8);
    assert.equal(solved.base_points, 18);
    let row = await puzzleRow(p1);
    assert.equal(row.status, "solved");
    assert.equal(row.winner_user_id, P2);
    assert.equal(row.solved_at.getTime(), T0 + 25_000);
    assert.equal(row.points_credited_at, null, "solving pays nothing by itself");
    assert.equal(await points(P2), 0);

    await setClock(T0 + 26_000);
    assert.equal(solved.repeat, undefined, "the winning call is the one without repeat");
    assert.deepEqual(await guess(p1, P2, "v1", ANSWER), { ...solved, repeat: true }, "the winner's retry gets the same result, marked repeat");
    assert.deepEqual(await guess(p1, P3, "v1", ANSWER), {
      outcome: "already_solved",
      winner_user_id: P2,
      winner_username: "player2",
    });
    assert.equal((await guess(p1, P4, "v1", "WRONGWRONG")).outcome, "already_solved", "a wrong guess after the solve costs nothing");
    assert.equal(await attempts(p1), 2, "only the strike and the win are recorded");

    // ── Points: once ─────────────────────────────────────────────────────────────────────────────────────────────
    await assert.rejects(credit(p1, -1), /0\.\.1000/);
    await assert.rejects(credit(p1, 1001), /0\.\.1000/);
    assert.deepEqual(await credit(p1, 36), { outcome: "credited", points: 36 }, "base after a campaign multiplier");
    assert.equal(await points(P2), 36);
    assert.deepEqual(await credit(p1, 18), { outcome: "already_credited", points: 36 });
    assert.deepEqual(await credit(p1, 36), { outcome: "already_credited", points: 36 });
    assert.equal(await points(P2), 36, "paid once");
    row = await puzzleRow(p1);
    assert.equal(row.points_awarded, 36);
    assert.equal(row.points_credited_at.getTime(), T0 + 26_000);
    assert.deepEqual(await credit(id(999), 10), { outcome: "not_found" });

    // ── The last letter: accepted strictly before ends_at ────────────────────────────────────────────────────────
    const p2 = await newPuzzle(m1, "v1", T0 + 100_000, 2);
    assert.deepEqual(await credit(p2, 10), { outcome: "not_solved" });
    const end2 = T0 + 100_000 + 100_000;
    await setClock(end2 - 1);
    const lastGasp = await guess(p2, P3, "v1", ANSWER);
    assert.equal(lastGasp.outcome, "solved", "1 ms before the last letter");
    assert.equal(lastGasp.hidden_at_solve, 1, "9 of 10 letters out");
    assert.equal(lastGasp.base_points, 11);

    const p3 = await newPuzzle(m1, "v1", T0 + 300_000, 3);
    const end3 = T0 + 300_000 + 100_000;
    await setClock(end3);
    assert.deepEqual(await guess(p3, P3, "v1", ANSWER), { outcome: "closed" }, "at ends_at the puzzle is over");
    // CR1.1 F1: a late guess only answers; the driver ends the puzzle, so the room still hears puzzle_ended.
    assert.equal((await puzzleRow(p3)).status, "open", "a late guess leaves the puzzle for the driver to end");
    assert.deepEqual(await guess(p3, P4, "v1", ANSWER), { outcome: "closed" });
    assert.equal(await attempts(p3), 0);
    assert.deepEqual(await credit(p3, 10), { outcome: "not_solved" });
    // CR1.1 F3: a player of another venue, or no player, only looks: no step taken, no events.
    const drive = async (venue, user) =>
      (await as("service_role", `select public.catchphrase_drive($1, $2, $3::integer[]) as r`, [venue, user, SHUFFLE]))[0].r;
    const peek = async (venue, user) =>
      (await as("service_role", `select public.catchphrase_peek($1, $2) as r`, [venue, user]))[0].r;
    for (const outsider of [P6, null]) {
      assert.deepEqual(await drive("v1", outsider), await peek("v1", outsider), `drive as ${outsider} is a peek`);
    }
    assert.equal((await puzzleRow(p3)).broadcast_step, 0, "the outsiders moved nothing");
    const ended = await drive("v1", P1);
    assert.deepEqual(
      ended.events.filter((e) => e.type === "puzzle_ended"),
      [{ type: "puzzle_ended", puzzle_id: p3 }],
      "the next drive by a player here broadcasts the end"
    );
    assert.equal((await puzzleRow(p3)).status, "open", "still open until the card is over");

    // ── Every letter's moment: hidden = L − floor(elapsed / 10 s) ────────────────────────────────────────────────
    const p4 = await newPuzzle(m1, "v1", T0 + 500_000, 4);
    await setClock(T0 + 500_000 + 9_999);
    assert.equal((await guess(p4, P4, "v1", ANSWER)).hidden_at_solve, 10, "nothing out before the first 10 s");
    const p5 = await newPuzzle(m1, "v1", T0 + 700_000, 5);
    await setClock(T0 + 700_000 + 10_000);
    assert.equal((await guess(p5, P4, "v1", ANSWER)).hidden_at_solve, 9, "the first letter at exactly 10 s");

    // ── A deleted winner: the puzzle keeps the slot, loses the name; nobody is paid ──────────────────────────────
    const m2 = await newMatch("v2");
    const q1 = await newPuzzle(m2, "v2", T0 + 900_000, 1);
    await setClock(T0 + 900_000 + 30_000);
    assert.equal((await guess(q1, P6, "v2", ANSWER)).outcome, "solved");
    await db.query(`delete from users where id = $1`, [P6]);
    row = await puzzleRow(q1);
    assert.equal(row.status, "solved");
    assert.equal(row.winner_user_id, null, "SET NULL");
    assert.equal(await attempts(q1), 0, "the player's guesses go with them");
    assert.deepEqual(await credit(q1, 17), { outcome: "no_winner", points: 0 });
    assert.deepEqual(await credit(q1, 17), { outcome: "already_credited", points: 0 }, "repair stops");

    // ── CR1.1 F3: only a player of the venue starts its room ─────────────────────────────────────────────────────
    await db.exec(`insert into venues values ('v3')`);
    const P7 = id(7);
    await db.query(`insert into users (id, venue_id, username) values ($1, 'v3', 'player7')`, [P7]);
    const v3Matches = async () => (await one(`select count(*)::int n from catchphrase_matches where venue_id = 'v3'`)).n;
    for (const outsider of [P1, null]) {
      const reply = await drive("v3", outsider);
      assert.equal(reply.events, undefined, `drive as ${outsider}: no events`);
      assert.deepEqual(reply, await peek("v3", outsider), `drive as ${outsider} is a peek`);
    }
    assert.equal(await v3Matches(), 0, "an empty room stays empty for outsiders");
    const opened = await drive("v3", P7);
    assert.deepEqual(opened.events.map((e) => e.type), ["match_started", "puzzle_started"], "its own player starts it");
    assert.equal(await v3Matches(), 1);

    // ── Deleting a venue takes its rooms with it ─────────────────────────────────────────────────────────────────
    await db.query(`delete from venues where id = 'v2'`);
    assert.equal((await one(`select count(*)::int n from catchphrase_matches where venue_id = 'v2'`)).n, 0);
    assert.equal((await one(`select count(*)::int n from catchphrase_puzzle_secrets where puzzle_id = $1`, [q1])).n, 0);

    // ── Game-type checks ─────────────────────────────────────────────────────────────────────────────────────────
    await db.query(`insert into game_sessions (game_type) values ('catchphrase'), ('crowd-sourced'), ('category-blitz')`);
    await assert.rejects(db.query(`insert into game_sessions (game_type) values ('catch-phrase')`), /game_sessions_type_valid/);
    await db.query(`insert into challenge_campaigns (game_types) values ('{catchphrase,crowd-sourced,pickem}')`);
    await assert.rejects(db.query(`insert into challenge_campaigns (game_types) values ('{catch-phrase}')`), /challenge_campaigns_game_types_valid/);

    // Untouched by any of the above: P5 never played.
    assert.equal(await points(P5), 0);

    console.log(`${name} SQL: all checks passed`);
  } finally {
    await db.close();
  }
}

/**
 * The rename itself (docs/snatchphrase-rename-plan.md Phase 1): a room mid-game under the old names, then the rename.
 * Every row carries over, the old names the live site calls still answer exactly as the new ones do, and nothing is
 * opened to the browser roles.
 */
async function runRename() {
  const PGlite = loadPGlite();
  const db = new PGlite();
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  const one = async (sql, params = []) => (await rows(sql, params))[0];
  const setClock = (ms) => db.query(`update test_clock set at = $1`, [iso(ms)]);
  const as = async (role, sql, params = []) => {
    await db.exec(`set role ${role}`);
    try {
      return (await db.query(sql, params)).rows;
    } finally {
      await db.exec(`reset role`);
    }
  };
  const call = async (fn, args, role = "service_role") =>
    (await as(role, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(", ")}) as r`, args))[0].r;
  const ANSWER_OF = async (puzzle, table) =>
    (await one(`select answer_normalized from ${table} where puzzle_id = $1`, [puzzle])).answer_normalized;

  try {
    await setup(db);
    await db.exec(`insert into venues values ('v1'), ('v2')`);
    const [P1, P2, P3, P4] = [1, 2, 3, 4].map(id);
    for (const [n, player] of [P1, P2, P3, P4].entries()) {
      await db.query(`insert into users (id, venue_id, username) values ($1, $2, $3)`, [player, n === 3 ? "v2" : "v1", `player${n + 1}`]);
    }
    for (let n = 0; n < 12; n += 1) {
      const answer = `BANKPHRAS${String.fromCharCode(65 + n)}`;
      await db.query(
        `insert into catchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, layout)
         values ($1, 'Phrase', $2, $2, 10, 1, $3)`,
        [`bank-${n}`, answer, JSON.stringify(oneWordLayout(10))]
      );
    }
    await db.query(`insert into game_sessions (game_type) values ('catchphrase'), ('catchphrase'), ('pickem')`);
    await db.query(
      `insert into challenge_campaigns (game_types, reward_definition_id)
       values ('{catchphrase,pickem}', 'catchphrase_challenge'), ('{pickem}', 'pickem_challenge')`
    );

    // A room mid-game, played through the old names: puzzle 1 solved and paid, puzzle 2 open with one strike.
    await setClock(T0);
    const opened = await call("catchphrase_drive", ["v1", P1, SHUFFLE]);
    const first = opened.puzzles[0].id;
    await setClock(T0 + 25_000);
    assert.equal((await call("catchphrase_submit_guess", [first, P2, "v1", await ANSWER_OF(first, "catchphrase_puzzle_secrets")])).outcome, "solved");
    assert.equal((await call("catchphrase_credit_points", [first, 18])).outcome, "credited");
    await setClock(T0 + 25_000 + 8_000);
    const next = await call("catchphrase_drive", ["v1", P1, SHUFFLE]);
    const second = next.puzzles[1].id;
    await setClock(T0 + 33_000 + 5_000);
    assert.equal((await call("catchphrase_submit_guess", [second, P3, "v1", "WRONGWRONG"])).outcome, "wrong");

    // The test that fails before the rename: the new names don't exist yet.
    await assert.rejects(call("snatchphrase_peek", ["v1", null]), /does not exist/);
    await assert.rejects(call("snatchphrase_submit_guess", [second, P1, "v1", "WRONGWRONG"]), /does not exist/);

    const COUNTS = ["bank", "matches", "puzzles", "puzzle_secrets", "attempts"];
    const counts = async (prefix) => {
      const out = {};
      for (const table of COUNTS) out[table] = (await one(`select count(*)::int n from ${prefix}_${table}`)).n;
      return out;
    };
    const before = await counts("catchphrase");
    assert.deepEqual(before, { bank: 12, matches: 1, puzzles: 2, puzzle_secrets: 2, attempts: 2 });
    const beforePeek = { tv: await call("catchphrase_peek", ["v1", null]), p3: await call("catchphrase_peek", ["v1", P3]) };
    const beforePoints = (await one(`select points from users where id = $1`, [P2])).points;

    // ── The rename ─────────────────────────────────────────────────────────────────────────────────────────────────
    await db.exec(read(RENAME_MIGRATION).replaceAll("now()", "public.test_now()"));

    assert.deepEqual(await counts("snatchphrase"), before, "every row carried over");
    assert.equal((await one(`select points from users where id = $1`, [P2])).points, beforePoints);
    for (const [label, user] of [["tv", null], ["p3", P3]]) {
      assert.deepEqual(await call("snatchphrase_peek", ["v1", user]), beforePeek[label], `${label}: the new peek sees the same room`);
      assert.deepEqual(await call("catchphrase_peek", ["v1", user]), beforePeek[label], `${label}: the old peek still works`);
    }

    // The old names answer as the new ones do: an outsider's drive is a peek; a strike is remembered under both names.
    assert.deepEqual(await call("catchphrase_drive", ["v1", P4, SHUFFLE]), await call("snatchphrase_drive", ["v1", P4, SHUFFLE]));
    assert.deepEqual(await call("catchphrase_submit_guess", [second, P3, "v1", "WRONGWRONG"]), { outcome: "wrong", repeat: true });
    assert.deepEqual(await call("snatchphrase_submit_guess", [second, P3, "v1", "WRONGWRONG"]), { outcome: "wrong", repeat: true });
    assert.deepEqual(await call("catchphrase_credit_points", [first, 18]), { outcome: "already_credited", points: 18 });
    assert.deepEqual(await call("snatchphrase_credit_points", [first, 18]), { outcome: "already_credited", points: 18 });
    // A solve through the old name lands in the new tables, and is paid once whichever name asks.
    const answer2 = await ANSWER_OF(second, "snatchphrase_puzzle_secrets");
    assert.equal((await call("catchphrase_submit_guess", [second, P1, "v1", answer2])).outcome, "solved");
    assert.equal((await one(`select winner_user_id from snatchphrase_puzzles where id = $1`, [second])).winner_user_id, P1);
    assert.equal((await call("catchphrase_credit_points", [second, 12])).outcome, "credited");
    assert.equal((await call("snatchphrase_credit_points", [second, 12])).outcome, "already_credited");
    // The driver moves the room on under either name, and both see the same state afterwards.
    await setClock(T0 + 38_000 + 8_000);
    const moved = await call("catchphrase_drive", ["v1", P1, SHUFFLE]);
    assert.deepEqual(moved.events.map((e) => e.type), ["puzzle_started"]);
    assert.deepEqual(await call("catchphrase_peek", ["v1", null]), await call("snatchphrase_peek", ["v1", null]));
    // The race test lines callers up on this key, so it must be the one the driver takes.
    assert.match((await one(`select prosrc from pg_proc where proname = 'snatchphrase_drive'`)).prosrc, /'snatchphrase:' \|\| p_venue_id/);

    // ── Views: the leaderboard read and the sync script's upsert ─────────────────────────────────────────────────
    assert.deepEqual(
      await as("service_role", `select id, winner_user_id, points_awarded from catchphrase_puzzles where status = 'solved' order by puzzle_index`),
      await as("service_role", `select id, winner_user_id, points_awarded from snatchphrase_puzzles where status = 'solved' order by puzzle_index`)
    );
    // PostgREST's upsert (on_conflict=slug): one row changed, one row new with the table's own defaults.
    await as(
      "service_role",
      `insert into catchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, layout, status)
       values ('bank-0', 'Renamed', 'BANKPHRASA', 'BANKPHRASA', 10, 1, $1, 'retired'),
              ('bank-new', 'Phrase', 'NEWPHRASEX', 'NEWPHRASEX', 10, 1, $1, 'active')
       on conflict (slug) do update set category = excluded.category, status = excluded.status`,
      [JSON.stringify(oneWordLayout(10))]
    );
    assert.deepEqual(await one(`select category, status from snatchphrase_bank where slug = 'bank-0'`), { category: "Renamed", status: "retired" });
    const added = await one(`select id, source, created_at from snatchphrase_bank where slug = 'bank-new'`);
    assert.ok(added.id && added.source === "writer-repo" && added.created_at, "defaults come from the table");
    // The table's rules hold through the view, under their new names (the layout rule now calls the new helper).
    await assert.rejects(
      as("service_role", `insert into catchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, layout)
        values ('bad-layout', 'Phrase', 'BADLAYOUTS', 'BADLAYOUTS', 10, 1, $1)`, [JSON.stringify(oneWordLayout(9))]),
      /snatchphrase_bank_layout_valid/
    );
    await assert.rejects(
      db.query(`update snatchphrase_puzzle_secrets set reveal_order = '{0,1}' where puzzle_id = $1`, [first]),
      /snatchphrase_puzzle_secrets_order_valid/
    );

    // ── Grants: nothing opened to the browser roles; the server reaches everything ───────────────────────────────
    const objects = [...COUNTS.map((table) => `snatchphrase_${table}`), "catchphrase_puzzles", "catchphrase_bank"];
    for (const object of objects) {
      for (const role of ["anon", "authenticated"]) {
        for (const verb of ["select", "insert", "update", "delete"]) {
          assert.equal((await one(`select has_table_privilege($1, $2, $3) ok`, [role, `public.${object}`, verb])).ok, false, `${role} ${verb} ${object}`);
        }
      }
      assert.equal((await one(`select has_table_privilege('service_role', $1, 'select') ok`, [`public.${object}`])).ok, true, object);
    }
    for (const table of COUNTS) {
      const rls = await one(`select relrowsecurity, relforcerowsecurity from pg_class where oid = $1::regclass`, [`public.snatchphrase_${table}`]);
      assert.deepEqual(rls, { relrowsecurity: true, relforcerowsecurity: true }, `RLS forced on snatchphrase_${table}`);
    }
    for (const view of ["catchphrase_puzzles", "catchphrase_bank"]) {
      const { reloptions } = await one(`select reloptions from pg_class where oid = $1::regclass`, [`public.${view}`]);
      assert.deepEqual(reloptions, ["security_invoker=true"], `${view} reads as its caller`);
    }
    const FUNCTIONS = {
      snatchphrase_is_reveal_order: ["(integer[], integer)", false],
      snatchphrase_layout_letters: ["(jsonb)", false],
      snatchphrase_epoch_ms: ["(timestamptz)", false],
      snatchphrase_pick_bank: ["(text, timestamptz)", false],
      snatchphrase_snapshot_at: ["(text, uuid, timestamptz)", false],
      snatchphrase_peek: ["(text, uuid)", true],
      snatchphrase_drive: ["(text, uuid, integer[])", true],
      snatchphrase_submit_guess: ["(uuid, uuid, text, text)", true],
      snatchphrase_credit_points: ["(uuid, integer)", true],
      catchphrase_peek: ["(text, uuid)", false],
      catchphrase_drive: ["(text, uuid, integer[])", false],
      catchphrase_submit_guess: ["(uuid, uuid, text, text)", false],
      catchphrase_credit_points: ["(uuid, integer)", false],
    };
    for (const [fn, [args, definer]] of Object.entries(FUNCTIONS)) {
      const signature = `public.${fn}${args}`;
      for (const role of ["anon", "authenticated"]) {
        assert.equal((await one(`select has_function_privilege($1, $2, 'execute') ok`, [role, signature])).ok, false, `${role} executes ${fn}`);
      }
      assert.equal((await one(`select has_function_privilege('service_role', $1, 'execute') ok`, [signature])).ok, true, fn);
      const proc = await one(`select prosecdef, proconfig from pg_proc where oid = $1::regprocedure`, [signature]);
      assert.equal(proc.prosecdef, definer, `${fn} SECURITY ${definer ? "DEFINER" : "INVOKER"}`);
      assert.deepEqual(proc.proconfig, ["search_path=public"], `${fn} pins search_path`);
    }
    await assert.rejects(as("anon", `select public.catchphrase_peek('v1', null)`), /permission denied/);
    await assert.rejects(as("authenticated", `select * from public.catchphrase_puzzles`), /permission denied/);

    // ── Nothing else under the old name; stored ids moved; both ids accepted until C1 ────────────────────────────
    const left = await rows(
      `select relname::text n from pg_class where relname like 'catchphrase%'
       union all select proname::text from pg_proc where proname like 'catchphrase%'
       union all select conname::text from pg_constraint where conname like 'catchphrase%' order by 1`
    );
    assert.deepEqual(left.map((r) => r.n), [
      "catchphrase_bank",
      "catchphrase_credit_points",
      "catchphrase_drive",
      "catchphrase_peek",
      "catchphrase_puzzles",
      "catchphrase_submit_guess",
    ]);
    assert.deepEqual(await rows(`select game_type, count(*)::int n from game_sessions group by 1 order by 1`), [
      { game_type: "pickem", n: 1 },
      { game_type: "snatchphrase", n: 2 },
    ]);
    assert.deepEqual(await rows(`select game_types, reward_definition_id from challenge_campaigns order by reward_definition_id`), [
      { game_types: ["pickem"], reward_definition_id: "pickem_challenge" },
      { game_types: ["snatchphrase", "pickem"], reward_definition_id: "snatchphrase_challenge" },
    ]);
    await db.query(`insert into game_sessions (game_type) values ('catchphrase'), ('snatchphrase')`);
    await db.query(`insert into challenge_campaigns (game_types) values ('{catchphrase}'), ('{snatchphrase,crowd-sourced}')`);
    await assert.rejects(db.query(`insert into game_sessions (game_type) values ('snatch-phrase')`), /game_sessions_type_valid/);
    await assert.rejects(db.query(`insert into challenge_campaigns (game_types) values ('{snatch-phrase}')`), /challenge_campaigns_game_types_valid/);

    console.log("snatchphrase rename SQL: all checks passed");
  } finally {
    await db.close();
  }
}

if (require.main === module) {
  (async () => {
    await run("catchphrase");
    await run("snatchphrase");
    await runRename();
  })().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
