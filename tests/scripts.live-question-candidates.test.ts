import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

// Phase 4c nightly Live processing (docs/speed-trivia-backlog-and-quality-plan.md) with an in-memory client, a fake
// bar test and a fake repeat judge. No network, no database. Pool separation: nothing here may touch trivia_questions.
const require = createRequire(import.meta.url);
type Row = Record<string, unknown>;
type Report = { source: string | null; examined: number; rejected: Record<string, number>; waiting: number; skipped: number;
  waitingByKind: Record<string, number>; possibleRepeats: number; stopped: string | null };
const live = require("../lib/question-writer/liveProcess.cjs") as {
  processLiveDay: (input: Row) => Promise<Report>;
  readLiveCorpus: (dir?: string) => Row[];
};
const map = require("../lib/question-variety/map.cjs") as { isoDay: (d: Date) => string };

const TODAY = new Date("2026-11-16T02:20:00Z");
const DAY = map.isoDay(TODAY);
const AREAS = [
  { id: "l-rock", category: "Music", name: "Classic rock", eras: ["1970s", "1980s"], active: true },
  { id: "l-actors", category: "Movies", name: "Actors and performers", eras: ["1990s"], active: true },
  { id: "l-ce", category: "Current Events", name: "Sports", eras: ["Past 12 months"], active: true },
];

const NO_MEMORY = { stops: [], waiting: [], rejected: [], tried: [] };
const memoryClient = ({ run = { source: "chatgpt", model: "gpt-6-astra", received: 1 } as Row | null, list = [] as Row[], inReview = [] as Row[], stats = [] as Row[], requests = [] as Row[], sweepError = null as string | null, memory = NO_MEMORY as Row | null } = {}) => {
  const tables: Record<string, Row[]> = {
    question_writer_runs: run ? [{ game: "live", run_date: DAY, ...run }] : [],
    question_candidates: [
      ...list.map((c) => ({ game: "live", run_date: DAY, status: "received", source: run?.source ?? "chatgpt", created_at: "2026-11-16T00:40:00Z", ...c })),
      ...inReview.map((c) => ({ game: "live", run_date: "2026-11-15", source: "chatgpt", ...c })),
    ],
    question_coverage_areas: AREAS.map((a) => ({ game: "live", ...a })),
    live_conversion_requests: requests,
    // Read-only here (pool separation). Any write to it fails the test: pool separation.
    trivia_questions: [],
  };
  const touched = new Set<string>();
  const rpcs: string[] = [];
  const statKeyCalls: number[] = [];
  const query = (table: string) => {
    touched.add(table);
    if (!tables[table]) throw new Error(`unexpected table ${table}`);
    const filters: ((r: Row) => boolean)[] = [];
    const orders: { k: string; dir: number }[] = [];
    let patch: Row | null = null;
    // Production's row cap: at most 1,000 rows a reply, whatever `limit` or `range` asks for. Rows that tie on every
    // `order` come back in a different order on each page, as Postgres may do.
    const page = (from: number, count: number) => [...rows().slice(from), ...rows().slice(0, from)].sort((a, b) => {
      for (const { k, dir } of orders) {
        const [x, y] = [String(get(a, k) ?? ""), String(get(b, k) ?? "")];
        if (x !== y) return x < y ? -dir : dir;
      }
      return 0;
    }).slice(from, from + Math.min(count, 1000));
    const rows = () => tables[table].filter((r) => filters.every((f) => f(r)));
    // PostgREST JSON paths ("slot->>kind") as well as plain columns.
    const get = (r: Row, k: string) => {
      const [col, key] = k.split("->>");
      return key === undefined ? r[col] : ((r[col] as Row | null | undefined)?.[key] ?? null);
    };
    const builder = {
      select: () => builder,
      eq: (k: string, v: unknown) => { filters.push((r) => get(r, k) === v); return builder; },
      is: (k: string, v: null) => { filters.push((r) => get(r, k) === v); return builder; },
      lte: (k: string, v: string) => { filters.push((r) => String(get(r, k)) <= v); return builder; },
      in: (k: string, v: unknown[]) => { filters.push((r) => v.includes(get(r, k))); return builder; },
      order: (k: string, { ascending = true }: { ascending?: boolean } = {}) => { orders.push({ k, dir: ascending ? 1 : -1 }); return builder; },
      limit: async (n: number) => ({ data: page(0, n), error: null }),
      range: async (from: number, to: number) => ({ data: page(from, to - from + 1), error: null }),
      maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
      update: (p: Row) => {
        if (table === "trivia_questions") throw new Error("Live processing wrote trivia_questions");
        patch = p;
        return builder;
      },
      then: (resolve: (v: unknown) => void) => {
        if (!patch) { resolve({ data: rows(), error: null }); return; }
        for (const r of rows()) Object.assign(r, patch);
        resolve({ data: null, error: null });
      },
    };
    return builder;
  };
  return {
    tables, touched, rpcs, statKeyCalls,
    from: query,
    rpc: async (name: string, args: Row) => {
      rpcs.push(name);
      if (name === "question_subject_stats") {
        const keys = args.p_keys as string[];
        statKeyCalls.push(keys.length);
        // The real RPC's cap (migration 20261115220356).
        if (keys.length > 200) return { data: null, error: { message: "invalid-variety-request" } };
        return { data: stats.filter((s) => keys.includes(s.subjectKey as string)), error: null };
      }
      if (name === "question_writer_memory") return memory ? { data: { ...NO_MEMORY, ...memory }, error: null } : { data: null, error: { message: "boom" } };
      if (name === "live_conversion_sweep") return sweepError ? { data: null, error: { message: sweepError } } : { data: { failed: 0, requeued: 0, done: 0 }, error: null };
      if (name === "question_variety_stats") return { data: { areas: AREAS, cells: [], subjects: [] }, error: null };
      if (name === "question_writer_receive") {
        tables.question_writer_runs.push({ game: "live", run_date: DAY, source: args.p_source, model: args.p_model, received: (args.p_items as Row[]).length });
        (args.p_items as Row[]).forEach((item, i) => tables.question_candidates.push({ id: `fb-${i}`, game: "live", run_date: DAY, status: "received", source: args.p_source, ...item }));
        return { data: { runDate: DAY, received: (args.p_items as Row[]).length, idempotent: false }, error: null };
      }
      throw new Error(`unexpected rpc ${name}`);
    },
  };
};

