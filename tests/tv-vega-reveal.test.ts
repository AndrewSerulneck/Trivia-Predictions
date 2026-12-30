import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as website from "@/components/venue-screen/logoRevealTimeline";
import { RevealGate, REVEAL_BACK_GUARD_MS, REVEAL_HOLD_LIMIT_MS } from "@/native-tv-vega/src/revealGate";
import * as vega from "@/native-tv-vega/src/revealTimeline";

// The Vega app's logo reveal (docs/tv-logo-reveal-plan.md Phase 4): the website's numbers and pictures, and the Fire OS
// app's rules (RevealGateTest.kt is this list's twin). How the app uses them: tests/tv-vega-app.test.ts.

const bytes = (file: string) => readFileSync(path.resolve(process.cwd(), file));

describe("the Vega reveal is the website's", () => {
  it("has the same numbers", () => {
    for (const [name, value] of Object.entries(vega)) {
      if (typeof value === "function") continue;
      expect(value, name).toEqual((website as Record<string, unknown>)[name]);
    }
  });

  it("bundles the same pictures and chime", () => {
    for (const [name, src] of Object.entries(website.REVEAL_ART)) {
      expect(bytes(`native-tv-vega/assets/image/htc_reveal_${name}_v1.webp`).equals(bytes(`public${src}`)), name).toBe(true);
    }
    const chime = bytes("native-tv-vega/assets/audio/htc_reveal_chime_v1.m4a");
    expect(chime.equals(bytes(`public${website.REVEAL_CHIME_SRC}`))).toBe(true);
  });

  it("samples every movement from its first stop to its last", () => {
    for (const { layer, startMs, endMs, stops } of vega.REVEAL_TRACKS) {
      for (const key of ["opacity", "scale", "x", "rotate"] as const) {
        if (stops[0][key] === undefined) continue;
        const { inputRange, outputRange } = vega.revealCurve(layer, key);
        expect([inputRange[0], inputRange.at(-1)]).toEqual([startMs, endMs]);
        expect(outputRange[0]).toBeCloseTo(stops[0][key] ?? 0, 6);
        expect(outputRange.at(-1)).toBeCloseTo(stops.at(-1)?.[key] ?? 0, 6);
        // Animated refuses a range that goes backwards.
        expect(inputRange.every((at, index) => index === 0 || at > inputRange[index - 1])).toBe(true);
      }
    }
    const glint = vega.revealCurve("glint", "opacity").outputRange;
    expect(Math.max(...glint)).toBeGreaterThan(0.95);
    expect(Math.max(...glint)).toBeLessThanOrEqual(1);
  });

  it("keeps the bright logo exactly on the logo while the light crosses", () => {
    const band = vega.revealCurve("band", "x");
    const bright = vega.revealCurve("bright", "x");
    expect(bright.inputRange).toEqual(band.inputRange);
    band.outputRange.forEach((x, index) => expect(x + bright.outputRange[index]).toBeCloseTo(0, 9));
  });

  it("eases like CSS and breathes between 1 and low", () => {
    expect(vega.revealEase([0, 0, 1, 1], 0.3)).toBeCloseTo(0.3, 5);
    expect(vega.revealEase([0.42, 0, 0.58, 1], 0.5)).toBeCloseTo(0.5, 5);
    const { outputRange } = vega.holdGlowCurve();
    expect([outputRange[0], outputRange[20], outputRange[40]].map((value) => Number(value.toFixed(6)))).toEqual([1, 0.45, 1]);
  });
});

