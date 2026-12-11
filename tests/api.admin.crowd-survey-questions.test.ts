import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SurveyAdminQuestion, SurveyQuestionList } from "@/lib/crowdSourced/survey/adminTypes";

// The survey questions' admin route on the real SQL (PGlite), seed included. Nothing here contacts Supabase.
// docs/crowd-survey-question-admin-plan.md Phase 3 (D110–D115).
const require = createRequire(import.meta.url);
const sql = require("../scripts/test-crowd-survey-sql.cjs") as {
  setup: (db: PGlite) => Promise<void>;
  call: (db: PGlite, name: string, args: Record<string, unknown>) => Promise<unknown>;
  advanceClock: (db: PGlite, ms: number) => Promise<unknown>;
};

const world = vi.hoisted(() => ({
  db: null as unknown,
  admin: true,
  rounds: [] as string[],
  calls: [] as string[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/adminAuth", () => ({
  requireAdminAuth: async () =>
    world.admin ? { ok: true, authUserId: "a", adminUsername: "andrew" } : { ok: false, status: 401, error: "Admin login required." },
}));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    rpc: async (name: string, args: Record<string, unknown>) => {
      world.calls.push(name);
      try {
        const data = await sql.call(world.db as PGlite, name, JSON.parse(JSON.stringify(args)) as Record<string, unknown>);
        return { data: JSON.parse(JSON.stringify(data)), error: null };
      } catch (error) {
        return { data: null, error: { message: String(error), code: "XX000" } };
      }
    },
    // The one table read: which rounds are in the game (every round there has people > 0).
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        gte: () => query,
        in: (_column: string, ids: string[]) =>
          Promise.resolve({ data: world.rounds.filter((id) => ids.includes(id)).map((id) => ({ id })), error: null }),
      };
      return query;
    },
  },
}));

const { GET, POST, PATCH, DELETE } = await import("@/app/api/admin/crowd-survey/questions/route");
const { readSurveyQuestions, forgetSurveyQuestions, newShareCode } = await import("@/lib/crowdSourced/server/survey");

const URL_BASE = "https://x.test/api/admin/crowd-survey/questions";
const db = (): PGlite => world.db as PGlite;
type Body = Record<string, unknown>;
const call = async (handler: (r: Request) => Promise<Response>, method: string, body?: unknown, query = "") => {
  const response = await handler(new Request(`${URL_BASE}${query}`, {
    method, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  }));
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  return { status: response.status, body: (await response.json()) as Body };
};
const list = async (query = "") => (await call(GET, "GET", undefined, query)).body as Body & SurveyQuestionList;
const add = (body: unknown) => call(POST, "POST", body);
const edit = (body: unknown) => call(PATCH, "PATCH", body);
const remove = (body: unknown) => call(DELETE, "DELETE", body);
const row = async (id: string): Promise<SurveyAdminQuestion> => (await list(`?search=${id}`)).questions[0];

const FIELDS = { question: "What do you order when someone else is paying?", topic: "Bar life", style: "standard", tranche: 1 };

let people = 0;
const answerFrom = async (questionId: string, text: string | null): Promise<void> => {
  people += 1;
  const hash = String(people).padStart(64, "0");
  await sql.call(db(), "crowd_survey_start", { p_respondent_hash: hash, p_codes: [newShareCode()], p_source: null, p_ref_code: null });
  await sql.advanceClock(db(), 2000);
  await sql.call(db(), "crowd_survey_answer", {
    p_respondent_hash: hash, p_question_id: questionId, p_answer: text, p_normalized: text?.toLowerCase() ?? null,
    p_flagged: false, p_skipped: text === null, p_min_gap_ms: 1500, p_minute_max: 1000, p_day_max: 1000,
  });
};

let seeded = 0;
let lastId = 0;

