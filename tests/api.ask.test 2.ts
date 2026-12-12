import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// The survey page's routes on the real SQL, in an isolated PostgreSQL (PGlite). Nothing here contacts Supabase.
// docs/crowd-sourced-plan.md S1 steps 5, 7 and 11.
const require = createRequire(import.meta.url);
const sql = require("../scripts/test-crowd-survey-sql.cjs") as {
  setup: (db: PGlite) => Promise<void>;
  call: (db: PGlite, name: string, args: Record<string, unknown>) => Promise<unknown>;
  advanceClock: (db: PGlite, ms: number) => Promise<unknown>;
};

// `claims`: the limiter's ledger, rows per hashed address and bucket. Windows don't expire here.
// `reads`: what crowd_survey_questions_read sent back; `questionsDown`: that call fails.
const world = {
  db: null as PGlite | null, limited: false, calls: [] as string[], claims: new Map<string, number>(),
  reads: [] as { version: number; questions?: unknown[] }[], questionsDown: false,
};

vi.mock("server-only", () => ({}));
// BotID (CR3.1, F33): human unless a test says otherwise.
const bot = { verdict: "human" as "human" | "bot" | "error" };
vi.mock("botid/server", () => ({
  checkBotId: async () => {
    if (bot.verdict === "error") throw new Error("VERCEL_OIDC_TOKEN is not set");
    return { isBot: bot.verdict === "bot", isHuman: bot.verdict === "human", isVerifiedBot: false, bypassed: false };
  },
}));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    rpc: async (name: string, args: Record<string, unknown>) => {
      world.calls.push(name);
      if (name === "claim_signup_attempt") {
        const hash = String(args.p_ip_hash);
        const used = world.claims.get(hash) ?? 0;
        const allowed = !world.limited && used < Number(args.p_max);
        if (allowed) world.claims.set(hash, used + 1);
        return { data: [{ allowed, retry_after_seconds: allowed ? 0 : 30 }], error: null };
      }
      if (name === "crowd_survey_questions_read" && world.questionsDown) return { data: null, error: { message: "down", code: "XX000" } };
      try {
        const data = await sql.call(world.db as PGlite, name, JSON.parse(JSON.stringify(args)) as Record<string, unknown>);
        if (name === "crowd_survey_questions_read") world.reads.push(JSON.parse(JSON.stringify(data)));
        return { data: JSON.parse(JSON.stringify(data)), error: null };
      } catch (error) {
        return { data: null, error: { message: String(error), code: "XX000" } };
      }
    },
  },
}));

const { POST: start } = await import("@/app/api/ask/start/route");
const { POST: answerRoute } = await import("@/app/api/ask/answer/route");
const { POST: next } = await import("@/app/api/ask/next/route");
const { forgetSurveyCounts, forgetSurveyQuestions, readSurveyQuestions } = await import("@/lib/crowdSourced/server/survey");
const { hashRequesterIp } = await import("@/lib/rateLimit");

let clock = Date.parse("2026-12-10T20:00:00Z");
const tick = async (ms: number): Promise<void> => {
  clock += ms;
  await sql.advanceClock(world.db as PGlite, ms);
};

const ADDRESS = "203.0.113.9";
const OTHER_ADDRESS = "198.51.100.4";
const post = (body: unknown, cookie?: string, contentType = "application/json", address = ADDRESS): Request =>
  new Request("https://hightopchallenge.com/api/ask/x", {
    method: "POST",
    headers: { "content-type": contentType, "x-forwarded-for": address, ...(cookie ? { cookie: `tp_ask=${cookie}` } : {}) },
    body: JSON.stringify(body),
  });

interface Served { ok: boolean; code: string; answered: number; questions: { id: string; question: string }[]; sitting: string }

/** A new person: their cookie and first sitting. */
const newPerson = async (body: Record<string, unknown> = {}, address = ADDRESS): Promise<{ cookie: string; served: Served }> => {
  const response = await start(post({ adult: true, ...body }, undefined, "application/json", address));
  expect(response.status).toBe(200);
  const cookie = /tp_ask=([^;]+)/.exec(response.headers.get("set-cookie") ?? "")?.[1] ?? "";
  return { cookie, served: (await response.json()) as Served };
};

