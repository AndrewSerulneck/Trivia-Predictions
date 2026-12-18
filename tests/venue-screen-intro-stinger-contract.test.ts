import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  STINGER_EXIT_EASING,
  STINGER_HARD_STOP_MS,
  T_OUT,
  T_REVEAL_END,
  T_TAG,
  isIntroDisabled,
  isIntroSkipped,
  stageAlpha,
  taglineAlpha,
  withIntroDisabled,
} from "@/components/venue-screen/stingerTimeline";
import { STINGER_COIN_COUNT, STINGER_SPARK_COUNT, STINGER_TWINKLE_COUNT, stingerParticles } from "@/scripts/stinger-video/stingerFrame";

// Contract for docs/venue-display-hype-and-intro-stinger-plan.md §8 (Standing rules).

const root = process.cwd();
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

describe("intro stinger timeline", () => {
  it("never shows the tagline before 2.15 s (Andrew, 2026-10-26)", () => {
    expect(T_TAG).toBe(2.15);
    for (let t = -0.5; t < T_TAG; t += 0.005) expect(taglineAlpha(t)).toBe(0);
    expect(taglineAlpha(T_TAG + 0.6)).toBeGreaterThan(0.95);
  });

  it("ends with the stage gone, inside the hard stop", () => {
    expect(stageAlpha(0)).toBe(1);
    expect(stageAlpha(3.3)).toBe(1);
    expect(stageAlpha(T_REVEAL_END)).toBe(0);
    expect(taglineAlpha(T_REVEAL_END)).toBe(0);
    expect(T_REVEAL_END * 1000).toBeLessThan(STINGER_HARD_STOP_MS);
  });

  it("the exit easing is stageAlpha's easeInOut cubic", () => {
    expect(STINGER_EXIT_EASING).toBe("cubic-bezier(0.65, 0, 0.35, 1)");
    // Midpoint of the fade is half-way, as easeInOut is symmetric.
    expect(stageAlpha((T_OUT + T_REVEAL_END) / 2)).toBeCloseTo(0.5, 5);
  });

  it("keeps the ad's deterministic particles (video renderer)", () => {
    const a = stingerParticles(1000);
    const b = stingerParticles(1000);
    expect(a).toEqual(b);
    expect(a.coins).toHaveLength(STINGER_COIN_COUNT);
    expect(a.sparks).toHaveLength(STINGER_SPARK_COUNT);
    expect(a.twinkles).toHaveLength(STINGER_TWINKLE_COUNT);
  });
});

describe("intro=0 skip", () => {
  it("only the exact value 0 disables the intro", () => {
    expect(isIntroDisabled("0")).toBe(true);
    expect(isIntroDisabled(["0"])).toBe(true);
    expect(isIntroDisabled(undefined)).toBe(false);
    expect(isIntroDisabled("1")).toBe(false);
  });

  it("intro=skip skips the stinger without muting the display (D4)", () => {
    expect(isIntroSkipped("skip")).toBe(true);
    expect(isIntroSkipped(["skip"])).toBe(true);
    expect(isIntroSkipped("0")).toBe(false);
    expect(isIntroSkipped(undefined)).toBe(false);
    expect(isIntroDisabled("skip")).toBe(false);
    const client = readFileSync(path.join(process.cwd(), "components/venue-screen/VenueScreenClient.tsx"), "utf8");
    expect(client).toContain("sound={!thumbnail && state.venue.screenSound === true}");
  });

  it("appends intro=0 to the thumbnail URL", () => {
    expect(withIntroDisabled("https://play.example.com/venue/v1/screen")).toBe(
      "https://play.example.com/venue/v1/screen?intro=0",
    );
    expect(withIntroDisabled("/venue/v1/screen?mode=idle")).toBe("/venue/v1/screen?mode=idle&intro=0");
    expect(withIntroDisabled("")).toBe("");
  });
});

