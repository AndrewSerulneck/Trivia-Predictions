import { beforeEach, describe, expect, it, vi } from "vitest";
import { parsePrice } from "@/lib/expenses/fixedCostInput";
import { summarizeMonth, type ExpenseData } from "@/lib/expenses/summary";
import type { ExpenseFixedCost } from "@/lib/expenses/types";

// Made-up names and prices: this repo is public.
const state = vi.hoisted(() => ({ signedIn: true, rows: [] as ExpenseFixedCost[] }));

const data = (): ExpenseData => ({
  groups: [{ id: "one", label: "One", sort: 1 }],
  fixedCosts: state.rows,
  sources: [],
  actuals: [],
});

vi.mock("@/lib/adminAuth", () => ({
  requireAdminAuth: async () => (state.signedIn ? { ok: true } : { ok: false, status: 401, error: "no" }),
}));
vi.mock("@/lib/expenses/refresh", () => ({
  createReaders: () => ({}),
  refreshExpenses: vi.fn(async () => ({ one: "not_due" })),
}));
vi.mock("@/lib/expenses/store", () => ({
  expenseStore: { loadMonth: async () => structuredClone(data()) },
  saveFixedCosts: vi.fn(async (rows: ExpenseFixedCost[]) => {
    for (const row of rows) {
      const at = state.rows.findIndex((existing) => existing.id === row.id);
      if (at === -1) state.rows.push(row);
      else state.rows[at] = row;
    }
  }),
}));

const { GET, POST, PATCH } = await import("@/app/api/admin/expenses/route");

const URL_BASE = "https://example.test/api/admin/expenses";
const send = (method: "POST" | "PATCH", body: unknown) =>
  (method === "POST" ? POST : PATCH)(new Request(URL_BASE, { method, body: JSON.stringify(body) }));

const form = {
  id: "a",
  name: "Widgets",
  groupId: "one",
  amountCents: 1000,
  cycle: "monthly",
  startsMonth: "2026-01",
  endsMonth: null as string | null,
  month: "2026-03",
  loadedEndsMonth: null as string | null,
};
const total = (month: string) => summarizeMonth(data(), month, new Date("2026-06-15T12:00:00Z"));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  state.signedIn = true;
  state.rows = [
    {
      id: "a",
      series_id: "a",
      name: "Widgets",
      group_id: "one",
      amount_cents: 1000,
      cycle: "monthly",
      starts_on: "2026-01-01",
      ends_on: null,
    },
  ];
});