const answer = async (cookie: string, sitting: string, questionId: string, text: string | null, extra: object = {}, address = ADDRESS) => {
  const body = { sitting, questionId, ...(text === null ? { skip: true } : { answer: text }), ...extra };
  const response = await answerRoute(post(body, cookie, "application/json", address));
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
};

const rows = async <T>(text: string, params: unknown[] = []): Promise<T[]> => ((await (world.db as PGlite).query(text, params)).rows as T[]);

beforeAll(async () => {
  world.db = new PGlite();
  await sql.setup(world.db);
});
afterAll(async () => {
  await world.db?.close();
});
beforeEach(async () => {
  vi.stubEnv("CROWD_SURVEY_ENABLED", "true");
  vi.stubEnv("SESSION_SECRET", "test-secret");
  vi.spyOn(Date, "now").mockImplementation(() => clock);
  world.limited = false;
  world.calls = [];
  world.claims.clear();
  world.reads = [];
  world.questionsDown = false;
  forgetSurveyCounts();
  forgetSurveyQuestions();
  await world.db?.exec("truncate crowd_survey_answers, crowd_survey_progress, crowd_survey_respondents");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the switch", () => {
  it("off, every route is a 404 and nothing is read", async () => {
    vi.stubEnv("CROWD_SURVEY_ENABLED", "");
    for (const route of [start, answerRoute, next]) expect((await route(post({ adult: true }))).status).toBe(404);
    expect(world.calls).toEqual([]);
  });

  it("takes JSON only", async () => {
    expect((await start(post({ adult: true }, undefined, "text/plain"))).status).toBe(415);
  });
});