describe("RevealGate", () => {
  const { REVEAL_MIN_MS, REVEAL_MAX_MS, REVEAL_PAGE_GRACE_MS } = vega;
  const played = 1_400 + REVEAL_MIN_MS;
  const cap = 1_000 + REVEAL_MAX_MS;
  /** The app appeared at 1,000 and the first movement was at 1,400. */
  const playing = () => {
    const gate = new RevealGate();
    gate.appear(1_000);
    gate.started(1_400, REVEAL_MIN_MS);
    return gate;
  };

  it("a ready page lifts it once the reveal has played, and only once", () => {
    const gate = playing();
    gate.pageReady();
    expect(gate.liftAtMs()).toBe(played);
    expect(gate.lift(played - 1)).toBe(false);
    expect(gate.lift(played)).toBe(true);
    expect(gate.phase).toBe("lifting");
    expect(gate.lift(played + 1)).toBe(false);
    gate.gone(played + 400);
    expect(gate.phase).toBe("down");
  });

  it("a page that never signals lifts it 4 s after loading; the signal still wins", () => {
    const gate = playing();
    gate.pageFinished(3_000);
    expect(gate.liftAtMs()).toBe(3_000 + REVEAL_PAGE_GRACE_MS);
    gate.pageReady();
    expect(gate.liftAtMs()).toBe(played);
  });

  it("a page loaded long ago doesn't cut the reveal short", () => {
    const gate = new RevealGate();
    gate.pageFinished(0);
    gate.appear(100_000);
    gate.started(100_100, REVEAL_MIN_MS);
    expect(gate.liftAtMs()).toBe(100_100 + REVEAL_MIN_MS);
  });

  it("Can't connect. waits for the whole reveal, and a retry doesn't take it back", () => {
    const gate = playing();
    gate.offline(true);
    gate.pageLoading();
    expect(gate.liftAtMs()).toBe(played);
    gate.offline(false);
    expect(gate.liftAtMs()).toBe(cap);
  });

  it("nothing passes 15 s: no signal, a late load, a late or missing start", () => {
    const gate = playing();
    expect(gate.liftAtMs()).toBe(cap);
    gate.pageFinished(cap - 1_000);
    expect(gate.liftAtMs()).toBe(cap);
    for (const start of [null, cap - 500]) {
      const late = new RevealGate();
      late.appear(1_000);
      if (start !== null) late.started(start, REVEAL_MIN_MS);
      late.pageReady();
      late.offline(true);
      expect(late.liftAtMs()).toBe(cap);
    }
  });

  it("unusable pictures don't hold a ready page back", () => {
    const gate = new RevealGate();
    gate.appear(1_000);
    gate.started(1_200, 0);
    gate.pageReady();
    expect(gate.liftAtMs()).toBe(1_200);
  });

  it("a new load forgets the previous page; a short trip to Home doesn't", () => {
    const gate = playing();
    gate.pageReady();
    gate.pageFinished(2_000);
    gate.park();
    gate.appear(50_000);
    gate.started(50_100, REVEAL_MIN_MS);
    expect(gate.liftAtMs()).toBe(50_100 + REVEAL_MIN_MS);
    gate.pageLoading();
    expect(gate.liftAtMs()).toBe(50_000 + REVEAL_MAX_MS);
  });

  it("is down until the app appears, and parked it never lifts", () => {
    const gate = new RevealGate();
    gate.pageReady();
    expect(gate.liftAtMs()).toBeNull();
    gate.appear(1_000);
    gate.park();
    // A start from before the app left counts for nothing.
    gate.started(1_100, REVEAL_MIN_MS);
    gate.offline(true);
    expect(gate.liftAtMs()).toBeNull();
    gate.gone(1_200);
    expect(gate.phase).toBe("parked");
    gate.appear(5_000);
    expect(gate.liftAtMs()).toBe(5_000 + REVEAL_MAX_MS);
  });

  it("gives the remote to the reveal while it's up", () => {
    const gate = playing();
    expect([gate.press("menu", 1_410), gate.back(1_410)]).toEqual(["swallow", "leave-app"]);
    expect(gate.liftAtMs()).toBe(cap);
    gate.pageReady();
    gate.offline(true);
    expect(gate.back(1_420)).toBe("leave-app");
    gate.offline(false);
    expect(gate.back(1_430)).toBe("end-reveal");
    expect(gate.lift(1_500)).toBe(true);
    expect(gate.back(1_510)).toBe("swallow");
  });

  /** The cover went at 2,000, with ☰ pressed under it at 1,500 and still held. */
  const held = () => {
    const gate = playing();
    gate.pageReady();
    expect(gate.press("menu", 1_500)).toBe("end-reveal");
    gate.lift(1_500);
    gate.gone(2_000);
    return gate;
  };

  it("a button pressed under the cover does nothing more until it's let go", () => {
    const gate = held();
    expect(gate.holdEndsAtMs()).toBe(1_500 + REVEAL_HOLD_LIMIT_MS);
    expect(gate.press("menu", 2_200)).toBe("swallow");
    gate.release("select");
    expect(gate.press("menu", 2_400)).toBe("swallow");
    gate.release("menu");
    expect(gate.holdEndsAtMs()).toBeNull();
    expect(gate.press("menu", 2_600)).toBe("pass");
    expect(gate.holdEndsAtMs()).toBeNull();
  });

  it("a hold ends by itself, with another button, or when the app leaves", () => {
    const late = held();
    expect(late.press("menu", 1_499 + REVEAL_HOLD_LIMIT_MS)).toBe("swallow");
    expect(late.press("menu", 1_500 + REVEAL_HOLD_LIMIT_MS)).toBe("pass");
    const other = held();
    expect(other.press("select", 2_100)).toBe("pass");
    expect(other.holdEndsAtMs()).toBeNull();
    const away = held();
    away.park();
    expect(away.holdEndsAtMs()).toBeNull();
  });

  it("a button held since before the page was ready doesn't end the reveal; a new press does", () => {
    const gate = playing();
    expect(gate.press("select", 1_500)).toBe("swallow");
    gate.pageReady();
    expect(gate.press("select", 2_000)).toBe("swallow");
    gate.release("select");
    expect(gate.press("select", 2_100)).toBe("end-reveal");
  });

  it("ignores a Back just after the cover went: Vega reports one only when it's let go", () => {
    const gate = held();
    expect(gate.back(1_999 + REVEAL_BACK_GUARD_MS)).toBe("swallow");
    expect(gate.back(2_000 + REVEAL_BACK_GUARD_MS)).toBe("pass");
  });
});
