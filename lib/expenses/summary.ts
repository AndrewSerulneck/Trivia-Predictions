import {
  addMonths,
  currentExpenseMonth,
  firstDay,
  isMonthFinal,
  lastDay,
  monthOf,
  monthsBetween,
} from "@/lib/expenses/months";
import type {
  ExpenseActual,
  ExpenseFixedCost,
  ExpenseGroup,
  ExpenseMonth,
  ExpenseSource,
  ProviderCharge,
} from "@/lib/expenses/types";

/** Older than this, a line shows the date it was read. */
const OLD_FIGURE_MS = 48 * 60 * 60 * 1000;

/** Dollars to whole cents, halves away from zero. The inner rounding removes floating-point dust (1.005 * 100). */
export const toCents = (dollars: number): number => {
  const cents = Math.round(Number((Math.abs(dollars) * 100).toFixed(6)));
  return dollars < 0 && cents !== 0 ? -cents : cents;
};

// ── Fixed prices ────────────────────────────────────────────────────────────

export const isFixedCostActive = (cost: ExpenseFixedCost, month: ExpenseMonth): boolean =>
  monthOf(cost.starts_on) <= month && (cost.ends_on === null || monthOf(cost.ends_on) >= month);

/**
 * What an active fixed cost adds to a month; null = price unknown. A yearly price is cut into 12 whole-cent parts that
 * add up to exactly the yearly price over any 12 months in a row.
 */
export const fixedCostCents = (cost: ExpenseFixedCost, month: ExpenseMonth): number | null => {
  if (cost.amount_cents === null) return null;
  if (cost.cycle === "monthly") return cost.amount_cents;
  const part = monthsBetween(monthOf(cost.starts_on), month) % 12;
  return Math.floor(((part + 1) * cost.amount_cents) / 12) - Math.floor((part * cost.amount_cents) / 12);
};

export type FixedCostChange = Partial<Pick<ExpenseFixedCost, "name" | "group_id" | "amount_cents" | "cycle" | "ends_on">>;

/**
 * The rows to save when a fixed cost changes from a month on. Months before it keep the old row, so past totals don't
 * move. Save every returned row in ONE upsert: half a change would count the cost twice or not at all.
 */
export const planFixedCostChange = (
  cost: ExpenseFixedCost,
  change: FixedCostChange,
  fromMonth: ExpenseMonth,
  newId: string,
): ExpenseFixedCost[] => {
  if (cost.ends_on !== null && monthOf(cost.ends_on) < fromMonth) throw new Error("This cost has already ended.");
  if (monthOf(cost.starts_on) >= fromMonth) return [{ ...cost, ...change }];
  return [
    { ...cost, ends_on: lastDay(addMonths(fromMonth, -1)) },
    { ...cost, ...change, id: newId, starts_on: firstDay(fromMonth) },
  ];
};

/** The editable part of a fixed cost. */
export type FixedCostValues = Omit<ExpenseFixedCost, "id" | "series_id">;

/** An unknown price being filled in was never different. */
const changesPrice = (cost: ExpenseFixedCost, next: FixedCostValues): boolean =>
  cost.amount_cents !== null &&
  (next.amount_cents !== cost.amount_cents || next.cycle !== cost.cycle || next.group_id !== cost.group_id);

/**
 * The first month of a new price, when months before it must keep the old row; null = change the row itself. A new
 * price, cycle or group applies from a later start if one was chosen, else from the month on screen. A name or end
 * date is the same cost, and a new start on its own corrects the row.
 */
export const newPriceMonth = (cost: ExpenseFixedCost, next: FixedCostValues, viewedMonth: ExpenseMonth): ExpenseMonth | null => {
  if (!changesPrice(cost, next)) return null;
  if (next.starts_on > cost.starts_on) return monthOf(next.starts_on);
  return next.starts_on === cost.starts_on && monthOf(cost.starts_on) < viewedMonth ? viewedMonth : null;
};

/** An earlier start with a new price says nothing about which months had which price, so it is refused. */
export const changesPriceAndStartsEarlier = (cost: ExpenseFixedCost, next: FixedCostValues): boolean =>
  changesPrice(cost, next) && next.starts_on < cost.starts_on;

