import { addMonths, currentExpenseMonth, monthOf, monthsBetween } from "@/lib/expenses/months";
import { summarizeMonth, type ExpenseData, type ExpenseLine } from "@/lib/expenses/summary";
import type { ExpenseFixedCost, ExpenseMonth } from "@/lib/expenses/types";

// A year of expenses as a spreadsheet for the accountant. It has the same figures as the page, with one difference: the
// page spreads a yearly price over 12 months, and this shows it once, in full, in the month it was paid.

/** null = Unavailable; undefined = nothing that month. */
type Cell = number | null | undefined;

type YearRow = { group: string; name: string; purpose: string; cells: Cell[]; estimated: number[] };

const MONTH_NAMES = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, index, 1))),
);

/**
 * The month a yearly price was first paid. A row that carries straight on from another at the same price (moved to
 * another group) was not paid again.
 */
const firstPaidMonth = (cost: ExpenseFixedCost, all: readonly ExpenseFixedCost[]): ExpenseMonth => {
  const start = monthOf(cost.starts_on);
  const before = all.find(
    (row) =>
      row.series_id === cost.series_id &&
      row.cycle === "yearly" &&
      row.amount_cents === cost.amount_cents &&
      row.ends_on !== null &&
      monthOf(row.ends_on) === addMonths(start, -1),
  );
  return before ? firstPaidMonth(before, all) : start;
};

const paidCents = (line: ExpenseLine, month: ExpenseMonth, all: readonly ExpenseFixedCost[]): Cell => {
  if (line.fixed?.cycle !== "yearly") return line.amountCents;
  return monthsBetween(firstPaidMonth(line.fixed, all), month) % 12 === 0 ? line.fixed.amount_cents : undefined;
};

/** One row per cost and group, in the page's group order, then by name. Months that haven't started are left empty. */
const yearRows = (data: ExpenseData, year: number, now: Date): YearRow[] => {
  const rows = new Map<string, YearRow>();
  const current = currentExpenseMonth(now);
  for (let index = 0; index < 12; index += 1) {
    const month = addMonths(`${year}-01`, index);
    if (month > current) break;
    for (const group of summarizeMonth(data, month, now).groups) {
      for (const line of group.lines) {
        const cents = paidCents(line, month, data.fixedCosts);
        if (cents === undefined) continue;
        const key = `${group.id} ${line.fixed?.series_id ?? line.key}`;
        const row = rows.get(key) ?? { group: group.label, name: "", purpose: "", cells: [], estimated: [] };
        row.name = line.name;
        row.purpose = line.purpose || row.purpose;
        row.cells[index] = cents;
        if (line.fixed?.is_estimate && cents !== null) row.estimated.push(index);
        rows.set(key, row);
      }
    }
  }
  const order = [...data.groups].sort((a, b) => a.sort - b.sort).map((group) => group.label);
  return [...rows.values()].sort(
    (a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.localeCompare(b.name),
  );
};

/** Quoted when needed. A leading =, +, - or @ would run as a formula, so text that starts with one gets an apostrophe. */
const csvText = (value: string): string => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
/** A plain number, so the spreadsheet can add it up. */
const csvAmount = (cents: Cell): string =>
  cents === undefined ? "" : cents === null ? "Unavailable" : (cents / 100).toFixed(2);

const sum = (cells: readonly Cell[]): number => cells.reduce<number>((total, cell) => total + (cell ?? 0), 0);

const totalRow = (group: string, rows: readonly YearRow[], months: number): string => {
  const cells = Array.from({ length: 12 }, (_, index) =>
    index < months ? sum(rows.map((row) => row.cells[index])) : undefined,
  );
  const isIncomplete = rows.some((row) => row.cells.includes(null));
  return [csvText(group), "Total", "", ...cells.map(csvAmount), csvAmount(sum(cells)), isIncomplete ? "Incomplete" : ""].join(",");
};

const costRow = (row: YearRow): string => {
  const notes = [
    row.estimated.length > 0 ? `Estimated: ${row.estimated.map((index) => MONTH_NAMES[index]).join(", ")}` : null,
    row.cells.includes(null) ? "Incomplete" : null,
  ].filter((note): note is string => note !== null);
  const cells = Array.from({ length: 12 }, (_, index) => csvAmount(row.cells[index]));
  return [
    ...[row.group, row.name, row.purpose].map(csvText),
    ...cells,
    csvAmount(sum(row.cells)),
    csvText(notes.join(". ")),
  ].join(",");
};

export const yearCsv = (data: ExpenseData, year: number, now: Date): string => {
  const rows = yearRows(data, year, now);
  const current = currentExpenseMonth(now);
  const months = Math.max(0, Math.min(12, monthsBetween(`${year}-01`, current) + 1));
  const isCurrentYear = current.startsWith(`${year}-`);
  const groups = [...new Set(rows.map((row) => row.group))];
  const lines = [
    ["Business", "Service", "What it's for", ...MONTH_NAMES, "Total", "Notes"].join(","),
    ...groups.flatMap((group) => {
      const own = rows.filter((row) => row.group === group);
      return [...own.map(costRow), totalRow(group, own, months)];
    }),
    totalRow("All", rows, months),
    "",
    csvText("US dollars, tax included. Monthly costs are in the month used; the bill can be dated the next month."),
    csvText("Yearly costs are shown in full in the month they were paid."),
    ...(isCurrentYear ? [csvText(`${MONTH_NAMES[months - 1]} is not finished.`)] : []),
  ];
  // The mark at the start makes Excel read it as UTF-8.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
};
