import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// CR-B.1 (docs/admin-simplification-plan.md, findings F1, F9, F10, F11). The admin "replace a round with a category"
// once treated the bundled Live JSON as the truth: it marked DB-active questions missing from the file as deleted and
// upserted the file over the database. Since Phase 7 a Publish no longer rebuilds the site, so the bundle can lag.
// It also read the pools unpaged (≤ 1,000 rows, Speed included) and picked the game night from the first 1,000
// session rows, which on a busy schedule is a night in the past.

type Row = Record<string, unknown>;
type Op = { table: string; kind: "update" | "upsert" | "insert" | "delete"; payload?: unknown; filters: string[] };

const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  ops: [] as Op[],
}));

// A tiny PostgREST stand-in: applies eq / in / is / not-null / gte, order, range and limit, and returns at most
// 1,000 rows per request, as production does.
const fakeFrom = (table: string) => {
  const filters: Array<(row: Row) => boolean> = [];
  const filterLog: string[] = [];
  let orderBy: { column: string; ascending: boolean } | null = null;
  let window: [number, number] | null = null;
  let max: number | null = null;
  let single = false;
  let op: Op | null = null;

  const run = () => {
    if (op) {
      op.filters = filterLog;
      db.ops.push(op);
      if (op.kind === "insert" || op.kind === "upsert") {
        const rows = Array.isArray(op.payload) ? (op.payload as Row[]) : [op.payload as Row];
        db.tables[table] = [...(db.tables[table] ?? []), ...rows];
      }
      if (op.kind === "delete") {
        db.tables[table] = (db.tables[table] ?? []).filter((row) => !filters.every((f) => f(row)));
      }
      return { data: null, error: null };
    }
    let rows = (db.tables[table] ?? []).filter((row) => filters.every((f) => f(row)));
    if (orderBy) {
      const { column, ascending } = orderBy;
      rows = [...rows].sort((a, b) => String(a[column] ?? "").localeCompare(String(b[column] ?? "")) * (ascending ? 1 : -1));
    }
    if (window) rows = rows.slice(window[0], window[1] + 1);
    if (max !== null) rows = rows.slice(0, max);
    rows = rows.slice(0, 1000);
    return { data: single ? (rows[0] ?? null) : rows, error: null };
  };

  const query = {
    select: () => query,
    eq: (column: string, value: unknown) => {
      filterLog.push(`${column}=${String(value)}`);
      filters.push((row) => row[column] === value);
      return query;
    },
    in: (column: string, values: unknown[]) => {
      filterLog.push(`${column} in`);
      filters.push((row) => values.includes(row[column]));
      return query;
    },
    is: (column: string, value: null) => {
      filters.push((row) => (row[column] ?? null) === value);
      return query;
    },
    not: (column: string, _operator: "is", _value: null) => {
      filters.push((row) => row[column] !== null && row[column] !== undefined);
      return query;
    },
    gte: (column: string, value: string) => {
      filters.push((row) => typeof row[column] === "string" && String(row[column]) >= value);
      return query;
    },
    order: (column: string, options?: { ascending?: boolean }) => {
      orderBy = { column, ascending: options?.ascending !== false };
      return query;
    },
    range: (from: number, to: number) => {
      window = [from, to];
      return query;
    },
    limit: (count: number) => {
      max = count;
      return query;
    },
    maybeSingle: () => {
      single = true;
      return query;
    },
    update: (payload: unknown) => {
      op = { table, kind: "update", payload, filters: [] };
      return query;
    },
    upsert: (payload: unknown) => {
      op = { table, kind: "upsert", payload, filters: [] };
      return query;
    },
    insert: (payload: unknown) => {
      op = { table, kind: "insert", payload, filters: [] };
      return query;
    },
    delete: () => {
      op = { table, kind: "delete", filters: [] };
      return query;
    },
    then: (resolve: (value: unknown) => void, reject?: (reason: unknown) => void) => {
      try {
        resolve(run());
      } catch (error) {
        reject?.(error);
      }
    },
  };
  return query;
};

vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { from: (table: string) => fakeFrom(table) } }));

// The bundled JSON for Science & Tech lacks `sci-new` (published after the last build). Old code read this.
vi.mock("fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("fs")>();
  const staleFile = {
    categoryName: "Science & Tech",
    questions: Array.from({ length: 15 }, (_, i) => ({
      slug: `sci-${String(i + 1).padStart(2, "0")}`,
      question: `Stale text ${i + 1}?`,
      answer: `Old${i + 1}`,
      answer_format: "write_in",
      category: "Science & Tech",
      difficulty: "medium",
    })),
  };
  return {
    ...actual,
    readdirSync: vi.fn(() => ["science-tech.v1.json"]),
    readFileSync: vi.fn((path: unknown, ...rest: unknown[]) =>
      String(path).includes("live-trivia") ? JSON.stringify(staleFile) : (actual.readFileSync as (...a: unknown[]) => unknown)(path, ...rest)
    ),
    writeFileSync: vi.fn(),
  };
});

import { replaceRoundQuestionsWithCategory } from "@/lib/liveShowdownAdmin";

const question = (slug: string, category: string, pool: "live_showdown" | "anytime_blitz" = "live_showdown"): Row => ({
  id: `id-${slug}`,
  slug,
  question: `Question ${slug}?`,
  category,
  options: [`Answer${slug.replace(/\W/g, "")}`],
  correct_answer: 0,
  question_pool: pool,
  status: "active",
  difficulty: "medium",
});

