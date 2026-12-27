import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { topicKey } from "@/lib/question-variety/topics.cjs";

// Isolated PostgreSQL only (PGlite). Never contacts Supabase. Phase 1 of docs/question-topic-stop-plan.md.
const require = createRequire(import.meta.url);
const harness = require("../scripts/test-speed-trivia-admission-sql.cjs") as { setup: (db: PGlite) => Promise<void> };
const MIGRATIONS = [
  "20261115151703_speed_trivia_quick_review", "20261115153905_speed_trivia_bar_test_scores", "20261115170333_speed_trivia_keep_queue",
  "20261115212126_speed_trivia_queue_repairs", "20261115213124_speed_trivia_released_rows_revision",
  "20261115214254_speed_trivia_undo_needs_look", "20261115220356_question_variety_map", "20261116014954_speed_trivia_star_cap",
  "20261116030506_question_writer_candidates", "20261116201904_live_question_candidates", "20261117025917_live_publish_pr_open",
  "20261117135338_speed_trivia_tag_cap", "20261119134654_live_conversion_requests", "20261120145222_live_conversions_cant_get_stuck",
  "20261226151622_question_topic_stops",
];
const speedId = (n: number) => `85000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const liveId = (n: number) => `86000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const GONE = "87000000-0000-4000-8000-000000000001";

type StopResult = { stop: { id: string; term: string }; existed: boolean; live: string[]; speed: string[] };
type UndoResult = { live: string[]; speed: string[]; removed: boolean };
type Seen = { subject: string; category: string; date: string; areaId?: string | null; era?: string | null };
type Memory = { stops: string[]; waiting: Seen[]; rejected: Seen[]; tried: Seen[] };

let db: PGlite;
const scalar = async <T,>(sql: string, args: unknown[] = []): Promise<T> =>
  Object.values((await db.query<Record<string, T>>(sql, args)).rows[0])[0];
const asAdmin = async (sql: string, args: unknown[] = []) => {
  await db.exec("reset role;");
  try { await db.query(sql, args); } finally { await db.exec("set role service_role;"); }
};
const ids = (list: string[]) => `{${list.join(",")}}`;
const stop = (term: string, live: string[], speed: string[], source: { game: string; id: string } | null = null, stopId: string = randomUUID()) => scalar<StopResult>(
  "select question_topic_stop($1,$2,$3,$4::uuid[],$5::uuid[],$6,$7,'andrew')", [stopId, term, topicKey(term), ids(live), ids(speed), source?.game ?? null, source?.id ?? null]);
const undo = (result: StopResult) => scalar<UndoResult>(
  "select question_topic_stop_undo($1,$2::uuid[],$3::uuid[],$4)", [result.stop.id, ids(result.live), ids(result.speed), result.existed]);
const memory = (game: string) => scalar<Memory>("select question_writer_memory($1)", [game]);
const subjects = (list: Seen[]) => list.map((entry) => entry.subject);
const reject = (n: number) => scalar("select speed_trivia_quick_reject($1::uuid[],'quality')", [ids([speedId(n)])]);
const speedStatus = (n: number) => scalar<string>("select status from trivia_questions where id=$1", [speedId(n)]);
const live = async (n: number) => (await db.query<{ status: string; reason: string | null }>("select status, reason from question_candidates where id=$1", [liveId(n)])).rows[0];
const activeStops = () => scalar<number>("select count(*)::int from question_topic_stops where removed_at is null");

const seedLive = (n: number, subject: string, fields: { status?: string; reason?: string; daysAgo?: number; conversion?: boolean; game?: string } = {}) => {
  const status = fields.status ?? "pending_review";
  const settled = !["received", "rejected", "skipped"].includes(status);
  return asAdmin(
    `insert into question_candidates(id,game,run_date,source,slot,payload,status,reason,question_ref,tag,decided_at,created_at,pr_url)
     values($1,$2,(now() at time zone 'utc')::date - $3::int,'chatgpt','{}',$4::jsonb,$5,$6,$7,$8::jsonb,
       case when $5 in ('keep','reject') then now() - make_interval(days => $3::int) end, now() - make_interval(days => $3::int),
       case when $5 = 'pr_open' then 'https://github.com/o/r/pull/1' end)`,
    [liveId(n), fields.game ?? "live", fields.daysAgo ?? 0,
      JSON.stringify({ subject, category: "Science", question: `Live ${n}?`, ...(fields.conversion ? { conversionOf: GONE } : {}) }),
      status, fields.reason ?? null, settled ? `live-${n}` : null,
      settled ? JSON.stringify({ subject, subjectKey: topicKey(subject), areaId: speedId(900), era: "2000s" }) : null]);
};

