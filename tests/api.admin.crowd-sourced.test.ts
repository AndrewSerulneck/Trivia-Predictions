import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CrowdSourcedAdminOverview } from "@/lib/crowdSourced/admin";
import type { JudgeDeps } from "@/lib/crowdSourced/judge";
import { makeBoard } from "./helpers/crowdSourcedSim";

// The Crowd Sourced admin panel's route on the real SQL (docs/crowd-sourced-plan.md Phase 11).
const require = createRequire(import.meta.url);
const sql = require("../scripts/test-crowd-sourced-sql.cjs") as { setup: (db: PGlite) => Promise<void>; call: (db: PGlite, name: string, args: object) => Promise<unknown> };

const state = vi.hoisted(() => ({ db: null as unknown, admin: true, down: false as boolean | string, queries: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/adminAuth", () => ({
  requireAdminAuth: async () =>
    state.admin ? { ok: true, authUserId: "a", adminUsername: "andrew" } : { ok: false, status: 401, error: "Admin login required." },
}));
// The part of PostgREST the panel uses, as SQL.
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      const where: string[] = [];
      const values: unknown[] = [];
      let columns = "*", set = "", tail = "", single = false, count = false;
      const add = (text: string, value: unknown) => { values.push(value); where.push(`${text} $${values.length}`); return query; };
      const query = {
        select: (list: string, options?: { head?: boolean }) => { columns = list; count = options?.head === true; return query; },
        update: (row: Record<string, unknown>) => {
          set = Object.entries(row).map(([k, v]) => { values.push(v); return `${k} = $${values.length}`; }).join(", ");
          return query;
        },
        eq: (column: string, value: unknown) => add(`${column} =`, value),
        neq: (column: string, value: unknown) => add(`${column} <>`, value),
        gte: (column: string, value: unknown) => add(`${column} >=`, value),
        is: (column: string) => { where.push(`${column} is null`); return query; },
        order: (column: string, { ascending }: { ascending: boolean }) => { tail += ` order by ${column} ${ascending ? "asc" : "desc"}`; return query; },
        limit: (n: number) => { tail += ` limit ${n}`; return query; },
        maybeSingle: () => { single = true; return query; },
        then: async (done: (r: unknown) => unknown) => {
          state.queries += 1;
          if (state.down === true || state.down === table) return done({ data: null, error: { message: "down" } });
          const filter = where.length ? ` where ${where.join(" and ")}` : "";
          const text = set ? `update ${table} set ${set}${filter} returning ${columns}` : `select ${count ? "count(*)::int n" : columns} from ${table}${filter}${tail}`;
          const rows = JSON.parse(JSON.stringify((await (state.db as PGlite).query(text, values)).rows)) as { n?: number }[];
          if (count) return done({ data: null, count: rows[0].n, error: null });
          return done({ data: single ? rows[0] ?? null : rows, error: null });
        },
      };
      return query;
    },
  },
}));

const board = makeBoard("b1", [40, 25, 15, 8]);
const edited = { ...makeBoard("b2", [40, 25, 15, 8]), question: "What it asks now" };
let db: PGlite;
const query = async <T>(text: string, values: unknown[] = []): Promise<T[]> => (await db.query<T>(text, values)).rows;
const store = (boardId: string, hash: string, text: string, kind: string, answer: string | null, at: string, words: string | null = text) =>
  db.query(`insert into crowd_sourced_verdicts values ($1, $2, $3, $4, $5, $6, 'gpt-6-luna', $7)`, [boardId, hash, text, words, kind, answer, at]);

