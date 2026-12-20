import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readSheet } from "@/lib/crowdSourced/content/boards";
import { formatCsv } from "@/lib/crowdSourced/content/csv";
import { readRawTable } from "@/lib/crowdSourced/content/raw";
import type { SurveyOverview, SurveyRoundsReady } from "@/lib/crowdSourced/survey/adminTypes";
import type { SurveyQuestion } from "@/lib/crowdSourced/survey/questions";

// The survey status (npm run crowd-sourced:survey-status) and the export on the real SQL (PGlite). Nothing here
// contacts Supabase. docs/crowd-sourced-plan.md §13, S4; the admin route is gone (docs/admin-simplification-plan.md D6).
const require = createRequire(import.meta.url);
const sql = require("../scripts/test-crowd-survey-sql.cjs") as {
  setup: (db: PGlite) => Promise<void>;
  call: (db: PGlite, name: string, args: Record<string, unknown>) => Promise<unknown>;
  advanceClock: (db: PGlite, ms: number) => Promise<unknown>;
};

const world = vi.hoisted(() => ({
  db: null as unknown,
  rounds: [] as { id: string; people: number }[],
  calls: [] as { name: string; ids?: number }[],
}));

vi.mock("server-only", () => ({}));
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

const { getSurveyOverview, getSurveyRoundsReady } = await import("@/lib/crowdSourced/server/surveyAdmin");
const { newShareCode } = await import("@/lib/crowdSourced/server/survey");
const { exportSurvey } = await import("@/lib/crowdSourced/server/surveyExport");

const db = (): PGlite => world.db as PGlite;
const value = async <T>(result: Promise<{ ok: boolean; value?: T }>): Promise<T> => {
  const done = await result;
  expect(done.ok).toBe(true);
  return done.value as T;
};
const overview = (): Promise<SurveyOverview> => value(getSurveyOverview());
const ready = (): Promise<SurveyRoundsReady> => value(getSurveyRoundsReady());
/** Drop everyone who came by a link tag (null: no tag), straight on the SQL; the admin page no longer does this. */
const drop = (source: string | null) =>
  sql.call(db(), "crowd_survey_set_status", { p_status: "dropped", p_code: null, p_source: source, p_by_source: true });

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
  world.rounds = [];
  world.calls = [];
  codes.clear();
  await db().exec("truncate crowd_survey_answers, crowd_survey_progress, crowd_survey_respondents");
});
afterEach(() => vi.unstubAllEnvs());


describe("the status", () => {
  it("works while the survey is off, and says so", async () => {
    expect(await overview()).toMatchObject({ enabled: false, people: 0, dropped: 0, weekAnswers: 0 });
    vi.stubEnv("CROWD_SURVEY_ENABLED", "true");
    expect((await overview()).enabled).toBe(true);
  });

  it("tranche fill", async () => {
    await sixPeople();
    const status = await overview();
    expect(status).toMatchObject({ people: 6, weekAnswers: 6 });
    const tranche = status.tranches[0];
    expect(tranche).toMatchObject({ tranche: 1, answers: 6, status: "open", addRounds: false });
    expect(tranche.target).toBe(tranche.questions * 100);
    expect(tranche.fillsAtMs).toBeGreaterThan(Date.now());
    // Later tranches fill after the ones before them.
    expect(status.tranches[1]).toMatchObject({ status: "waiting" });
    expect(status.tranches[1].fillsAtMs!).toBeGreaterThan(tranche.fillsAtMs!);
  });

  it("counts the rounds the answers would make, by the build's rules, standard and spicy apart", async () => {
    await sixPeople();
    // Four different answers make a round (answersMin); `second` was only skipped.
    expect(await ready()).toEqual({
      standard: first.style === "standard" ? 1 : 0, spicy: first.style === "spicy" ? 1 : 0, needed: 40,
    });
  });

  it("keeps an Off question's answers but doesn't count its round until it's back on (D112, D131)", async () => {
    await sixPeople();
    await db().query("update crowd_survey_questions set ask = false where id = $1", [first.id]);
    expect(await ready()).toEqual({ standard: 0, spicy: 0, needed: 40 });
    await db().query("update crowd_survey_questions set ask = true where id = $1", [first.id]);
    expect(await ready()).toEqual({
      standard: first.style === "standard" ? 1 : 0, spicy: first.style === "spicy" ? 1 : 0, needed: 40,
    });
  });

  it("never asks the database for more than 50 questions at once, nor for the ones too empty to matter", async () => {
    await person(1);
    await say(1, first.id, "Beer");
    await ready();
    expect(world.calls.filter((c) => c.name === "crowd_survey_grouped")).toEqual([]);
    await db().exec(`insert into crowd_survey_progress select 'cs-' || n, 9 from generate_series(101, 300) n on conflict do nothing`);
    world.calls = [];
    await ready();
    const batches = world.calls.filter((c) => c.name === "crowd_survey_grouped").map((c) => c.ids!);
    expect(batches.length).toBeGreaterThan(1);
    expect(Math.max(...batches)).toBeLessThanOrEqual(50);
  });

  it("says a full tranche needs its rounds until they are in the game", async () => {
    const ids = SURVEY_QUESTIONS.filter((q) => q.tranche === 1).map((q) => q.id);
    await db().query(`insert into crowd_survey_progress select unnest($1::text[]), 100`, [ids]);
    const full = async () => (await overview()).tranches[0];
    expect(await full()).toMatchObject({ status: "full", addRounds: true, fillsAtMs: null });
    // Rounds from a handful of people (typed in for a rehearsal) aren't the tranche's rounds.
    world.rounds = ids.map((id) => ({ id, people: 8 }));
    expect((await full()).addRounds).toBe(true);
    world.rounds = ids.slice(0, Math.ceil(ids.length / 2)).map((id) => ({ id, people: 103 }));
    expect((await full()).addRounds).toBe(false);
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
    await drop("bar");
    const out = await exportSurvey();
    expect(out.answers).toBe(4);
    expect(out.csv).not.toMatch(/Wine|Water/);
  });

  it("is empty, not stale, once nobody counts", async () => {
    await sixPeople();
    for (const source of ["reddit", "bar", null]) await drop(source);
    const out = await exportSurvey();
    expect(out.answers).toBe(0);
    expect(readRawTable(out.csv, sheetFor()).answers).toEqual({});
  });
});
