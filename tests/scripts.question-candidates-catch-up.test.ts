import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

// Admin simplification Phase 7: the nightly catches up earlier writer batches still `received` (GitHub starts
// scheduled runs hours late, so a batch can land after its night's run: 2026-12-02 Live) and settles older ones stale.
const require = createRequire(import.meta.url);
type Row = Record<string, unknown>;
const script = require("../scripts/process-question-candidates.cjs") as {
  main: (argv: string[], deps: Row) => Promise<Row>;
  CATCH_UP_DAYS: number;
  MAX_CATCH_UP_RUNS: number;
};

const TODAY = new Date("2026-12-11T15:00:00Z");

const fakeClient = (rows: Row[]) => {
  const updates: Row[] = [];
  const from = () => {
    const filters: ((r: Row) => boolean)[] = [];
    let patch: Row | null = null;
    const get = (r: Row, k: string) => {
      const [col, key] = k.split("->>");
      return key === undefined ? r[col] : ((r[col] as Row | null | undefined)?.[key] ?? null);
    };
    const matching = () => rows.filter((r) => filters.every((f) => f(r)));
    const builder = {
      select: () => (patch ? (async () => {
        const hit = matching();
        for (const r of hit) Object.assign(r, patch);
        updates.push(...hit);
        return { data: hit.map((r) => ({ id: r.id })), error: null };
      })() : builder),
      update: (p: Row) => { patch = p; return builder; },
      eq: (k: string, v: unknown) => { filters.push((r) => get(r, k) === v); return builder; },
      is: (k: string, v: null) => { filters.push((r) => get(r, k) === v); return builder; },
      lt: (k: string, v: string) => { filters.push((r) => String(get(r, k)) < v); return builder; },
      gte: (k: string, v: string) => { filters.push((r) => String(get(r, k)) >= v); return builder; },
      order: () => builder,
      limit: async () => ({ data: [...matching()].sort((a, b) => String(a.run_date).localeCompare(String(b.run_date))), error: null }),
    };
    return builder;
  };
  return { from, updates };
};

const row = (id: string, run_date: string, over: Row = {}): Row => ({ id, game: "live", run_date, status: "received", slot: { n: 1 }, ...over });

const runMain = async (rows: Row[], fail: string[] = []) => {
  const client = fakeClient(rows);
  const calls: (string | null)[] = [];
  const warnings: string[] = [];
  const processor = async ({ runDate }: { runDate?: string }) => {
    calls.push(runDate ?? null);
    if (fail.includes(runDate ?? "tonight")) throw Object.assign(new Error("boom"), { report: { runDate } });
    return { runDate: runDate ?? "2026-12-11" };
  };
  const result = main(["--game", "live"], { client, today: TODAY, log: () => {}, warn: (m: string) => warnings.push(m),
    processors: { live: processor, speed: processor } });
  return { client, calls, warnings, result };
};
const main = script.main;

describe("nightly catch-up", () => {
  it("runs tonight, then up to two earlier stuck days oldest first, inside 14 days", async () => {
    const { calls, result } = await runMain([
      row("a", "2026-12-02"), row("b", "2026-12-02"), row("c", "2026-12-05"), row("d", "2026-12-09"),
      row("tonight", "2026-12-11"), row("done", "2026-12-03", { status: "pending_review" }),
      // A Live conversion is read by every night's own run: never a stuck day.
      row("conv", "2026-12-04", { slot: { kind: "conversion" } }),
    ]);
    await result;
    expect(script.CATCH_UP_DAYS).toBe(14);
    expect(script.MAX_CATCH_UP_RUNS).toBe(2);
    expect(calls).toEqual([null, "2026-12-02", "2026-12-05"]);
  });

  it("settles candidates older than the window as stale, never a conversion", async () => {
    const rows = [row("old", "2026-11-23"), row("conv", "2026-11-20", { slot: { kind: "conversion" } }), row("kept", "2026-11-20", { status: "keep" })];
    const { client, warnings, result } = await runMain(rows);
    await result;
    expect(client.updates.map((r) => r.id)).toEqual(["old"]);
    expect(rows[0]).toMatchObject({ status: "skipped", reason: "stale" });
    expect(rows[1].status).toBe("received");
    expect(rows[2].status).toBe("keep");
    expect(warnings).toEqual([expect.stringContaining("1 candidate(s) older than 14 days")]);
  });

  // CR-B.2 (F7): one review cap a night across tonight's run and its catch-ups.
  it("gives each Live catch-up only the review room tonight's runs left", async () => {
    const client = fakeClient([row("a", "2026-12-02"), row("b", "2026-12-05")]);
    const rooms: unknown[] = [];
    const waiting = [140, 7, 0];
    const processor = async ({ reviewRoom }: { reviewRoom?: number }) => {
      rooms.push(reviewRoom);
      return { waiting: waiting[rooms.length - 1] };
    };
    await main(["--game", "live"], { client, today: TODAY, log: () => {}, warn: () => {}, processors: { live: processor, speed: processor } });
    expect(rooms).toEqual([150, 10, 3]); // CR-B.4: 150 a night (was 25)
    // Speed is unchanged: no room passed.
    rooms.length = 0;
    await main(["--game", "speed"], { client: fakeClient([]), today: TODAY, log: () => {}, warn: () => {}, processors: { live: processor, speed: processor } });
    expect(rooms).toEqual([undefined]);
  });

  it("a failing night still catches up, then exits with the error", async () => {
    const { calls, result } = await runMain([row("a", "2026-12-09")], ["tonight"]);
    await expect(result).rejects.toThrow("boom");
    expect(calls).toEqual([null, "2026-12-09"]);
  });
});
