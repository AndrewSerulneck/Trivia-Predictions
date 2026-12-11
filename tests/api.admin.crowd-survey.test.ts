import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readSheet } from "@/lib/crowdSourced/content/boards";
import { formatCsv } from "@/lib/crowdSourced/content/csv";
import { readRawTable } from "@/lib/crowdSourced/content/raw";
import type { SurveyAnswerPage, SurveyOverview, SurveyQuestionProgress, SurveyRoundsReady } from "@/lib/crowdSourced/survey/adminTypes";
import type { SurveyQuestion } from "@/lib/crowdSourced/survey/questions";

// The survey's admin route and export on the real SQL (PGlite). Nothing here contacts Supabase.
// docs/crowd-sourced-plan.md §13, S4.
const require = createRequire(import.meta.url);
const sql = require("../scripts/test-crowd-survey-sql.cjs") as {
  setup: (db: PGlite) => Promise<void>;
  call: (db: PGlite, name: string, args: Record<string, unknown>) => Promise<unknown>;
  advanceClock: (db: PGlite, ms: number) => Promise<unknown>;
};

const world = vi.hoisted(() => ({
  db: null as unknown,
  admin: true,
  rounds: [] as { id: string; people: number }[],
  calls: [] as { name: string; ids?: number }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/adminAuth", () => ({
  requireAdminAuth: async () =>
    world.admin ? { ok: true, authUserId: "a", adminUsername: "andrew" } : { ok: false, status: 401, error: "Admin login required." },
}));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    rpc: async (name: string, args: Record<string, unknown>) => {
      world.calls.push({ name, ids: Array.isArray(args.p_question_ids) ? args.p_question_ids.length : undefined });
      try {
        const data = await sql.call(world.db as PGlite, name, JSON.parse(JSON.stringify(args)) as Record<string, unknown>);
        return { data: JSON.parse(JSON.stringify(data)), error: null };
      } catch (error) {
        return { data: null, error: { message: String(error), code: "XX000" } };
      }
    },
    // The one table read: which rounds are in the game with enough people.
    from: () => {
      let least = 0;
      const query = {
        select: () => query,
        eq: () => query,
        gte: (_column: string, value: number) => { least = value; return query; },
        in: (_column: string, ids: string[]) =>
          Promise.resolve({ data: world.rounds.filter((r) => ids.includes(r.id) && r.people >= least), error: null }),
      };
      return query;
    },
  },
}));

const { GET, POST } = await import("@/app/api/admin/crowd-survey/route");
const { newShareCode } = await import("@/lib/crowdSourced/server/survey");
const { exportSurvey } = await import("@/lib/crowdSourced/server/surveyExport");

const db = (): PGlite => world.db as PGlite;
const get = async <T>(query = ""): Promise<{ status: number; body: Record<string, unknown> & { value?: T } }> => {
  const response = await GET(new Request(`https://x.test/api/admin/crowd-survey${query}`));
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
};
const read = async <T>(query: string, field: string): Promise<T> => (await get(query)).body[field] as T;
const change = async (body: unknown) => {
  const response = await POST(new Request("https://x.test/api/admin/crowd-survey", { method: "POST", body: JSON.stringify(body) }));
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
};

// The asked questions, as the migration seeds them (read in beforeAll).
let SURVEY_QUESTIONS: SurveyQuestion[] = [];
let first: SurveyQuestion;
let second: SurveyQuestion;
let later: SurveyQuestion;
const codes = new Map<number, string>();

/** A new person, arriving by `source` or by `from`'s link. */
const person = async (n: number, source: string | null = null, from?: number): Promise<void> => {
  const code = newShareCode();
  codes.set(n, code);
  await sql.call(db(), "crowd_survey_start", {
    p_respondent_hash: String(n).padStart(64, "0"), p_codes: [code], p_source: source,
    p_ref_code: from === undefined ? null : codes.get(from),
  });
};
const say = async (n: number, questionId: string, text: string | null, flagged = false): Promise<void> => {
  await sql.advanceClock(db(), 2000);
  await sql.call(db(), "crowd_survey_answer", {
    p_respondent_hash: String(n).padStart(64, "0"), p_question_id: questionId, p_answer: text,
    p_normalized: text ? text.toLowerCase() : null, p_flagged: flagged, p_skipped: text === null,
    p_min_gap_ms: 1500, p_minute_max: 1000, p_day_max: 1000,
  });
};
/** Six people on the first question: five answers and one flagged. */
const sixPeople = async (): Promise<void> => {
  await person(1, "reddit");
  await person(2, "reddit", 1);
  await person(3, "bar", 2);
  await person(4, "bar");
  await person(5);
  await person(6);
  for (const [n, text] of [[1, "Beer"], [2, "beer"], [3, "Wine"], [4, "Water"], [5, "=SUM(A1)"]] as const) await say(n, first.id, text);
  await say(6, first.id, "something crude", true);
  await say(1, second.id, null);
};

