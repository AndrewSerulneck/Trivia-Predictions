import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: null }));

import { groupStuckRuns } from "@/lib/questionWriterStuckRuns";

// Admin simplification Phase 7: a writer batch left `received` > 24 h shows in the admin alert.
describe("groupStuckRuns", () => {
  it("counts per game and day, oldest first", () => {
    expect(groupStuckRuns([
      { game: "speed", run_date: "2026-12-09" },
      { game: "live", run_date: "2026-12-02" },
      { game: "speed", run_date: "2026-12-09" },
      { game: "speed", run_date: "2026-11-23" },
    ])).toEqual([
      { game: "speed", runDate: "2026-11-23", count: 1 },
      { game: "live", runDate: "2026-12-02", count: 1 },
      { game: "speed", runDate: "2026-12-09", count: 2 },
    ]);
    expect(groupStuckRuns([])).toEqual([]);
  });

  it("leaves out Live conversions (slot kind set), which the nightly settles itself (F6)", () => {
    expect(groupStuckRuns([
      { game: "live", run_date: "2026-12-02", slot_kind: "conversion" },
      { game: "live", run_date: "2026-12-02", slot_kind: null },
      { game: "speed", run_date: "2026-12-02", slot_kind: "conversion" },
    ])).toEqual([
      { game: "live", runDate: "2026-12-02", count: 1 },
      { game: "speed", runDate: "2026-12-02", count: 1 },
    ]);
  });
});
