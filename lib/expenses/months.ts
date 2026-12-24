import type { ExpenseMonth } from "@/lib/expenses/types";

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DAY_MS = 24 * 60 * 60 * 1000;
/** A month's figures can still move for a few days after it ends. Google can load a month's rows later than the rest. */
const FINAL_AFTER_DAYS = 5;
const FINAL_AFTER_DAYS_BY_PROVIDER: Partial<Record<string, number>> = { google: 15 };

// Vercel and Google both bill in Los Angeles days. It is also the last of our providers' clocks to reach a new month,
// so a month that has started here has started for all of them.
const LOS_ANGELES = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

const losAngelesParts = (date: Date): Record<string, string> =>
  Object.fromEntries(LOS_ANGELES.formatToParts(date).map((part) => [part.type, part.value]));

export const isExpenseMonth = (value: string): boolean => MONTH.test(value);

const split = (month: ExpenseMonth): { year: number; index: number } => {
  const match = MONTH.exec(month);
  if (!match) throw new Error("Invalid month.");
  return { year: Number(match[1]), index: Number(match[2]) - 1 };
};

export const addMonths = (month: ExpenseMonth, count: number): ExpenseMonth => {
  const { year, index } = split(month);
  return new Date(Date.UTC(year, index + count, 1)).toISOString().slice(0, 7);
};

export const monthsBetween = (from: ExpenseMonth, to: ExpenseMonth): number => {
  const a = split(from);
  const b = split(to);
  return (b.year - a.year) * 12 + (b.index - a.index);
};

/** "2030-11-14" -> "2030-11" */
export const monthOf = (day: string): ExpenseMonth => day.slice(0, 7);
export const firstDay = (month: ExpenseMonth): string => `${month}-01`;
export const lastDay = (month: ExpenseMonth): string =>
  new Date(Date.parse(`${firstDay(addMonths(month, 1))}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);

export const currentExpenseMonth = (now: Date): ExpenseMonth => {
  const parts = losAngelesParts(now);
  return `${parts.year}-${parts.month}`;
};

/** "YYYY-MM-DD" in Los Angeles. */
export const losAngelesDay = (date: Date): string => {
  const parts = losAngelesParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
};

const addDays = (day: string, count: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);

/** Google's rows for a day normally arrive within a day or two. */
const GOOGLE_LATE_DAYS = 3;
/** Tax for a month arrives just after it ends, so the days after it must be in too. */
const GOOGLE_DAYS_PAST_MONTH = 5;

/**
 * The days Google's export must already hold for a month's figure to be whole: `count` days in a row, ending on `to`.
 * Early in a month `count` is 0.
 */
export const googleDaysNeeded = (month: ExpenseMonth, now: Date): { to: string; count: number } => {
  const to = [addDays(lastDay(month), GOOGLE_DAYS_PAST_MONTH), losAngelesDay(new Date(now.getTime() - GOOGLE_LATE_DAYS * DAY_MS))].sort()[0];
  const count = Math.round((Date.parse(to) - Date.parse(firstDay(month))) / DAY_MS) + 1;
  return { to, count: Math.max(0, count) };
};

export const utcMonthStart = (month: ExpenseMonth): Date => new Date(`${firstDay(month)}T00:00:00Z`);

/** Midnight on the 1st in Los Angeles: 7 or 8 hours behind UTC, depending on daylight saving. */
export const losAngelesMonthStart = (month: ExpenseMonth): Date => {
  for (const offsetHours of [7, 8]) {
    const candidate = new Date(utcMonthStart(month).getTime() + offsetHours * 60 * 60 * 1000);
    const parts = losAngelesParts(candidate);
    if (parts.day === "01" && parts.hour === "00") return candidate;
  }
  throw new Error("No Los Angeles midnight found.");
};

export const isMonthFinal = (month: ExpenseMonth, provider: string, now: Date): boolean => {
  const days = FINAL_AFTER_DAYS_BY_PROVIDER[provider] ?? FINAL_AFTER_DAYS;
  return now.getTime() >= losAngelesMonthStart(addMonths(month, 1)).getTime() + days * DAY_MS;
};
