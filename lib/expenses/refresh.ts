import "server-only";

import { ExpenseReadError } from "@/lib/expenses/http";
import { createGithubReader } from "@/lib/expenses/providers/github";
import { createGoogleReader } from "@/lib/expenses/providers/google";
import { createOpenAiReader } from "@/lib/expenses/providers/openai";
import { createVercelReader } from "@/lib/expenses/providers/vercel";
import { expenseStore, type ExpenseStore, type SavedRead } from "@/lib/expenses/store";
import { buildActuals, monthsToRead } from "@/lib/expenses/summary";
import type { ExpenseReader, ExpenseSource } from "@/lib/expenses/types";

/** After a try, good or bad, the same service isn't asked again for this long, however often the page is opened. */
const RETRY_AFTER_MS = 15 * 60 * 1000;

/** `not_due`: figures are fresh. `not_configured`: no key here. `waiting`: tried a moment ago, or being read now. */
export type RefreshOutcome = "updated" | "failed" | "not_due" | "not_configured" | "waiting";

export const createReaders = (oidcToken: string | null): Record<string, ExpenseReader> => ({
  vercel: createVercelReader(),
  google: createGoogleReader(oidcToken),
  github: createGithubReader(),
  openai: createOpenAiReader(),
});

const refreshSource = async (
  source: ExpenseSource,
  reader: ExpenseReader | undefined,
  groupIds: string[],
  saved: SavedRead[],
  store: ExpenseStore,
  now: Date,
): Promise<RefreshOutcome> => {
  const months = monthsToRead(source, saved, now);
  if (months.length === 0) return "not_due";
  // Nothing is written here: a dev machine without the keys shares the live database.
  if (!reader?.isConfigured()) return "not_configured";
  if (!(await store.claimRead(source.provider, now, new Date(now.getTime() - RETRY_AFTER_MS)))) return "waiting";

  let failure: string | null = null;
  for (const month of months) {
    try {
      const charges = await reader.read(month, now);
      await store.saveActuals(buildActuals(charges, source, groupIds, month, now));
    } catch (error) {
      // The last good figure stays. Only our own wording is kept: another error could quote a reply or a key.
      failure = `${month}: ${error instanceof ExpenseReadError ? error.message : "Read failed"}`;
    }
  }
  await store.finishRead(source.provider, now, failure);
  return failure === null ? "updated" : "failed";
};

/** Reads whatever is out of date. Each service stands alone, so one failure can't blank another. */
export const refreshExpenses = async ({
  readers,
  store = expenseStore,
  now = new Date(),
}: {
  readers: Record<string, ExpenseReader>;
  store?: ExpenseStore;
  now?: Date;
}): Promise<Record<string, RefreshOutcome>> => {
  const { sources, groupIds, saved } = await store.loadRefreshState();
  const outcomes = await Promise.all(
    sources.map(async (source): Promise<[string, RefreshOutcome]> => {
      try {
        return [source.provider, await refreshSource(source, readers[source.provider], groupIds, saved, store, now)];
      } catch {
        return [source.provider, "failed"];
      }
    }),
  );
  return Object.fromEntries(outcomes);
};
