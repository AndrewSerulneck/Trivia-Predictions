import { beforeEach, describe, expect, it, vi } from "vitest";

// Admin -> Variety route (Phase 4a). Fake server client; no database.
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ auth: vi.fn(), rpc: vi.fn(), inserts: [] as Record<string, unknown>[], insertError: null as unknown, updates: [] as unknown[] }));
vi.mock("@/lib/adminAuth", () => ({ requireAdminAuth: mocks.auth }));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    rpc: mocks.rpc,
    from: () => {
      const q = {
        select: () => q, eq: () => q, order: () => q,
        limit: async () => ({ data: [{ position: 4 }], error: null }),
        insert: async (row: Record<string, unknown>) => { mocks.inserts.push(row); return { error: mocks.insertError }; },
        update: (patch: unknown) => { mocks.updates.push(patch); return { eq: () => ({ eq: () => ({ select: async () => ({ data: [{ id: "x" }], error: null }) }) }) }; },
      };
      return q;
    },
  },
}));
import { GET, POST } from "@/app/api/admin/trivia/variety/route";

const post = (body: unknown) => POST(new Request("https://example.invalid/api/admin/trivia/variety", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.inserts = [];
  mocks.updates = [];
  mocks.insertError = null;
  mocks.auth.mockResolvedValue({ ok: true, adminUsername: "andrew" });
  mocks.rpc.mockResolvedValue({ data: { areas: [], tagged: 0, unmapped: 0, untagged: 3, topSubjects: [], top5Share: null }, error: null });
});

describe("Variety route", () => {
  it("requires an admin", async () => {
    mocks.auth.mockResolvedValue({ ok: false, status: 401, error: "Admin login required." });
    expect((await GET(new Request("https://example.invalid/api/admin/trivia/variety"))).status).toBe(401);
    expect((await post({ action: "add" })).status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("reads one category with one RPC, defaulting bad input", async () => {
    const response = await GET(new Request("https://example.invalid/api/admin/trivia/variety?game=nope&category=Nope"));
    const body = await response.json();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("question_variety_report", { p_game: "speed", p_category: "Animals" });
    expect(body.categories.speed).toContain("Current Events");
    expect(body.categories.live).toContain("History & Government");
    expect(body.report.eraSet).toEqual(["Timeless"]);
  });

  it("shows Current Events by month", async () => {
    const body = await (await GET(new Request("https://example.invalid/api/admin/trivia/variety?game=speed&category=Current%20Events"))).json();
    expect(body.columns.every((c: string) => /^\d{4}-\d{2}$/.test(c))).toBe(true);
  });

  it("adds an area with checked eras, positioned last", async () => {
    expect((await post({ action: "add", game: "speed", category: "Music", name: "Yacht rock", eras: ["1980s", "1970s"], note: "" })).status).toBe(200);
    expect(mocks.inserts).toEqual([{ game: "speed", category: "Music", name: "Yacht rock", eras: ["1970s", "1980s"], note: null, position: 5, created_by: "admin:andrew" }]);
    expect((await post({ action: "add", game: "speed", category: "Music", name: "Yacht rock", eras: ["1880s"] })).status).toBe(400);
    expect((await post({ action: "add", game: "speed", category: "Poetry", name: "X", eras: ["1980s"] })).status).toBe(400);
    mocks.insertError = { code: "23505" };
    const dup = await post({ action: "add", game: "speed", category: "Music", name: "Pop", eras: ["1980s"] });
    expect(dup.status).toBe(409);
    expect((await dup.json()).error).toBe("That area already exists.");
  });

  it("switches an area on or off and refuses anything else", async () => {
    expect((await post({ action: "toggle", game: "speed", id: "00000000-0000-4000-8000-000000000001", active: false })).status).toBe(200);
    expect(mocks.updates).toEqual([{ active: false }]);
    expect((await post({ action: "toggle", game: "speed", id: "x", active: false })).status).toBe(400);
    expect((await post({ action: "toggle", game: "speed", id: "00000000-0000-4000-8000-000000000001", active: "no" })).status).toBe(400);
    expect((await post({ action: "delete", game: "speed" })).status).toBe(400);
  });
});

describe("Variety overview", () => {
  it("requires an admin and reads every category once", async () => {
    mocks.auth.mockResolvedValue({ ok: false, status: 401, error: "Admin login required." });
    expect((await GET(new Request("https://example.invalid/api/admin/trivia/variety?overview=1"))).status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("totals equal the sum of the per-category reports", async () => {
    const { eraSetForCategory } = await import("@/lib/questionVariety");
    const reportFor = async (category: string, game: string) => {
      const { writingMonths } = await import("@/lib/question-variety/map.cjs");
      const era = category === "Current Events" ? writingMonths(new Date())[0] : eraSetForCategory(game as "speed" | "live", category)[0];
      return {
      areas: [
        { id: "a", name: "Pop", eras: [category === "Current Events" ? "Current" : era], note: null, active: true, counts: { [era]: category.length, X: 2 } },
        { id: "b", name: "Off", eras: ["Timeless"], note: null, active: false, counts: {} },
      ],
      tagged: category.length + 2, unmapped: 1, untagged: null, topSubjects: [], top5Share: null,
    }; };
    mocks.rpc.mockImplementation(async (_name: string, args: { p_category: string; p_game: string }) => ({ data: await reportFor(args.p_category, args.p_game), error: null }));
    const body = await (await GET(new Request("https://example.invalid/api/admin/trivia/variety?overview=1"))).json();
    const { VARIETY_CATEGORIES } = await import("@/lib/questionVariety");
    expect(mocks.rpc).toHaveBeenCalledTimes(VARIETY_CATEGORIES.speed.length + VARIETY_CATEGORIES.live.length);
    for (const game of ["speed", "live"] as const) {
      expect(body.overview[game].map((c: { category: string }) => c.category)).toEqual(VARIETY_CATEGORIES[game]);
      for (const c of body.overview[game]) {
        expect(c.tagged).toBe(c.category.length + 2);
        // Only the table's columns count; "X" is not a column.
        expect(c.areas[0].total).toBe(c.category.length);
        expect(c.areas[1].total).toBe(0);
      }
    }
  });

  it("Current Events total ignores aged-out months, like the table's row total", async () => {
    const { writingMonths } = await import("@/lib/question-variety/map.cjs");
    const months = writingMonths(new Date());
    mocks.rpc.mockResolvedValue({
      data: { areas: [{ id: "a", name: "News", eras: ["Current"], note: null, active: true, counts: { [months[0]]: 4, "2019-01": 7 } }], tagged: 11, unmapped: 0, untagged: null, topSubjects: [], top5Share: null },
      error: null,
    });
    const table = await (await GET(new Request("https://example.invalid/api/admin/trivia/variety?game=live&category=Current%20Events"))).json();
    const tableSum = table.columns.reduce((sum: number, c: string) => sum + (table.report.areas[0].counts[c] ?? 0), 0);
    const body = await (await GET(new Request("https://example.invalid/api/admin/trivia/variety?overview=1"))).json();
    const row = body.overview.live.find((c: { category: string }) => c.category === "Current Events");
    expect(tableSum).toBe(4);
    expect(row.areas[0].total).toBe(tableSum);
  });
});