describe("wiring", () => {
  it("the screen page passes intro from the query", () => {
    const page = read("app/venue/[venueId]/screen/page.tsx");
    expect(page).toMatch(/intro=\{!isIntroDisabled\(resolvedSearchParams\.intro\) && !isIntroSkipped\(resolvedSearchParams\.intro\)\}/);
    // `intro=skip` is a real display (sound stays); only the thumbnail (`intro=0`) is silent.
    expect(page).toMatch(/thumbnail=\{isIntroDisabled\(resolvedSearchParams\.intro\)\}/);
  });

  it("VenueScreenClient mounts the stinger by default and queues the go-live takeover behind it", () => {
    const client = read("components/venue-screen/VenueScreenClient.tsx");
    expect(client).toMatch(/intro = true/);
    expect(client).toMatch(/useState\(intro\)/);
    expect(client).toMatch(/introPlaying \? <TvIntroStinger/);
    expect(client).toMatch(/liveTakeover && !introPlaying/);
  });

  it("the dashboard thumbnail skips the stinger and Expand does not", () => {
    const display = read("app/owner/display/page.tsx");
    const preview = display.slice(display.indexOf("function ScaledPreview"));
    const expander = display.slice(display.indexOf("function FullscreenExpander"), display.indexOf("function ScaledPreview"));
    expect(preview).toMatch(/withIntroDisabled\(url\)/);
    expect(preview).toMatch(/src=\{previewUrl\}/);
    expect(expander).not.toMatch(/withIntroDisabled/);
    expect(expander).toMatch(/src=\{url\}/);
  });

  it("the stinger is a video; the canvas renderer is only used by the render script", () => {
    const stinger = read("components/venue-screen/TvIntroStinger.tsx");
    expect(stinger).toContain('STINGER_VIDEO_SRC = "/brand/web/htc-stinger-v1.mp4"');
    expect(stinger).toMatch(/<video[\s\S]*preload="auto"[\s\S]*playsInline/);
    expect(stinger).not.toMatch(/<canvas|renderStingerFrame|requestAnimationFrame/);
    expect(read("scripts/render-stinger-video.mjs")).toContain('from "@/scripts/stinger-video/stingerFrame"');
  });

  it("the video fails open: start timeout, media error, hard stop from playing", () => {
    const stinger = read("components/venue-screen/TvIntroStinger.tsx");
    expect(stinger).toMatch(/if \(!started\) fadeOut\("no start"\);\s*\}, STINGER_START_TIMEOUT_MS\)/);
    expect(stinger).toMatch(/const onError = \(\) => fadeOut\("video error"\)/);
    expect(stinger).toMatch(/started = true;\s*later\(finish, STINGER_HARD_STOP_MS\)/);
    // The reveal is a compositor opacity fade keyed to the video's clock, not a per-frame JS loop.
    expect(stinger).toMatch(/root\.animate\(\[\{ opacity: 1 \}, \{ opacity: 0 \}\]/);
    expect(stinger).toMatch(/exit\.currentTime = at \* 1000/);
  });

  it("ships the video small, network-optimised, under an immutable /brand/web name", () => {
    const file = path.join(root, "public/brand/web/htc-stinger-v1.mp4");
    expect(statSync(file).size).toBeLessThan(2_500_000);
    // moov before mdat, so it starts playing before the whole file arrives.
    const head = readFileSync(file).subarray(0, 4096).toString("latin1");
    expect(head.indexOf("moov")).toBeGreaterThan(-1);
    expect(head.indexOf("moov")).toBeLessThan(head.indexOf("mdat") === -1 ? Infinity : head.indexOf("mdat"));
  });

  it("ships the logo and keep-awake assets under immutable /brand/web names", () => {
    expect(statSync(path.join(root, "public/brand/web/htc-logo-1254.webp")).size).toBeGreaterThan(0);
    expect(statSync(path.join(root, "public/brand/web/keep-awake-v1.mp4")).size).toBeLessThan(10_000);
  });
});

describe("stinger sound", () => {
  it("tries with sound, falls back to muted, never throws or prompts", () => {
    const stinger = read("components/venue-screen/TvIntroStinger.tsx");
    expect(stinger).toMatch(/video\.muted = !readTvPerfFlags\(\)\.sound;/);
    expect(stinger).toMatch(/tvPerfMark\("intro sound blocked, muted"\);\s*video\.muted = true;\s*try \{\s*await video\.play\(\);/);
    expect(stinger).not.toMatch(/new Audio\(/);
  });

  it("the boom and shine are one track in the video, so the shine can't play without the boom", () => {
    // The render inputs stay in the repo for re-encoding (scripts/encode-stinger-video.swift).
    const encoder = read("scripts/encode-stinger-video.swift");
    expect(encoder).toContain("htc-stinger-boom-v1.m4a");
    expect(encoder).toContain("htc-stinger-shine-v1.m4a");
    expect(encoder).toContain("2.15");
  });

  it("the Expand iframe delegates autoplay; the thumbnail never plays the stinger", () => {
    const page = read("app/owner/display/page.tsx");
    expect(page).toMatch(/title="Venue display full screen"\s+allow="autoplay; fullscreen"/);
  });
});

describe("keep the TV awake", () => {
  it("the display holds the screen on (bare /tv is only a redirect to /info now)", () => {
    expect(read("components/venue-screen/VenueScreenClient.tsx")).toMatch(/useKeepScreenAwake\(\)/);
    expect(read("app/tv/route.ts")).toMatch(/NextResponse\.redirect\(marketingUrl\("\/info"\), 307\)/);
  });

  it("uses the Wake Lock API with a muted looping video fallback, and skips embedded previews", () => {
    const hook = read("lib/useKeepScreenAwake.ts");
    expect(hook).toMatch(/request\("screen"\)/);
    expect(hook).toMatch(/visibilitychange/);
    expect(hook).toMatch(/video\.muted = true/);
    expect(hook).toMatch(/video\.loop = true/);
    expect(hook).toMatch(/window\.self !== window\.top/);
  });

  it("takes an enabled switch, and the owner page holds the lock only while Expand is open", () => {
    expect(read("lib/useKeepScreenAwake.ts")).toMatch(/useKeepScreenAwake = \(enabled = true\)/);
    expect(read("app/owner/display/page.tsx")).toMatch(/useKeepScreenAwake\(displayExpanded\)/);
  });

  it("the readout is gated on awake=debug, and /tv forwards only that flag", () => {
    expect(read("app/venue/[venueId]/screen/page.tsx")).toMatch(/awakeDebug=\{resolvedSearchParams\.awake === "debug"\}/);
    expect(read("components/venue-screen/VenueScreenClient.tsx")).toMatch(/awakeDebug \? <KeepAwakeReadout/);
    expect(read("app/owner/display/page.tsx")).toMatch(/get\("awake"\) === "debug"/);
    const route = read("app/tv/[code]/route.ts");
    expect(route).toMatch(/get\("awake"\) === "debug"/);
    expect(route).not.toMatch(/\.search\b/);
  });
});