describe("start", () => {
  it("needs the 18+ tap from someone new", async () => {
    const response = await start(post({}));
    expect(response.status).toBe(400);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await rows("select * from crowd_survey_respondents")).toEqual([]);
  });

  it("sets a private cookie, makes the person with where they came from, and serves ten questions and nothing else", async () => {
    const response = await start(post({ adult: true, s: "Reddit-SampleSize" }));
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/^tp_ask=[A-Za-z0-9_-]{43};/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Path=\/api\/ask/);
    expect(setCookie).toMatch(/SameSite=lax/i);
    expect(setCookie).toMatch(/Max-Age=31536000/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const served = (await response.json()) as Served;
    expect(served.code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    expect(served.answered).toBe(0);
    expect(served.questions).toHaveLength(10);
    for (const q of served.questions) expect(Object.keys(q)).toEqual(["id", "question"]);
    const [person] = await rows<{ respondent_hash: string; source: string; generation: number }>("select * from crowd_survey_respondents");
    expect(person).toMatchObject({ source: "reddit-samplesize", generation: 0, ref_code: null, status: "ok" });
    // Only the HMAC of the cookie is kept.
    const cookie = /tp_ask=([^;]+)/.exec(setCookie)?.[1] ?? "";
    expect(person.respondent_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(person)).not.toContain(cookie);
  });

  it("knows a returning person by their cookie: same code, no new cookie, no new row, no rate limit spent", async () => {
    const { cookie, served } = await newPerson();
    world.calls = [];
    const again = await start(post({}, cookie));
    expect(again.headers.get("set-cookie")).toBeNull();
    expect(((await again.json()) as Served).code).toBe(served.code);
    expect(await rows("select * from crowd_survey_respondents")).toHaveLength(1);
    expect(world.calls).not.toContain("claim_signup_attempt");
  });

  it("follows a share code a generation down; a bad or unknown one is ignored", async () => {
    const first = await newPerson();
    const second = await newPerson({ r: first.served.code.toLowerCase() });
    await newPerson({ r: second.served.code });
    await newPerson({ r: "zz" });
    // Well formed, but nobody's.
    const taken = new Set((await rows<{ code: string }>("select code from crowd_survey_respondents")).map((r) => r.code));
    await newPerson({ r: ["222222", "333333", "444444"].find((code) => !taken.has(code)) });
    const people = await rows<{ code: string; ref_code: string | null; generation: number }>("select code, ref_code, generation from crowd_survey_respondents order by created_at, generation");
    expect(people.map((p) => p.generation).sort()).toEqual([0, 0, 0, 1, 2]);
    expect(people.find((p) => p.code === second.served.code)?.ref_code).toBe(first.served.code);
  });

  it("gives two people different orders", async () => {
    const a = await newPerson();
    const b = await newPerson();
    expect(a.served.questions.map((q) => q.id)).not.toEqual(b.served.questions.map((q) => q.id));
  });

  it("is rate limited by address for someone new", async () => {
    world.limited = true;
    const response = await start(post({ adult: true }));
    expect(response.status).toBe(429);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await rows("select * from crowd_survey_respondents")).toEqual([]);
  });

  it("a form-filling bot gets a believable answer, no cookie, and nothing is kept", async () => {
    const response = await start(post({ adult: true, website: "http://spam" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await rows("select * from crowd_survey_respondents")).toEqual([]);
  });
});

// CR3.1 (F28): one address can't fill a tranche on its own. D109.
describe("limits by address", () => {
  const spend = (bucket: "crowdSurveyAnswerIpDay" | "crowdSurveyStartIpDay", used: number): void => {
    world.claims.set(hashRequesterIp(bucket, ADDRESS), used);
  };

  it("takes 2,000 answers and skips a day from one address, and a second address still saves", async () => {
    const a = await newPerson();
    const b = await newPerson({}, OTHER_ADDRESS);
    spend("crowdSurveyAnswerIpDay", 1_999);
    await tick(2000);
    expect((await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "Last one")).body).toMatchObject({ ok: true, total: 1 });
    await tick(2000);
    const limited = { status: 429, body: { ok: false, code: "limited" } };
    expect(await answer(a.cookie, a.served.sitting, a.served.questions[1].id, "Too many")).toEqual(limited);
    expect(await answer(a.cookie, a.served.sitting, a.served.questions[2].id, null)).toEqual(limited);
    expect((await answer(b.cookie, b.served.sitting, b.served.questions[0].id, "Elsewhere", {}, OTHER_ADDRESS)).status).toBe(200);
    expect(await rows("select answer from crowd_survey_answers order by answer")).toEqual([{ answer: "Elsewhere" }, { answer: "Last one" }]);
  });

  it("a request that saves nothing doesn't use the address's budget", async () => {
    const a = await newPerson();
    const [first] = a.served.questions;
    spend("crowdSurveyAnswerIpDay", 1_999);
    // Too soon after it was served.
    await answer(a.cookie, a.served.sitting, first.id, "Fast");
    await tick(2000);
    expect((await answer(a.cookie, a.served.sitting, first.id, "")).body).toEqual({ ok: false, code: "length" });
    expect((await answer(a.cookie, a.served.sitting, "cs-99999", "Hi")).body).toEqual({ ok: false, code: "unknown_question" });
    expect((await answer(a.cookie, "nonsense", first.id, "Hi")).body).toEqual({ ok: false, code: "stale" });
    await answer(a.cookie, a.served.sitting, first.id, "Hi", { website: "x" });
    expect(await answer(a.cookie, a.served.sitting, first.id, "Real")).toMatchObject({ status: 200, body: { ok: true, total: 1 } });
  });

  it("makes at most 60 new people a day from one address", async () => {
    spend("crowdSurveyStartIpDay", 59);
    await newPerson();
    const response = await start(post({ adult: true }));
    expect(response.status).toBe(429);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await rows("select * from crowd_survey_respondents")).toHaveLength(1);
    await newPerson({}, OTHER_ADDRESS);
  });
});