beforeAll(async () => {
  world.db = new PGlite();
  await sql.setup(db());
  SURVEY_QUESTIONS = (await db().query<SurveyQuestion>(
    "select id, question, style, tranche from crowd_survey_questions where ask order by position, id",
  )).rows;
  [first, second] = SURVEY_QUESTIONS.filter((q) => q.tranche === 1);
  later = SURVEY_QUESTIONS.find((q) => q.tranche === 2)!;
});
afterAll(async () => {
  await db().close();
});
beforeEach(async () => {
  vi.stubEnv("CROWD_SURVEY_ENABLED", "");
  world.admin = true;
  world.rounds = [];
  world.calls = [];
  codes.clear();
  await db().exec("truncate crowd_survey_answers, crowd_survey_progress, crowd_survey_respondents");
});
afterEach(() => vi.unstubAllEnvs());

describe("the door", () => {
  it("is for admins only, and reads nothing for anyone else", async () => {
    world.admin = false;
    for (const query of ["", "?tranche=1", "?ready=1", `?question=${first.id}`]) expect((await get(query)).status).toBe(401);
    expect((await change({ status: "dropped", source: null })).status).toBe(401);
    expect(world.calls).toEqual([]);
  });

  it("works while the survey is off, and says so", async () => {
    expect(await read<SurveyOverview>("", "overview")).toMatchObject({ enabled: false, people: 0, dropped: 0, weekAnswers: 0 });
    vi.stubEnv("CROWD_SURVEY_ENABLED", "true");
    expect((await read<SurveyOverview>("", "overview")).enabled).toBe(true);
  });
});

describe("what it shows", () => {
  it("tranches, tags, chain steps and chains", async () => {
    await sixPeople();
    const overview = await read<SurveyOverview>("", "overview");
    expect(overview).toMatchObject({ people: 6, weekAnswers: 6 });
    const tranche = overview.tranches[0];
    expect(tranche).toMatchObject({ tranche: 1, answers: 6, status: "open", addRounds: false });
    expect(tranche.target).toBe(tranche.questions * 100);
    expect(tranche.fillsAtMs).toBeGreaterThan(Date.now());
    // Later tranches fill after the ones before them.
    expect(overview.tranches[1]).toMatchObject({ status: "waiting" });
    expect(overview.tranches[1].fillsAtMs!).toBeGreaterThan(tranche.fillsAtMs!);
    expect(overview.sources).toEqual([
      { source: "bar", ok: 2, dropped: 0 }, { source: "reddit", ok: 2, dropped: 0 }, { source: null, ok: 2, dropped: 0 },
    ]);
    expect(overview.generations).toEqual([{ generation: 0, people: 4 }, { generation: 1, people: 1 }, { generation: 2, people: 1 }]);
    expect(overview.chains).toEqual([{ code: codes.get(1), source: "reddit", people: 2, depth: 2 }]);
  });

  it("a tranche's questions with their people, and one question's answers by the page", async () => {
    await sixPeople();
    const questions = await read<SurveyQuestionProgress[]>("?tranche=1", "questions");
    expect(questions.find((q) => q.id === first.id)).toMatchObject({ people: 6, status: "open", question: first.question });
    expect(questions.find((q) => q.id === second.id)).toMatchObject({ people: 0 });
    expect((await read<SurveyQuestionProgress[]>("?tranche=2", "questions"))[0].status).toBe("waiting");
    expect((await get("?tranche=99")).status).toBe(404);

    const answers = await read<SurveyAnswerPage>(`?question=${first.id}&page=1`, "answers");
    expect(answers).toMatchObject({ total: 6, pageSize: 50 });
    expect(answers.rows.find((r) => r.code === codes.get(6))).toMatchObject({ answer: "something crude", flagged: true, status: "ok" });
    expect((await get("?question=cs-999999")).status).toBe(404);
  });

  it("counts the rounds the answers would make, by the build's rules, standard and spicy apart", async () => {
    await sixPeople();
    // Four different answers make a round (answersMin); `second` was only skipped.
    expect(await read<SurveyRoundsReady>("?ready=1", "ready")).toEqual({
      standard: first.style === "standard" ? 1 : 0, spicy: first.style === "spicy" ? 1 : 0, needed: 40,
    });
  });

  it("still shows an Off question's answers and counts its round (D111, D112)", async () => {
    await sixPeople();
    await db().query("update crowd_survey_questions set ask = false where id = $1", [first.id]);
    expect(await read<SurveyAnswerPage>(`?question=${first.id}&page=1`, "answers")).toMatchObject({ total: 6 });
    expect((await get("?question=cs-999999")).status).toBe(404);
    expect(await read<SurveyRoundsReady>("?ready=1", "ready")).toEqual({
      standard: first.style === "standard" ? 1 : 0, spicy: first.style === "spicy" ? 1 : 0, needed: 40,
    });
    await db().query("update crowd_survey_questions set ask = true where id = $1", [first.id]);
  });

  it("never asks the database for more than 50 questions at once, nor for the ones too empty to matter", async () => {
    await person(1);
    await say(1, first.id, "Beer");
    await read<SurveyRoundsReady>("?ready=1", "ready");
    expect(world.calls.filter((c) => c.name === "crowd_survey_grouped")).toEqual([]);
    await db().exec(`insert into crowd_survey_progress select 'cs-' || n, 9 from generate_series(101, 300) n on conflict do nothing`);
    world.calls = [];
    await read<SurveyRoundsReady>("?ready=1", "ready");
    const batches = world.calls.filter((c) => c.name === "crowd_survey_grouped").map((c) => c.ids!);
    expect(batches.length).toBeGreaterThan(1);
    expect(Math.max(...batches)).toBeLessThanOrEqual(50);
  });

  it("says a full tranche needs its rounds until they are in the game", async () => {
    const ids = SURVEY_QUESTIONS.filter((q) => q.tranche === 1).map((q) => q.id);
    await db().query(`insert into crowd_survey_progress select unnest($1::text[]), 100`, [ids]);
    const full = async () => (await read<SurveyOverview>("", "overview")).tranches[0];
    expect(await full()).toMatchObject({ status: "full", addRounds: true, fillsAtMs: null });
    // Rounds from a handful of people (typed in for a rehearsal) aren't the tranche's rounds.
    world.rounds = ids.map((id) => ({ id, people: 8 }));
    expect((await full()).addRounds).toBe(true);
    world.rounds = ids.slice(0, Math.ceil(ids.length / 2)).map((id) => ({ id, people: 103 }));
    expect((await full()).addRounds).toBe(false);
  });
});

