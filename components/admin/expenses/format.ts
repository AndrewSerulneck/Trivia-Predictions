const DOLLARS = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export const expenseMoney = (cents: number): string => DOLLARS.format(cents / 100);
/** "2030-11" -> "November 2030" */
export const monthLabel = (month: string): string => MONTH.format(new Date(`${month}-01T00:00:00Z`));
export const shortDate = (iso: string): string => DAY.format(new Date(iso));