/** The rows to save for an edit made while looking at `viewedMonth`. Save them in one upsert. */
export const planFixedCostEdit = (
  cost: ExpenseFixedCost,
  next: FixedCostValues,
  viewedMonth: ExpenseMonth,
  newId: string,
): ExpenseFixedCost[] => {
  const from = newPriceMonth(cost, next, viewedMonth);
  if (from === null) return [{ ...next, id: cost.id, series_id: cost.series_id }];
  // Ended before the new price starts: the old row stays as it is, so the gap stays empty.
  if (cost.ends_on !== null && monthOf(cost.ends_on) < from) return [{ ...next, id: newId, series_id: cost.series_id }];
  return planFixedCostChange(cost, { ...next }, from, newId);
};

const sharesMonth = (a: ExpenseFixedCost, b: ExpenseFixedCost): boolean =>
  (b.ends_on === null || a.starts_on <= b.ends_on) && (a.ends_on === null || b.starts_on <= a.ends_on);

/** Whether saving these rows would count one cost twice in some month. The database refuses it too. */
export const overlapsAnotherPrice = (planned: readonly ExpenseFixedCost[], saved: readonly ExpenseFixedCost[]): boolean => {
  const kept = saved.filter((row) => !planned.some((change) => change.id === row.id));
  return planned.some((change) => kept.some((row) => row.series_id === change.series_id && sharesMonth(change, row)));
};

// ── Services read automatically ─────────────────────────────────────────────

type SourceRules = Pick<ExpenseSource, "group_map" | "default_group" | "tax_bps" | "taxed_services">;

/** Which group a project or repo belongs to. A repo may come as "owner/name" or as "name". */
export const groupFor = (key: string | null, source: SourceRules, groupIds: readonly string[]): string => {
  if (key === null) return source.default_group;
  const wanted = key.toLowerCase();
  const names = Object.entries(source.group_map);
  const match =
    names.find(([name]) => name.toLowerCase() === wanted) ??
    names.find(([name]) => name.toLowerCase() === wanted.split("/").pop());
  return match && groupIds.includes(match[1]) ? match[1] : source.default_group;
};

/**
 * Charges to cents per group, with tax. Parts are added at full precision and rounded once per group. Every group gets
 * a figure, so saving a month always replaces all of it.
 */
export const groupCharges = (
  charges: readonly ProviderCharge[],
  source: SourceRules,
  groupIds: readonly string[],
): Map<string, number> => {
  const dollars = new Map(groupIds.map((id) => [id, 0]));
  for (const charge of charges) {
    const taxed = source.taxed_services === null || source.taxed_services.includes(charge.service ?? "");
    const group = groupFor(charge.key, source, groupIds);
    const amount = charge.amount * (taxed ? 1 + source.tax_bps / 10_000 : 1);
    dollars.set(group, (dollars.get(group) ?? 0) + amount);
  }
  return new Map([...dollars].map(([id, amount]) => [id, toCents(amount)]));
};

// ── The page ────────────────────────────────────────────────────────────────

export type ExpenseLine = {
  key: string;
  name: string;
  purpose: string;
  /** null = Unavailable. */
  amountCents: number | null;
  /** Set only when the figure is old enough to say so. */
  readAt: string | null;
  /** The row to edit; null for a service read automatically. */
  fixed: ExpenseFixedCost | null;
};

export type ExpenseGroupSummary = {
  id: string;
  label: string;
  /** What is known. When `incomplete`, the real figure is higher. */
  totalCents: number;
  incomplete: boolean;
  lines: ExpenseLine[];
};

export type ExpenseMonthSummary = {
  month: ExpenseMonth;
  isCurrent: boolean;
  totalCents: number;
  incomplete: boolean;
  groups: ExpenseGroupSummary[];
};

export type ExpenseData = {
  groups: readonly ExpenseGroup[];
  fixedCosts: readonly ExpenseFixedCost[];
  sources: readonly ExpenseSource[];
  /** At least every row for the month asked for. */
  actuals: readonly ExpenseActual[];
};

const fixedLines = (group: ExpenseGroup, data: ExpenseData, month: ExpenseMonth): ExpenseLine[] =>
  data.fixedCosts
    .filter((cost) => cost.group_id === group.id && isFixedCostActive(cost, month))
    .map((cost) => ({
      key: cost.id,
      name: cost.name,
      purpose: cost.purpose,
      amountCents: fixedCostCents(cost, month),
      readAt: null,
      fixed: cost,
    }));

