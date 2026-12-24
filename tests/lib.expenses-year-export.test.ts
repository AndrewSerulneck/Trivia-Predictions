import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExpenseData } from "@/lib/expenses/summary";
import { yearCsv } from "@/lib/expenses/yearExport";
import type { ExpenseActual, ExpenseFixedCost, ExpenseSource } from "@/lib/expenses/types";

// Made-up names and prices: this repo is public.
const fixed = (over: Partial<ExpenseFixedCost>): ExpenseFixedCost => ({
  id: "a",
  series_id: over.id ?? "a",
  name: "Widgets",
  group_id: "one",
  amount_cents: 1000,
  cycle: "monthly",
  starts_on: "2030-01-01",
  ends_on: null,
  purpose: "",
  is_estimate: false,
  ...over,
});
const source: ExpenseSource = {
  provider: "acme",
  label: "Acme",
  purpose: "Servers",
  group_map: {},
  default_group: "two",
  tax_bps: 0,
  taxed_services: null,
  tracked_from: "2030-01-01",
  last_attempt_at: null,
  last_ok_at: null,
  last_error: null,
};
const actual = (month: string, cents: number): ExpenseActual => ({
  provider: "acme",
  month: `${month}-01`,
  group_id: "two",
  amount_cents: cents,
  is_final: true,
  fetched_at: "2030-12-31T00:00:00Z",
});
const data = (over: Partial<ExpenseData>): ExpenseData => ({
  groups: [
    { id: "two", label: "Two", sort: 2 },
    { id: "one", label: "One", sort: 1 },
  ],
  fixedCosts: [],
  sources: [],
  actuals: [],
  ...over,
});

const AFTER = new Date("2031-02-15T12:00:00Z");
/** Rows as lists of cells; good enough while no made-up name holds a comma. */
const table = (input: ExpenseData, year = 2030, now = AFTER): string[][] =>
  yearCsv(input, year, now).replace("\uFEFF", "").split("\r\n").map((line) => line.split(","));
const row = (rows: string[][], business: string, service: string): string[] =>
  rows.find((cells) => cells[0] === business && cells[1] === service) ?? [];
const JAN = 3;
const TOTAL = 15;
const NOTES = 16;

