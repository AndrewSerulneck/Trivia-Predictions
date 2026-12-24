import { firstDay, isExpenseMonth, lastDay } from "@/lib/expenses/months";
import type { FixedCostValues } from "@/lib/expenses/summary";

/** What the form sends. Months are "YYYY-MM": fixed costs run in whole months. */
export type FixedCostInput = {
  name: string;
  groupId: string;
  /** null = the price isn't known. */
  amountCents: number | null;
  cycle: "monthly" | "yearly";
  startsMonth: string;
  /** null = still running. */
  endsMonth: string | null;
  purpose: string;
  isEstimate: boolean;
};

const MAX_NAME = 60;
export const MAX_PURPOSE = 120;
/** The database column is a 32-bit integer; this is a million dollars. */
const MAX_CENTS = 100_000_000;

/** "1,234.5" -> 123450. Blank = null (unknown). Anything else that isn't a price = undefined. */
export const parsePrice = (text: string): number | null | undefined => {
  const plain = text.trim().replace(/^\$/, "").replace(/,/g, "");
  if (plain === "") return null;
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(plain)) return undefined;
  const cents = Math.round(Number(plain) * 100);
  return cents <= MAX_CENTS ? cents : undefined;
};

const LOADED_KEYS = ["name", "group_id", "amount_cents", "cycle", "starts_on", "ends_on", "purpose", "is_estimate"] as const;

/** Whether two copies of a fixed cost hold the same values. Catches a form opened before someone else's save. */
export const isSameCost = (copy: unknown, saved: FixedCostValues): boolean => {
  const values = (copy && typeof copy === "object" ? copy : {}) as Record<string, unknown>;
  return LOADED_KEYS.every((key) => values[key] === saved[key]);
};

/** The row values, or what to tell the admin. */
export const readFixedCostInput = (
  input: unknown,
  groupIds: readonly string[],
  currentMonth: string,
): { values: FixedCostValues } | { error: string } => {
  const body = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const { name, groupId, amountCents, cycle, startsMonth, endsMonth, purpose, isEstimate } = body;

  if (typeof name !== "string" || !name.trim() || name.trim().length > MAX_NAME) return { error: "Enter a name." };
  if (typeof groupId !== "string" || !groupIds.includes(groupId)) return { error: "Choose a group." };
  const isCents = typeof amountCents === "number" && Number.isInteger(amountCents);
  if (amountCents !== null && !(isCents && amountCents >= 0 && amountCents <= MAX_CENTS)) {
    return { error: "Check the price." };
  }
  if (cycle !== "monthly" && cycle !== "yearly") return { error: "Choose monthly or yearly." };
  if (typeof startsMonth !== "string" || !isExpenseMonth(startsMonth)) return { error: "Choose a start month." };
  // A cost that hasn't started can't be seen, so it couldn't be edited and would get added twice.
  if (startsMonth > currentMonth) return { error: "Starts is in the future." };
  if (endsMonth !== null && (typeof endsMonth !== "string" || !isExpenseMonth(endsMonth) || endsMonth < startsMonth)) {
    return { error: "Ends is before Starts." };
  }
  if (typeof purpose !== "string" || purpose.trim().length > MAX_PURPOSE) return { error: "Shorten what it's for." };

  return {
    values: {
      name: name.trim(),
      group_id: groupId,
      amount_cents: amountCents as number | null,
      cycle,
      starts_on: firstDay(startsMonth),
      ends_on: endsMonth === null ? null : lastDay(endsMonth),
      purpose: purpose.trim(),
      is_estimate: isEstimate === true,
    },
  };
};
