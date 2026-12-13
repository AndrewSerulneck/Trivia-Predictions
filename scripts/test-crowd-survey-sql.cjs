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
const WINDOW = "supabase/migrations/20261205200000_crowd_survey_window.sql";
const QUESTIONS = "supabase/migrations/20261211163736_crowd_survey_questions.sql";
const QUESTIONS_LIST = "supabase/migrations/20261211164943_crowd_survey_questions_list.sql";
const NO_COUNTS = "supabase/migrations/20261213200512_crowd_survey_answer_no_counts.sql";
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
  for (const file of [SURVEY, ADMIN, WINDOW, QUESTIONS, QUESTIONS_LIST, NO_COUNTS]) await db.exec(read(file).replaceAll("clock_timestamp()", "public.test_now()"));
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
  // Every reply is checked: no count of any kind leaves the function (D116).
  const answer = async (n, question, text, more = {}) => {
    const reply = await call(db, "crowd_survey_answer", {
      p_respondent_hash: hash(n), p_question_id: question, p_answer: text ?? null,
      p_normalized: text ? text.toLowerCase() : null, p_flagged: more.flagged ?? false, p_skipped: text === null, ...LIMITS, ...more.limits,
    });
    assert.deepEqual(Object.keys(reply).filter((k) => k === "same" || k === "total"), [], `a count in ${JSON.stringify(reply)}`);
    return reply;
  };
  const people = async (question) => (await one(`select people from crowd_survey_progress where question_id = $1`, [question]))?.people ?? 0;
  const gap = () => advanceClock(db, 2000);

  try {
    await setup(db);

    // ── Locked down: RLS forced, nothing for the browser, functions for the server only ──────────────────────
    const tables = ["crowd_survey_respondents", "crowd_survey_answers", "crowd_survey_progress", "crowd_survey_questions", "crowd_survey_questions_meta"];
    for (const table of tables) {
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
      "crowd_survey_set_status_window(text,timestamptz,timestamptz,text,boolean,boolean)", "crowd_survey_arrivals(integer)",
      "crowd_survey_question_invalid(text,text,text,integer)", "crowd_survey_questions_read(bigint)",
      "crowd_survey_question_add(text,text,text,integer,text)", "crowd_survey_question_edit(text,text,text,text,integer,boolean,text)",
      "crowd_survey_question_delete(text,integer)",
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

    // ── Answers: no counts back (D116), one per person, a repeat changes nothing ── ────────────────────────
    await gap();
    assert.deepEqual(await answer(1, "cs-208", "Beer"), { status: "saved" });
    assert.deepEqual(await answer(2, "cs-208", "Beer"), { status: "saved" });
    assert.deepEqual(await answer(3, "cs-208", "Wine"), { status: "saved" });
    assert.equal(await people("cs-208"), 3);
    await gap();
    assert.deepEqual(await answer(3, "cs-208", "Beer"), { status: "repeat" }, "a repeat says only that");
    assert.equal(await people("cs-208"), 3, "a repeat counts once");
    assert.equal((await one(`select answer from crowd_survey_answers where respondent_hash = $1 and question_id = 'cs-208'`, [hash(3)])).answer, "Wine");

    // A skip: saved so it isn't asked again, never counted, no counts back.
    assert.deepEqual(await answer(4, "cs-208", null), { status: "saved", skipped: true });
    assert.equal(await people("cs-208"), 3);
    assert.deepEqual(await answer(4, "cs-208", "Beer"), { status: "repeat", skipped: true });
    assert.deepEqual(await answer(1, "cs-202", null), { status: "saved", skipped: true }, "a skip needs no gap");

    // Flagged text is saved and counted like any other (the route never sends it back).
    await gap();
    assert.deepEqual(await answer(1, "cs-203", "Rude", { flagged: true }), { status: "saved" });
    assert.equal((await one(`select flagged from crowd_survey_answers where respondent_hash = $1 and question_id = 'cs-203'`, [hash(1)])).flagged, true);

    // ── Too fast, limits, unknown person ────────────────────────────────────────────────────────────────────
    assert.deepEqual(await answer(1, "cs-204", "Tacos"), { status: "too_fast" }, "1.5 s since the last answer");
    assert.equal(await people("cs-204"), 0);
    await gap();
    assert.deepEqual(await answer(1, "cs-204", "Tacos", { limits: { p_minute_max: 3 } }), { status: "limited" }, "a minute's worth");
    assert.deepEqual(await answer(1, "cs-204", "Tacos", { limits: { p_day_max: 3 } }), { status: "limited" }, "a day's worth");
    assert.deepEqual(await answer(1, "cs-204", "Tacos"), { status: "saved" });
    assert.deepEqual(await answer(99, "cs-204", "Tacos"), { status: "unknown" });
    await assert.rejects(answer(2, "cs-205", "x".repeat(61)), /crowd_survey_answers_shape/, "61 characters");
    await assert.rejects(answer(2, "cs-205", " Beer"), /crowd_survey_answers_shape/, "untrimmed");
    assert.deepEqual(await answer(2, "bad", "Beer"), { status: "unknown_question" }, "a question id the sheet couldn't have");

    // ── A dropped person: saved, never toward people ─────────────────────────────────────────────────────────
    await db.query(`update crowd_survey_respondents set status = 'dropped' where respondent_hash = $1`, [hash(2)]);
    await gap();
    assert.deepEqual(await answer(2, "cs-204", "Tacos"), { status: "saved" });
    assert.equal(await people("cs-204"), 1);

    // ── Two at once: PGlite runs them one after the other; each counts once ─────────────────────────────────
    await start(7, ["GGGGGG"]);
    await start(8, ["HHHHHH"]);
    await gap();
    const both = await Promise.all([answer(7, "cs-206", "Pizza"), answer(8, "cs-206", "pizza")]);
    assert.deepEqual(both.map((b) => b.status), ["saved", "saved"]);
    assert.equal((await one(`select count(*)::int as n from crowd_survey_answers where question_id = 'cs-206'`)).n, 2);
    assert.equal(await people("cs-206"), 2);
    const twice = await Promise.all([answer(7, "cs-207", null), answer(7, "cs-207", null)]);
    assert.deepEqual(twice.map((t) => t.status).sort(), ["repeat", "saved"]);

    // ── What start returns for a person with answers, and the picker's one read ─────────────────────────────
    assert.deepEqual(await start(1, []), { ok: true, code: "AAAAAA", created: false, done: ["cs-202", "cs-203", "cs-204", "cs-208"], answered: 3 });
    assert.deepEqual(await call(db, "crowd_survey_counts"), { "cs-208": 3, "cs-203": 1, "cs-204": 1, "cs-206": 2 });

    // ── Nothing that could name a person ─────────────────────────────────────────────────────────────────────
    const columns = (await rows(`select column_name from information_schema.columns where table_name like 'crowd_survey_%'`)).map((c) => c.column_name);
    assert.deepEqual(columns.filter((c) => /(^|_)(ip|email|name|user|account|auth|phone|address|agent|device|location)(_|$)/i.test(c)), []);

    await adminChecks(db, { rows, one, start, answer, gap, hash });
    await windowChecks(db, { rows, one, start, answer, gap });
    await questionChecks(db, { rows, one, start, answer, gap });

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
  for (const [n, text] of [[1, "Beer"], [2, "beer"], [3, "Beer"], [4, "Wine"], [5, "Beer"]]) await answer(n, "cs-208", text);
  await answer(6, "cs-208", "Rude", { flagged: true });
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
  assert.deepEqual(await grouped(["cs-208", "cs-202", "cs-999"]), {
    "cs-208": { flagged: 1, answers: [["Beer", 3], ["Wine", 1], ["beer", 1]] },
    "cs-202": { flagged: 0, answers: [["Keys", 1]] },
  });
  assert.deepEqual(await grouped([]), {});
  await assert.rejects(grouped(Array.from({ length: 101 }, (_, i) => `cs-${200 + i}`)), /at most 100/);

  // Pages, newest first, no hash.
  const page = await call(db, "crowd_survey_question_answers", { p_question_id: "cs-208", p_offset: 0, p_limit: 4 });
  const rest = await call(db, "crowd_survey_question_answers", { p_question_id: "cs-208", p_offset: 4, p_limit: 4 });
  assert.equal(page.total, 6);
  assert.deepEqual([page.rows.length, rest.rows.length], [4, 2]);
  assert.equal(new Set([...page.rows, ...rest.rows].map((r) => r.code)).size, 6);
  assert.deepEqual(Object.keys(page.rows[0]).sort(), ["answer", "at", "code", "flagged", "source", "status"]);
  assert.ok(!JSON.stringify([page, rest, first]).includes(hash(1)), "no hash leaves the database");

  // Drop one person: nothing deleted, `people` down by exactly theirs; a second time changes nothing; restore puts it back.
  assert.deepEqual(await counts(), { "cs-208": 6, "cs-202": 1 });
  assert.deepEqual(await set("dropped", { code: "AAAAAA" }), { matched: true, changed: 1 });
  assert.deepEqual(await counts(), { "cs-208": 5, "cs-202": 0 });
  assert.deepEqual(await set("dropped", { code: "AAAAAA" }), { matched: true, changed: 0 });
  assert.deepEqual(await counts(), { "cs-208": 5, "cs-202": 0 });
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
  assert.deepEqual(await counts(), { "cs-208": 6, "cs-202": 1, "cs-203": 1 });

  // A whole link tag, and "no tag"; one already dropped isn't counted off twice.
  await set("dropped", { code: "EEEEEE" });
  assert.deepEqual(await set("dropped", { source: "reddit", bySource: true }), { matched: true, changed: 1 });
  assert.deepEqual(await counts(), { "cs-208": 4, "cs-202": 0, "cs-203": 0 });
  assert.deepEqual(await set("ok", { source: "reddit", bySource: true }), { matched: true, changed: 2 });
  assert.deepEqual(await set("dropped", { source: null, bySource: true }), { matched: true, changed: 3 });
  assert.equal((await counts())["cs-208"], 3);
  assert.deepEqual(await set("dropped", { code: "ZZZZZZ" }), { matched: false, changed: 0 });
  assert.deepEqual(await set("dropped", {}), { matched: false, changed: 0 }, "no code and no source drops nobody");
  await assert.rejects(set("deleted", { code: "AAAAAA" }), /bad status/);
}

/**
 * CR3.2 (F29): a flood dropped in one go by when it arrived, and arrivals per hour to see when it began. Three bots arrive
 * untagged inside the window, like real people who came by a friend's link; two real untagged people arrive outside it.
 */
async function windowChecks(db, { rows, one, start, answer, gap }) {
  await db.exec("truncate crowd_survey_answers, crowd_survey_progress, crowd_survey_respondents");
  const counts = () => call(db, "crowd_survey_counts");
  const now = async () => (await one("select public.test_now() as t")).t;
  const arrivedAt = async (code) => (await one("select created_at from crowd_survey_respondents where code = $1", [code])).created_at;
  const statuses = async () =>
    Object.fromEntries((await rows("select code, status from crowd_survey_respondents order by code")).map((r) => [r.code, r.status]));
  const window = (status, from, to, { source = null, anySource = false, dryRun = false } = {}) =>
    call(db, "crowd_survey_set_status_window", {
      p_status: status, p_from: from, p_to: to, p_source: source, p_any_source: anySource, p_dry_run: dryRun,
    });
  const arrivals = (hours = 48) => call(db, "crowd_survey_arrivals", { p_hours: hours });
  const hour = 3_600_000;
  // Ten past a whole hour, so the hour buckets below can't split on the wall clock.
  await db.query("update test_clock set ahead = date_trunc('hour', clock_timestamp()) + interval '70 minutes' - clock_timestamp()");

  // Real people: one before the flood, one after.
  await start(1, ["AAAAAA"]);
  await gap();
  await answer(1, "cs-208", "Beer");
  await advanceClock(db, hour);

  const from = await now();
  await start(21, ["BBBBBB"]);
  await start(22, ["CCCCCC"]);
  await start(23, ["DDDDDD"]);
  await start(24, ["EEEEEE"], null, "bar");
  await gap();
  for (const n of [21, 22, 23, 24]) await answer(n, "cs-208", "Junk");
  await gap();
  for (const n of [21, 22]) await answer(n, "cs-202", "Junk");
  await answer(23, "cs-202", null);
  await advanceClock(db, hour);

  await start(2, ["FFFFFF"], "AAAAAA");
  const to = await arrivedAt("FFFFFF");
  await gap();
  await answer(2, "cs-208", "Beer");
  assert.deepEqual(await counts(), { "cs-208": 6, "cs-202": 2 });

  // Arrivals per hour: three hours, who arrived when.
  const before = await arrivals();
  assert.deepEqual(before.map((h) => [h.ok, h.dropped]), [[1, 0], [4, 0], [1, 0]]);
  assert.ok(before.every((h) => /^\d{4}-\d\d-\d\dT\d\d:00:00/.test(h.at)), "whole hours");
  assert.ok(Date.parse(before[0].at) < Date.parse(before[1].at), "oldest first");

  // A dry run counts and changes nothing. The end of the window is left out: the real person arrived at exactly `to`.
  const all = await statuses();
  assert.deepEqual(await window("dropped", from, to, { dryRun: true }), { matched: 3, changed: 3 });
  assert.deepEqual(await window("dropped", from, to, { anySource: true, dryRun: true }), { matched: 4, changed: 4 });
  assert.deepEqual(await statuses(), all);
  assert.deepEqual(await counts(), { "cs-208": 6, "cs-202": 2 });

  // Untagged arrivals in the window: only the three bots; `people` falls by exactly their answers (a skip never counted).
  assert.deepEqual(await window("dropped", from, to), { matched: 3, changed: 3 });
  assert.deepEqual(await counts(), { "cs-208": 3, "cs-202": 0 });
  assert.deepEqual(await statuses(), { AAAAAA: "ok", BBBBBB: "dropped", CCCCCC: "dropped", DDDDDD: "dropped", EEEEEE: "ok", FFFFFF: "ok" });
  assert.deepEqual(await window("dropped", from, to), { matched: 3, changed: 0 }, "a second time changes nothing");
  assert.deepEqual(await counts(), { "cs-208": 3, "cs-202": 0 });
  assert.equal((await rows("select * from crowd_survey_answers")).length, 9, "nothing is deleted");
  assert.deepEqual((await arrivals()).map((h) => [h.ok, h.dropped]), [[1, 0], [1, 3], [1, 0]]);

  // A dry run for restoring counts only those it would restore.
  assert.deepEqual(await window("ok", from, to, { anySource: true, dryRun: true }), { matched: 4, changed: 3 });

  // An answer landing around the drop counts once: before it (counted, then taken off), after it (never counted), or
  // racing it (PGlite runs the two one after the other, in either order).
  await window("ok", from, to);
  await gap();
  await answer(21, "cs-203", "Before");
  assert.equal((await counts())["cs-203"], 1);
  await gap();
  const [raced] = await Promise.all([answer(23, "cs-203", "Racing"), window("dropped", from, to)]);
  assert.equal(raced.status, "saved");
  await gap();
  await answer(22, "cs-203", "After");
  assert.equal((await counts())["cs-203"], 0);
  assert.deepEqual(await window("ok", from, to), { matched: 3, changed: 3 });
  assert.deepEqual(await counts(), { "cs-208": 6, "cs-202": 2, "cs-203": 3 }, "restore puts back exactly theirs, each once");

  // One link tag in the window.
  assert.deepEqual(await window("dropped", from, to, { source: "bar" }), { matched: 1, changed: 1 });
  assert.equal((await statuses()).EEEEEE, "dropped");
  assert.deepEqual(await window("ok", from, to, { source: "bar" }), { matched: 1, changed: 1 });
  assert.deepEqual(await window("dropped", from, to, { source: "reddit" }), { matched: 0, changed: 0 });

  // The start of the window is in: from the first bot's arrival exactly.
  assert.deepEqual(await window("dropped", await arrivedAt("BBBBBB"), to, { dryRun: true }), { matched: 3, changed: 3 });

  // Refused: a bad status, an empty or backwards window, more than 7 days, a missing time.
  const day = 86_400_000;
  const at = (ms) => new Date(Date.parse(from) + ms).toISOString();
  await assert.rejects(window("deleted", from, to), /bad status/);
  await assert.rejects(window("dropped", to, from), /bad window/);
  await assert.rejects(window("dropped", from, from), /bad window/);
  await assert.rejects(window("dropped", null, to), /bad window/);
  await assert.rejects(window("dropped", at(0), at(7 * day + 1000)), /at most 7 days/);
  assert.deepEqual(await window("dropped", at(0), at(7 * day), { dryRun: true }), { matched: 4, changed: 4 });

  // Only the last hours, and never more than a week of them.
  await advanceClock(db, 46 * hour);
  assert.equal((await arrivals()).length, 2, "the first hour has left the 48");
  assert.equal((await arrivals(1)).length, 0);
  assert.equal((await arrivals(100_000)).length, 3, "capped at a week");
}

/** The questions table (docs/crowd-survey-question-admin-plan.md Phase 2): seed, read, add, edit, delete. */
async function questionChecks(db, { rows, one, start, answer, gap }) {
  const version = async () => Number((await one(`select version from crowd_survey_questions_meta`)).version);
  const read = (v) => call(db, "crowd_survey_questions_read", { p_version: v });
  const add = (question, more = {}) => call(db, "crowd_survey_question_add", {
    p_question: question, p_topic: "Bar life", p_style: "standard", p_tranche: 1, p_by: "andrew", ...more,
  });
  const edit = (id, more = {}) => call(db, "crowd_survey_question_edit", {
    p_id: id, p_question: "Edited?", p_topic: "Bar life", p_style: "standard", p_tranche: 1, p_ask: true, p_by: "andrew", ...more,
  });
  const remove = (id, expected = null) => call(db, "crowd_survey_question_delete", { p_id: id, p_expected_answers: expected });

  // ── The seed: every sheet row, switched-off ones kept, and the highest id ever used ────────────────────────
  const seeded = await one(`select count(*)::int as all, count(*) filter (where ask)::int as asked from crowd_survey_questions`);
  assert.ok(seeded.asked > 100 && seeded.all > seeded.asked, `seeded ${JSON.stringify(seeded)}`);
  assert.equal((await one(`select ask from crowd_survey_questions where id = 'cs-201'`)).ask, false, "a switched-off row is kept, off");
  const { last_id: lastId } = await one(`select last_id from crowd_survey_questions_meta`);
  assert.equal(lastId, Number((await one(`select max(substr(id, 4)::int) as n from crowd_survey_questions`)).n));

  // ── The reader's call: the questions only when the version isn't the caller's ──────────────────────────────
  const first = await read(null);
  assert.equal(first.questions.length, seeded.asked, "asked questions only");
  assert.deepEqual(Object.keys(first.questions[0]).sort(), ["id", "question", "style", "tranche"]);
  assert.ok(!first.questions.some((q) => q.id === "cs-201"));
  assert.deepEqual(await read(first.version), { version: first.version }, "no change, no list");

  // ── Add: the next id above any ever used, last in order, asked; every write bumps the version ──────────────
  let v = await version();
  const added = await add("  What do you order when someone else is paying?  ");
  assert.deepEqual(added, { ok: true, id: `cs-${lastId + 1}` });
  assert.equal(await version(), v + 1);
  const row = await one(`select question, ask, position, updated_by from crowd_survey_questions where id = $1`, [added.id]);
  assert.deepEqual(row, { question: "What do you order when someone else is paying?", ask: true,
    position: Number((await one(`select max(position) as p from crowd_survey_questions`)).p), updated_by: "andrew" });
  assert.ok((await read(first.version)).questions.some((q) => q.id === added.id), "a reader on the old version gets it");
  assert.deepEqual(await add("what do you order when someone else is PAYING?"), { ok: false, code: "duplicate" });
  for (const bad of [{ p_question: " " }, { p_question: "x".repeat(121) }, { p_style: "mild" }, { p_tranche: 0 }, { p_topic: "" }]) {
    assert.deepEqual(await add("A fine question?", bad), { ok: false, code: "invalid" }, JSON.stringify(bad));
  }
  assert.equal(await version(), v + 1, "a refused write changes nothing");

  // ── Edit keeps the id and the answers (D111); switching off stops answers cleanly ──────────────────────────
  await start(40, ["QQQQQQ"]);
  await gap();
  await answer(40, added.id, "Steak");
  v = await version();
  assert.deepEqual(await edit(added.id, { p_question: "What do you order on someone else's tab?", p_tranche: 2 }), { ok: true });
  assert.equal(await version(), v + 1);
  assert.equal((await one(`select count(*)::int as n from crowd_survey_answers where question_id = $1`, [added.id])).n, 1, "answers kept");
  assert.deepEqual(await edit("cs-99999"), { ok: false, code: "not_found" });
  assert.deepEqual(await edit(added.id, { p_question: (await one(`select question from crowd_survey_questions where id = 'cs-208'`)).question }),
    { ok: false, code: "duplicate" });
  assert.deepEqual(await edit(added.id, { p_ask: null }), { ok: false, code: "invalid" });
  await edit(added.id, { p_question: "What do you order on someone else's tab?", p_ask: false });
  assert.ok(!(await read(null)).questions.some((q) => q.id === added.id), "switched off: not read");
  await start(41, ["RRRRRR"]);
  await gap();
  assert.deepEqual(await answer(41, added.id, "Lobster"), { status: "unknown_question" }, "switched off: refused, not saved");
  assert.deepEqual(await answer(40, added.id, "Steak"), { status: "unknown_question" });
  await edit(added.id, { p_question: "What do you order on someone else's tab?", p_ask: true });
  await gap();
  await answer(41, added.id, "Lobster");
  await answer(41, "cs-209", null);

  // ── The admin's list: a page in sheet order, filtered, with answers (not skips) and people; off rows included ───
  const list = (more = {}) => call(db, "crowd_survey_questions_list", { p_tranche: null, p_search: null, p_offset: 0, p_limit: 50, ...more });
  const page = await list();
  assert.equal(page.total, seeded.all + 1, "every question, asked or off");
  assert.equal(page.questions.length, 50);
  assert.deepEqual(Object.keys(page.questions[0]).sort(), ["answers", "ask", "id", "people", "question", "style", "topic", "tranche"]);
  assert.ok(page.topics.includes("Bar life") && page.tranches.includes(2));
  assert.equal((await list({ p_limit: 5000 })).questions.length, 100, "never more than 100 a page");
  assert.equal((await list({ p_offset: seeded.all })).questions[0].id, added.id, "a new question is last");
  const mine = (await list({ p_search: "  SOMEONE ELSE'S TAB " })).questions;
  assert.deepEqual(mine.map((q) => [q.id, q.answers, q.people, q.ask, q.tranche]), [[added.id, 2, 2, true, 1]], "skips aren't answers");
  assert.deepEqual((await list({ p_search: added.id.toUpperCase() })).questions.map((q) => q.id), [added.id], "by id");
  assert.ok((await list({ p_tranche: 2 })).questions.every((q) => q.tranche === 2));
  assert.equal((await list({ p_search: "a%e" })).total, 0, "the search is text, not a pattern");
  const texts = await call(db, "crowd_survey_question_texts");
  assert.equal(texts.length, seeded.all + 1);
  assert.deepEqual(Object.keys(texts[0]).sort(), ["id", "question"]);
  assert.ok(texts.some((t) => t.id === "cs-201"), "off questions too");

  // ── Delete: a stale count refuses; then the question, its answers, skips and count go, and the id never returns ─
  assert.deepEqual(await remove(added.id, 1), { ok: false, code: "answers_changed", answers: 2 });
  v = await version();
  assert.deepEqual(await remove(added.id, 2), { ok: true, answers: 2, people: 2 });
  assert.equal(await version(), v + 1);
  assert.deepEqual(await rows(`select question_id from crowd_survey_answers where question_id = $1
                               union all select question_id from crowd_survey_progress where question_id = $1`, [added.id]), []);
  assert.deepEqual(await remove(added.id), { ok: false, code: "not_found" });
  assert.deepEqual(await answer(41, added.id, "Lobster"), { status: "unknown_question" }, "deleted: refused, no foreign-key error");
  assert.deepEqual(await add("Another new one?"), { ok: true, id: `cs-${lastId + 2}` }, "a deleted id is never reused");
  // A skip on another question is untouched; a delete with no count to check still works.
  assert.equal((await one(`select count(*)::int as n from crowd_survey_answers where question_id = 'cs-209'`)).n, 1);
  assert.deepEqual(await remove(`cs-${lastId + 2}`), { ok: true, answers: 0, people: 0 });

  // ── The tables refuse what the functions would ──────────────────────────────────────────────────────────────
  await assert.rejects(db.query(`insert into crowd_survey_questions (id, question, topic, style, tranche, position) values ('cs-5000', ' x', 't', 'standard', 1, 1)`), /check/);
  await assert.rejects(db.query(`insert into crowd_survey_questions_meta (last_id) values (1)`), /check|duplicate/);
  await assert.rejects(db.query(`insert into crowd_survey_progress (question_id, people) values ('cs-99999', 1)`), /foreign key/);
}

if (require.main === module) {
  run().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