describe("answer", () => {
  it("saves it and says only how many gave the same answer, of how many", async () => {
    const a = await newPerson();
    await tick(2000);
    expect(await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "  Beer  ")).toEqual({ status: 200, body: { ok: true, same: 1, total: 1 } });
    const stored = await rows<{ answer: string; normalized: string; flagged: boolean }>("select answer, normalized, flagged from crowd_survey_answers");
    expect(stored).toEqual([{ answer: "Beer", normalized: "beer", flagged: false }]);
    expect(await rows("select people from crowd_survey_progress")).toEqual([{ people: 1 }]);
  });

  it("counts others who gave the same answer, and never sends theirs", async () => {
    const a = await newPerson();
    const id = a.served.questions[0].id;
    // Two people who answered before, straight through the SQL.
    for (const [n, text] of [[1, "beer"], [2, "wine"]] as const) {
      const hash = String(n).padStart(64, "0");
      await sql.call(world.db as PGlite, "crowd_survey_start", { p_respondent_hash: hash, p_codes: [n === 1 ? "222222" : "333333"], p_source: null, p_ref_code: null });
      await sql.call(world.db as PGlite, "crowd_survey_answer", {
        p_respondent_hash: hash, p_question_id: id, p_answer: text, p_normalized: text, p_flagged: false, p_skipped: false,
        p_min_gap_ms: 1500, p_minute_max: 30, p_day_max: 200,
      });
    }
    await tick(2000);
    expect(await answer(a.cookie, a.served.sitting, id, "Beers")).toEqual({ status: 200, body: { ok: true, same: 2, total: 3 } });
    // A repeat answers for the first answer: nothing changes, and no text comes back.
    await tick(2000);
    const repeat = await answer(a.cookie, a.served.sitting, id, "Wine");
    expect(repeat).toEqual({ status: 200, body: { ok: true, same: 2, total: 3 } });
    expect(await rows("select people from crowd_survey_progress")).toEqual([{ people: 3 }]);
  });

  it("saves flagged text, counts it, and never echoes it", async () => {
    const a = await newPerson();
    await tick(2000);
    const result = await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "porn");
    expect(result.body).toEqual({ ok: true, same: 1, total: 1 });
    expect(await rows("select flagged from crowd_survey_answers")).toEqual([{ flagged: true }]);
  });

  it("a repeat changes nothing and gives the first answer's counts", async () => {
    const a = await newPerson();
    const id = a.served.questions[0].id;
    await tick(2000);
    const first = await answer(a.cookie, a.served.sitting, id, "Tacos");
    await tick(2000);
    expect(await answer(a.cookie, a.served.sitting, id, "Pizza")).toEqual(first);
    expect(await rows("select answer from crowd_survey_answers")).toEqual([{ answer: "Tacos" }]);
    expect(await rows("select people from crowd_survey_progress")).toEqual([{ people: 1 }]);
  });

  it("refuses an answer too soon after the question was served, quietly", async () => {
    const a = await newPerson();
    await tick(1000);
    expect(await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "Fast")).toEqual({ status: 200, body: { ok: true } });
    expect(await rows("select * from crowd_survey_answers")).toEqual([]);
  });

  it("refuses an answer too soon after the last one, quietly", async () => {
    const a = await newPerson();
    await tick(2000);
    await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "One");
    await tick(500);
    expect(await answer(a.cookie, a.served.sitting, a.served.questions[1].id, "Two")).toEqual({ status: 200, body: { ok: true } });
    expect(await rows("select answer from crowd_survey_answers")).toEqual([{ answer: "One" }]);
  });

  it("refuses an empty or over-long answer", async () => {
    const a = await newPerson();
    await tick(2000);
    for (const text of ["", "   ", "!!!", "x".repeat(61)]) {
      expect((await answer(a.cookie, a.served.sitting, a.served.questions[0].id, text)).body).toEqual({ ok: false, code: "length" });
    }
    expect((await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "x".repeat(60))).status).toBe(200);
  });

  it("takes only a question served in this sitting, with this person's own sitting", async () => {
    const a = await newPerson();
    const b = await newPerson();
    await tick(2000);
    const unserved = (await readSurveyQuestions()).find((q) => !a.served.questions.some((s) => s.id === q.id))?.id;
    expect((await answer(a.cookie, a.served.sitting, unserved ?? "", "Hi")).body).toEqual({ ok: false, code: "unknown_question" });
    expect((await answer(a.cookie, a.served.sitting, "cs-99999", "Hi")).body).toEqual({ ok: false, code: "unknown_question" });
    expect((await answer(a.cookie, a.served.sitting, "__proto__", "Hi")).body).toEqual({ ok: false, code: "unknown_question" });
    // b's sitting doesn't work for a, nor a forged one.
    expect((await answer(a.cookie, b.served.sitting, b.served.questions[0].id, "Hi")).body).toEqual({ ok: false, code: "stale" });
    const [at, ids, sig] = a.served.sitting.split(".");
    const forged = `${at}.${ids.replace(a.served.questions[0].id, unserved ?? "")}.${sig}`;
    expect((await answer(a.cookie, forged, unserved ?? "", "Hi")).body).toEqual({ ok: false, code: "stale" });
    expect((await answer(a.cookie, `${Number(at) - 100_000}.${ids}.${sig}`, a.served.questions[0].id, "Hi")).body).toEqual({ ok: false, code: "stale" });
    // A day later the sitting is over.
    await tick(25 * 60 * 60 * 1000);
    expect((await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "Hi")).body).toEqual({ ok: false, code: "stale" });
    expect(await rows("select * from crowd_survey_answers")).toEqual([]);
  });

  it("needs the cookie", async () => {
    const a = await newPerson();
    await tick(2000);
    const response = await answerRoute(post({ sitting: a.served.sitting, questionId: a.served.questions[0].id, answer: "Hi" }));
    expect(response.status).toBe(401);
  });

  it("a bot's hidden field: quiet, nothing kept", async () => {
    const a = await newPerson();
    await tick(2000);
    expect(await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "Hi", { website: "x" })).toEqual({ status: 200, body: { ok: true } });
    expect(await rows("select * from crowd_survey_answers")).toEqual([]);
  });

  it("holds one person to 30 a minute and 200 a day", async () => {
    const a = await newPerson();
    const [{ respondent_hash: hash }] = await rows<{ respondent_hash: string }>("select respondent_hash from crowd_survey_respondents");
    await world.db?.query(
      // Real ids (the answers' foreign key), never one served here.
      `insert into crowd_survey_answers (question_id, respondent_hash, skipped, created_at)
       select id, $1, true, public.test_now() - interval '2 seconds'
       from crowd_survey_questions where id <> all ($2) order by position limit 30`,
      [hash, a.served.questions.map((q) => q.id)],
    );
    await tick(2000);
    expect(await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "Hi")).toEqual({ status: 429, body: { ok: false, code: "limited" } });
    await tick(60_000);
    expect((await answer(a.cookie, a.served.sitting, a.served.questions[0].id, "Hi")).status).toBe(200);
    await world.db?.query(
      `insert into crowd_survey_answers (question_id, respondent_hash, skipped, created_at)
       select id, $1, true, public.test_now() - interval '2 hours'
       from crowd_survey_questions where id <> all ($2) order by position offset 30 limit 200`,
      [hash, a.served.questions.map((q) => q.id)],
    );
    expect((await answer(a.cookie, a.served.sitting, a.served.questions[1].id, "Hi")).status).toBe(429);
  });

  it("a skip is kept so it isn't asked again, and counts for nobody", async () => {
    const a = await newPerson();
    const skipped = a.served.questions[0].id;
    expect(await answer(a.cookie, a.served.sitting, skipped, null)).toEqual({ status: 200, body: { ok: true, skipped: true } });
    expect(await rows("select * from crowd_survey_progress")).toEqual([]);
    for (let i = 0; i < 20; i += 1) {
      const more = (await (await next(post({}, a.cookie))).json()) as Served;
      expect(more.questions.map((q) => q.id)).not.toContain(skipped);
    }
  });
});

