import { beforeEach, describe, expect, it, vi } from "vitest";

// Stopped topics route (docs/question-topic-stop-plan.md Phase 3). Supabase is faked. The server picks the ids a stop
// sends to question_topic_stop; only the clicked question id comes from the browser. The SQL rules are pinned by
// tests/question-topic-stops-sql.test.ts.
vi.mock("server-only", () => ({}));
type Row = Record<string, unknown>;
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  rpc: vi.fn(),
  tables: {} as Record<string, Row[]>,
  reads: [] as { table: string; from?: number; ids?: number }[],
  readError: false,
  selects: {} as Record<string, string>,
}));
vi.mock("@/lib/adminAuth", () => ({ requireAdminAuth: mocks.auth }));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    rpc: mocks.rpc,
    from: (table: string) => {
      let rows = mocks.tables[table] ?? [];
      const read: (typeof mocks.reads)[number] = { table };
      const q = {
        select: (columns: string) => { mocks.selects[table] = columns; return q; },
        eq: () => q,
        is: () => q,
        order: () => q,
        in: (_column: string, ids: string[]) => { read.ids = ids.length; rows = rows.filter((row) => ids.includes(String(row.question_ref))); return q; },
        range: (from: number, to: number) => { read.from = from; rows = rows.slice(from, to + 1); return q; },
        then: (resolve: (value: unknown) => void) => {
          mocks.reads.push(read);
          resolve(mocks.readError ? { data: null, error: { message: "down" } } : { data: rows, error: null });
        },
      };
      return q;
    },
  },
}));

import { GET, POST } from "@/app/api/admin/trivia/stopped-topics/route";