const session = (date: string | null, round: number, index: number, slug: string): Row => ({
  schedule_id: "schedule-1",
  occurrence_date: date,
  round_number: round,
  question_index: index,
  question_id: slug,
});

const UPCOMING = "2026-12-16";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  db.ops = [];
  db.tables = {
    trivia_schedules: [{ id: "schedule-1", venue_id: "venue-1" }],
    trivia_session_questions: [session(UPCOMING, 1, 1, "old-1")],
    venue_seen_questions: [],
    trivia_questions: [],
  };
});

afterEach(() => {
  vi.useRealTimers();
});

describe("replaceRoundQuestionsWithCategory reads only the database (CR-B.1)", () => {
  it("never deletes or overwrites a question the stale bundle lacks, and can pick it", async () => {
    const sci = Array.from({ length: 15 }, (_, i) => question(`sci-${String(i + 1).padStart(2, "0")}`, "Science & Tech"));
    db.tables.trivia_questions = [...sci, question("sci-new", "Science & Tech")];
    // The venue has seen every older question, so the unseen new one must be picked.
    db.tables.venue_seen_questions = sci.map((q) => ({ venue_id: "venue-1", question_id: q.slug, seen_at: "2026-11-01T00:00:00Z" }));

    const items = await replaceRoundQuestionsWithCategory("schedule-1", 1, "Science & Tech");

    const questionWrites = db.ops.filter((op) => op.table === "trivia_questions");
    expect(questionWrites).toEqual([]);
    expect(items).toHaveLength(15);
    expect(items.map((item) => item.questionId)).toContain("sci-new");
    expect(items[0]?.questionId).toBe("sci-new");
  });

  it("pages past 1,000 rows and never picks a Speed question", async () => {
    const filler = Array.from({ length: 1100 }, (_, i) => question(`a-geo-${String(i).padStart(4, "0")}`, "Geography"));
    const movies = Array.from({ length: 20 }, (_, i) => question(`m-movie-${i}`, "Movies"));
    const speedMovies = Array.from({ length: 30 }, (_, i) => question(`b-speed-movie-${i}`, "Movies", "anytime_blitz"));
    db.tables.trivia_questions = [...filler, ...speedMovies, ...movies];

    const items = await replaceRoundQuestionsWithCategory("schedule-1", 1, "Movies");

    expect(items).toHaveLength(15);
    for (const item of items) expect(String(item.questionId)).toMatch(/^m-movie-/);
  });

  it("keeps the 15-question minimum", async () => {
    db.tables.trivia_questions = Array.from({ length: 14 }, (_, i) => question(`tv-${i}`, "Television"));

    await expect(replaceRoundQuestionsWithCategory("schedule-1", 1, "Television")).rejects.toThrow(/only has 14 eligible/);
  });

  it("edits the upcoming night even when the schedule holds more than 1,000 session rows (F10)", async () => {
    // 6 past nights × 14 rounds × 15 = 1,260 rows, then the upcoming night.
    const past = ["2026-08-12", "2026-08-13", "2026-08-14", "2026-09-02", "2026-09-03", "2026-09-04"];
    db.tables.trivia_session_questions = [
      ...past.flatMap((date) =>
        Array.from({ length: 14 * 15 }, (_, i) => session(date, Math.floor(i / 15) + 1, (i % 15) + 1, `past-${date}-${i}`))
      ),
      session(UPCOMING, 1, 1, "upcoming-old"),
    ];
    db.tables.trivia_questions = Array.from({ length: 15 }, (_, i) => question(`music-${i}`, "Music"));

    await replaceRoundQuestionsWithCategory("schedule-1", 1, "Music");

    const inserted = db.ops.find((op) => op.table === "trivia_session_questions" && op.kind === "insert");
    expect((inserted?.payload as Row[])[0]).toMatchObject({ occurrence_date: UPCOMING });
    const deleted = db.ops.find((op) => op.table === "trivia_session_questions" && op.kind === "delete");
    expect(deleted?.filters).toContain(`occurrence_date=${UPCOMING}`);
  });

  it("records the new round as seen at the venue (F11)", async () => {
    db.tables.trivia_questions = Array.from({ length: 15 }, (_, i) => question(`music-${i}`, "Music"));

    await replaceRoundQuestionsWithCategory("schedule-1", 1, "Music");

    const seen = db.ops.find((op) => op.table === "venue_seen_questions" && op.kind === "upsert");
    expect(seen?.payload as Row[]).toHaveLength(15);
    expect((seen?.payload as Row[])[0]).toMatchObject({ venue_id: "venue-1" });
  });
});

describe("source contract", () => {
  it("the round replace never reads the bundled Live JSON", () => {
    const source = readFileSync("lib/liveShowdownAdmin.ts", "utf8");
    const start = source.indexOf("export async function replaceRoundQuestionsWithCategory(");
    const end = source.indexOf("\nexport ", start + 1);
    const body = source.slice(start, end === -1 ? undefined : end);
    expect(start).toBeGreaterThan(-1);
    expect(body).not.toMatch(/readFileSync|readdirSync/);
    expect(body).not.toMatch(/status:\s*"deleted"/);
  });
});
