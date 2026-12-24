import "server-only";

import { envValue, ExpenseReadError, isRecord, readAmount, requestProvider, requireUsd } from "@/lib/expenses/http";
import { addMonths, losAngelesMonthStart } from "@/lib/expenses/months";
import type { ExpenseReader, ProviderCharge } from "@/lib/expenses/types";

/** Yields each line as it arrives, so a month (over 4 MB) is never held in memory whole. */
const readLines = async function* (body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  const reader = body.getReader();
  let rest = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      rest += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = rest.split("\n");
      rest = done ? "" : (lines.pop() ?? "");
      for (const line of lines) if (line.trim()) yield line;
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
};

const parseLine = (line: string): Record<string, unknown> => {
  let row: unknown;
  try {
    row = JSON.parse(line);
  } catch {
    throw new ExpenseReadError("Unreadable reply");
  }
  if (!isRecord(row)) throw new ExpenseReadError("Unreadable reply");
  return row;
};

export const createVercelReader = (): ExpenseReader => {
  const token = envValue("VERCEL_BILLING_TOKEN");
  const teamId = envValue("VERCEL_BILLING_TEAM_ID");

  return {
    isConfigured: () => Boolean(token && teamId),
    read: async (month, now) => {
      const from = losAngelesMonthStart(month);
      const to = losAngelesMonthStart(addMonths(month, 1));
      const query = new URLSearchParams({ teamId, from: from.toISOString(), to: to.toISOString() });
      const response = await requestProvider(
        `https://api.vercel.com/v1/billing/charges?${query}`,
        { headers: { Authorization: `Bearer ${token}` } },
        90_000,
      );
      if (!response.body) throw new ExpenseReadError("No data");

      const sums = new Map<string, ProviderCharge>();
      for await (const line of readLines(response.body)) {
        const row = parseLine(line);
        const startsAt = Date.parse(String(row.ChargePeriodStart));
        if (Number.isNaN(startsAt)) throw new ExpenseReadError("Unreadable date");
        // The seat is listed for days that haven't happened yet; the page shows cost so far.
        if (startsAt < from.getTime() || startsAt >= to.getTime() || startsAt > now.getTime()) continue;
        requireUsd(row.BillingCurrency);

        const amount = readAmount(row.BilledCost);
        const projectName = isRecord(row.Tags) ? row.Tags.ProjectName : null;
        const key = typeof projectName === "string" && projectName ? projectName : null;
        const service = typeof row.ServiceName === "string" ? row.ServiceName : null;
        const id = JSON.stringify([key, service]);
        const sum = sums.get(id);
        if (sum) sum.amount += amount;
        else sums.set(id, { key, service, amount });
      }
      // The seat is charged every day, so an empty month means missing data.
      if (sums.size === 0) throw new ExpenseReadError("No data");
      return [...sums.values()];
    },
  };
};
