import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseTvPerfFlags,
  searchWithoutChange,
  tvPerfMark,
  withTvDebugParams,
  withTvIntroSkipped,
} from "@/lib/tvPerf";
import { tvAppSystem } from "@/lib/tvApp";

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

  it("tvsound=0 plays the logo reveal without its chime", () => {
    expect(read("components/venue-screen/TvLogoReveal.tsx")).toMatch(/if \(readTvPerfFlags\(\)\.sound\) \{\s*chime = new Audio/);
  });
});

describe("intro only when the TV app is opened (D4)", () => {
  it("withTvIntroSkipped adds intro=skip and leaves an explicit intro alone", () => {
    expect(withTvIntroSkipped("/venue/x/screen")).toBe("/venue/x/screen?intro=skip");
    expect(withTvIntroSkipped("/venue/x/screen?tvperf=1#a")).toBe("/venue/x/screen?tvperf=1&intro=skip#a");
    expect(withTvIntroSkipped("/venue/x/screen?intro=0")).toBe("/venue/x/screen?intro=0");
    expect(withTvIntroSkipped("/venue/x/screen?intro=skip")).toBe("/venue/x/screen?intro=skip");
  });

  it("Reload and a venue change reopen the page without the intro; Reload no longer calls location.reload", () => {
    const menu = read("components/venue-screen/useTvMenu.ts");
    expect(menu).toContain("window.location.replace(withTvIntroSkipped(window.location.href))");
    expect(menu).not.toContain("location.reload()");
    expect(read("components/venue-screen/TvChangeVenue.tsx")).toContain(
      "withTvIntroSkipped(withTvDebugParams(tvDisplayHref(",
    );
  });

  it("the shell menu's Change venue (?change=1&intro=skip) drops only `change`, so intro=skip reaches the display", () => {
    expect(searchWithoutChange("?change=1&intro=skip&tvperf=1")).toBe("?intro=skip&tvperf=1");
    expect(searchWithoutChange("?change=1")).toBe("");
    expect(searchWithoutChange("")).toBe("");
    expect(read("components/venue-screen/TvConnectScreen.tsx")).toContain(
      "window.location.pathname + searchWithoutChange(window.location.search)",
    );
  });

  // docs/tv-logo-reveal-plan.md L4: the Fire OS app draws the reveal itself, so its pages never play the web one.
  it("the Fire OS shell skips the web reveal on every load", () => {
    const fireOs = read("native-tv/app/src/main/java/com/hightopchallenge/tv/MainActivity.kt");
    expect(fireOs).toMatch(/private fun load\(url: String\) \{[^}]*val target = withIntroSkipped\(url\)/);
    expect(fireOs.match(/webView\.loadUrl\(/g)).toHaveLength(1);
    expect(fireOs).toContain("webView.loadUrl(target)");
    expect(fireOs).toContain("load(url)"); // reload() reopens the page instead of replaying it
  });
});

// docs/tv-live-game-polish-plan.md Phase 1. The shortcut itself is driven in venue-screen-tv-menu.test.ts.
describe("the readout's rows", () => {
  it("say which system the TV app is on", () => {
    expect(tvAppSystem("Mozilla/5.0 (Linux; Android 9; AFTMM; wv) Safari HightopChallengeTV/1.2.0")).toBe("Fire OS");
    expect(tvAppSystem("Mozilla/5.0 (Linux; Kepler 2.0; AQVV01P; wv) Safari HightopChallengeTV/1.2.0")).toBe("Vega");
    expect(tvAppSystem("Mozilla/5.0 (Linux; Android 9; AFTMM) Silk/130.0 Safari")).toBeNull();
  });
});