const payload = (over: Row = {}): Row => ({
  question: "Which band recorded the 1971 song 'Stairway to Heaven'?", answer: "Led Zeppelin", acceptableAnswers: ["Zeppelin"],
  answerIsPerson: false, category: "Music", area: "Classic rock", era: "1970s", subject: "Led Zeppelin", difficulty: "easy", sourceUrl: null, whyTrue: "Led Zeppelin recorded it in 1971.", ...over,
});
const candidate = (id: string, n: number, p: Row, category = "Music") => ({ id, slot: { n, category, area: null, era: null }, payload: p });
const scorer = (scores: Record<string, number> = {}) => () => ({
  scoreBatch: async (rows: Row[]) => rows.map((r) => ({ id: r.id, audience: { version: "bar-test-live-v1", score: scores[r.question as string] ?? 4, familiar: 4, fun: 4, estCorrect: 40, flags: [] } })),
});
const judge = (verdicts: Record<string, Row> = {}) => () => ({
  check: async (c: Row) => verdicts[c.question as string] ?? { verdict: "distinct", how: "free" },
});
const env = { OPENAI_API_KEY: "test" };
const run = (client: ReturnType<typeof memoryClient>, over: Row = {}) => live.processLiveDay({
  client, today: TODAY, env, corpus: [], createScorer: scorer(), createChecker: judge(), createKeyCheck: () => null, ...over,
});
const statusOf = (client: ReturnType<typeof memoryClient>, id: string) => client.tables.question_candidates.find((c) => c.id === id)!;

