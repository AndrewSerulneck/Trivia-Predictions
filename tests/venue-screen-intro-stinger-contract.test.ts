import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  REVEAL_ART,
  REVEAL_BOXES,
  REVEAL_CHIME_AT_MS,
  REVEAL_CHIME_SRC,
  REVEAL_COVER_FAILSAFE_MS,
  REVEAL_FADE_MS,
  REVEAL_HARD_STOP_MS,
  REVEAL_HOLD_GLOW,
  REVEAL_MAX_MS,
  REVEAL_MIN_MS,
  REVEAL_PAGE_GRACE_MS,
  REVEAL_START_TIMEOUT_MS,
  REVEAL_TRACKS,
  revealLength,
  revealStartStyle,
  revealStyle,
} from "@/components/venue-screen/logoRevealTimeline";
import { isIntroDisabled, isIntroSkipped } from "@/lib/tvPerf";
import { SCREEN_COLORS } from "@/lib/venueScreenBrand";

// Contract for the TV logo reveal (docs/tv-logo-reveal-plan.md L1–L11) and the display's keep-awake
// (docs/venue-display-hype-and-intro-stinger-plan.md §8). Behaviour: tests/components.tv-logo-reveal.test.ts.

const root = process.cwd();
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");
const reveal = read("components/venue-screen/TvLogoReveal.tsx");

