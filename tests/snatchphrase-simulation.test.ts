import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The kick storm (docs/snatchphrase-plan.md Phase 6): many phones ask at every letter, the room is told once. Runs
// scripts/simulate-snatchphrase.cjs (made-up time and network; the real server code and SQL; nothing leaves the machine).

const ROOT = path.resolve(__dirname, "..");

type Stats = { mean: number; median: number; p95: number; max: number };
type Result = {
  revealStepsBroadcast: number;
  broadcastsPerStep: Stats;
  kicksPerBoundary: Stats;
  letterArrivalMs: Stats;
  perVenueHour: { requests: number; databaseCalls: number; realtimeMessages: number };
};

const simulate = (phones: number): Result =>
  JSON.parse(
    execFileSync(
      process.execPath,
      ["--conditions=react-server", "--import", "tsx", "scripts/simulate-snatchphrase.cjs", "--phones", String(phones), "--matches", "1", "--json"],
      { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ),
  ) as Result;

describe("a bar full of phones", () => {
  it("30 phones: every letter goes out exactly once, and only some phones need to ask", () => {
    const result = simulate(30);
    expect(result.revealStepsBroadcast).toBeGreaterThan(20);
    expect(result.broadcastsPerStep.max).toBe(1);
    // The jitter works: a phone that has heard the broadcast doesn't kick.
    expect(result.kicksPerBoundary.mean).toBeLessThan(10);
    expect(result.letterArrivalMs.p95).toBeLessThan(1_500);
  }, 60_000);

  it("8 phones and a TV stay within the request budget", () => {
    // Measured 2,820 per venue-hour (2026-12-07). A jump past this means polling or kicking changed: re-estimate cost.
    const { requests } = simulate(8).perVenueHour;
    expect(requests).toBeLessThan(3_200);
  }, 60_000);
});