describe("processLiveDay", () => {
  it("Phase 13: keeps only the accepted answers both key checks confirmed, and records the writer's list and the check", async () => {
    const client = memoryClient({ list: [candidate("c1", 1, payload({ acceptableAnswers: ["Zeppelin", "Led Zep"] }))] });
    const seen: Row[][] = [];
    const report = await run(client, {
      createKeyCheck: () => async (inputs: Row[]) => {
        seen.push(inputs);
        return new Map([["c1", { accepted: ["Led Zep"], dropped: ["Zeppelin"], flag: "unsure", ambiguous: false, note: "Check the year.", model: "gpt-6.1-sol" }]]);
      },
    }) as Report & { keys: Row };
    expect(seen).toEqual([[{ id: "c1", question: payload().question, answer: "Led Zeppelin", forms: ["Zeppelin", "Led Zep"] }]]);
    expect(statusOf(client, "c1")).toMatchObject({ status: "pending_review" });
    expect(statusOf(client, "c1").payload).toMatchObject({
      acceptableAnswers: ["Led Zep"], writerAcceptableAnswers: ["Zeppelin", "Led Zep"],
      keyCheck: { model: "gpt-6.1-sol", dropped: ["Zeppelin"], flag: "unsure", ambiguous: false, note: "Check the year." },
    });
    expect(report.keys).toEqual({ checked: 1, unchecked: 0, dropped: 1, flagged: 1 });
  });

  it("Phase 13: a failed or missing key check leaves the writer's answers as they were", async () => {
    for (const check of [async () => { throw new Error("boom"); }, async () => new Map()]) {
      const client = memoryClient({ list: [candidate("c1", 1, payload())] });
      const report = await run(client, { createKeyCheck: () => check, warn: () => {} }) as Report & { keys: Row };
      expect(statusOf(client, "c1")).toMatchObject({ status: "pending_review" });
      expect(statusOf(client, "c1").payload).toEqual(payload());
      expect(report.keys).toEqual({ checked: 0, unchecked: 1, dropped: 0, flagged: 0 });
    }
  });

  it("leaves a passing candidate waiting in Quick Review with its slug, score and tag, and never touches trivia_questions", async () => {
    const client = memoryClient({ list: [candidate("c1", 1, payload())] });
    const report = await run(client);
    expect(report).toMatchObject({ waiting: 1, examined: 1, stopped: null });
    expect(statusOf(client, "c1")).toMatchObject({
      status: "pending_review", question_ref: "which-band-recorded-the-1971-song-stairway-to-heaven", possible_repeat: null,
      tag: { areaId: "l-rock", area: "Classic rock", era: "1970s", subjectKey: "led zeppelin" },
    });
    expect((statusOf(client, "c1").audience as Row).version).toBe("bar-test-live-v1");
    expect([...client.touched].sort()).toEqual(["question_candidates", "question_coverage_areas", "question_writer_runs"]);
  });

  it("rejects on the free gates with reasons", async () => {
    const client = memoryClient({ list: [
      candidate("schema", 1, payload({ answerIsPerson: "no" })),
      candidate("slot", 2, payload(), "Movies"),
      candidate("limit", 3, payload({ question: "Which of these bands recorded 'Stairway to Heaven'?" })),
      candidate("tag", 4, payload({ area: "Disco" })),
    ] });
    const report = await run(client);
    expect(report.rejected).toEqual({ schema: 1, "slot-mismatch": 1, "hard-limit": 1, tag: 1 });
    expect(statusOf(client, "limit").reason).toBe("hard-limit:which-of-these");
    expect(report.stopped).toBe("none-passed-gates");
  });

  it("asks the subject stats in chunks of at most 200 keys and merges them (F13)", async () => {
    const list = Array.from({ length: 205 }, (_, i) => candidate(`c${i}`, i + 1, payload({ question: `Which band recorded song number ${i}?`, subject: i === 204 ? "Led Zeppelin" : `Band ${i}` })));
    const client = memoryClient({ list, stats: [{ subjectKey: "led zeppelin", count: 5, lastWritten: "2026-01-01T00:00:00Z" }] });
    const report = await run(client);
    expect(client.statKeyCalls.length).toBeGreaterThan(1);
    expect(Math.max(...client.statKeyCalls)).toBeLessThanOrEqual(200);
    expect(client.statKeyCalls.reduce((a, b) => a + b, 0)).toBe(205);
    expect(report.rejected).toEqual({ "star-cap": 1 });
    expect(statusOf(client, "c204").reason).toBe("star-cap:cap");
  });

  // docs/question-topic-stop-plan.md Phase 2 (D2, D4, D6).
  it("rejects stopped topics and Andrew's recent rejects; a tried or waiting subject is not enforced here", async () => {
    const client = memoryClient({
      list: [
        candidate("subject", 1, payload()),
        candidate("question", 2, payload({ question: "Which guitarist left Led Zeppelin's rivals to go solo in 1970?", answer: "Peter Green", acceptableAnswers: ["Green"], subject: "Peter Green" })),
        candidate("resting", 3, payload({ question: "Which band recorded 'Black Dog Blues' first?", answer: "Free", acceptableAnswers: [], subject: "Free" })),
        candidate("tried", 4, payload({ question: "Which band recorded 'Smoke on the Water'?", answer: "Deep Purple", acceptableAnswers: [], subject: "Deep Purple" })),
        candidate("waiting", 5, payload({ question: "Which band recorded 'Paranoid'?", answer: "Black Sabbath", acceptableAnswers: [], subject: "Black Sabbath" })),
      ],
      memory: { stops: ["Led Zeppelin"], rejected: [{ subject: "Free", category: "Music", date: "2026-11-10T00:00:00Z" }],
        tried: [{ subject: "Deep Purple", category: "Music", date: "2026-11-15T00:00:00Z" }],
        waiting: [{ subject: "Black Sabbath", category: "Music", areaId: "l-rock", era: "1970s", date: "2026-11-15T00:00:00Z" }] },
    });
    const report = await run(client);
    expect(client.rpcs.filter((name) => name === "question_writer_memory")).toHaveLength(1);
    expect(statusOf(client, "subject")).toMatchObject({ status: "rejected", reason: "stopped-topic:Led Zeppelin" });
    expect(statusOf(client, "question")).toMatchObject({ status: "rejected", reason: "stopped-topic:Led Zeppelin" });
    expect(statusOf(client, "resting")).toMatchObject({ status: "rejected", reason: "resting" });
    for (const id of ["tried", "waiting"]) expect(statusOf(client, id).status, id).toBe("pending_review");
    expect(report.rejected).toEqual({ "stopped-topic": 2, resting: 1 });
  });

  it("stops when nothing gets past the memory, and throws on a failed read with nothing settled", async () => {
    expect((await run(memoryClient({ list: [candidate("c1", 1, payload())], memory: { stops: ["Led Zeppelin"] } }))).stopped).toBe("none-passed-memory");
    const client = memoryClient({ list: [candidate("c1", 1, payload())], memory: null });
    await expect(run(client)).rejects.toMatchObject({ message: "writer memory read failed: boom", report: expect.objectContaining({ examined: 1 }) });
    expect(statusOf(client, "c1").status).toBe("received");
  });

  it("counts candidates already in review against the star cap", async () => {
    const inReview = Array.from({ length: 2 }, (_, i) => ({ id: `r${i}`, status: i ? "keep" : "pending_review", question_ref: `old-${i}`,
      created_at: "2026-09-01T00:00:00Z", payload: payload({ question: `Older Zeppelin question ${i}?` }), tag: { subjectKey: "led zeppelin" } }));
    const client = memoryClient({ list: [candidate("c1", 1, payload())], inReview, stats: [{ subjectKey: "led zeppelin", count: 3, lastWritten: "2026-01-01T00:00:00Z" }] });
    const report = await run(client);
    expect(report.rejected).toEqual({ "star-cap": 1 });
    expect(statusOf(client, "c1").reason).toBe("star-cap:cap");
  });

  it("counts every question in review, past the first 1,000, in the star cap and the repeat corpus (question-topic-stop F8)", async () => {
    // All written at once, as a nightly batch can be, so only the id orders them: the Zeppelin one is last.
    const inReview = Array.from({ length: 1001 }, (_, i) => ({ id: `r${String(i).padStart(4, "0")}`, status: "pending_review", question_ref: `old-${i}`,
      created_at: "2026-11-15T00:00:00Z", payload: payload({ question: `Older question ${i}?` }), tag: { subjectKey: i === 1000 ? "led zeppelin" : `other ${i}` } }));
    const capped = memoryClient({ list: [candidate("c1", 1, payload())], inReview });
    expect((await run(capped)).rejected).toEqual({ "star-cap": 1 });

    const slugs: string[] = [];
    const client = memoryClient({ list: [candidate("c1", 1, payload())], inReview: inReview.map((r) => ({ ...r, tag: null })) });
    await run(client, { createChecker: ({ corpus }: { corpus: { list: { slug: string }[] } }) => {
      slugs.push(...corpus.list.map((e) => e.slug));
      return { check: async () => ({ verdict: "distinct", how: "free" }) };
    } });
    expect(slugs.filter((s) => s.startsWith("old-")).sort()).toEqual(inReview.map((r) => r.question_ref).sort());
  });

  it("sees a question in a Publish PR that isn't merged (pr_open) in the star cap and the repeat corpus (Phase 4c.2)", async () => {
    const waiting = { id: "pr", status: "pr_open", question_ref: "zeppelin-in-pr", pr_url: "https://github.com/o/r/pull/3", created_at: "2026-09-01T00:00:00Z",
      payload: payload({ question: "Which band's fourth album opens with 'Black Dog'?" }), tag: { subjectKey: "led zeppelin" } };
    const published = { ...waiting, id: "done", status: "published", question_ref: "zeppelin-on-main", payload: payload({ question: "Already on main?" }) };
    const capped = memoryClient({ list: [candidate("c1", 1, payload())], inReview: [waiting, published], stats: [{ subjectKey: "led zeppelin", count: 4, lastWritten: "2026-01-01T00:00:00Z" }] });
    expect((await run(capped)).rejected).toEqual({ "star-cap": 1 });

    const slugs: string[] = [];
    const client = memoryClient({ list: [candidate("c1", 1, payload())], inReview: [waiting, published] });
    await run(client, { createChecker: ({ corpus }: { corpus: { list: { slug: string }[] } }) => {
      slugs.push(...corpus.list.map((e) => e.slug));
      return { check: async () => ({ verdict: "distinct", how: "free" }) };
    } });
    expect(slugs).toContain("zeppelin-in-pr");
    expect(slugs).not.toContain("zeppelin-on-main");
  });

  it("rejects below the bar-test threshold and confirmed repeats; flags an uncertain one", async () => {
    const q2 = "Which band recorded the 1975 album 'Physical Graffiti'?";
    const q3 = "Which band recorded the 1973 album 'Houses of the Holy'?";
    const client = memoryClient({ list: [
      candidate("low", 1, payload({ question: "Which band recorded 'Kashmir' in 1975?", subject: "Kashmir" })),
      candidate("dup", 2, payload({ question: q2, subject: "Physical Graffiti" })),
      candidate("maybe", 3, payload({ question: q3, subject: "Houses of the Holy" })),
    ] });
    const report = await run(client, {
      createScorer: scorer({ "Which band recorded 'Kashmir' in 1975?": 2 }),
      createChecker: judge({ [q2]: { verdict: "duplicate", match: { slug: "pg", question: "q", answer: "a" }, how: "openai" },
        [q3]: { verdict: "uncertain", match: { slug: "hoth", question: "Old HOTH?", answer: "Led Zeppelin" }, how: "openai" } }),
    });
    expect(report.rejected).toEqual({ "bar-test": 1, repeat: 1 });
    expect(statusOf(client, "dup").reason).toBe("repeat: pg (openai)");
    expect(statusOf(client, "maybe")).toMatchObject({ status: "pending_review", possible_repeat: { slug: "hoth" } });
    expect(report.possibleRepeats).toBe(1);
  });

  it("uses the writer's ChatGPT grade, keeps the score on a bar-test reject, and asks the OpenAI API only for the rest (D35, 4f.2)", async () => {
    const grade = (over: Row = {}) => ({ version: "bar-test-live-v4", model: "gpt-6-astra", familiar: 5, fun: 4, estCorrect: 60, flags: [], ...over });
    const q2 = "Which band sang the 1977 hit 'Go Your Own Way'?";
    const q3 = "Which band released the 1973 album 'The Dark Side of the Moon'?";
    const client = memoryClient({ list: [
      candidate("c1", 1, { ...payload(), grade: grade() }),
      candidate("c2", 2, { ...payload({ question: q2, answer: "Fleetwood Mac", acceptableAnswers: [], subject: "Fleetwood Mac" }), grade: grade({ familiar: 1, fun: 1, flags: ["obscure-fact"] }) }),
      candidate("c3", 3, payload({ question: q3, answer: "Pink Floyd", acceptableAnswers: [], subject: "Pink Floyd" })),
    ] });
    const seen: Row[] = [];
    const report = await run(client, { createScorer: () => ({ scoreBatch: async (rows: Row[]) => { seen.push(...rows); return scorer()().scoreBatch(rows); } }) });
    expect(seen.map(r => r.question)).toEqual([q3]);
    expect((report as Report & { graded: Row }).graded).toEqual({ chatgpt: 2, openai: 1 });
    expect(statusOf(client, "c1").audience).toMatchObject({ version: "bar-test-live-v4", model: "chatgpt:gpt-6-astra:bar-test-live-v4", score: 5 });
    expect(statusOf(client, "c2")).toMatchObject({ status: "rejected", reason: "bar-test:1", audience: expect.objectContaining({ score: 1 }) });
  });

  // CR-B.4 (D17, §8 Q5): up to 150 wait for Andrew a night (was 25, Phase 7); the ask, not the cap, sets the pace.
  it("stops at 150 waiting for review a night (CR-B.4)", async () => {
    const list = Array.from({ length: 152 }, (_, i) => candidate(`c${i}`, i + 1, payload({ question: `Which band recorded song number ${i + 10} on the classic album?`, subject: `Band ${i}` })));
    const client = memoryClient({ list });
    const report = await run(client);
    expect(report.waitingByKind.regular).toBe(150);
    expect(report.skipped).toBe(2);
    expect(client.tables.question_candidates.filter((c) => c.reason === "daily-target")).toHaveLength(2);
    // Nothing is ever kept here (D12): every one waits for Andrew.
    expect(client.tables.question_candidates.filter((c) => c.status === "keep")).toHaveLength(0);
  });

  it("leaves only the night's remaining review room waiting (CR-B.2, F7)", async () => {
    const list = Array.from({ length: 8 }, (_, i) => candidate(`c${i}`, i + 1, payload({ question: `Which band recorded song number ${i + 10} on the classic album?`, subject: `Band ${i}` })));
    const client = memoryClient({ list });
    const report = await run(client, { reviewRoom: 5 });
    expect(report.waiting).toBe(5);
    expect(client.tables.question_candidates.filter((c) => c.reason === "daily-target")).toHaveLength(3);
    const none = memoryClient({ list: list.map((c) => ({ ...c, status: "received" })) });
    expect((await run(none, { reviewRoom: 0 })).waiting).toBe(0);
  });

  it("writes Current Events with the expiry on the tag", async () => {
    const ce = payload({ question: "In March 2026, which team won the NCAA men's basketball title?", answer: "Florida", acceptableAnswers: ["Gators"],
      category: "Current Events", area: "Sports", era: "2026-03", subject: "NCAA tournament", sourceUrl: "https://example.com/ncaa" });
    const client = memoryClient({ list: [candidate("ce", 1, ce, "Current Events")] });
    const report = await run(client);
    expect(report.waitingByKind.currentEvents).toBe(1);
    expect((statusOf(client, "ce").tag as Row).expiresOn).toBe("2027-03-01");
  });

  it("does nothing without a ChatGPT batch (no fallback writer, D40)", async () => {
    const report = await run(memoryClient({ run: null }));
    expect(report.stopped).toBe("no-candidates");
  });

  it("reads the real Live JSON as its repeat corpus", () => {
    const corpus = live.readLiveCorpus();
    expect(corpus.length).toBeGreaterThan(3000);
    expect(corpus[0]).toEqual(expect.objectContaining({ slug: expect.any(String), question: expect.any(String), answer: expect.any(String), category: expect.any(String) }));
  });
});