beforeEach(async () => {
  db = new PGlite();
  await harness.setup(db);
  await db.exec("reset role;");
  for (const file of MIGRATIONS) await db.exec(readFileSync(`supabase/migrations/${file}.sql`, "utf8"));
  // Speed: 1-4 undecided, 5 queued Keep, 6 needs a look, 7 approved.
  await db.exec("alter table trivia_questions disable trigger all; alter table question_tags disable trigger all;");
  for (let n = 1; n <= 7; n++) {
    await db.query("insert into trivia_questions(id,slug,question,options,correct_answer,category,status,normalized_question_key) values($1,$2,$3,'[\"A\",\"B\",\"C\",\"D\"]',0,'Science',$4,$5)",
      [speedId(n), `speed-${n}`, `Speed ${n}?`, n === 7 ? "active" : "pending_review", `speed${n}`]);
    await db.query("insert into question_tags(game,question_ref,category,subject,subject_key) values('speed',$1,'Science',$2,$3)",
      [speedId(n), `Subject ${n}`, `subject ${n}`]);
  }
  await db.exec("alter table trivia_questions enable trigger all; alter table question_tags enable trigger all;");
  await db.query("insert into speed_trivia_review_marks(row_id,decision,outcome,content_hash,decided_revision,decided_at,note) select id,'keep',case id when $1::uuid then 'queued' else 'needs_look' end,'x',speed_revision,now(),case id when $1::uuid then null else 'Checker note' end from trivia_questions where id in ($1::uuid,$2::uuid)",
    [speedId(5), speedId(6)]);
  await db.exec("set role service_role;");
});
afterEach(async () => { await db.close(); });