describe("/api/admin/expenses", () => {
  it("turns away anyone not signed in as admin", async () => {
    state.signedIn = false;
    expect((await GET(new Request(URL_BASE))).status).toBe(401);
    expect((await GET(new Request(`${URL_BASE}?refresh=1`))).status).toBe(401);
    expect((await send("POST", form)).status).toBe(401);
    expect((await send("PATCH", form)).status).toBe(401);
    expect(state.rows).toHaveLength(1);
  });

  it("refuses a month that isn't one or hasn't started", async () => {
    expect((await GET(new Request(`${URL_BASE}?month=2026-13`))).status).toBe(400);
    expect((await GET(new Request(`${URL_BASE}?month=2026-07`))).status).toBe(400);
    expect((await GET(new Request(`${URL_BASE}?month=2026-06`))).status).toBe(200);
  });

  it("an unknown price is Unavailable and makes the total Incomplete", async () => {
    state.rows.push({ ...state.rows[0], id: "b", amount_cents: null });
    const body = (await (await GET(new Request(URL_BASE))).json()) as { summary: ReturnType<typeof total> };
    expect(body.summary.incomplete).toBe(true);
    expect(body.summary.totalCents).toBe(1000);
    expect(body.summary.groups[0].lines.map((line) => line.amountCents)).toEqual([1000, null]);
  });

  it("a new price leaves the months before the one on screen alone", async () => {
    expect((await send("PATCH", { ...form, amountCents: 1500 })).status).toBe(200);
    expect(total("2026-02").totalCents).toBe(1000);
    expect(total("2026-03").totalCents).toBe(1500);
    expect(total("2026-06").totalCents).toBe(1500);
  });

  it("won't count a cost twice when an out-of-date form is saved", async () => {
    await send("PATCH", { ...form, amountCents: 1500 });
    state.rows.sort((a, b) => a.starts_on.localeCompare(b.starts_on));
    expect((await send("PATCH", { ...form, name: "Renamed" })).status).toBe(409);
    expect(total("2026-05").totalCents).toBe(1500);
  });

  describe("after a price change", () => {
    const newRow = () => state.rows.find((row) => row.id !== "a")!;
    beforeEach(async () => {
      await send("PATCH", { ...form, amountCents: 1500 });
    });

    it("won't reopen the old price over the new one", async () => {
      const reply = await send("PATCH", { ...form, month: "2026-02", loadedEndsMonth: "2026-02", endsMonth: null });
      expect(reply.status).toBe(400);
      expect(await reply.json()).toMatchObject({ error: "Overlaps another price." });
      expect(total("2026-02").totalCents).toBe(1000);
      expect(total("2026-03").totalCents).toBe(1500);
    });

    it("won't start the new price before the old one ends", async () => {
      const early = { ...form, id: newRow().id, amountCents: 1500, startsMonth: "2026-02" };
      expect((await send("PATCH", early)).status).toBe(400);
      expect(total("2026-02").totalCents).toBe(1000);
    });

    it("still allows a gap, another price change and the same name on another cost", async () => {
      expect((await send("PATCH", { ...form, id: newRow().id, amountCents: 1500, startsMonth: "2026-04" })).status).toBe(200);
      expect(total("2026-03").totalCents).toBe(0);
      const again = { ...form, id: newRow().id, amountCents: 1800, startsMonth: "2026-04", month: "2026-05" };
      expect((await send("PATCH", again)).status).toBe(200);
      expect(["2026-02", "2026-04", "2026-05"].map((month) => total(month).totalCents)).toEqual([1000, 1500, 1800]);
      expect(new Set(state.rows.map((row) => row.series_id))).toEqual(new Set(["a"]));

      expect((await send("POST", form)).status).toBe(200);
      const added = state.rows.at(-1)!;
      expect(added.series_id).toBe(added.id);
      expect(total("2026-05").totalCents).toBe(2800);
    });
  });

  it("filling in an unknown price covers the months already there", async () => {
    state.rows[0].amount_cents = null;
    await send("PATCH", { ...form, amountCents: 700 });
    expect(state.rows).toHaveLength(1);
    expect(total("2026-01").totalCents).toBe(700);
  });

  it("a new name or end month keeps one row", async () => {
    await send("PATCH", { ...form, name: "Gadgets", endsMonth: "2026-04" });
    expect(state.rows).toEqual([expect.objectContaining({ name: "Gadgets", ends_on: "2026-04-30" })]);
  });

  it("adds a cost in whole months", async () => {
    expect((await send("POST", { ...form, cycle: "yearly", endsMonth: "2026-02" })).status).toBe(200);
    expect(state.rows[1]).toMatchObject({ starts_on: "2026-01-01", ends_on: "2026-02-28", cycle: "yearly" });
  });

  it.each([
    { name: " " },
    { groupId: "other" },
    { amountCents: -1 },
    { amountCents: 1.5 },
    { amountCents: undefined },
    { cycle: "weekly" },
    { startsMonth: "2026-1" },
    { endsMonth: "2025-12" },
  ])("saves nothing for %o", async (bad) => {
    expect((await send("POST", { ...form, ...bad })).status).toBe(400);
    expect(state.rows).toHaveLength(1);
  });

  it("reads typed prices, and never turns nonsense into $0", () => {
    expect(parsePrice("$1,234.5")).toBe(123450);
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("abc")).toBeUndefined();
    expect(parsePrice("-3")).toBeUndefined();
    expect(parsePrice("1.234")).toBeUndefined();
  });
});