beforeAll(async () => {
  world.db = new PGlite();
  await sql.setup(db());
  seeded = (await db().query<{ n: number }>("select count(*)::int as n from crowd_survey_questions")).rows[0].n;
  lastId = (await db().query<{ last_id: number }>("select last_id from crowd_survey_questions_meta")).rows[0].last_id;
});
afterAll(async () => {
  await db().close();
});
beforeEach(() => {
  world.admin = true;
  world.rounds = [];
  world.calls = [];
  forgetSurveyQuestions();
});

describe("the door", () => {
  it("is for admins only, and touches nothing for anyone else", async () => {
    world.admin = false;
    expect((await call(GET, "GET")).status).toBe(401);
    expect((await add(FIELDS)).status).toBe(401);
    expect((await edit({ ...FIELDS, id: "cs-208", ask: true })).status).toBe(401);
    expect((await remove({ id: "cs-208", answers: 0 })).status).toBe(401);
    expect(world.calls).toEqual([]);
  });
});

describe("the list", () => {
  it("pages every question, asked or off, in sheet order, 50 at a time", async () => {
    const page1 = await list();
    expect(page1).toMatchObject({ ok: true, total: seeded, page: 1, pageSize: 50 });
    expect(page1.questions).toHaveLength(50);
    const page2 = await list("?page=2");
    expect(page2.questions[0].id).not.toBe(page1.questions[0].id);
    expect(new Set([...page1.questions, ...page2.questions].map((q) => q.id)).size).toBe(100);
    expect((await list(`?page=${Math.ceil(seeded / 50)}`)).questions).toHaveLength(seeded % 50 || 50);
    expect((await list("?page=9999")).questions).toEqual([]);
    expect(page1.topics.length).toBeGreaterThan(3);
    expect(page1.tranches).toEqual(expect.arrayContaining([1, 2]));
    // A switched-off row is listed, off.
    expect(await row("cs-201")).toMatchObject({ id: "cs-201", ask: false });
  });

  it("filters by tranche and by text; a bad page or tranche is ignored", async () => {
    const two = await list("?tranche=2");
    expect(two.total).toBeGreaterThan(0);
    expect(two.questions.every((q) => q.tranche === 2)).toBe(true);
    const found = await list(`?search=${encodeURIComponent("DATING PROFILE")}`);
    expect(found.total).toBeGreaterThan(0);
    expect(found.questions.every((q) => /dating profile/i.test(q.question) || /dating profile/i.test(q.topic))).toBe(true);
    expect(await list("?page=-3&tranche=abc")).toMatchObject({ page: 1, total: seeded });
  });

  it("shows each question's answers (not skips), people and whether it's in the game", async () => {
    await answerFrom("cs-208", "Beer");
    await answerFrom("cs-208", null);
    world.rounds = ["cs-208"];
    expect(await row("cs-208")).toMatchObject({ answers: 1, people: 1, inGame: true });
    expect(await row("cs-209")).toMatchObject({ answers: 0, people: 0, inGame: false });
  });
});