/** A service's line in a group, or null when it has nothing to do with that group this month. */
const sourceLine = (
  group: ExpenseGroup,
  source: ExpenseSource,
  data: ExpenseData,
  month: ExpenseMonth,
  now: Date,
): ExpenseLine | null => {
  const rows = data.actuals.filter((row) => row.provider === source.provider && monthOf(row.month) === month);
  const row = rows.find((candidate) => candidate.group_id === group.id);
  const canCostThisGroup = source.default_group === group.id || Object.values(source.group_map).includes(group.id);
  const line = { key: source.provider, name: source.label, purpose: source.purpose, readAt: null, fixed: null };

  if (!row) return canCostThisGroup ? { ...line, amountCents: null } : null;
  if (row.amount_cents === 0) {
    // A service that cost nothing at all shows once, as $0.00, so it isn't mistaken for a missing one.
    const isFree = rows.every((candidate) => candidate.amount_cents === 0);
    if (!isFree || source.default_group !== group.id) return null;
  }
  const isOld = !row.is_final && now.getTime() - Date.parse(row.fetched_at) > OLD_FIGURE_MS;
  return { ...line, amountCents: row.amount_cents, readAt: isOld ? row.fetched_at : null };
};

const byAmount = (a: ExpenseLine, b: ExpenseLine): number =>
  (b.amountCents ?? -Infinity) === (a.amountCents ?? -Infinity)
    ? a.name.localeCompare(b.name)
    : (b.amountCents ?? -Infinity) > (a.amountCents ?? -Infinity)
      ? 1
      : -1;

export const summarizeMonth = (data: ExpenseData, month: ExpenseMonth, now: Date): ExpenseMonthSummary => {
  const groups = [...data.groups]
    .sort((a, b) => a.sort - b.sort)
    .map((group): ExpenseGroupSummary => {
      const lines = [
        ...fixedLines(group, data, month),
        ...data.sources
          .map((source) => sourceLine(group, source, data, month, now))
          .filter((line): line is ExpenseLine => line !== null),
      ].sort(byAmount);
      return {
        id: group.id,
        label: group.label,
        totalCents: lines.reduce((sum, line) => sum + (line.amountCents ?? 0), 0),
        incomplete: lines.some((line) => line.amountCents === null),
        lines,
      };
    });
  return {
    month,
    isCurrent: month === currentExpenseMonth(now),
    totalCents: groups.reduce((sum, group) => sum + group.totalCents, 0),
    incomplete: groups.some((group) => group.incomplete),
    groups,
  };
};

/** The first month the page has figures for: read automatically, or entered by hand (`firstActualMonth`) before that. */
export const earliestMonth = (
  sources: readonly ExpenseSource[],
  firstActualMonth: string | null,
  now: Date,
): ExpenseMonth =>
  [...sources.map((source) => source.tracked_from), ...(firstActualMonth === null ? [] : [firstActualMonth])]
    .map(monthOf)
    .sort()[0] ?? currentExpenseMonth(now);

// ── What to read again ──────────────────────────────────────────────────────

const REFRESH_AFTER_MS = 12 * 60 * 60 * 1000;

/**
 * Every month since tracking began that isn't final and has no figure from the last 12 hours, oldest first.
 * No `last_attempt_at` means a re-read was asked for (scripts/expenses-seed.cjs): then a fresh figure is read again too.
 */
export const monthsToRead = (
  source: Pick<ExpenseSource, "provider" | "tracked_from" | "last_attempt_at">,
  actuals: readonly Pick<ExpenseActual, "provider" | "month" | "is_final" | "fetched_at">[],
  now: Date,
): ExpenseMonth[] => {
  const months: ExpenseMonth[] = [];
  const current = currentExpenseMonth(now);
  for (let month = monthOf(source.tracked_from); month <= current; month = addMonths(month, 1)) {
    const saved = actuals.find((row) => row.provider === source.provider && monthOf(row.month) === month);
    const isFresh = saved && source.last_attempt_at !== null && now.getTime() - Date.parse(saved.fetched_at) < REFRESH_AFTER_MS;
    if (!saved?.is_final && !isFresh) months.push(month);
  }
  return months;
};

/** One month's rows, ready to save. */
export const buildActuals = (
  charges: readonly ProviderCharge[],
  source: ExpenseSource,
  groupIds: readonly string[],
  month: ExpenseMonth,
  now: Date,
): ExpenseActual[] =>
  [...groupCharges(charges, source, groupIds)].map(([groupId, amountCents]) => ({
    provider: source.provider,
    month: firstDay(month),
    group_id: groupId,
    amount_cents: amountCents,
    is_final: isMonthFinal(month, source.provider, now),
    fetched_at: now.toISOString(),
  }));
