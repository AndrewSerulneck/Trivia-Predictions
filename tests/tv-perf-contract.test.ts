import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseTvPerfFlags, tvPerfMark, withTvDebugParams } from "@/lib/tvPerf";

// docs/tv-app-smoothness-plan.md Phase 1: the perf readout and sound switch are diagnostics only.

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

describe("tv perf flags", () => {
  it("are off by default, on with tvperf=1, and tvsound=0 mutes", () => {
    expect(parseTvPerfFlags("")).toEqual({ perf: false, sound: true });
    expect(parseTvPerfFlags("?tvperf=1")).toEqual({ perf: true, sound: true });
    expect(parseTvPerfFlags("?tvperf=1&tvsound=0")).toEqual({ perf: true, sound: false });
    expect(parseTvPerfFlags("?tvperf=0")).toEqual({ perf: false, sound: true });
  });

  it("fall back to what sessionStorage remembered; the URL wins", () => {
    expect(parseTvPerfFlags("", { tvperf: "1", tvsound: "0" })).toEqual({ perf: true, sound: false });
    expect(parseTvPerfFlags("?tvperf=0", { tvperf: "1" })).toEqual({ perf: false, sound: true });
  });

  it("do nothing on the server", () => {
    expect(withTvDebugParams("/venue/x/screen")).toBe("/venue/x/screen");
    expect(() => tvPerfMark("x")).not.toThrow();
  });
});

describe("tv perf readout", () => {
  const source = read("components/venue-screen/TvPerfReadout.tsx");

  it("renders nothing without the flag and makes no requests", () => {
    expect(source).toContain("if (!enabled) return null;");
    expect(source).toMatch(/readTvPerfFlags\(\)\.perf/);
    expect(source).not.toMatch(/\bfetch\(/);
    expect(source).not.toMatch(/XMLHttpRequest|sendBeacon/);
  });

  it("is mounted by the display, and /tv-app forwards the flags", () => {
    expect(read("components/venue-screen/VenueScreenClient.tsx")).toContain("<TvPerfReadout />");
    expect(read("components/venue-screen/TvConnectScreen.tsx")).toContain("withTvDebugParams(tvDisplayHref(");
  });

  it("tvsound=0 stops the intro from making audio", () => {
    expect(read("components/venue-screen/TvIntroStinger.tsx")).toContain("if (!readTvPerfFlags().sound) return null;");
  });
});