// Phase 4e (D37): Speed -> Live rewrites. The slot is built by the site; conversionOf and fromSpeed by the database.
describe("processLiveDay: conversions", () => {
  const conv = (id: string, requestId: string, p: Row) => ({ id, slot: { n: 1, kind: "conversion", category: p.category, area: p.area, era: p.era },
    payload: { ...p, conversionOf: requestId, fromSpeed: { id: "s1", question: "Speed?", answer: p.answer } } });
  const request = (id: string, candidateId: string) => ({ id, candidate_id: candidateId, status: "sent", reason: null });
  const reqOf = (client: ReturnType<typeof memoryClient>, id: string) => client.tables.live_conversion_requests.find((r) => r.id === id)!;

  it("skips the slot match, the star cap and the score gate; a pass waits in review and marks the request done", async () => {
    const graded = { ...payload({ category: "Movies", area: "Actors and performers", era: "1990s", subject: "Tom Hanks", answerIsPerson: true,
      question: "Who played the title role in 'Forrest Gump'?", answer: "Tom Hanks", acceptableAnswers: ["Hanks"] }),
      grade: { version: "bar-test-live-v4", familiar: 1, fun: 1, estCorrect: 10, flags: ["obscure-fact"], model: "gpt-6-astra" } };
    const client = memoryClient({ list: [conv("k1", "r1", graded)], requests: [request("r1", "k1")],
      stats: [{ subjectKey: "tom hanks", count: 9, lastWritten: "2026-11-15T00:00:00Z" }] });
    const seen: Row[] = [];
    const report = await run(client, { createScorer: () => ({ scoreBatch: async (rows: Row[]) => { seen.push(...rows); return []; } }) });
    expect(seen).toEqual([]);
    expect(statusOf(client, "k1")).toMatchObject({ status: "pending_review", tag: { overStarCap: true, subjectKey: "tom hanks" },
      audience: expect.objectContaining({ score: 1 }) });
    expect(reqOf(client, "r1")).toMatchObject({ status: "done", reason: null });
    expect((report as Report & { conversions: Row }).conversions).toEqual({ examined: 1, waiting: 1, rejected: 0, requeued: 0 });
    expect(report.waiting).toBe(0);
    expect(client.touched.has("trivia_questions")).toBe(false);
  });

  it("never holds a conversion for a stopped topic or a recent reject (question-topic-stop D7)", async () => {
    const memory = { stops: ["Led Zeppelin"], rejected: [{ subject: "Eagles", category: "Music", date: "2026-11-10T00:00:00Z" }] };
    const client = memoryClient({ list: [
      candidate("c1", 1, payload({ question: "Which band recorded 'Black Dog' in 1971?" })),
      conv("k1", "r1", payload()),
      conv("k2", "r2", payload({ question: "Which band sang 'Hotel California'?", answer: "Eagles", acceptableAnswers: [], subject: "Eagles" })),
    ], requests: [request("r1", "k1"), request("r2", "k2")], memory });
    await run(client);
    expect(statusOf(client, "c1").reason).toBe("stopped-topic:Led Zeppelin");
    for (const id of ["k1", "k2"]) expect(statusOf(client, id).status, id).toBe("pending_review");
    // A run with conversions only has nothing to check, so a failed memory read can't hold them up.
    const only = memoryClient({ list: [conv("k1", "r1", payload())], requests: [request("r1", "k1")], memory: null });
    await run(only);
    expect(statusOf(only, "k1").status).toBe("pending_review");
  });

  it("never sends an ungraded conversion for grading (D36) and isn't held by the day's target", async () => {
    const list = Array.from({ length: 16 }, (_, i) => candidate(`c${i}`, i + 1, payload({ question: `Which band recorded song number ${i}?`, subject: `Band ${i}` })));
    const client = memoryClient({ list: [...list, conv("k1", "r1", payload({ question: "Which band sang 'Hotel California'?", answer: "Eagles", acceptableAnswers: [], subject: "Eagles" }))],
      requests: [request("r1", "k1")] });
    const seen: Row[] = [];
    await run(client, { createScorer: () => ({ scoreBatch: async (rows: Row[]) => { seen.push(...rows); return scorer()().scoreBatch(rows); } }) });
    expect(seen.map((r) => r.id)).not.toContain("k1");
    expect(statusOf(client, "k1")).toMatchObject({ status: "pending_review", audience: null });
    expect(reqOf(client, "r1").status).toBe("done");
  });

  it("rejects a repeat and a broken Live rule, and records why on the request", async () => {
    const dup = payload({ question: "Which band sang 'Hotel California'?", answer: "Eagles", acceptableAnswers: [], subject: "Eagles" });
    const client = memoryClient({ list: [
      conv("k1", "r1", dup),
      conv("k2", "r2", payload({ question: "Which of these bands recorded 'Stairway to Heaven'?" })),
    ], requests: [request("r1", "k1"), request("r2", "k2")] });
    const report = await run(client, { createChecker: judge({ [dup.question as string]: { verdict: "duplicate", match: { slug: "eagles", question: "Who recorded Hotel California?", answer: "Eagles" }, how: "openai" } }) });
    expect(statusOf(client, "k1")).toMatchObject({ status: "rejected", reason: "repeat: eagles (openai)" });
    expect(reqOf(client, "r1")).toMatchObject({ status: "failed", reason: "Already in Live: Who recorded Hotel California?" });
    expect(reqOf(client, "r2")).toMatchObject({ status: "failed", reason: "Breaks a Live rule (which-of-these)." });
    expect((report as Report & { conversions: Row }).conversions).toEqual({ examined: 2, waiting: 0, rejected: 2, requeued: 0 });
  });

  it("changes only a sent request that belongs to the candidate", async () => {
    const client = memoryClient({ list: [conv("k1", "r1", payload())], requests: [{ id: "r1", candidate_id: "other", status: "sent", reason: null }] });
    await run(client);
    expect(statusOf(client, "k1").status).toBe("pending_review");
    expect(reqOf(client, "r1").status).toBe("sent");
  });

  // Phase 7f (second review R2 #27.1, #27.2, #27.5, #27.6).
  it("processes conversions on a day with no regular batch (no run row), and leaves the regular reads alone", async () => {
    const client = memoryClient({ run: null, list: [conv("k1", "r1", payload())], requests: [request("r1", "k1")] });
    const report = await run(client);
    expect(report).toMatchObject({ source: null, examined: 1, stopped: null });
    expect(statusOf(client, "k1").status).toBe("pending_review");
    expect(reqOf(client, "r1").status).toBe("done");
    expect(client.rpcs[0]).toBe("live_conversion_sweep");
  });

  it("picks up a conversion still received from an earlier day, but not an earlier day's regular item", async () => {
    const client = memoryClient({ list: [
      { ...conv("k-old", "r1", payload()), run_date: "2026-11-14" },
      { ...candidate("c-old", 1, payload({ question: "Which band recorded 'Black Dog'?", subject: "Led Zeppelin II" })), run_date: "2026-11-14" },
      { ...conv("k-future", "r2", payload({ question: "Which band sang 'Hotel California'?", answer: "Eagles", acceptableAnswers: [], subject: "Eagles" })), run_date: "2026-11-17" },
    ], requests: [request("r1", "k-old"), request("r2", "k-future")] });
    const report = await run(client);
    expect(report.examined).toBe(1);
    expect(statusOf(client, "k-old").status).toBe("pending_review");
    expect(statusOf(client, "c-old").status).toBe("received");
    expect(statusOf(client, "k-future").status).toBe("received");
  });

  it("sends a conversion the budget didn't reach back to the queue instead of failing it", async () => {
    const client = memoryClient({ list: [conv("k1", "r1", payload())], requests: [request("r1", "k1")] });
    const broke = () => ({ check: async () => { throw Object.assign(new Error("budget"), { code: "budget_exhausted" }); } });
    const report = await run(client, { createChecker: broke });
    expect(statusOf(client, "k1")).toMatchObject({ status: "skipped", reason: "budget" });
    expect(reqOf(client, "r1")).toMatchObject({ status: "queued", candidate_id: null, reason: null });
    expect((report as Report & { conversions: Row }).conversions).toMatchObject({ requeued: 1 });
  });

  it("logs a failed sweep and carries on", async () => {
    const warnings: string[] = [];
    const client = memoryClient({ list: [candidate("c1", 1, payload())], sweepError: "boom" });
    const report = await run(client, { warn: (m: string) => warnings.push(m) });
    expect(report.waiting).toBe(1);
    expect(warnings).toEqual([expect.stringContaining("conversion sweep skipped")]);
  });

  it("treats a candidate without a server-built conversion slot as a regular one", async () => {
    const client = memoryClient({ list: [{ id: "x", slot: { n: 1, kind: "conversion", category: "Music" }, payload: payload() }] });
    await run(client);
    expect(statusOf(client, "x").status).toBe("pending_review");
    expect(client.touched.has("live_conversion_requests")).toBe(false);
  });

  // Admin simplification Phase 7: an earlier day's batch the nightly missed is processed by a catch-up run.
  it("catches up an earlier day's batch, leaving conversions and the sweep to tonight's run", async () => {
    const earlier = "2026-11-14";
    const client = memoryClient({ list: [
      { ...candidate("old", 1, payload()), run_date: earlier },
      conv("k1", "r1", payload({ question: "Which band recorded 'Kashmir' in 1975?", subject: "Kashmir" })),
    ], requests: [request("r1", "k1")] });
    client.tables.question_writer_runs.push({ game: "live", run_date: earlier, source: "chatgpt", model: "gpt-6-astra", received: 1 });
    const report = await run(client, { runDate: earlier });
    expect(report).toMatchObject({ examined: 1, waiting: 1 });
    expect(statusOf(client, "old").status).toBe("pending_review");
    expect(statusOf(client, "k1").status).toBe("received");
    expect(client.rpcs).not.toContain("live_conversion_sweep");
  });
});

// D12 (Andrew, 2026-12-11: "I still want to approve every question"): the pipeline never keeps a question itself.
describe("no auto-approve (admin simplification D12)", () => {
  it("liveProcess.cjs never sets a candidate to keep", () => {
    const source = readFileSync("lib/question-writer/liveProcess.cjs", "utf8");
    expect(source).not.toMatch(/status:\s*['"]keep['"]/);
    // 'keep' appears only in the list of statuses it reads (candidates already in review).
    const lines = source.split("\n").filter((line) => /['"]keep['"]/.test(line));
    expect(lines).toEqual([expect.stringMatching(/^const IN_REVIEW = /)]);
  });

  it("a top-scoring candidate still waits for Andrew", async () => {
    const client = memoryClient({ list: [candidate("c1", 1, payload())] });
    await run(client, { createScorer: scorer({ [payload().question as string]: 5 }) });
    expect(statusOf(client, "c1").status).toBe("pending_review");
    expect(client.tables.question_candidates.some((c) => c.status === "keep")).toBe(false);
  });
});