describe("logo reveal timeline", () => {
  it("lasts 2.5 s plus a 0.35 s fade, with the apps' limits (L6, L7)", () => {
    expect(REVEAL_MIN_MS).toBe(2_500);
    expect(REVEAL_FADE_MS).toBe(350);
    expect(REVEAL_PAGE_GRACE_MS).toBe(4_000);
    expect(REVEAL_MAX_MS).toBe(15_000);
    expect(REVEAL_HOLD_GLOW).toEqual({ low: 0.45, periodMs: 2_600 });
  });

  it("every movement and the chime's cue finish inside it", () => {
    for (const track of REVEAL_TRACKS) {
      expect(track.startMs).toBeGreaterThanOrEqual(0);
      expect(track.endMs).toBeGreaterThan(track.startMs);
      expect(track.endMs).toBeLessThanOrEqual(REVEAL_MIN_MS);
      expect(track.stops[0].at).toBe(0);
      expect(track.stops.at(-1)?.at).toBe(1);
    }
    const glint = REVEAL_TRACKS.find((track) => track.layer === "glint");
    expect(REVEAL_CHIME_AT_MS).toBeGreaterThan(glint?.startMs ?? Infinity);
    expect(REVEAL_CHIME_AT_MS).toBeLessThan(glint?.endMs ?? 0);
  });

  it("moves only position, scale, rotation and opacity, on at most four pictures (L5)", () => {
    expect(Object.keys(REVEAL_ART).length).toBeLessThanOrEqual(4);
    for (const { layer, stops } of REVEAL_TRACKS) {
      for (const stop of stops) {
        for (const key of Object.keys(stop)) expect(["at", "opacity", "scale", "x", "rotate"]).toContain(key);
        for (const key of Object.keys(revealStyle(layer, stop))) expect(["opacity", "transform"]).toContain(key);
      }
    }
    expect(reveal).not.toMatch(/<canvas|<video|requestAnimationFrame|filter|blur\(|boxShadow|mask/);
  });

  it("the light band never moves the logo inside it: the two movements cancel out at every moment", () => {
    const band = REVEAL_TRACKS.find((track) => track.layer === "band");
    const bright = REVEAL_TRACKS.find((track) => track.layer === "bright");
    expect(band && bright).toBeTruthy();
    if (!band || !bright) return;
    expect([bright.startMs, bright.endMs, bright.easing]).toEqual([band.startMs, band.endMs, band.easing]);
    band.stops.forEach((stop, i) => {
      expect(bright.stops[i]).toEqual({ at: stop.at, x: -(stop.x ?? 0), rotate: -(stop.rotate ?? 0) });
    });
    // Move then turn outside; turn back then move back inside.
    expect(revealStyle("band", { at: 0, x: 108, rotate: 18 }).transform).toBe("translateX(10vmin) rotate(18deg)");
    expect(revealStyle("bright", { at: 0, x: -108, rotate: -18 }).transform).toBe("rotate(-18deg) translateX(-10vmin)");
    expect(REVEAL_BOXES.bright).toEqual(REVEAL_BOXES.logo);
  });

  it("starts from nothing on screen", () => {
    expect(revealStartStyle("glow").opacity).toBe(0);
    expect(revealStartStyle("logo")).toEqual({ opacity: 0, transform: "scale(0.94)" });
    expect(revealStartStyle("glint").opacity).toBe(0);
    expect(revealLength(1080)).toBe("100vmin");
  });
});

describe("intro=0 and intro=skip", () => {
  it("only the exact value 0 is the thumbnail", () => {
    expect(isIntroDisabled("0")).toBe(true);
    expect(isIntroDisabled(["0"])).toBe(true);
    expect(isIntroDisabled(undefined)).toBe(false);
    expect(isIntroDisabled("1")).toBe(false);
    expect(isIntroDisabled("skip")).toBe(false);
  });

  it("intro=skip skips the reveal without muting the display", () => {
    expect(isIntroSkipped("skip")).toBe(true);
    expect(isIntroSkipped(["skip"])).toBe(true);
    expect(isIntroSkipped("0")).toBe(false);
    expect(isIntroSkipped(undefined)).toBe(false);
    expect(read("components/venue-screen/VenueScreenClient.tsx")).toContain("sound={!thumbnail && state.venue.screenSound === true}");
  });
});

describe("wiring", () => {
  it("the screen page passes intro from the query", () => {
    const page = read("app/venue/[venueId]/screen/page.tsx");
    expect(page).toMatch(/intro=\{!isIntroDisabled\(resolvedSearchParams\.intro\) && !isIntroSkipped\(resolvedSearchParams\.intro\)\}/);
    // `intro=skip` is a real display (sound stays); only the thumbnail (`intro=0`) is silent.
    expect(page).toMatch(/thumbnail=\{isIntroDisabled\(resolvedSearchParams\.intro\)\}/);
  });

  it("VenueScreenClient mounts the reveal by default and queues the go-live takeover behind it", () => {
    const client = read("components/venue-screen/VenueScreenClient.tsx");
    expect(client).toMatch(/intro = true/);
    expect(client).toMatch(/useState\(intro\)/);
    expect(client).toMatch(/introPlaying \? <TvLogoReveal/);
    expect(client).toMatch(/liveTakeover && !introPlaying/);
  });

  it("a TV waits on the reveal's plain navy, never on the players' loading card", () => {
    // bg-slate-950 is SCREEN_COLORS.canvas.
    expect(SCREEN_COLORS.canvas).toBe("#020617");
    expect(read("app/venue/[venueId]/screen/loading.tsx")).toContain('<div className="fixed inset-0 z-[80] bg-slate-950" />');
  });

  it("a cover that can't get stuck: CSS failsafe after the latest possible end, hard stop after the fade", () => {
    expect(REVEAL_HARD_STOP_MS).toBeGreaterThan(REVEAL_MIN_MS + REVEAL_FADE_MS);
    expect(REVEAL_COVER_FAILSAFE_MS).toBeGreaterThanOrEqual(REVEAL_START_TIMEOUT_MS + REVEAL_HARD_STOP_MS);
    expect(REVEAL_COVER_FAILSAFE_MS).toBeLessThanOrEqual(6_000);
    expect(reveal).toContain("animate-reveal-cover-failsafe");
    expect(read("tailwind.config.ts")).toContain(
      `"reveal-cover-failsafe": "reveal-cover-failsafe 0.4s ease-out ${REVEAL_COVER_FAILSAFE_MS / 1000}s forwards"`,
    );
  });

  it("ships small pictures and chime under immutable /brand/web names, and no explosion video", () => {
    const size = (src: string) => statSync(path.join(root, "public", src)).size;
    const pictures = Object.values(REVEAL_ART);
    for (const src of [...pictures, REVEAL_CHIME_SRC]) expect(src).toMatch(/^\/brand\/web\/htc-reveal-[a-z]+-v\d+\.(webp|m4a)$/);
    expect(pictures.reduce((sum, src) => sum + size(src), 0)).toBeLessThanOrEqual(150_000);
    expect(size(REVEAL_CHIME_SRC)).toBeLessThanOrEqual(30_000);
    expect(readdirSync(path.join(root, "public/brand/web")).filter((file) => file.includes("stinger"))).toEqual([]);
    expect(existsSync(path.join(root, "components/venue-screen/TvIntroStinger.tsx"))).toBe(false);
    expect(size("/brand/web/keep-awake-v1.mp4")).toBeLessThan(10_000);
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

  it("takes an enabled switch", () => {
    expect(read("lib/useKeepScreenAwake.ts")).toMatch(/useKeepScreenAwake = \(enabled = true\)/);
  });

  it("the readout is gated on awake=debug, and /tv forwards only that flag", () => {
    expect(read("app/venue/[venueId]/screen/page.tsx")).toMatch(/awakeDebug=\{resolvedSearchParams\.awake === "debug"\}/);
    expect(read("components/venue-screen/VenueScreenClient.tsx")).toMatch(/awakeDebug \? <KeepAwakeReadout/);
    const route = read("app/tv/[code]/route.ts");
    expect(route).toMatch(/get\("awake"\) === "debug"/);
    expect(route).not.toMatch(/\.search\b/);
  });
});