const id = (n: number) => `85000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const live = (n: number, over: Row = {}) => ({ id: id(n), subject: "Sea life", question: `Live ${n}?`, answer: "Fish", edited: null, conversion: null, ...over });
const speed = (n: number, mark: Row | null = null, over: Row = {}) => ({
  id: id(n), question: `Speed ${n}?`, options: ["Octopus", "Squid"], correct_answer: 1, speed_trivia_review_marks: mark, ...over,
});

const post = async (body: unknown) => {
  const response = await POST(new Request("http://x/api/admin/trivia/stopped-topics", { method: "POST", body: JSON.stringify(body) }));
  return { status: response.status, body: await response.json() as Row };
};

beforeEach(() => {
  mocks.auth.mockReset().mockResolvedValue({ ok: true, adminUsername: "andrew" });
  mocks.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  mocks.reads.length = 0;
  mocks.readError = false;
  mocks.tables = {
    question_candidates: [
      live(1, { subject: "Octopus" }),
      live(2),
      live(3, { answer: "Octopus" }),
      live(4, { subject: "Octopus", conversion: "some-speed-id" }),
      live(5, { answer: "Octopus", edited: "Squid" }),
    ],
    trivia_questions: [
      speed(11, null, { correct_answer: 0 }),
      speed(12, { decision: "keep", outcome: "queued" }, { correct_answer: 0 }),
      speed(13, { decision: "keep", outcome: "needs_look" }, { correct_answer: 0 }),
      speed(14, { decision: null, outcome: null }),
      speed(15),
    ],
    question_tags: [{ question_ref: id(14), subject: "Giant Pacific octopus" }],
    question_topic_stops: [{ id: id(99), term: "Octopus", created_at: "2026-12-26T00:00:00Z" }],
  };
});

describe("stopped topics route", () => {
  it("needs an admin for every call", async () => {
    mocks.auth.mockResolvedValue({ ok: false, status: 401, error: "Admin login required." });
    expect((await GET(new Request("http://x"))).status).toBe(401);
    expect((await post({ action: "stop", stopId: id(99), term: "Octopus", game: "live", id: id(1) })).status).toBe(401);
    expect(mocks.reads).toHaveLength(0);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  // CR1 F1: the marks table has two foreign keys to trivia_questions, so the real database refuses an unnamed embed.
  it("names the foreign key when it embeds a Speed question's mark", async () => {
    await post({ action: "preview", term: "Octopus", game: "live", id: id(1) });
    expect(mocks.selects.trivia_questions).toContain("speed_trivia_review_marks!speed_trivia_review_marks_row_id_fkey(");
  });

  it("lists the active stops", async () => {
    const response = await GET(new Request("http://x"));
    expect(await response.json()).toEqual({ ok: true, stops: [{ id: id(99), term: "Octopus", createdAt: "2026-12-26T00:00:00Z" }] });
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("previews only what a stop would reject, the clicked question first, and writes nothing", async () => {
    const { body } = await post({ action: "preview", term: "Octopus", game: "live", id: id(2) });
    // Not: conversion 4 (D7), edited-away answer 5, queued 12 and needs-a-look 13 (D10), unrelated 15.
    expect((body.questions as Row[]).map((row) => row.id)).toEqual([id(2), id(1), id(3), id(11), id(14)]);
    expect(body.count).toBe(5);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("takes a needs-a-look question or a conversion only when the button was pressed on it", async () => {
    const needsLook = await post({ action: "preview", term: "Octopus", game: "speed", id: id(13) });
    expect((needsLook.body.questions as Row[])[0]).toEqual({ id: id(13), game: "speed", question: "Speed 13?" });
    const conversion = await post({ action: "preview", term: "Octopus", game: "live", id: id(4) });
    expect((conversion.body.questions as Row[])[0].id).toBe(id(4));
    const queued = await post({ action: "preview", term: "Octopus", game: "speed", id: id(12) });
    expect((queued.body.questions as Row[]).map((row) => row.id)).not.toContain(id(12));
  });

  it("stops with ids matched on the server, ignoring any the browser sends", async () => {
    const result = { stop: { id: id(99), term: "Octopus", createdAt: "x" }, existed: false, live: [id(1)], speed: [] };
    mocks.rpc.mockResolvedValue({ data: result, error: null });
    const { body } = await post({ action: "stop", stopId: id(99), term: "  Octopus ", game: "live", id: id(2), live: [id(77)] });
    expect(body).toEqual({ ok: true, ...result });
    expect(mocks.rpc).toHaveBeenCalledWith("question_topic_stop", {
      p_id: id(99), p_term: "Octopus", p_term_key: "octopus", p_live_ids: [id(2), id(1), id(3)], p_speed_ids: [id(11), id(14)],
      p_source_game: "live", p_source_ref: id(2), p_actor: "admin:andrew",
    });
  });

  it("reads past PostgREST's 1,000-row cap, with subjects in chunks", async () => {
    mocks.tables.question_candidates = Array.from({ length: 1001 }, (_, n) => live(n + 100));
    mocks.tables.question_candidates[1000] = live(2000, { subject: "Octopus" });
    mocks.tables.trivia_questions = Array.from({ length: 150 }, (_, n) => speed(n + 3000));
    const { body } = await post({ action: "preview", term: "Octopus", game: "live", id: id(2000) });
    expect(body.count).toBe(1);
    expect(mocks.reads.filter((read) => read.table === "question_candidates").map((read) => read.from)).toEqual([0, 1000]);
    expect(mocks.reads.filter((read) => read.table === "question_tags").map((read) => read.ids)).toEqual([100, 50]);
  });

  it("undoes and removes", async () => {
    mocks.rpc.mockResolvedValue({ data: { live: [id(1)], speed: [], removed: true }, error: null });
    expect((await post({ action: "undo", id: id(99), live: [id(1)], speed: [], existed: false })).body)
      .toEqual({ ok: true, live: [id(1)], speed: [], removed: true });
    expect(mocks.rpc).toHaveBeenLastCalledWith("question_topic_stop_undo",
      { p_id: id(99), p_live_ids: [id(1)], p_speed_ids: [], p_existed: false });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    expect((await post({ action: "remove", id: id(99) })).body).toEqual({ ok: true, removed: true });
    expect(mocks.rpc).toHaveBeenLastCalledWith("question_topic_stop_remove", { p_id: id(99) });
  });

  it.each([
    { action: "stop", stopId: id(99), term: "a", game: "live", id: id(1) },
    { action: "stop", stopId: id(99), term: "x".repeat(81), game: "live", id: id(1) },
    { action: "preview", term: "!!", game: "live", id: id(1) },
    { action: "stop", stopId: id(99), term: "Octopus", game: "bingo", id: id(1) },
    { action: "stop", stopId: id(99), term: "Octopus", game: "live", id: "1" },
    { action: "stop", term: "Octopus", game: "live", id: id(1) },
    { action: "stop", stopId: "1", term: "Octopus", game: "live", id: id(1) },
    { action: "undo", id: id(99), live: "all", speed: [], existed: false },
    { action: "undo", id: id(99), live: [], speed: [] },
    { action: "remove", id: null },
    { action: "drop" },
  ])("refuses %o", async (body) => {
    expect((await post(body)).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("stops nothing when a read fails", async () => {
    mocks.readError = true;
    expect((await post({ action: "stop", stopId: id(99), term: "Octopus", game: "live", id: id(1) })).status).toBe(503);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
