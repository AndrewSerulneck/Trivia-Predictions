import { describe, expect, it } from "vitest";
import {
  addMonths,
  currentExpenseMonth,
  isMonthFinal,
  lastDay,
  losAngelesMonthStart,
  utcMonthStart,
} from "@/lib/expenses/months";
import {
  buildActuals,
  earliestMonth,
  fixedCostCents,
  groupCharges,
  groupFor,
  isFixedCostActive,
  monthsToRead,
  planFixedCostChange,
  summarizeMonth,
  toCents,
} from "@/lib/expenses/summary";
import type { ExpenseActual, ExpenseFixedCost, ExpenseGroup, ExpenseSource } from "@/lib/expenses/types";

const GROUPS: ExpenseGroup[] = [
  { id: "shared", label: "Shared", sort: 3 },
  { id: "one", label: "One", sort: 1 },
  { id: "two", label: "Two", sort: 2 },
];
const GROUP_IDS = GROUPS.map((group) => group.id);

const fixed = (over: Partial<ExpenseFixedCost> = {}): ExpenseFixedCost => ({
  id: "cost-1",
  series_id: "cost-1",
  name: "Hosting",
  group_id: "one",
  amount_cents: 1000,
  cycle: "monthly",
  starts_on: "2030-01-01",
  ends_on: null,
  purpose: "",
  is_estimate: false,
  ...over,
});

const source = (over: Partial<ExpenseSource> = {}): ExpenseSource => ({
  provider: "acme",
  label: "Acme",
  purpose: "",
  group_map: { alpha: "one", beta: "two" },
  default_group: "shared",
  tax_bps: 0,
  taxed_services: null,
  tracked_from: "2030-11-01",
  last_attempt_at: null,
  last_ok_at: null,
  last_error: null,
  ...over,
});

const actual = (over: Partial<ExpenseActual> = {}): ExpenseActual => ({
  provider: "acme",
  month: "2030-12-01",
  group_id: "one",
  amount_cents: 500,
  is_final: false,
  fetched_at: "2030-12-10T12:00:00.000Z",
  ...over,
});

const NOW = new Date("2030-12-10T15:00:00.000Z");
const twelveMonths = (from: string): string[] => Array.from({ length: 12 }, (_, i) => addMonths(from, i));

describe("months", () => {
  it("starts a Los Angeles month at local midnight on both sides of the clock change", () => {
    expect(losAngelesMonthStart("2030-11").toISOString()).toBe("2030-11-01T07:00:00.000Z");
    expect(losAngelesMonthStart("2030-12").toISOString()).toBe("2030-12-01T08:00:00.000Z");
    expect(utcMonthStart("2030-12").toISOString()).toBe("2030-12-01T00:00:00.000Z");
  });

  it("doesn't start a new month until Los Angeles does", () => {
    expect(currentExpenseMonth(new Date("2031-01-01T07:59:59.000Z"))).toBe("2030-12");
    expect(currentExpenseMonth(new Date("2031-01-01T08:00:00.000Z"))).toBe("2031-01");
  });

  it("knows the last day of a month", () => {
    expect([lastDay("2030-12"), lastDay("2032-02"), lastDay("2030-02")]).toEqual(["2030-12-31", "2032-02-29", "2030-02-28"]);
  });

  it("calls a month final five days after it ends", () => {
    expect(isMonthFinal("2030-12", "acme", new Date("2031-01-06T07:59:59.000Z"))).toBe(false);
    expect(isMonthFinal("2030-12", "acme", new Date("2031-01-06T08:00:00.000Z"))).toBe(true);
  });

  it("waits fifteen days for Google, whose rows can load late", () => {
    expect(isMonthFinal("2030-12", "google", new Date("2031-01-16T07:59:59.000Z"))).toBe(false);
    expect(isMonthFinal("2030-12", "google", new Date("2031-01-16T08:00:00.000Z"))).toBe(true);
    const finalFor = (provider: string) => buildActuals([], source({ provider }), GROUP_IDS, "2030-11", NOW)[0]?.is_final;
    expect([finalFor("acme"), finalFor("google")]).toEqual([true, false]);
  });
});