const route = () => import("@/app/api/admin/crowd-sourced/route");
const get = async () => (await (await route()).GET(new Request("http://test"))).json() as Promise<{ ok: boolean; overview: CrowdSourcedAdminOverview }>;
const post = async (body: unknown) => {
  const response = await (await route()).POST(new Request("http://test", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
  return { status: response.status, body: (await response.json()) as { ok: boolean; error?: string } };
};
const row = async (text: string) => (await query<{ kind: string; answer_id: string | null; model: string }>(
  `select kind, answer_id, model from crowd_sourced_verdicts where text_hash = $1`, [text]))[0];

let hash = "";
let change: { boardId: string; boardHash: string; textHash: string; answerId: string | null };

beforeAll(async () => {
  db = new PGlite();
  state.db = db;
  await sql.setup(db);
  await sql.call(db, "crowd_sourced_import_boards", { p_boards: [board, edited].map((b) => ({ ...b, sources: "" })) });
  const { boardHash } = await import("@/lib/crowdSourced/judge");
  hash = boardHash(board);
}, 60_000);
afterAll(() => db.close());

beforeEach(async () => {
  Object.assign(state, { admin: true, down: false, queries: 0 });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  await db.exec(`delete from crowd_sourced_verdicts; delete from crowd_sourced_ai_days`);
  await store("b1", hash, "older", "match", "a1", "2026-11-29T10:00:00Z");
  await store("b1", hash, "newer", "none", null, "2026-11-30T10:00:00Z");
  await store("b1", hash, "crude", "unsafe", null, "2026-11-30T11:00:00Z", null);
  await store("b1", "0".repeat(32), "stale", "none", null, "2026-11-30T12:00:00Z");
  await store("gone", hash, "gone", "none", null, "2026-11-30T13:00:00Z");
  change = { boardId: "b1", boardHash: hash, textHash: "newer", answerId: board.answers[1].id };
});

describe("who may look", () => {
  it("only an admin, who alone is ever sent an answer; nothing is read for anybody else", async () => {
    state.admin = false;
    const { GET, POST } = await route();
    for (const response of [await GET(new Request("http://test")), await POST(new Request("http://test", { method: "POST", body: JSON.stringify(change) }))]) {
      expect(response.status).toBe(401);
      expect(await response.text()).not.toContain(board.answers[0].label);
    }
    expect(state.queries).toBe(0);
  });

  it("no answer is ever cached", async () => {
    const { GET } = await route();
    expect((await GET(new Request("http://test"))).headers.get("Cache-Control")).toBe("private, no-store");
  });
});

describe("the list", () => {
  it("is the verdicts that still decide something, newest first, with what each can be changed to", async () => {
    const { overview } = await get();
    expect(overview.verdicts.map((v) => [v.text, v.answerId, v.corrected])).toEqual([["newer", null, false], ["older", "a1", false]]);
    expect(overview.verdicts[0].question).toBe(board.question);
    expect(overview.answers).toEqual({ b1: board.answers.map((a) => ({ id: a.id, label: a.label })) });
    expect(overview.boards).toBe(2);
  });

  it("carries today's spend, the cap and the switches, in a fixed number of reads", async () => {
    await db.query(`insert into crowd_sourced_ai_days values ((now() at time zone 'utc')::date, 12345, null)`);
    const { overview } = await get();
    expect(overview).toMatchObject({ enabled: false, rehearsal: false, aiOff: false, spentTodayMicros: 12345, capMicros: 2_000_000, live: 0, week: 0 });
    expect(state.queries).toBe(5);
  });

  it("counts games: live now, and started this week", async () => {
    await db.exec(`insert into venues values ('v1')`);
    const game = (n: number, started: string | null, ended: string | null) => db.query(
      `insert into crowd_sourced_games (id, host_venue_id, code, channel_key, team_channel_keys, version, phase, phase_key, state, started_at, ended_at)
       values ($1, 'v1', $2, 'k', '{}', 1, 'lobby', 'p', '{}', $3, $4)`,
      [`00000000-0000-4000-8000-00000000000${n}`, `BCD${"FGHJ"[n]}`, started, ended]);
    const ago = (days: number): string => new Date(Date.now() - days * 86_400_000).toISOString();
    await game(0, null, null);
    await game(1, ago(1), null);
    await game(2, ago(2), ago(2));
    await game(3, ago(9), ago(9));
    expect((await get()).overview).toMatchObject({ live: 2, week: 2 });
  });

  it("a database that can't answer is an error, not an empty panel", async () => {
    state.down = true;
    for (const down of [true, "crowd_sourced_boards", "crowd_sourced_games", "crowd_sourced_verdicts", "crowd_sourced_ai_days"]) {
      state.down = down;
      expect(await get(), String(down)).toMatchObject({ ok: false, error: "Couldn’t reach the database." });
    }
  });

  it("leaves out a question that is switched off", async () => {
    await db.exec(`update crowd_sourced_boards set active = false where id = 'b1'`);
    expect((await get()).overview).toMatchObject({ boards: 1, verdicts: [], answers: {} });
    await db.exec(`update crowd_sourced_boards set active = true where id = 'b1'`);
  });
});

describe("a correction", () => {
  it("changes that verdict and no other, and says a person did", async () => {
    expect((await post(change)).status).toBe(200);
    expect(await row("newer")).toEqual({ kind: "match", answer_id: change.answerId, model: "admin" });
    expect(await row("older")).toEqual({ kind: "match", answer_id: "a1", model: "gpt-6-luna" });
    expect((await get()).overview.verdicts[0]).toMatchObject({ text: "newer", answerId: change.answerId, corrected: true });
    expect((await post({ ...change, answerId: null })).status).toBe(200);
    expect(await row("newer")).toEqual({ kind: "none", answer_id: null, model: "admin" });
  });

  it("is what the judge goes by next time, without asking the AI", async () => {
    const { judgeSubmissions } = await import("@/lib/crowdSourced/judge");
    const { createHash } = await import("node:crypto");
    const { normalizeAnswer } = await import("@/lib/crowdSourced/content/normalize");
    const textHash = createHash("sha256").update(normalizeAnswer("zebra crossing")).digest("hex").slice(0, 32);
    await store("b1", hash, textHash, "none", null, "2026-11-30T14:00:00Z", "zebra crossing");
    expect((await post({ ...change, textHash })).status).toBe(200);
    const ask = vi.fn();
    const deps = {
      ask,
      memory: {
        find: async (b: string, h: string, hashes: string[]) => {
          const found = (await sql.call(db, "crowd_sourced_verdicts_find", { p_board_id: b, p_board_hash: h, p_text_hashes: hashes })) as Record<string, { kind: "match"; answer_id: string }>;
          return Object.fromEntries(Object.entries(found).map(([k, v]) => [k, { kind: v.kind, answerId: v.answer_id }]));
        },
        claim: async () => null,
        settle: async () => undefined,
      },
    } satisfies JudgeDeps;
    const verdicts = await judgeSubmissions(board, { submissions: [{ id: "s", seatId: "x", team: "regulars", text: "Zebra crossing", receivedAt: 0 }] } as never, deps);
    expect(verdicts.s).toEqual({ kind: "match", answerId: change.answerId });
    expect(ask).not.toHaveBeenCalled();
  });

  it.each([
    ["an answer that isn't on that board", { answerId: "a9" }, 400],
    ["a question that has changed", { boardHash: "0".repeat(32), textHash: "stale" }, 409],
    ["a question that is gone", { boardId: "gone", textHash: "gone" }, 409],
    ["a verdict that isn't there", { textHash: "never" }, 404],
    ["a crude answer, which never counts", { textHash: "crude" }, 404],
    ["no answer given", { answerId: undefined }, 400],
    ["an answer that isn't text", { answerId: 3 }, 400],
    ["an empty answer", { answerId: "" }, 400],
    ["an id with more in it", { textHash: "newer,kind.eq.none" }, 400],
  ])("refuses %s, and changes nothing", async (_, over, status) => {
    const before = await query(`select * from crowd_sourced_verdicts order by text_hash`);
    expect((await post({ ...change, ...over })).status).toBe(status);
    expect(await query(`select * from crowd_sourced_verdicts order by text_hash`)).toEqual(before);
  });

  it.each([["nothing", ""], ["not JSON", "{"], ["null", "null"]])("refuses %s", async (_, body) => {
    expect((await post(body)).status).toBe(400);
  });

  it("can't touch a board that is switched off", async () => {
    await db.exec(`update crowd_sourced_boards set active = false where id = 'b1'`);
    expect((await post(change)).status).toBe(409);
    await db.exec(`update crowd_sourced_boards set active = true where id = 'b1'`);
  });
});
