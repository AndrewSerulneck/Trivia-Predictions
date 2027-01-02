import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INVITE_CANVAS, INVITE_CYCLE_MS, inviteFrame, inviteStillForMs } from "@/components/venue-screen/crowdSourcedInviteScene";
import { crowdSourcedStartUrl } from "@/lib/crowdSourced/lobby";

// The idle carousel's "Play Crowd Sourced" slide (docs/crowd-sourced-tv-display-plan.md D11, Phase 7).

describe("its QR", () => {
  it("opens the game on the fixed public address, at this bar, with no code (CR1.1)", () => {
    expect(crowdSourcedStartUrl("venue-b")).toBe("https://play.hightopchallenge.com/crowd-sourced?v=venue-b");
  });
});

describe("its mini crowd", () => {
  const home = inviteFrame(0, true).people;

  it("runs on the wall clock: the same moment draws the same frame, and every run ends back home", () => {
    expect(inviteFrame(123_456, false)).toEqual(inviteFrame(123_456, false));
    for (const cycle of [0, 1, 2, 7]) {
      const end = inviteFrame(cycle * INVITE_CYCLE_MS + INVITE_CYCLE_MS - 1, false).people;
      expect(end.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual(home.map((p) => [Math.round(p.x), Math.round(p.y)]));
    }
  });

  it("sends one group to one light per run, taking turns, and stays on the canvas", () => {
    const groups = [0, 1, 2].map((cycle) => {
      const frame = inviteFrame(cycle * INVITE_CYCLE_MS + 1_500, false);
      expect(frame.cone).toBe(cycle);
      expect(frame.strength).toBeGreaterThan(0.9);
      return frame.people.filter((p) => p.lit).length;
    });
    expect(groups).toEqual([14, 9, 6]);
    for (let t = 0; t < 3 * INVITE_CYCLE_MS; t += 40) {
      for (const p of inviteFrame(t, false).people) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(INVITE_CANVAS.width);
        expect(p.y).toBeGreaterThan(40);
        expect(p.y).toBeLessThanOrEqual(INVITE_CANVAS.height);
      }
    }
  });

  it("is drawn only while somebody runs, and the last picture is where everybody stands", () => {
    for (let t = 0; t < 3 * INVITE_CYCLE_MS; t += 20) {
      const stillFor = inviteStillForMs(t);
      if (stillFor === 0) continue;
      const people = (at: number) => inviteFrame(at, false).people.map((p) => [Math.round(p.x), Math.round(p.y), p.lit, p.pose]);
      expect(people(t), `${t}`).toEqual(people(t + stillFor - 1));
    }
    const standing = Array.from({ length: INVITE_CYCLE_MS }, (_, t) => inviteStillForMs(t)).filter((ms) => ms > 0).length;
    expect(standing).toBeGreaterThan(INVITE_CYCLE_MS * 0.45);
  });

  it("stands still under reduced motion or with effects off, and is never random", () => {
    const still = inviteFrame(1_500, true);
    expect(still.strength).toBe(0);
    expect(still.people.every((p) => !p.lit && p.pose === "stand")).toBe(true);
    const slide = readFileSync("components/venue-screen/TvCrowdSourcedSlide.tsx", "utf8");
    expect(slide).toMatch(/const still = reduceMotion \|\| tier === "off";/);
    for (const f of ["components/venue-screen/TvCrowdSourcedSlide.tsx", "components/venue-screen/crowdSourcedInviteScene.ts"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/Math\.random|setInterval/);
    }
  });
});