describe("fixed prices", () => {
  it.each([1000, 9999, 1, 0, 1201])("spreads %i cents a year over 12 months exactly", (amount_cents) => {
    const cost = fixed({ amount_cents, cycle: "yearly", starts_on: "2030-10-01" });
    for (const from of ["2030-10", "2031-03"]) {
      const parts = twelveMonths(from).map((month) => fixedCostCents(cost, month) ?? NaN);
      expect(parts.reduce((sum, part) => sum + part, 0)).toBe(amount_cents);
      expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
    }
  });

  it("counts a cost from its first month to its last, both in full", () => {
    const cost = fixed({ starts_on: "2030-03-01", ends_on: "2030-05-31" });
    expect(["2030-02", "2030-03", "2030-05", "2030-06"].map((month) => isFixedCostActive(cost, month))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  it("keeps an unknown price unknown", () => {
    expect(fixedCostCents(fixed({ amount_cents: null }), "2030-06")).toBeNull();
    expect(fixedCostCents(fixed({ amount_cents: null, cycle: "yearly" }), "2030-06")).toBeNull();
  });

  it("changes a price mid-year without moving past months or counting twice", () => {
    const rows = planFixedCostChange(fixed(), { amount_cents: 1500 }, "2030-07", "cost-2");
    expect(rows).toEqual([
      fixed({ ends_on: "2030-06-30" }),
      fixed({ id: "cost-2", amount_cents: 1500, starts_on: "2030-07-01" }),
    ]);
    const total = (month: string): number =>
      rows.filter((row) => isFixedCostActive(row, month)).reduce((sum, row) => sum + (fixedCostCents(row, month) ?? 0), 0);
    expect(["2030-06", "2030-07", "2030-08"].map(total)).toEqual([1000, 1500, 1500]);
  });

  it("edits in place when there is no earlier month to protect", () => {
    expect(planFixedCostChange(fixed(), { amount_cents: 1500 }, "2030-01", "cost-2")).toEqual([fixed({ amount_cents: 1500 })]);
  });

  it("refuses to change a cost that has ended", () => {
    expect(() => planFixedCostChange(fixed({ ends_on: "2030-05-31" }), {}, "2030-07", "x")).toThrow();
  });
});

describe("charges to groups", () => {
  it("rounds halves away from zero, without floating-point dust", () => {
    expect([1.005, -1.005, 0.004, -0.001, 0.1 + 0.2].map(toCents)).toEqual([101, -101, 0, 0, 30]);
  });

  it("maps names in any case, with or without the owner, and sends the rest to the default group", () => {
    const rules = source();
    expect(["alpha", "Alpha", "owner/beta", "new-project", null].map((key) => groupFor(key, rules, GROUP_IDS))).toEqual([
      "one",
      "one",
      "two",
      "shared",
      "shared",
    ]);
  });

  it("ignores a mapping to a group that doesn't exist", () => {
    expect(groupFor("alpha", source({ group_map: { alpha: "gone" } }), GROUP_IDS)).toBe("shared");
  });

  it("adds at full precision and rounds once", () => {
    const charges = Array.from({ length: 10 }, () => ({ key: "alpha", service: null, amount: 0.004 }));
    expect(groupCharges(charges, source(), GROUP_IDS).get("one")).toBe(4);
  });

  it("takes credits off", () => {
    const charges = [
      { key: "alpha", service: null, amount: 5 },
      { key: "alpha", service: null, amount: -2 },
    ];
    expect(groupCharges(charges, source(), GROUP_IDS).get("one")).toBe(300);
  });

  it("taxes everything, or only the services named", () => {
    const charges = [
      { key: "alpha", service: "Usage", amount: 10 },
      { key: null, service: "Seat", amount: 10 },
    ];
    // Made-up rate: 10.5%
    expect(Object.fromEntries(groupCharges(charges, source({ tax_bps: 1050 }), GROUP_IDS))).toEqual({ one: 1105, two: 0, shared: 1105 });
    expect(Object.fromEntries(groupCharges(charges, source({ tax_bps: 1050, taxed_services: ["Seat"] }), GROUP_IDS))).toEqual({
      one: 1000,
      two: 0,
      shared: 1105,
    });
  });

  it("keeps a fractional tax rate", () => {
    expect(groupCharges([{ key: "alpha", service: null, amount: 1000 }], source({ tax_bps: 12.5 }), GROUP_IDS).get("one")).toBe(100125);
  });

  it("saves a figure for every group, so an old one can't linger", () => {
    const rows = buildActuals([{ key: "alpha", service: null, amount: 1 }], source(), GROUP_IDS, "2030-11", NOW);
    expect(rows.map((row) => [row.group_id, row.amount_cents, row.month, row.is_final])).toEqual([
      ["shared", 0, "2030-11-01", true],
      ["one", 100, "2030-11-01", true],
      ["two", 0, "2030-11-01", true],
    ]);
  });
});

describe("the month", () => {
  const summarize = (over: Partial<Parameters<typeof summarizeMonth>[0]>, month = "2030-12") =>
    summarizeMonth({ groups: GROUPS, fixedCosts: [], sources: [], actuals: [], ...over }, month, NOW);

  it("adds fixed and automatic lines per group, in order", () => {
    const month = summarize({
      fixedCosts: [fixed(), fixed({ id: "cost-2", name: "Domain", group_id: "shared", amount_cents: 1200, cycle: "yearly" })],
      sources: [source()],
      actuals: [actual(), actual({ group_id: "two", amount_cents: 250 }), actual({ group_id: "shared", amount_cents: 0 })],
    });
    expect(month).toMatchObject({ isCurrent: true, totalCents: 1850, incomplete: false });
    expect(month.groups.map((group) => [group.id, group.totalCents, group.lines.map((line) => line.name)])).toEqual([
      ["one", 1500, ["Hosting", "Acme"]],
      ["two", 250, ["Acme"]],
      ["shared", 100, ["Domain"]],
    ]);
  });

  it("shows a service that couldn't be read as unknown, not zero", () => {
    const month = summarize({ fixedCosts: [fixed()], sources: [source({ group_map: { alpha: "one" } })] });
    expect(month).toMatchObject({ totalCents: 1000, incomplete: true });
    expect(month.groups.map((group) => [group.id, group.incomplete, group.lines.map((line) => line.amountCents)])).toEqual([
      ["one", true, [1000, null]],
      ["two", false, []],
      ["shared", true, [null]],
    ]);
  });

  it("shows a price nobody has entered as unknown", () => {
    expect(summarize({ fixedCosts: [fixed({ amount_cents: null })] })).toMatchObject({ totalCents: 0, incomplete: true });
  });

  it("shows a service that really cost nothing once, as zero", () => {
    const month = summarize({
      sources: [source()],
      actuals: GROUP_IDS.map((group_id) => actual({ group_id, amount_cents: 0 })),
    });
    expect(month.incomplete).toBe(false);
    expect(month.groups.flatMap((group) => group.lines.map((line) => [group.id, line.amountCents]))).toEqual([["shared", 0]]);
  });

  it("dates a figure only when it is over 48 hours old and can still change", () => {
    const readAt = (over: Partial<ExpenseActual>) =>
      summarize({ sources: [source({ group_map: {}, default_group: "one" })], actuals: [actual(over)] }).groups[0]?.lines[0]?.readAt;
    expect(readAt({})).toBeNull();
    expect(readAt({ fetched_at: "2030-12-08T14:00:00.000Z" })).toBe("2030-12-08T14:00:00.000Z");
    expect(readAt({ fetched_at: "2030-12-08T14:00:00.000Z", is_final: true })).toBeNull();
  });

  it("doesn't use another month's figures", () => {
    expect(summarize({ sources: [source()], actuals: [actual({ month: "2030-11-01" })] }).incomplete).toBe(true);
  });

  it("starts at the first tracked month, or the first month entered by hand if that is earlier", () => {
    const sources = [source({ tracked_from: "2030-12-01" }), source()];
    expect(earliestMonth(sources, null, NOW)).toBe("2030-11");
    expect(earliestMonth(sources, "2030-12-01", NOW)).toBe("2030-11");
    expect(earliestMonth(sources, "2029-09-01", NOW)).toBe("2029-09");
    expect(earliestMonth([], null, NOW)).toBe("2030-12");
  });
});

describe("what to read again", () => {
  it("reads every month that has no figure", () => {
    expect(monthsToRead(source({ tracked_from: "2030-10-01" }), [], NOW)).toEqual(["2030-10", "2030-11", "2030-12"]);
  });

  it("never reads a final month again", () => {
    const saved = [actual({ month: "2030-11-01", is_final: true, fetched_at: "2030-12-06T12:00:00.000Z" })];
    expect(monthsToRead(source(), saved, NOW)).toEqual(["2030-12"]);
  });

  it("reads again after 12 hours", () => {
    const one = source({ tracked_from: "2030-12-01", last_attempt_at: "2030-12-10T03:00:00.000Z" });
    expect(monthsToRead(one, [actual({ fetched_at: "2030-12-10T03:00:01.000Z" })], NOW)).toEqual([]);
    expect(monthsToRead(one, [actual({ fetched_at: "2030-12-10T03:00:00.000Z" })], NOW)).toEqual(["2030-12"]);
  });

  it("reads every open month at once when a re-read was asked for, but no final one", () => {
    const saved = [
      actual({ month: "2030-10-01", is_final: true, fetched_at: "2030-12-10T14:00:00.000Z" }),
      actual({ month: "2030-11-01", fetched_at: "2030-12-10T14:00:00.000Z" }),
      actual({ month: "2030-12-01", fetched_at: "2030-12-10T14:00:00.000Z" }),
    ];
    const from = { tracked_from: "2030-10-01" };
    expect(monthsToRead(source({ ...from, last_attempt_at: null }), saved, NOW)).toEqual(["2030-11", "2030-12"]);
    expect(monthsToRead(source({ ...from, last_attempt_at: "2030-12-10T14:00:00.000Z" }), saved, NOW)).toEqual([]);
  });

  it("ignores another service's figures", () => {
    expect(monthsToRead(source({ tracked_from: "2030-12-01" }), [actual({ provider: "other", is_final: true })], NOW)).toEqual(["2030-12"]);
  });
});