describe("question_topic_stop", () => {
  it("adds the stop and rejects the waiting questions it is given, in both games", async () => {
    await seedLive(1, "Octopus");
    await seedLive(2, "Squid");
    const result = await stop("The Octopus", [liveId(1), GONE], [speedId(1), speedId(2), GONE], { game: "live", id: liveId(1) });
    expect(result).toMatchObject({ stop: { term: "The Octopus" }, existed: false, live: [liveId(1)], speed: [speedId(1), speedId(2)] });
    expect(await live(1)).toEqual({ status: "reject", reason: `topic:${result.stop.id}` });
    expect((await live(2)).status).toBe("pending_review");
    expect([await speedStatus(1), await speedStatus(2), await speedStatus(3)]).toEqual(["deleted", "deleted", "pending_review"]);
    expect((await db.query("select term, term_key, source_game, source_ref, created_by from question_topic_stops")).rows).toEqual([
      { term: "The Octopus", term_key: "octopus", source_game: "live", source_ref: liveId(1), created_by: "andrew" }]);
  });

  it("never touches a kept, queued or published question, even the one he pressed", async () => {
    const statuses = ["keep", "pr_open", "published"];
    for (const [i, status] of statuses.entries()) await seedLive(i + 1, "Octopus", { status });
    const all = [liveId(1), liveId(2), liveId(3)];
    expect(await stop("Octopus", all, [speedId(5), speedId(6), speedId(7)], { game: "speed", id: speedId(5) })).toMatchObject({ live: [], speed: [] });
    expect(await stop("Octopus", all, [speedId(7)], { game: "live", id: liveId(1) })).toMatchObject({ live: [], speed: [] });
    for (const [i, status] of statuses.entries()) expect((await live(i + 1)).status).toBe(status);
    expect([await speedStatus(5), await speedStatus(6), await speedStatus(7)]).toEqual(["pending_review", "pending_review", "active"]);
  });

  it("rejects a conversion or a needs-a-look question only when it is the one he pressed", async () => {
    await seedLive(1, "Octopus", { conversion: true });
    await seedLive(2, "Octopus");
    expect((await stop("Octopus", [liveId(1), liveId(2)], [speedId(6)], { game: "live", id: liveId(2) })).live).toEqual([liveId(2)]);
    expect((await stop("Octopus", [liveId(1)], [speedId(6)], { game: "live", id: liveId(1) }))).toMatchObject({ live: [liveId(1)], speed: [] });
    const pressed = await stop("Octopus", [], [speedId(6)], { game: "speed", id: speedId(6) });
    expect(pressed.speed).toEqual([speedId(6)]);
    // Undo puts it back in Needs a look, with the checker's note.
    await undo(pressed);
    expect((await db.query("select outcome, note from speed_trivia_review_marks where row_id=$1", [speedId(6)])).rows).toEqual([{ outcome: "needs_look", note: "Checker note" }]);
  });

  it("keeps one stop when the topic is stopped twice, and can stop it again after a removal", async () => {
    const first = await stop("Octopus", [], [speedId(1)]);
    const second = await stop("the octopus", [], [speedId(2)]);
    expect(second).toMatchObject({ stop: { id: first.stop.id, term: "Octopus" }, existed: true, speed: [speedId(2)] });
    expect(await activeStops()).toBe(1);
    // Undo of the second press restores its question and leaves the topic stopped.
    expect(await undo(second)).toEqual({ live: [], speed: [speedId(2)], removed: false });
    expect([await activeStops(), await speedStatus(1), await speedStatus(2)]).toEqual([1, "deleted", "pending_review"]);

    expect(await scalar("select question_topic_stop_remove($1)", [first.stop.id])).toBe(true);
    expect(await scalar("select question_topic_stop_remove($1)", [first.stop.id])).toBe(false);
    expect([await activeStops(), await speedStatus(1)]).toEqual([0, "deleted"]);
    const third = await stop("Octopus", [], []);
    expect(third.existed).toBe(false);
    expect(third.stop.id).not.toBe(first.stop.id);
  });

  // CR1 F7: the box sends the same id again when the reply to Stop was lost.
  it("answers a repeat of the same press with everything it rejected, so Undo still works", async () => {
    await seedLive(1, "Octopus");
    await seedLive(2, "Octopus");
    await seedLive(3, "Octopus", { status: "reject" });
    const id = randomUUID();
    const source = { game: "live", id: liveId(1) };
    const lost = await stop("Octopus", [liveId(1)], [speedId(1)], source, id);
    expect(lost).toMatchObject({ stop: { id }, existed: false, live: [liveId(1)], speed: [speedId(1)] });
    await reject(3);
    // By now the server no longer finds what the first press rejected, and one more question has arrived in each game.
    const again = await stop("the octopus", [liveId(1), liveId(2)], [speedId(2)], source, id);
    expect(again).toMatchObject({ stop: { id, term: "Octopus" }, existed: false, live: [liveId(1), liveId(2)], speed: [speedId(1), speedId(2)] });
    expect(await activeStops()).toBe(1);
    // Not his own rejects: Live 3 and Speed 3.
    expect(await undo(again)).toEqual({ live: [liveId(1), liveId(2)], speed: [speedId(1), speedId(2)], removed: true });
    expect([(await live(1)).status, (await live(3)).status, await speedStatus(1), await speedStatus(3), await activeStops()])
      .toEqual(["pending_review", "reject", "pending_review", "deleted", 0]);
  });

  it("leaves a question decided again since out of a repeat's answer", async () => {
    await seedLive(1, "Octopus");
    const id = randomUUID();
    await stop("Octopus", [liveId(1)], [speedId(1), speedId(2)], null, id);
    await db.query("update question_candidates set reason=null where id=$1", [liveId(1)]);
    await db.query("select speed_trivia_quick_undo($1)", [speedId(1)]);
    await reject(1);
    expect(await stop("Octopus", [], [], null, id)).toMatchObject({ live: [], speed: [speedId(2)] });
  });

  it("refuses an id another topic or a removed stop has, and changes nothing", async () => {
    const first = await stop("Octopus", [], []);
    await expect(stop("Titanic", [], [speedId(1)], null, first.stop.id)).rejects.toThrow(/duplicate key/);
    await db.query("select question_topic_stop_remove($1)", [first.stop.id]);
    await expect(stop("Octopus", [], [speedId(1)], null, first.stop.id)).rejects.toThrow(/duplicate key/);
    expect([await activeStops(), await speedStatus(1)]).toEqual([0, "pending_review"]);
  });

  it("rejects more than one batch of Speed questions", async () => {
    await db.exec("reset role; alter table trivia_questions disable trigger all;");
    await db.query("insert into trivia_questions(id,slug,question,options,correct_answer,category,status,normalized_question_key) select ('88000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'bulk-'||n,'Bulk '||n||'?','[\"A\",\"B\",\"C\",\"D\"]',0,'Science','pending_review','bulk'||n from generate_series(1,401) n");
    await db.exec("alter table trivia_questions enable trigger all; set role service_role;");
    const bulk = (await db.query<{ id: string }>("select id from trivia_questions where slug like 'bulk-%'")).rows.map((row) => row.id);
    const result = await stop("Bulk", [], bulk);
    expect(new Set(result.speed)).toEqual(new Set(bulk));
    expect(await scalar("select count(*)::int from speed_trivia_review_marks where note=$1", [`topic:${result.stop.id}`])).toBe(401);
  });

  it("refuses bad input and browser roles, and changes nothing", async () => {
    await expect(stop("x", [], [])).rejects.toThrow(/check constraint/);
    await expect(db.query("select question_topic_stop(gen_random_uuid(),'Octopus','Octo pus!','{}','{}',null,null,null)")).rejects.toThrow(/check constraint/);
    await expect(db.query("select question_topic_stop(null,'Octopus','octopus','{}','{}',null,null,null)")).rejects.toThrow(/invalid-topic-stop/);
    await expect(db.query("select question_topic_stop(gen_random_uuid(),'Octopus','octopus',null,'{}',null,null,null)")).rejects.toThrow(/invalid-topic-stop/);
    await expect(db.query("select question_topic_stop_undo($1,'{}','{}',false)", [GONE])).rejects.toThrow(/topic-stop-not-found/);
    await expect(db.query("select question_writer_memory('bingo')")).rejects.toThrow(/invalid-writer-memory/);
    await expect(db.query("insert into question_topic_stops(term,term_key) values('Octopus','octopus')")).rejects.toThrow(/permission denied/);
    expect(await activeStops()).toBe(0);
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`reset role; set role ${role};`);
      await expect(db.query("select * from question_topic_stops")).rejects.toThrow(/permission denied/);
      await expect(memory("live")).rejects.toThrow(/permission denied/);
      await expect(stop("Octopus", [], [])).rejects.toThrow(/permission denied/);
      await expect(db.query("select question_topic_stop_remove($1)", [GONE])).rejects.toThrow(/permission denied/);
      await expect(db.query("select question_topic_stop_undo($1,'{}','{}',false)", [GONE])).rejects.toThrow(/permission denied/);
    }
  });
});