describe("next", () => {
  it("serves ten more, none already answered, with the person's count", async () => {
    const a = await newPerson();
    await tick(2000);
    for (const [i, q] of a.served.questions.entries()) {
      await answer(a.cookie, a.served.sitting, q.id, `Answer ${i}`);
      await tick(2000);
    }
    const more = (await (await next(post({}, a.cookie))).json()) as Served;
    expect(more.answered).toBe(10);
    expect(more.questions).toHaveLength(10);
    expect(more.questions.filter((q) => a.served.questions.some((s) => s.id === q.id))).toEqual([]);
  });

  it("needs a person: no cookie, or an unknown one, is told to start", async () => {
    expect((await next(post({}))).status).toBe(401);
    expect((await next(post({}, "A".repeat(43)))).status).toBe(401);
    expect(await rows("select * from crowd_survey_respondents")).toEqual([]);
  });

  it("reads the counts at most once a minute per server", async () => {
    const a = await newPerson();
    world.calls = [];
    await next(post({}, a.cookie));
    await next(post({}, a.cookie));
    expect(world.calls.filter((c) => c === "crowd_survey_counts")).toEqual([]);
    clock += 61_000;
    await next(post({}, a.cookie));
    expect(world.calls.filter((c) => c === "crowd_survey_counts")).toHaveLength(1);
  });
});

