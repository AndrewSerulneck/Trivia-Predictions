#!/usr/bin/env node
// Isolated PostgreSQL check for the survey page's migration (docs/crowd-sourced-plan.md S1). No network, no application
// imports, never touches Supabase. Runs on PGlite (devDependency):
//   npm run test:crowd-survey-sql
// tests/api.ask.test.ts reuses `setup` and `call` to run the real routes on the real SQL.
//
// PGlite is one connection, so two calls can't truly overlap here. What is proven: two answers to one question each
// count once, a repeat changes nothing, and the respondent row lock is taken before anything is counted.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SURVEY = "supabase/migrations/20261205160000_crowd_survey.sql";
const ADMIN = "supabase/migrations/20261205180000_crowd_survey_admin.sql";
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

// `test_clock` is a clock a test can move: the migration is applied with clock_timestamp() pointing at it.
const SCHEMA = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create table test_clock(ahead interval not null);
  insert into test_clock values ('0');
  create function test_now() returns timestamptz language sql volatile as 'select clock_timestamp() + ahead from public.test_clock';
`;

const setup = async (db) => {
  await db.exec(SCHEMA);
  for (const file of [SURVEY, ADMIN]) await db.exec(read(file).replaceAll("clock_timestamp()", "public.test_now()"));
};

/** What supabase-js `.rpc` sends and gets back, for a function returning one value. */
const call = async (db, name, args = {}) => {
  const keys = Object.keys(args);
  const { rows } = await db.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, Object.values(args));
  return rows[0].r;
};

const advanceClock = (db, ms) => db.query(`update test_clock set ahead = ahead + make_interval(secs => $1 / 1000.0)`, [ms]);

module.exports = { setup, call, advanceClock };

const hash = (n) => String(n).padStart(64, "0");
const LIMITS = { p_min_gap_ms: 1500, p_minute_max: 30, p_day_max: 200 };

async function run() {
  const { PGlite } = require(process.env.CROWD_SOURCED_PGLITE_MODULE || "@electric-sql/pglite");
  const db = new PGlite();
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  const one = async (sql, params = []) => (await rows(sql, params))[0];
  const start = (n, codes, ref = null, source = null) =>
    call(db, "crowd_survey_start", { p_respondent_hash: hash(n), p_codes: codes, p_source: source, p_ref_code: ref });
  const answer = (n, question, text, more = {}) =>
    call(db, "crowd_survey_answer", {
      p_respondent_hash: hash(n), p_question_id: question, p_answer: text ?? null,
      p_normalized: text ? text.toLowerCase() : null, p_flagged: more.flagged ?? false, p_skipped: text === null, ...LIMITS, ...more.limits,
    });
  const people = async (question) => (await one(`select people from crowd_survey_progress where question_id = $1`, [question]))?.people ?? 0;
  const gap = () => advanceClock(db, 2000);

  try {
    await setup(db);

    // ── Locked down: RLS forced, nothing for the browser, functions for the server only ──────────────────────
    for (const table of ["crowd_survey_respondents", "crowd_survey_answers", "crowd_survey_progress"]) {
      const t = await one(`select relrowsecurity, relforcerowsecurity from pg_class where relname = $1`, [table]);
      assert.deepEqual(t, { relrowsecurity: true, relforcerowsecurity: true }, table);
      for (const role of ["anon", "authenticated"]) {
        const { has } = await one(`select has_table_privilege($1, $2, 'select,insert,update,delete') as has`, [role, `public.${table}`]);
        assert.equal(has, false, `${role} on ${table}`);
      }
      const { has } = await one(`select has_table_privilege('service_role', $1, 'select,insert,update,delete') as has`, [`public.${table}`]);
      assert.equal(has, true, `service_role on ${table}`);
    }
    const functions = [
      "crowd_survey_start(text,text[],text,text)", "crowd_survey_answer(text,text,text,text,boolean,boolean,integer,integer,integer)",
      "crowd_survey_counts()", "crowd_survey_overview(integer,integer)", "crowd_survey_grouped(text[])",
      "crowd_survey_question_answers(text,integer,integer)", "crowd_survey_set_status(text,text,text,boolean)",
    ];
    for (const fn of functions) {
      for (const role of ["anon", "authenticated", "public"]) {
        if (role === "public") {
          const { acl } = await one(`select proacl::text as acl from pg_proc where oid = $1::regprocedure`, [`public.${fn}`]);
          assert.ok(!/(^|[{,])=X/.test(acl), `PUBLIC can run ${fn}: ${acl}`);
        } else {
          const { has } = await one(`select has_function_privilege($1, $2, 'execute') as has`, [role, `public.${fn}`]);
          assert.equal(has, false, `${role} runs ${fn}`);
        }
      }
      const { has } = await one(`select has_function_privilege('service_role', $1, 'execute') as has`, [`public.${fn}`]);
      assert.equal(has, true, `service_role runs ${fn}`);
    }

    // ── Start: made once, generation from a known code, a bad code ignored, a taken code skipped ─────────────
    assert.deepEqual(await start(1, []), { ok: false, code: "unknown" }, "next with no person makes nobody");
    const first = await start(1, ["AAAAAA", "BBBBBB"], null, "reddit-samplesize");
    assert.deepEqual(first, { ok: true, code: "AAAAAA", created: true, done: [], answered: 0 });
    assert.deepEqual(await start(1, ["CCCCCC"]), { ok: true, code: "AAAAAA", created: false, done: [], answered: 0 }, "the same person again");
    assert.deepEqual(await start(1, []), { ok: true, code: "AAAAAA", created: false, done: [], answered: 0 });
    const second = await start(2, ["AAAAAA", "BBBBBB"], "AAAAAA");
    assert.equal(second.code, "BBBBBB", "a taken code is skipped");
    assert.deepEqual(await one(`select ref_code, generation, source from crowd_survey_respondents where respondent_hash = $1`, [hash(2)]),
      { ref_code: "AAAAAA", generation: 1, source: null });
    await start(3, ["CCCCCC"], "BBBBBB");
    assert.equal((await one(`select generation from crowd_survey_respondents where respondent_hash = $1`, [hash(3)])).generation, 2);
    await start(4, ["DDDDDD"], "ZZZZZZ");
    assert.deepEqual(await one(`select ref_code, generation from crowd_survey_respondents where respondent_hash = $1`, [hash(4)]),
      { ref_code: null, generation: 0 }, "an unknown code is dropped");
    assert.deepEqual(await start(5, ["AAAAAA", "BBBBBB"]), { ok: false, code: "code_taken" });
    await assert.rejects(start(6, ["bad"]), /check/, "a code must be six letters from the alphabet");
    await assert.rejects(start(6, ["EEEEEE"], null, "Has Spaces"), /check/, "a source must be plain");

    // ── Answers: counts for the match line, one per person, a repeat changes nothing ────────────────────────
    await gap();
    assert.deepEqual(await answer(1, "cs-201", "Beer"), { status: "saved", same: 1, total: 1 });
    assert.deepEqual(await answer(2, "cs-201", "Beer"), { status: "saved", same: 2, total: 2 });
    assert.deepEqual(await answer(3, "cs-201", "Wine"), { status: "saved", same: 1, total: 3 });
    assert.equal(await people("cs-201"), 3);
    await gap();
    assert.deepEqual(await answer(3, "cs-201", "Beer"), { status: "repeat", same: 1, total: 3 }, "a repeat answers for the first answer");
    assert.equal(await people("cs-201"), 3, "a repeat counts once");
    assert.equal((await one(`select answer from crowd_survey_answers where respondent_hash = $1 and question_id = 'cs-201'`, [hash(3)])).answer, "Wine");

    // A skip: saved so it isn't asked again, never counted, no counts back.
    assert.deepEqual(await answer(4, "cs-201", null), { status: "saved", skipped: true });
    assert.equal(await people("cs-201"), 3);
    assert.deepEqual(await answer(4, "cs-201", "Beer"), { status: "repeat", skipped: true });
    assert.deepEqual(await answer(1, "cs-202", null), { status: "saved", skipped: true }, "a skip needs no gap");

    // Flagged text is saved and counted like any other (the route never sends it back).
    await gap();
    assert.deepEqual(await answer(1, "cs-203", "Rude", { flagged: true }), { status: "saved", same: 1, total: 1 });
    assert.equal((await one(`select flagged from crowd_survey_answers where respondent_hash = $1 and question_id = 'cs-203'`, [hash(1)])).flagged, true);

    // ── Too fast, limits, unknown person ────────────────────────────────────────────────────────────────────
    assert.deepEqual(await answer(1, "cs-204", "Tacos"), { status: "too_fast" }, "1.5 s since the last answer");
    assert.equal(await people("cs-204"), 0);
    await gap();
    assert.deepEqual(await answer(1, "cs-204", "Tacos", { limits: { p_minute_max: 3 } }), { status: "limited" }, "a minute's worth");
    assert.deepEqual(await answer(1, "cs-204", "Tacos", { limits: { p_day_max: 3 } }), { status: "limited" }, "a day's worth");
    assert.deepEqual(await answer(1, "cs-204", "Tacos"), { status: "saved", same: 1, total: 1 });
    assert.deepEqual(await answer(99, "cs-204", "Tacos"), { status: "unknown" });
    await assert.rejects(answer(2, "cs-205", "x".repeat(61)), /crowd_survey_answers_shape/, "61 characters");
    await assert.rejects(answer(2, "cs-205", " Beer"), /crowd_survey_answers_shape/, "untrimmed");
    await assert.rejects(answer(2, "bad", "Beer"), /check/, "a question id the sheet couldn't have");

    // ── A dropped person: saved, never toward people ─────────────────────────────────────────────────────────
    await db.query(`update crowd_survey_respondents set status = 'dropped' where respondent_hash = $1`, [hash(2)]);
    await gap();
    assert.deepEqual(await answer(2, "cs-204", "Tacos"), { status: "saved", same: 2, total: 2 });
    assert.equal(await people("cs-204"), 1);

    // ── Two at once: PGlite runs them one after the other; each counts once ─────────────────────────────────
    await start(7, ["GGGGGG"]);
    await start(8, ["HHHHHH"]);
    await gap();
    const both = await Promise.all([answer(7, "cs-206", "Pizza"), answer(8, "cs-206", "pizza")]);
    assert.deepEqual(both.map((b) => b.total).sort(), [1, 2]);
    assert.equal(await people("cs-206"), 2);
    const twice = await Promise.all([answer(7, "cs-207", null), answer(7, "cs-207", null)]);
    assert.deepEqual(twice.map((t) => t.status).sort(), ["repeat", "saved"]);

    // ── What start returns for a person with answers, and the picker's one read ─────────────────────────────
    assert.deepEqual(await start(1, []), { ok: true, code: "AAAAAA", created: false, done: ["cs-201", "cs-202", "cs-203", "cs-204"], answered: 3 });
    assert.deepEqual(await call(db, "crowd_survey_counts"), { "cs-201": 3, "cs-203": 1, "cs-204": 1, "cs-206": 2 });

    // ── Nothing that could name a person ─────────────────────────────────────────────────────────────────────
    const columns = (await rows(`select column_name from information_schema.columns where table_name like 'crowd_survey_%'`)).map((c) => c.column_name);
    assert.deepEqual(columns.filter((c) => /(^|_)(ip|email|name|user|account|auth|phone|address|agent|device|location)(_|$)/i.test(c)), []);

    await adminChecks(db, { rows, one, start, answer, gap, hash });

    console.log("crowd survey SQL: all checks passed");
  } finally {
    await db.close();
  }
}

/** S4's functions, from an empty survey. */
async function adminChecks(db, { rows, start, answer, gap, hash }) {
  await db.exec("truncate crowd_survey_answers, crowd_survey_progress, crowd_survey_respondents");
  const overview = () => call(db, "crowd_survey_overview", { p_chains: 10, p_sources: 100 });
  const grouped = (ids) => call(db, "crowd_survey_grouped", { p_question_ids: ids });
  const counts = () => call(db, "crowd_survey_counts");
  const set = (status, { code = null, source = null, bySource = false }) =>
    call(db, "crowd_survey_set_status", { p_status: status, p_code: code, p_source: source, p_by_source: bySource });

  assert.deepEqual(await overview(), { ok: 0, dropped: 0, firstAt: null, recent: 0, sources: [], generations: [], chains: [] });

  // A → B → C is one chain; D → E another, shorter; F alone. Sources: two from reddit, one bar, three none.
  await start(1, ["AAAAAA"], null, "reddit");
  await start(2, ["BBBBBB"], "AAAAAA");
  await start(3, ["CCCCCC"], "BBBBBB");
  await start(4, ["DDDDDD"], null, "bar");
  await start(5, ["EEEEEE"], "DDDDDD", "reddit");
  await start(6, ["FFFFFF"]);
  await gap();
  for (const [n, text] of [[1, "Beer"], [2, "beer"], [3, "Beer"], [4, "Wine"], [5, "Beer"]]) await answer(n, "cs-201", text);
  await answer(6, "cs-201", "Rude", { flagged: true });
  await gap();
  await answer(1, "cs-202", "Keys");
  await answer(2, "cs-202", null);

  const first = await overview();
  assert.equal(first.ok, 6);
  assert.equal(first.recent, 7, "answers, not skips");
  assert.deepEqual(first.generations, [{ generation: 0, people: 3 }, { generation: 1, people: 2 }, { generation: 2, people: 1 }]);
  assert.deepEqual(first.chains, [
    { code: "AAAAAA", source: "reddit", people: 2, depth: 2 },
    { code: "DDDDDD", source: "bar", people: 1, depth: 1 },
  ]);
  assert.deepEqual(first.sources, [
    { source: null, ok: 3, dropped: 0 }, { source: "reddit", ok: 2, dropped: 0 }, { source: "bar", ok: 1, dropped: 0 },
  ]);

  // Grouped: exact spellings counted, flagged text only as a number, skips nowhere.
  assert.deepEqual(await grouped(["cs-201", "cs-202", "cs-999"]), {
    "cs-201": { flagged: 1, answers: [["Beer", 3], ["Wine", 1], ["beer", 1]] },
    "cs-202": { flagged: 0, answers: [["Keys", 1]] },
  });
  assert.deepEqual(await grouped([]), {});
  await assert.rejects(grouped(Array.from({ length: 101 }, (_, i) => `cs-${200 + i}`)), /at most 100/);

  // Pages, newest first, no hash.
  const page = await call(db, "crowd_survey_question_answers", { p_question_id: "cs-201", p_offset: 0, p_limit: 4 });
  const rest = await call(db, "crowd_survey_question_answers", { p_question_id: "cs-201", p_offset: 4, p_limit: 4 });
  assert.equal(page.total, 6);
  assert.deepEqual([page.rows.length, rest.rows.length], [4, 2]);
  assert.equal(new Set([...page.rows, ...rest.rows].map((r) => r.code)).size, 6);
  assert.deepEqual(Object.keys(page.rows[0]).sort(), ["answer", "at", "code", "flagged", "source", "status"]);
  assert.ok(!JSON.stringify([page, rest, first]).includes(hash(1)), "no hash leaves the database");

  // Drop one person: nothing deleted, `people` down by exactly theirs; a second time changes nothing; restore puts it back.
  assert.deepEqual(await counts(), { "cs-201": 6, "cs-202": 1 });
  assert.deepEqual(await set("dropped", { code: "AAAAAA" }), { matched: true, changed: 1 });
  assert.deepEqual(await counts(), { "cs-201": 5, "cs-202": 0 });
  assert.deepEqual(await set("dropped", { code: "AAAAAA" }), { matched: true, changed: 0 });
  assert.deepEqual(await counts(), { "cs-201": 5, "cs-202": 0 });
  assert.deepEqual((await grouped(["cs-202"])), {}, "a dropped person is left out");
  assert.equal((await rows("select * from crowd_survey_answers")).length, 8, "nothing is deleted");
  const without = await overview();
  assert.deepEqual([without.ok, without.dropped, without.recent], [5, 1, 5]);
  assert.deepEqual(without.chains[0], { code: "AAAAAA", source: "reddit", people: 2, depth: 2 }, "their friends still count");
  // Someone new can't be counted into a question while dropped.
  await gap();
  await answer(1, "cs-203", "Socks");
  assert.equal((await counts())["cs-203"], undefined);
  assert.deepEqual(await set("ok", { code: "AAAAAA" }), { matched: true, changed: 1 });
  assert.deepEqual(await counts(), { "cs-201": 6, "cs-202": 1, "cs-203": 1 });

  // A whole link tag, and "no tag"; one already dropped isn't counted off twice.
  await set("dropped", { code: "EEEEEE" });
  assert.deepEqual(await set("dropped", { source: "reddit", bySource: true }), { matched: true, changed: 1 });
  assert.deepEqual(await counts(), { "cs-201": 4, "cs-202": 0, "cs-203": 0 });
  assert.deepEqual(await set("ok", { source: "reddit", bySource: true }), { matched: true, changed: 2 });
  assert.deepEqual(await set("dropped", { source: null, bySource: true }), { matched: true, changed: 3 });
  assert.equal((await counts())["cs-201"], 3);
  assert.deepEqual(await set("dropped", { code: "ZZZZZZ" }), { matched: false, changed: 0 });
  assert.deepEqual(await set("dropped", {}), { matched: false, changed: 0 }, "no code and no source drops nobody");
  await assert.rejects(set("deleted", { code: "AAAAAA" }), /bad status/);
}

if (require.main === module) {
  run().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