describe("dropping and restoring", () => {
  it("takes a person out of every count and puts them back", async () => {
    await sixPeople();
    expect(await change({ status: "dropped", code: codes.get(1)!.toLowerCase() })).toMatchObject({ status: 200, body: { changed: 1 } });
    expect((await read<SurveyOverview>("", "overview")).tranches[0].answers).toBe(5);
    expect(await change({ status: "ok", code: codes.get(1) })).toMatchObject({ body: { changed: 1 } });
    expect((await read<SurveyOverview>("", "overview")).tranches[0].answers).toBe(6);
  });

  it("takes a whole link tag, or everyone with none", async () => {
    await sixPeople();
    expect(await change({ status: "dropped", source: "bar" })).toMatchObject({ body: { changed: 2 } });
    expect(await change({ status: "dropped", source: null })).toMatchObject({ body: { changed: 2 } });
    expect(await read<SurveyOverview>("", "overview")).toMatchObject({ people: 2, dropped: 4 });
  });

  it("refuses anything that doesn't name who", async () => {
    await sixPeople();
    for (const body of [null, {}, { status: "dropped" }, { status: "gone", source: null }, { status: "dropped", code: "nope" },
      { status: "dropped", source: 5 }, { source: "bar" }]) {
      expect((await change(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await change({ status: "dropped", code: "ZZZZZZ" })).status).toBe(404);
    expect((await read<SurveyOverview>("", "overview")).dropped).toBe(0);
  });
});

describe("a flood, by when it arrived (CR3.2, F29)", () => {
  /** Two real people, then three bots with no tag and one from the bar an hour later, then one more real person. */
  const flood = async (): Promise<{ from: string; to: string }> => {
    await person(1);
    await say(1, first.id, "Beer");
    await sql.advanceClock(db(), 3_600_000);
    const from = new Date(Date.parse(String((await db().query<{ t: string }>("select public.test_now() as t")).rows[0].t))).toISOString();
    for (const n of [21, 22, 23]) await person(n);
    await person(24, "bar");
    for (const n of [21, 22, 23, 24]) await say(n, first.id, "Junk");
    await sql.advanceClock(db(), 3_600_000);
    const to = new Date(Date.parse(String((await db().query<{ t: string }>("select public.test_now() as t")).rows[0].t))).toISOString();
    await person(2, null, 1);
    await say(2, first.id, "Beer");
    return { from, to };
  };
  const dropped = async () => (await read<SurveyOverview>("", "overview")).dropped;

  it("counts first and changes nothing, then drops only who arrived then", async () => {
    const { from, to } = await flood();
    expect(await change({ status: "dropped", from, to, source: null, preview: true }))
      .toMatchObject({ status: 200, body: { window: { matched: 3, changed: 3 } } });
    expect(await dropped()).toBe(0);
    expect((await read<SurveyOverview>("", "overview")).tranches[0].answers).toBe(6);

    expect(await change({ status: "dropped", from, to, source: null })).toMatchObject({ status: 200, body: { window: { matched: 3, changed: 3 } } });
    const after = await read<SurveyOverview>("", "overview");
    expect(after).toMatchObject({ people: 3, dropped: 3 });
    expect(after.tranches[0].answers).toBe(3);

    // No `source`: every tag.
    expect(await change({ status: "ok", from, to, preview: true })).toMatchObject({ body: { window: { matched: 4, changed: 3 } } });
    expect(await change({ status: "ok", from, to })).toMatchObject({ body: { window: { changed: 3 } } });
    expect(await dropped()).toBe(0);
    expect(await change({ status: "dropped", from, to, source: "bar" })).toMatchObject({ body: { window: { matched: 1, changed: 1 } } });
  });

  it("shows arrivals per hour, oldest first", async () => {
    await flood();
    const { arrivals } = await read<SurveyOverview>("", "overview");
    expect(arrivals.reduce((n, h) => n + h.ok + h.dropped, 0)).toBe(6);
    expect(arrivals.map((h) => Date.parse(h.at))).toEqual(arrivals.map((h) => Date.parse(h.at)).sort((a, b) => a - b));
    expect(world.calls.filter((c) => c.name === "crowd_survey_arrivals")).toHaveLength(1);
  });

  it("refuses a window it can't read, a backwards one, or one over 7 days", async () => {
    const { from, to } = await flood();
    const week = new Date(Date.parse(from) + 7 * 86_400_000 + 1000).toISOString();
    for (const body of [
      { status: "dropped", from, to: "soon" }, { status: "dropped", from: to, to: from }, { status: "dropped", from, to: week },
      { status: "dropped", from }, { status: "gone", from, to }, { status: "dropped", from, to, source: 5 },
      { status: "dropped", from: 5, to }, { status: "dropped", from, to, preview: "yes" },
    ]) {
      expect((await change(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect(await dropped()).toBe(0);
  });

  it("never reads a preview, or a half-given window, as a whole-tag drop", async () => {
    await flood();
    for (const body of [
      { status: "dropped", source: "bar", preview: true }, { status: "dropped", source: null, preview: false },
      { status: "dropped", source: null, from: new Date().toISOString() }, { status: "dropped", code: codes.get(21), to: new Date().toISOString() },
    ]) {
      expect((await change(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect(await dropped()).toBe(0);
  });
});

describe("the export", () => {
  const sheetFor = () => readSheet(formatCsv([
    readSheet(`id,style,topic,question,total_people,sources,collected_on,${Array.from({ length: 8 }, (_, i) => `answer_${i + 1},people_${i + 1}`).join(",")}\n`).header,
    ...[first, second, later].map((q) => [q.id, q.style, "Topic", q.question]),
  ]));

  it("holds every counted person once, in the build's raw format, with no flagged text and no formulas", async () => {
    await sixPeople();
    await say(2, later.id, "Socks");
    const out = await exportSurvey();
    expect(out).toMatchObject({ questions: 2, answers: 7 });
    expect(out.csv).not.toContain("crude");
    expect(out.csv).not.toContain("=SUM");
    const raw = readRawTable(out.csv, sheetFor());
    expect(raw.ignored).toEqual([]);
    expect([...raw.answers[first.id]].sort()).toEqual(["?", "Beer", "SUM(A1)", "Water", "Wine", "beer"]);
    expect(raw.answers[later.id]).toEqual(["Socks"]);
    // A row is not a person: columns are packed from the top.
    expect(out.csv.split("\n")[1]).toContain("Socks");
    expect((await exportSurvey()).csv).toBe(out.csv);
  });

  it("leaves out dropped people", async () => {
    await sixPeople();
    await change({ status: "dropped", source: "bar" });
    const out = await exportSurvey();
    expect(out.answers).toBe(4);
    expect(out.csv).not.toMatch(/Wine|Water/);
  });

  it("is empty, not stale, once nobody counts", async () => {
    await sixPeople();
    for (const source of ["reddit", "bar", null]) await change({ status: "dropped", source });
    const out = await exportSurvey();
    expect(out.answers).toBe(0);
    expect(readRawTable(out.csv, sheetFor()).answers).toEqual({});
  });
});