describe("question_topic_stop_undo", () => {
  it("restores what the stop rejected and lifts it", async () => {
    await seedLive(1, "Octopus");
    const result = await stop("Octopus", [liveId(1)], [speedId(1)]);
    expect(await undo(result)).toEqual({ live: [liveId(1)], speed: [speedId(1)], removed: true });
    expect(await live(1)).toEqual({ status: "pending_review", reason: null });
    expect([await speedStatus(1), await activeStops()]).toEqual(["pending_review", 0]);
    expect(await scalar("select count(*)::int from speed_trivia_review_marks where row_id=$1", [speedId(1)])).toBe(0);
  });

  it("leaves alone anything decided again since, and rows it never rejected", async () => {
    await seedLive(1, "Octopus");
    await seedLive(2, "Squid", { status: "reject" });
    const result = await stop("Octopus", [liveId(1)], [speedId(1), speedId(2)]);
    await reject(3);
    // Speed 1 comes back on its own and is rejected by hand; Live 1 likewise (liveUndo, then liveDecide).
    await db.query("select speed_trivia_quick_undo($1)", [speedId(1)]);
    await reject(1);
    await db.query("update question_candidates set status='reject', reason=null where id=$1", [liveId(1)]);
    expect(await undo({ ...result, live: [liveId(1), liveId(2)], speed: [speedId(1), speedId(2), speedId(3)] })).toMatchObject({ live: [], speed: [speedId(2)] });
    expect([(await live(1)).status, (await live(2)).status, await speedStatus(1), await speedStatus(3)]).toEqual(["reject", "reject", "deleted", "deleted"]);
  });

  it("still restores the rest when one Speed row changed", async () => {
    const result = await stop("Octopus", [], [speedId(1), speedId(2)]);
    await asAdmin("update speed_trivia_review_marks set decided_revision=decided_revision-1 where row_id=$1", [speedId(1)]);
    expect((await undo(result)).speed).toEqual([speedId(2)]);
    expect([await speedStatus(1), await speedStatus(2)]).toEqual(["deleted", "pending_review"]);
  });
});

