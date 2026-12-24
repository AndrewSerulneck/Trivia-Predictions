import "server-only";

import {
  envValue,
  ExpenseReadError,
  isRecord,
  readAmount,
  requestProviderJson,
  requireUsd,
} from "@/lib/expenses/http";
import { addMonths, utcMonthStart } from "@/lib/expenses/months";
import type { ExpenseReader, ProviderCharge } from "@/lib/expenses/types";

const MAX_PAGES = 10;

/** What was used, not what was bought: credit is bought ahead. */
export const createOpenAiReader = (): ExpenseReader => {
  const key = envValue("OPENAI_ADMIN_KEY");

  return {
    isConfigured: () => Boolean(key),
    read: async (month) => {
      const query = new URLSearchParams({
        start_time: String(utcMonthStart(month).getTime() / 1000),
        end_time: String(utcMonthStart(addMonths(month, 1)).getTime() / 1000),
        bucket_width: "1d",
        limit: "31",
        group_by: "project_id",
      });
      const charges: ProviderCharge[] = [];
      let days = 0;

      for (let page = 0; page < MAX_PAGES; page += 1) {
        const reply = await requestProviderJson(`https://api.openai.com/v1/organization/costs?${query}`, {
          headers: { Authorization: `Bearer ${key}` },
        });
        if (!isRecord(reply) || !Array.isArray(reply.data)) throw new ExpenseReadError("Unreadable reply");
        for (const bucket of reply.data as unknown[]) {
          if (!isRecord(bucket) || !Array.isArray(bucket.results)) throw new ExpenseReadError("Unreadable reply");
          days += 1;
          for (const result of bucket.results as unknown[]) {
            if (!isRecord(result) || !isRecord(result.amount)) throw new ExpenseReadError("Unreadable amount");
            requireUsd(result.amount.currency);
            charges.push({
              key: typeof result.project_id === "string" ? result.project_id : null,
              service: null,
              amount: readAmount(result.amount.value),
            });
          }
        }
        if (reply.has_more !== true) {
          // Days with no use still come back, empty. No days at all means missing data.
          if (days === 0) throw new ExpenseReadError("No data");
          return charges;
        }
        if (typeof reply.next_page !== "string" || !reply.next_page) throw new ExpenseReadError("Unreadable reply");
        query.set("page", reply.next_page);
      }
      throw new ExpenseReadError("Too many pages");
    },
  };
};
