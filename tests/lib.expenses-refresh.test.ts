import { describe, expect, it, vi } from "vitest";
import { ExpenseReadError } from "@/lib/expenses/http";
import { refreshExpenses } from "@/lib/expenses/refresh";
import type { ExpenseStore, SavedRead } from "@/lib/expenses/store";
import type { ExpenseActual, ExpenseReader, ExpenseSource, ProviderCharge } from "@/lib/expenses/types";

const NOW = new Date("2030-12-10T15:00:00.000Z");

const source = (provider: string): ExpenseSource => ({
  provider,
  label: provider,
  purpose: "",
  group_map: { alpha: "one" },
  default_group: "shared",
  tax_bps: 0,
  taxed_services: null,
  tracked_from: "2030-11-01",
  last_attempt_at: "2030-12-10T10:00:00.000Z",
  last_ok_at: null,
  last_error: null,
});

const memoryStore = (providers: string[], saved: SavedRead[] = []) => {
  const rows: ExpenseActual[] = [];
  const finished: Record<string, string | null> = {};
  const attempts = new Map<string, Date>();
  const store: ExpenseStore = {
    loadRefreshState: async () => ({ sources: providers.map(source), groupIds: ["one", "shared"], saved: [...saved, ...rows] }),
    loadMonth: async () => ({ groups: [], fixedCosts: [], sources: [], actuals: [], firstActualMonth: null }),
    loadYear: async () => ({ groups: [], fixedCosts: [], sources: [], actuals: [] }),
    claimRead: async (provider, now, notSince) => {
      const last = attempts.get(provider);
      if (last && last >= notSince) return false;
      attempts.set(provider, now);
      return true;
    },
    saveActuals: async (added) => void rows.push(...added),
    finishRead: async (provider, _now, error) => void (finished[provider] = error),
  };
  return { store, rows, finished, attempts };
};

const reader = (read: (month: string) => Promise<ProviderCharge[]>, configured = true) => {
  const spy = vi.fn(read);
  return { isConfigured: () => configured, read: spy } satisfies ExpenseReader;
};
const good = () => reader(async () => [{ key: "alpha", service: null, amount: 2 }]);

describe("refreshing expenses", () => {
  it("reads every open month and marks the finished one final", async () => {
    const { store, rows, finished } = memoryStore(["a"]);
    expect(await refreshExpenses({ readers: { a: good() }, store, now: NOW })).toEqual({ a: "updated" });
    expect(rows.filter((row) => row.group_id === "one").map((row) => [row.month, row.amount_cents, row.is_final])).toEqual([
      ["2030-11-01", 200, true],
      ["2030-12-01", 200, false],
    ]);
    expect(finished).toEqual({ a: null });
  });

  it("lets one service fail without touching another, and keeps its last good figure", async () => {
    const { store, rows, finished } = memoryStore(["a", "b"]);
    const bad = reader(async () => {
      throw new ExpenseReadError("HTTP 403");
    });
    expect(await refreshExpenses({ readers: { a: bad, b: good() }, store, now: NOW })).toEqual({ a: "failed", b: "updated" });
    expect(new Set(rows.map((row) => row.provider))).toEqual(new Set(["b"]));
    expect(finished).toEqual({ a: "2030-12: HTTP 403", b: null });
  });

  it("saves the months it could read when another month fails", async () => {
    const { store, rows, finished } = memoryStore(["a"]);
    const partly = reader(async (month) => {
      if (month === "2030-11") throw new ExpenseReadError("No data");
      return [];
    });
    expect(await refreshExpenses({ readers: { a: partly }, store, now: NOW })).toEqual({ a: "failed" });
    expect(new Set(rows.map((row) => row.month))).toEqual(new Set(["2030-12-01"]));
    expect(finished).toEqual({ a: "2030-11: No data" });
  });

  it("never stores the words of an unexpected error", async () => {
    const { store, finished } = memoryStore(["a"]);
    const leaky = reader(async () => {
      throw new Error("Bearer secret-token refused for account 123");
    });
    await refreshExpenses({ readers: { a: leaky }, store, now: NOW });
    expect(finished).toEqual({ a: "2030-12: Read failed" });
  });

  it("doesn't read a final month or a fresh one again", async () => {
    const { store, attempts } = memoryStore(["a"], [
      { provider: "a", month: "2030-11-01", is_final: true, fetched_at: "2030-12-06T15:00:00.000Z" },
      { provider: "a", month: "2030-12-01", is_final: false, fetched_at: "2030-12-10T10:00:00.000Z" },
    ]);
    const service = good();
    expect(await refreshExpenses({ readers: { a: service }, store, now: NOW })).toEqual({ a: "not_due" });
    expect(service.read).not.toHaveBeenCalled();
    expect(attempts.size).toBe(0);
  });

  it("asks once when two pages open together, and waits before trying again", async () => {
    const { store } = memoryStore(["a"]);
    const failing = reader(async () => {
      throw new ExpenseReadError("No reply");
    });
    const readers = { a: failing };
    const both = await Promise.all([refreshExpenses({ readers, store, now: NOW }), refreshExpenses({ readers, store, now: NOW })]);
    expect(both.map((result) => result.a).sort()).toEqual(["failed", "waiting"]);
    expect(failing.read).toHaveBeenCalledTimes(2);

    const soon = new Date(NOW.getTime() + 10 * 60 * 1000);
    expect(await refreshExpenses({ readers, store, now: soon })).toEqual({ a: "waiting" });
    const later = new Date(NOW.getTime() + 16 * 60 * 1000);
    expect(await refreshExpenses({ readers, store, now: later })).toEqual({ a: "failed" });
  });

  it("writes nothing when the key isn't here or there is no reader", async () => {
    const { store, rows, finished, attempts } = memoryStore(["a", "b"]);
    const noKey = reader(async () => [], false);
    expect(await refreshExpenses({ readers: { a: noKey }, store, now: NOW })).toEqual({ a: "not_configured", b: "not_configured" });
    expect([rows.length, Object.keys(finished).length, attempts.size]).toEqual([0, 0, 0]);
  });
});