describe("question_writer_memory", () => {
  it("lists active stops for both games, newest first", async () => {
    const first = await stop("Octopus", [], []);
    await stop("Titanic", [], []);
    expect((await memory("speed")).stops).toEqual(["Titanic", "Octopus"]);
    await db.query("select question_topic_stop_remove($1)", [first.stop.id]);
    expect((await memory("live")).stops).toEqual(["Titanic"]);
  });

  it("lists every Live question in review or kept as waiting, and none for Speed", async () => {
    for (const [i, status] of ["pending_review", "keep", "pr_open", "published", "reject", "rejected", "received"].entries()) await seedLive(i + 1, `Topic ${i + 1}`, { status });
    const { waiting } = await memory("live");
    expect(subjects(waiting).sort()).toEqual(["Topic 1", "Topic 2", "Topic 3"]);
    expect(waiting[0]).toMatchObject({ category: "Science", areaId: speedId(900), era: "2000s", date: expect.any(String) });
    expect((await memory("speed")).waiting).toEqual([]);
  });

  it("rests Andrew's rejects for 30 days in that game only, and undoing the reject ends it", async () => {
    await seedLive(1, "The Octopus", { status: "reject" });
    await seedLive(2, "Octopus", { status: "reject", daysAgo: 3 });
    await seedLive(3, "Old news", { status: "reject", daysAgo: 31 });
    await seedLive(4, "Refused", { status: "reject", reason: "publish:slug-taken" });
    await reject(1);
    expect(subjects((await memory("live")).rejected)).toEqual(["Octopus"]);
    expect(subjects((await memory("speed")).rejected)).toEqual(["Subject 1"]);
    await db.query("select speed_trivia_quick_undo($1)", [speedId(1)]);
    expect((await memory("speed")).rejected).toEqual([]);
  });

  it("leaves out what a stop rejected, so removing the stop frees the subject", async () => {
    await seedLive(1, "Octopus");
    const result = await stop("Octopus", [liveId(1)], [speedId(1)]);
    expect([(await memory("live")).rejected, (await memory("speed")).rejected]).toEqual([[], []]);
    await db.query("select question_topic_stop_remove($1)", [result.stop.id]);
    expect([(await memory("live")).rejected, (await memory("speed")).rejected]).toEqual([[], []]);
    // Brought back and rejected by hand: now it is Andrew's own reject.
    await db.query("select speed_trivia_quick_undo($1)", [speedId(1)]);
    await reject(1);
    expect(subjects((await memory("speed")).rejected)).toEqual(["Subject 1"]);
  });

  it("lists a night's repeat, uncertain and star-cap rejects as tried, once per subject", async () => {
    await seedLive(1, "DNA", { status: "rejected", reason: "repeat: slug (same-answer)" });
    await seedLive(2, "dna ", { status: "rejected", reason: "star-cap:recent" });
    await seedLive(3, "Wii Sports", { status: "rejected", reason: "uncertain: close" });
    await seedLive(4, "Dull", { status: "rejected", reason: "bar-test:2" });
    await seedLive(5, "Old", { status: "rejected", reason: "repeat: x", daysAgo: 32 });
    await seedLive(6, "Speed one", { status: "rejected", reason: "repeat: x", game: "speed" });
    const tried = subjects((await memory("live")).tried).map((s) => s.toLowerCase()).sort();
    expect(tried).toEqual(["dna", "wii sports"]);
    expect(subjects((await memory("speed")).tried)).toEqual(["Speed one"]);
  });
});