describe("yearCsv", () => {
  it("adds up each cost, each business and everything", () => {
    const rows = table(
      data({
        fixedCosts: [fixed({ purpose: "Parts" }), fixed({ id: "b", name: "Gadgets", group_id: "two", amount_cents: 250 })],
      }),
    );
    expect(row(rows, "One", "Widgets").slice(0, 5)).toEqual(["One", "Widgets", "Parts", "10.00", "10.00"]);
    expect(row(rows, "One", "Widgets")[TOTAL]).toBe("120.00");
    expect(row(rows, "Two", "Total")[TOTAL]).toBe("30.00");
    expect(row(rows, "All", "Total")[JAN]).toBe("12.50");
    expect(row(rows, "All", "Total")[TOTAL]).toBe("150.00");
    expect(rows.slice(1, 6).map((cells) => cells[0])).toEqual(["One", "One", "Two", "Two", "All"]);
  });

  it("shows a yearly cost once, in full, in the month it renews", () => {
    const cost = fixed({ cycle: "yearly", amount_cents: 9900, starts_on: "2029-10-01" });
    const cells = row(table(data({ fixedCosts: [cost] })), "One", "Widgets");
    expect(cells.slice(JAN, TOTAL).filter(Boolean)).toEqual(["99.00"]);
    expect(cells[JAN + 9]).toBe("99.00");
    expect(cells[TOTAL]).toBe("99.00");
  });

  it("does not count a yearly cost again when it only moved to another group", () => {
    const rows = table(
      data({
        fixedCosts: [
          fixed({ cycle: "yearly", amount_cents: 9900, starts_on: "2030-03-01", ends_on: "2030-06-30" }),
          fixed({ id: "b", series_id: "a", cycle: "yearly", amount_cents: 9900, starts_on: "2030-07-01", group_id: "two" }),
        ],
      }),
    );
    expect(row(rows, "All", "Total")[TOTAL]).toBe("99.00");
  });

  it("keeps a cost whose price changed on one line and names its estimated months", () => {
    const rows = table(
      data({
        fixedCosts: [
          fixed({ is_estimate: true, ends_on: "2030-02-28" }),
          fixed({ id: "b", series_id: "a", amount_cents: 2000, starts_on: "2030-03-01" }),
        ],
      }),
    );
    expect(rows.filter((cells) => cells[1] === "Widgets")).toHaveLength(1);
    expect(row(rows, "One", "Widgets")[TOTAL]).toBe("220.00");
    expect(row(rows, "One", "Widgets").slice(NOTES).join(",")).toBe('"Estimated: January, February"');
  });

  it("never shows a missing figure as zero", () => {
    const rows = table(data({ sources: [source], actuals: [actual("2030-01", 500), actual("2030-02", 0)] }));
    expect(row(rows, "Two", "Acme").slice(2, 7)).toEqual(["Servers", "5.00", "0.00", "Unavailable", "Unavailable"]);
    expect(row(rows, "Two", "Acme")[NOTES]).toBe("Incomplete");
    expect(row(rows, "Two", "Total")[NOTES]).toBe("Incomplete");
    expect(row(rows, "All", "Total")[NOTES]).toBe("Incomplete");
  });

  it("leaves months that haven't started empty and says the current one isn't finished", () => {
    const now = new Date("2030-03-15T12:00:00Z");
    const rows = table(data({ fixedCosts: [fixed({})] }), 2030, now);
    expect(row(rows, "One", "Widgets").slice(JAN, JAN + 4)).toEqual(["10.00", "10.00", "10.00", ""]);
    expect(row(rows, "All", "Total")[JAN + 3]).toBe("");
    expect(rows.flat()).toContain("March is not finished.");
    expect(table(data({ fixedCosts: [fixed({})] })).flat().join(" ")).not.toContain("not finished");
  });

  it("quotes text and stops it running as a formula", () => {
    const csv = yearCsv(data({ fixedCosts: [fixed({ name: "=1+1", purpose: 'Big, "round" parts' })] }), 2030, AFTER);
    expect(csv).toContain(`One,'=1+1,"Big, ""round"" parts",10.00`);
  });
});

const state = vi.hoisted(() => ({ signedIn: true, years: [] as number[] }));
vi.mock("@/lib/adminAuth", () => ({
  requireAdminAuth: async () => (state.signedIn ? { ok: true } : { ok: false, status: 401, error: "no" }),
}));
vi.mock("@/lib/expenses/store", () => ({
  expenseStore: {
    loadYear: async (year: number) => {
      state.years.push(year);
      return data({ fixedCosts: [fixed({})] });
    },
  },
}));
const { GET } = await import("@/app/api/admin/expenses/export/route");
const get = (year: string) => GET(new Request(`https://example.test/api/admin/expenses/export?year=${year}`));

describe("/api/admin/expenses/export", () => {
  beforeEach(() => {
    state.signedIn = true;
    state.years = [];
  });

  it("turns away anyone not signed in as admin", async () => {
    state.signedIn = false;
    expect((await get("2026")).status).toBe(401);
    expect(state.years).toEqual([]);
  });

  it("refuses a year that isn't one or hasn't started", async () => {
    for (const year of ["", "26", "2026x", "2099"]) expect((await get(year)).status).toBe(400);
    expect(state.years).toEqual([]);
  });

  it("sends a file to save, never kept by a cache", async () => {
    const reply = await get("2026");
    expect(reply.status).toBe(200);
    expect(reply.headers.get("content-type")).toContain("text/csv");
    expect(reply.headers.get("content-disposition")).toBe('attachment; filename="expenses-2026.csv"');
    expect(reply.headers.get("cache-control")).toBe("no-store");
    expect(state.years).toEqual([2026]);
  });
});