describe("add", () => {
  it("returns the next id above any ever used, asked at once, last in the list", async () => {
    const { status, body } = await add({ ...FIELDS, question: "  What   do you order when\nsomeone else is paying?  " });
    expect(status).toBe(200);
    expect(body).toEqual({ ok: true, id: `cs-${lastId + 1}`, similar: [] });
    expect(await row(`cs-${lastId + 1}`)).toMatchObject({ question: FIELDS.question, ask: true, answers: 0, inGame: false });
    // This instance shows it at once (the reader was forgotten), not a minute later.
    expect((await readSurveyQuestions()).some((q) => q.id === `cs-${lastId + 1}`)).toBe(true);
    expect((await add({ ...FIELDS, question: FIELDS.question.toUpperCase() })).body).toEqual({ ok: false, error: "Already a question." });
  });

  it("refuses what the sheet would, saying why", async () => {
    const cases: [Body, string][] = [
      [{ question: " " }, "question is empty"],
      [{ question: "x".repeat(121) }, "question is over 120 characters"],
      [{ question: "What gets the biggest buzzer at a game show?" }, "question uses another show's words"],
      [{ topic: "" }, "topic is empty"],
      [{ topic: "t".repeat(41) }, "topic is over 40 characters"],
      [{ style: "mild" }, 'style "mild" must be standard or spicy'],
      [{ tranche: 0 }, "tranche must be a whole number above 0"],
      [{ tranche: "2" }, "tranche must be a whole number above 0"],
    ];
    for (const [change, problem] of cases) {
      const { status, body } = await add({ ...FIELDS, question: "A fine new question?", ...change });
      expect(status, problem).toBe(400);
      expect(body, problem).toEqual({ ok: false, error: "Check the question.", problems: [problem] });
    }
    expect((await call(POST, "POST", "not json")).status).toBe(400);
    expect(world.calls.filter((name) => name === "crowd_survey_question_add")).toEqual([]);
  });

  it("with no tranche, goes to the highest tranche being asked now", async () => {
    const { tranche: _omitted, ...noTranche } = FIELDS;
    const { status, body } = await add({ ...noTranche, question: "What do you order with no tranche given?" });
    expect(status).toBe(200);
    // Nobody has answered yet, so tranche 1 is the one being asked.
    expect((await row(body.id as string)).tranche).toBe(1);
  });

  it("with nothing being asked, goes to the highest tranche over every question, on or off (CR-A.2 F4)", async () => {
    const { rows } = await db().query<{ top: number }>("select max(tranche)::int as top from crowd_survey_questions");
    const top = rows[0].top;
    expect(top).toBeGreaterThan(1);
    await db().query("update crowd_survey_questions set ask = false");
    forgetSurveyQuestions();
    try {
      const { tranche: _omitted, ...noTranche } = FIELDS;
      const { status, body } = await add({ ...noTranche, question: "What do you order when the whole survey is off?" });
      expect(status).toBe(200);
      expect((await row(body.id as string)).tranche).toBe(top);
    } finally {
      await db().query("update crowd_survey_questions set ask = true");
      forgetSurveyQuestions();
    }
  });

  it("warns, never blocks, when another question looks like the same one", async () => {
    const twin = (await db().query<{ id: string; question: string }>(
      "select id, question from crowd_survey_questions where id = 'cs-172'",
    )).rows[0];
    const { status, body } = await add({ ...FIELDS, question: twin.question.replace(/\?$/, " ever?") });
    expect(status).toBe(200);
    expect(body.similar).toEqual(expect.arrayContaining([twin]));
  });
});

describe("edit", () => {
  it("rewords and moves a question and keeps its answers (D111)", async () => {
    await answerFrom("cs-210", "Pizza");
    const before = await row("cs-210");
    const { status, body } = await edit({ ...before, question: "Reworded: what do you eat at midnight?", tranche: 3, style: "spicy" });
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: true, id: "cs-210" });
    expect(await row("cs-210")).toMatchObject({ question: "Reworded: what do you eat at midnight?", tranche: 3, style: "spicy", answers: 1 });
  });

  it("with no tranche, keeps the question's own", async () => {
    const q = await row("cs-217");
    const { tranche: _omitted, ...rest } = { ...q, question: "Reworded with no tranche sent?" };
    expect((await edit(rest)).status).toBe(200);
    expect(await row("cs-217")).toMatchObject({ question: "Reworded with no tranche sent?", tranche: q.tranche });
    expect((await edit({ ...rest, id: "cs-99999", question: "Nobody has asked this either?" })).status).toBe(404);
  });

  it("switches a question off and on; off is gone from the survey at once", async () => {
    const q = await row("cs-211");
    expect((await edit({ ...q, ask: false })).status).toBe(200);
    expect((await readSurveyQuestions()).some((x) => x.id === "cs-211")).toBe(false);
    expect((await edit({ ...q, ask: true })).status).toBe(200);
    expect((await readSurveyQuestions()).some((x) => x.id === "cs-211")).toBe(true);
  });

  it("refuses an unknown id, a bad field, a missing on/off and another question's text", async () => {
    const q = await row("cs-212");
    expect((await edit({ ...q, id: "cs-99999", question: "Nobody has asked this yet?" })).body).toEqual({ ok: false, error: "Question not found." });
    expect((await edit({ ...q, id: "drop table" })).status).toBe(404);
    expect((await edit({ ...q, style: "loud" })).status).toBe(400);
    expect((await edit({ ...q, ask: "yes" })).body).toEqual({ ok: false, error: "Check the question.", problems: ["ask must be true or false"] });
    const other = await row("cs-213");
    expect((await edit({ ...q, question: other.question })).status).toBe(409);
  });
});

