import "server-only";

import { envValue, ExpenseReadError, isRecord, readAmount, requestProviderJson } from "@/lib/expenses/http";
import type { ExpenseReader } from "@/lib/expenses/types";

export const createGithubReader = (): ExpenseReader => {
  const token = envValue("GITHUB_BILLING_TOKEN");
  const user = envValue("GITHUB_BILLING_USER");

  return {
    isConfigured: () => Boolean(token && user),
    read: async (month) => {
      const [year, monthNumber] = month.split("-").map(Number);
      const reply = await requestProviderJson(
        `https://api.github.com/users/${encodeURIComponent(user)}/settings/billing/usage?year=${year}&month=${monthNumber}`,
        {
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "User-Agent": "expenses-reader",
            "X-GitHub-Api-Version": "2026-03-10",
          },
        },
      );
      // An empty list is a real answer here: nothing was used.
      if (!isRecord(reply) || !Array.isArray(reply.usageItems)) throw new ExpenseReadError("Unreadable reply");
      return reply.usageItems.map((item: unknown) => {
        if (!isRecord(item)) throw new ExpenseReadError("Unreadable reply");
        return {
          key: typeof item.repositoryName === "string" && item.repositoryName ? item.repositoryName : null,
          service: typeof item.product === "string" ? item.product : null,
          amount: readAmount(item.netAmount),
        };
      });
    },
  };
};
