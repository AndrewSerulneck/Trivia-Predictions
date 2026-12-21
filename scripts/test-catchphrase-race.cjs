#!/usr/bin/env node
// The Catchphrase races, on a real PostgreSQL with many connections (docs/catchphrase-plan.md Phase 6). PGlite is one
// connection, so only this can show two requests meeting inside the database.
//
// It starts its own THROWAWAY server (initdb in a temporary folder, 127.0.0.1 only, deleted afterwards) and takes no
// connection string, so it can't touch Supabase. It needs a local PostgreSQL's programs and the `pg` client, neither of
// which this repo installs:
//
//   brew install postgresql@17 && npm install --prefix /tmp/catchphrase-pg pg
//   CATCHPHRASE_PG_BIN="$(brew --prefix postgresql@17)/bin" CATCHPHRASE_PG_MODULE=/tmp/catchphrase-pg/node_modules/pg \
//     npm run test:catchphrase-race
//
// Exit 0: every race came out right. 1: a race failed. 2: not run (something is missing) — never read 2 as a pass.
//
// Where it can, a race is lined up first: another connection holds the lock the callers need, we wait until all of them
// are queued on it, then let go. So "25 at once" is a fact, not luck.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { SCHEMA, MIGRATION, ENGINE_MIGRATION, RENAME_MIGRATION, oneWordLayout } = require("./test-catchphrase-sql.cjs");

const PLAYERS = 25;
const ROUNDS = 20;
const ANSWER = "TESTPHRASE";
const ORDER = [3, 0, 9, 1, 8, 2, 7, 4, 6, 5];
const SHUFFLE = Array.from({ length: 20 }, (_, i) => i);
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const tally = (replies) => replies.reduce((counts, r) => ({ ...counts, [r.outcome]: (counts[r.outcome] ?? 0) + 1 }), {});

/**
 * Every race. `connect()` gives a client with query() and end(). `gate: false` skips lining callers up, for a database
 * with a single connection (used to check this script's own SQL; it proves nothing about racing).
 * `migrate` may rewrite the migrations' text, to check that a broken one is caught.
 * `name`: "catchphrase" races the 2026-12-07 migrations; "snatchphrase" adds the rename
 * (docs/snatchphrase-rename-plan.md Phase 1) and races the new names, every catchphrase in this script's SQL read as
 * snatchphrase (the driver's advisory key included).
 */