// CR1.1 (F1): the admin refuses what the sheet's build would call "question is already in the sheet" (questionKey),
// not only an exact lower-case match; a question's own text with a full stop is still itself.
describe("duplicates by the sheet's key", () => {
  it("refuses another question's text with punctuation; an edit of itself passes", async () => {
    const q = await row("cs-214");
    const before = world.calls.length;
    const { status, body } = await add({ ...FIELDS, question: `${q.question.replace(/\?$/, "")}.` });
    expect(status).toBe(409);
    expect(body).toEqual({ ok: false, error: "Already a question." });
    expect(world.calls.slice(before)).not.toContain("crowd_survey_question_add");
    const other = await row("cs-215");
    expect((await edit({ ...q, question: `${other.question.replace(/\?$/, "")}!` })).body).toEqual({ ok: false, error: "Already a question." });
    expect((await edit({ ...q, question: `${q.question.replace(/\?$/, "")}.` })).status).toBe(200);
  });
});

describe("delete (D112)", () => {
  it("refuses a stale count, then deletes the question and every answer, and the id never returns", async () => {
    await answerFrom("cs-214", "Tacos");
    await answerFrom("cs-214", "tacos");
    await answerFrom("cs-214", null);
    const shown = await row("cs-214");
    expect(shown.answers).toBe(2);
    await answerFrom("cs-214", "Burgers");

    const stale = await remove({ id: "cs-214", answers: shown.answers });
    expect(stale).toEqual({ status: 409, body: { ok: false, error: "Answers changed. Check again.", answers: 3 } });
    expect((await row("cs-214")).id).toBe("cs-214");

    const done = await remove({ id: "cs-214", answers: 3 });
    expect(done).toEqual({ status: 200, body: { ok: true, id: "cs-214", answers: 3, people: 3 } });
    expect((await list("?search=cs-214")).total).toBe(0);
    expect((await db().query("select 1 from crowd_survey_answers where question_id = 'cs-214'")).rows).toEqual([]);
    expect((await readSurveyQuestions()).some((q) => q.id === "cs-214")).toBe(false);
    expect((await remove({ id: "cs-214", answers: 0 })).status).toBe(404);
    const next = (await add({ ...FIELDS, question: "Brand new after a delete?" })).body.id as string;
    expect(Number(next.slice(3))).toBeGreaterThan(lastId);
  });

  it("needs the count shown, always", async () => {
    for (const answers of [undefined, null, -1, 1.5, "0"]) {
      expect((await remove({ id: "cs-215", answers })).status, String(answers)).toBe(400);
    }
    expect(world.calls).not.toContain("crowd_survey_question_delete");
    expect((await row("cs-215")).id).toBe("cs-215");
  });

  it("leaves a round already in the game alone", async () => {
    world.rounds = ["cs-216"];
    expect((await row("cs-216")).inGame).toBe(true);
    expect((await remove({ id: "cs-216", answers: 0 })).status).toBe(200);
    expect(world.rounds).toEqual(["cs-216"]);
  });
});