describe("questions from the database (docs/crowd-survey-question-admin-plan.md Phase 2, D110)", () => {
  const edit = (id: string, change: { question?: string; ask?: boolean }) =>
    rows<{ question: string; topic: string; style: string; tranche: number }>(
      "select question, topic, style, tranche from crowd_survey_questions where id = $1", [id],
    ).then(([q]) => sql.call(world.db as PGlite, "crowd_survey_question_edit", {
      p_id: id, p_question: change.question ?? q.question, p_topic: q.topic, p_style: q.style, p_tranche: q.tranche,
      p_ask: change.ask ?? true, p_by: "test",
    }));

  it("checks the version at most once a minute per server, and reads the list again only after an edit", async () => {
    const a = await newPerson();
    await next(post({}, a.cookie));
    expect(world.reads).toHaveLength(1);
    expect(world.reads[0].questions?.length).toBeGreaterThan(100);
    clock += 61_000;
    await next(post({}, a.cookie));
    expect(world.reads).toHaveLength(2);
    expect(world.reads[1], "no edit, no list").toEqual({ version: world.reads[0].version });

    const id = a.served.questions[0].id;
    await edit(id, { question: "A reworded question for this test?" });
    await next(post({}, a.cookie));
    expect(world.reads).toHaveLength(2);
    clock += 61_000;
    expect((await readSurveyQuestions()).find((q) => q.id === id)?.question).toBe("A reworded question for this test?");
    expect(world.reads[2].version).toBe(world.reads[0].version + 1);
    await edit(id, { question: a.served.questions[0].question });
  });

  it("a question switched off or deleted while on screen is refused, and nothing is saved", async () => {
    const a = await newPerson();
    await tick(2000);
    const [off, gone] = a.served.questions;
    await edit(off.id, { ask: false });
    expect(await answer(a.cookie, a.served.sitting, off.id, "Beer")).toEqual({ status: 400, body: { ok: false, code: "unknown_question" } });
    await sql.call(world.db as PGlite, "crowd_survey_question_delete", { p_id: gone.id, p_expected_answers: null });
    expect(await answer(a.cookie, a.served.sitting, gone.id, null)).toEqual({ status: 400, body: { ok: false, code: "unknown_question" } });
    expect(await rows("select * from crowd_survey_answers")).toEqual([]);
    // Switched off: never served again. (The deleted one is gone from the database for the rest of this file.)
    clock += 61_000;
    expect((await readSurveyQuestions()).some((q) => q.id === off.id || q.id === gone.id)).toBe(false);
    await edit(off.id, { ask: true });
  });

  it("can't read the questions: 503, and the next request tries again", async () => {
    world.questionsDown = true;
    expect((await start(post({ adult: true }))).status).toBe(503);
    world.questionsDown = false;
    expect((await start(post({ adult: true }))).status).toBe(200);
  });
});

describe("BotID on arrival (CR3.1, F33)", () => {
  afterEach(() => {
    bot.verdict = "human";
  });

  it("a bot gets no questions and nobody is made", async () => {
    bot.verdict = "bot";
    const response = await start(post({ adult: true }));
    expect(response.status).toBe(200);
    const body = (await response.json()) as Served;
    expect(body.questions).toEqual([]);
    expect(response.headers.get("set-cookie")).toBeNull();
    const made = await (world.db as PGlite).query<{ n: number }>("select count(*)::int as n from crowd_survey_respondents");
    expect(made.rows[0].n).toBe(0);
    expect(world.calls).toEqual([]);
  });

  it("BotID failing lets a person in", async () => {
    bot.verdict = "error";
    const body = (await (await start(post({ adult: true }))).json()) as Served;
    expect(body.questions.length).toBeGreaterThan(0);
  });
});