async function runRaces({ connect, gate = true, migrate = (sql) => sql, log = console.log, name = "catchphrase" }) {
  const t = (text) => text.replaceAll("catchphrase", name);
  const admin = await connect();
  const clients = [];
  const q = async (sql, params = []) => (await admin.query(t(sql), params)).rows;
  const call = async (client, fn, args) =>
    (await client.query(`select public.${t(fn)}(${args.map((_, i) => `$${i + 1}`).join(", ")}) as r`, args)).rows[0].r;

  /** Runs `calls` together, all queued behind `lockSql` (taken by another connection) before any may proceed. */
  const together = async (lockSql, params, calls) => {
    if (!gate) return Promise.all(calls.map((run) => run()));
    const holder = await connect();
    try {
      await holder.query("begin");
      await holder.query(t(lockSql), params);
      const running = calls.map((run) => run());
      const settled = Promise.allSettled(running);
      for (let waited = 0; ; waited += 20) {
        const [{ n }] = await q(
          `select count(*)::int n from pg_stat_activity where wait_event_type = 'Lock' and datname = current_database()`
        );
        if (n >= calls.length) break;
        assert.ok(waited < 10_000, `only ${n} of ${calls.length} calls reached the lock`);
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      await holder.query("commit");
      await settled;
      return await Promise.all(running);
    } finally {
      await holder.end();
    }
  };
  const rowLock = "select 1 from catchphrase_puzzles where id = $1 for update";

  let puzzleSeq = 0;
  /** An open puzzle at `venue`, 25 s in: 2 of 10 letters out. */
  const newPuzzle = async (venue) => {
    puzzleSeq += 1;
    const matchId = id(10_000 + puzzleSeq);
    const puzzleId = id(20_000 + puzzleSeq);
    await q(`update catchphrase_matches set status = 'complete', completed_at = now() where venue_id = $1 and status = 'active'`, [venue]);
    await q(`insert into catchphrase_matches (id, venue_id) values ($1, $2)`, [matchId, venue]);
    await q(
      `insert into catchphrase_puzzles (id, match_id, venue_id, puzzle_index, category, layout, letter_count, started_at, ends_at)
       values ($1, $2, $3, 1, 'Phrase', '[]'::jsonb, 10, now() - interval '25 seconds', now() + interval '75 seconds')`,
      [puzzleId, matchId, venue]
    );
    await q(`insert into catchphrase_puzzle_secrets (puzzle_id, phrase, answer_normalized, reveal_order) values ($1, $2, $2, $3)`, [
      puzzleId,
      ANSWER,
      ORDER,
    ]);
    return puzzleId;
  };

  try {
    await admin.query(SCHEMA);
    const files = name === "catchphrase" ? [MIGRATION, ENGINE_MIGRATION] : [MIGRATION, ENGINE_MIGRATION, RENAME_MIGRATION];
    for (const file of files) await admin.query(migrate(read(file)));
    await q(`insert into venues values ('v1'), ('v-drive')`);
    const players = Array.from({ length: PLAYERS }, (_, i) => id(i + 1));
    for (const [i, player] of players.entries()) await q(`insert into users (id, venue_id, username) values ($1, 'v1', $2)`, [player, `player${i}`]);
    // Only a player of the venue drives its room (CR1.1 F3); one player's many phones is the worst case for the lock.
    const DRIVER = id(900);
    await q(`insert into users (id, venue_id, username) values ($1, 'v-drive', 'driver')`, [DRIVER]);
    for (let n = 0; n < 12; n += 1) {
      const answer = `BANKPHRAS${String.fromCharCode(65 + n)}`;
      await q(
        `insert into catchphrase_bank (slug, category, phrase, answer_normalized, letter_count, word_count, layout)
         values ($1, 'Phrase', $2, $2, 10, 1, $3)`,
        [`bank-${n}`, answer, JSON.stringify(oneWordLayout(10))]
      );
    }
    for (let i = 0; i < PLAYERS; i += 1) clients.push(await connect());

    const everyoneGuesses = (puzzleId, text = ANSWER) =>
      players.map((player, i) => () => call(clients[i], "catchphrase_submit_guess", [puzzleId, player, "v1", text]));

    /** One winner, everyone else told who it was, one solve on the row and one attempt. */
    const oneWinner = async (puzzleId, replies) => {
      assert.deepEqual(tally(replies), { solved: 1, already_solved: PLAYERS - 1 }, "exactly one winner");
      const winner = players[replies.findIndex((r) => r.outcome === "solved")];
      assert.ok(replies.every((r) => r.outcome === "solved" || r.winner_user_id === winner), "the others hear who won");
      const [row] = await q(`select status, winner_user_id from catchphrase_puzzles where id = $1`, [puzzleId]);
      assert.deepEqual(row, { status: "solved", winner_user_id: winner });
      const [{ n }] = await q(`select count(*)::int n from catchphrase_attempts where puzzle_id = $1`, [puzzleId]);
      assert.equal(n, 1);
      return winner;
    };

    // 1. Every player has the answer at the same moment.
    let puzzle = await newPuzzle("v1");
    const winner = await oneWinner(puzzle, await together(rowLock, [puzzle], everyoneGuesses(puzzle)));
    log(`solve: ${PLAYERS} right answers lined up on the puzzle → 1 solved, ${PLAYERS - 1} already_solved`);

    // 2. The winner's points, asked for by many at once.
    const credits = await together(
      rowLock,
      [puzzle],
      clients.map((client) => () => call(client, "catchphrase_credit_points", [puzzle, 18]))
    );
    assert.deepEqual(tally(credits), { credited: 1, already_credited: PLAYERS - 1 });
    assert.equal((await q(`select points from users where id = $1`, [winner]))[0].points, 18, "paid once");
    log(`credit: ${PLAYERS} at once → paid once`);

    // 3. The same again without lining up, many times over.
    for (let round = 0; round < ROUNDS; round += 1) {
      puzzle = await newPuzzle("v1");
      await oneWinner(puzzle, await Promise.all(everyoneGuesses(puzzle).map((run) => run())));
    }
    log(`solve: ${ROUNDS} free-for-all rounds → 1 winner each`);

    // 4. One player, many tabs: one strike, and only the first call is the "new" wrong answer.
    puzzle = await newPuzzle("v1");
    const tabs = await together(
      rowLock,
      [puzzle],
      clients.map((client) => () => call(client, "catchphrase_submit_guess", [puzzle, players[0], "v1", "WRONGWRONG"]))
    );
    assert.deepEqual(tally(tabs), { wrong: PLAYERS });
    assert.equal(tabs.filter((r) => !r.repeat).length, 1);
    assert.equal((await q(`select count(*)::int n from catchphrase_attempts where puzzle_id = $1`, [puzzle]))[0].n, 1);
    log(`strike: ${PLAYERS} tabs of one player → 1 attempt`);

    // 5. Many phones open an empty room at once: one match, one puzzle, one puzzle_started.
    const advisory = "select pg_advisory_xact_lock(hashtextextended('catchphrase:' || $1, 0))";
    const drive = () =>
      together(advisory, ["v-drive"], clients.map((client) => () => call(client, "catchphrase_drive", ["v-drive", DRIVER, SHUFFLE])));
    const events = (replies, type) => replies.flatMap((r) => r.events).filter((e) => e.type === type);
    const opened = await drive();
    assert.equal(events(opened, "match_started").length, 1);
    assert.equal(events(opened, "puzzle_started").length, 1);
    assert.equal((await q(`select count(*)::int n from catchphrase_puzzles where venue_id = 'v-drive'`))[0].n, 1);
    log(`drive: ${PLAYERS} at once on an empty room → 1 match, 1 puzzle_started`);

    // 6. A letter comes due and everyone kicks: one reveal to broadcast.
    await q(`update catchphrase_puzzles set started_at = started_at - interval '15 seconds', ends_at = ends_at - interval '15 seconds'
             where venue_id = 'v-drive'`);
    const kicked = await drive();
    assert.equal(events(kicked, "letters_revealed").length, 1);
    log(`drive: ${PLAYERS} kicks at a letter → 1 letters_revealed`);

    // 7. A winner deleting their account while their solve and points are in flight: no deadlock, no error.
    const deleter = await connect();
    try {
      for (let round = 0; round < ROUNDS; round += 1) {
        const player = id(30_000 + round);
        await q(`insert into users (id, venue_id, username) values ($1, 'v1', $2)`, [player, `leaver${round}`]);
        puzzle = await newPuzzle("v1");
        if (round % 2 === 1) await call(clients[0], "catchphrase_submit_guess", [puzzle, player, "v1", ANSWER]);
        await Promise.all([
          call(clients[0], "catchphrase_submit_guess", [puzzle, player, "v1", ANSWER]),
          deleter.query(`delete from users where id = $1`, [player]),
          call(clients[1], "catchphrase_credit_points", [puzzle, 18]),
        ]);
        const [row] = await q(`select winner_user_id from catchphrase_puzzles where id = $1`, [puzzle]);
        assert.equal(row.winner_user_id, null);
      }
    } finally {
      await deleter.end();
    }
    log(`delete: ${ROUNDS} rounds of deleting a winner mid-solve → no deadlock`);
  } finally {
    await Promise.all(clients.map((client) => client.end()));
    await admin.end();
  }
}

module.exports = { runRaces };

const notRun = (why) => {
  console.error(`catchphrase race: NOT RUN. ${why}\nSee the top of scripts/test-catchphrase-race.cjs.`);
  process.exit(2);
};

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

async function main() {
  const bin = process.env.CATCHPHRASE_PG_BIN || "";
  const tool = (name) => (bin ? path.join(bin, name) : name);
  let Client;
  try {
    ({ Client } = require(process.env.CATCHPHRASE_PG_MODULE || "pg"));
  } catch {
    notRun("The `pg` client isn't available (set CATCHPHRASE_PG_MODULE).");
  }
  try {
    execFileSync(tool("initdb"), ["--version"], { stdio: "ignore" });
  } catch {
    notRun("No local PostgreSQL programs (set CATCHPHRASE_PG_BIN).");
  }

  for (const name of ["catchphrase", "snatchphrase"]) await raceOnFreshServer(tool, Client, name);
}

/** One throwaway cluster per pass: the schema creates cluster-wide roles. */
async function raceOnFreshServer(tool, Client, name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "catchphrase-race-"));
  const data = path.join(dir, "data");
  let started = false;
  try {
    execFileSync(tool("initdb"), ["-D", data, "-U", "postgres", "--auth=trust", "--no-sync", "-E", "UTF8"], { stdio: "ignore" });
    const port = await freePort();
    const options = `-p ${port} -h 127.0.0.1 -k '' -c max_connections=60 -c fsync=off`;
    execFileSync(tool("pg_ctl"), ["-D", data, "-l", path.join(dir, "server.log"), "-o", options, "-w", "start"], { stdio: "ignore" });
    started = true;
    const connect = async () => {
      const client = new Client({ host: "127.0.0.1", port, user: "postgres", database: "postgres" });
      await client.connect();
      return client;
    };
    await runRaces({ connect, name });
    console.log(`${name} race: all checks passed`);
  } finally {
    if (started) execFileSync(tool("pg_ctl"), ["-D", data, "-m", "immediate", "stop"], { stdio: "ignore" });
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
