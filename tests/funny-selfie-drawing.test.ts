// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { facesDrawn, facesInCrop, searchSquares, FACE_POINTS } from "@/lib/faceFilters/faceGeometry";
import type { FacePainter } from "@/lib/faceFilters/facePainter";
import type { FaceTracker } from "@/lib/faceFilters/faceTracker";
import { stageOf } from "@/lib/faceFilters/filters";
import { createLiveFaces, createPace, isTooSlow } from "@/lib/faceFilters/liveFaces";
import type { FaceArtInput, StoryRenderSpec } from "@/lib/socialShare/contracts";
import { CELEBRATION_EFFECT_ORDER, celebrationFootprint, celebrationLayers, planCelebration, type EffectRect } from "@/lib/socialShare/celebrationEffects";
import type { SelfieLookId } from "@/lib/socialShare/selfieFilters";
import { buildShareDesignAnimation, buildShareDesignSpec, shareDesignCelebrationStage, STORY_SHARE_SIZE_ORDER, STORY_SHARE_SIZES, type StoryShareSize } from "@/lib/socialShare/shareDesigns";
import { prepareStoryPainter, shownPart } from "@/lib/socialShare/storyCanvas";
import { buildStorySharePayload, prepareStorySharePayload, type PreparedStorySharePayload } from "@/lib/socialShare/storyPayloads";

// Funny filters inside the one picture renderer, and the live view's pace (docs/funny-selfie-filters-plan.md F2).

type Call = [string, ...unknown[]];
const recorder = () => {
  const calls: Call[] = [];
  const context = new Proxy({} as Record<string, unknown>, {
    get: (store, key: string) => {
      if (key in store) return store[key];
      if (/^create.*Gradient$/.test(key)) return () => ({ addColorStop: () => undefined });
      return (...args: unknown[]) => void calls.push([key, ...args]);
    },
    set: (store, key: string, value) => {
      store[key] = value;
      if (typeof value !== "object") calls.push([`${key}=`, value]);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { calls, context };
};
const photo = () => Object.assign(document.createElement("canvas"), { width: 1200, height: 1920 });
const story = prepareStorySharePayload(buildStorySharePayload("live-trivia", { venueId: "v", userId: "u", username: "ace", finalRank: 1, finalPoints: 9 }));
const specOf = (filter: "crown" | "genius" | "nerd" | "house-lights"): StoryRenderSpec => ({ ...buildShareDesignSpec(story, "selfie", "story", { filter }), images: [], textBlocks: [] });
const baseOf = async (spec: StoryRenderSpec, faceArtist?: Parameters<typeof prepareStoryPainter>[0]["faceArtist"], exportMirrored = false) => {
  const { calls, context } = recorder();
  (await prepareStoryPainter({ source: photo(), spec, faceArtist, exportMirrored })).paintBase(context);
  return calls;
};
const drawsOf = (calls: Call[]) => calls.filter(([name]) => name === "drawImage").length;
const fillsOf = (calls: Call[]) => calls.filter(([name]) => name === "fill").length;

describe("in the renderer", () => {
  beforeEach(() => void vi.stubGlobal("Path2D", class {}));
  afterEach(() => vi.unstubAllGlobals());

  it("a picture without face art, or without a face, is drawn with exactly the steps of House Lights", async () => {
    const usual = await baseOf(specOf("house-lights"));
    const nobody = vi.fn(() => false);
    expect(await baseOf(specOf("house-lights"), nobody)).toEqual(usual);
    expect(nobody).not.toHaveBeenCalled();
    expect(await baseOf(specOf("crown"))).toEqual(usual);
    expect(await baseOf(specOf("crown"), nobody)).toEqual(usual);
    expect(nobody).toHaveBeenCalledTimes(1);
  });

  it("art on the photo takes the photo's place under its colors; a whole scene has its own", async () => {
    const usual = await baseOf(specOf("house-lights"));
    const crown = await baseOf(specOf("crown"), () => true);
    expect([drawsOf(usual), drawsOf(crown)]).toEqual([1, 0]);
    expect(fillsOf(crown)).toBe(fillsOf(usual));
    expect((await baseOf(specOf("genius"), () => true)).length).toBe(crown.length);
    expect(await baseOf(specOf("nerd"), () => true)).toEqual([]);
  });

  it("tells the artist which part of the photo shows, and whether it is mirrored", async () => {
    const seen: FaceArtInput[] = [];
    for (const mirrored of [true, false]) await baseOf(specOf("crown"), (_context, input) => seen.push(input) > 0, mirrored);
    expect(seen.map(({ mirrored }) => mirrored)).toEqual([true, false]);
    expect(seen[0]).toMatchObject({ filter: "crown", width: 1080, height: 1920, crop: { x: 0.05, y: 0, width: 0.9, height: 1 } });
    // A Post keeps more of the top than the bottom, and more still when something sits on the head.
    for (const [filter, focus] of [["house-lights", 0.35], ["nerd", 0.35], ["crown", 0.25], ["genius", 0.25]] as const) {
      const { y, height } = shownPart(1080, 1920, buildShareDesignSpec(story, "selfie", "post", { filter }));
      expect(height).toBeCloseTo(1350 / 1920);
      expect(y, filter).toBeCloseTo((1 - 1350 / 1920) * focus);
    }
  });
});

describe("faces in a photo", () => {
  const at = (x: number, y: number) => new Float32Array(FACE_POINTS * 3).map((_, i) => (i % 3 === 0 ? x + (i % 2) * 10 : i % 3 === 1 ? y + (i % 2) * 10 : 4));

  it("move to the part on show, and people outside it are left out", () => {
    const [middle, ...others] = facesInCrop([at(955, 535), at(100, 500)], { width: 1920, height: 1080 }, { x: 0.342, y: 0, width: 0.316, height: 1 }, { width: 1080, height: 1920 });
    expect(others).toEqual([]);
    expect(middle[0]).toBeCloseTo(((955 - 656.64) * 1080) / 606.72, 1);
    expect(middle[1]).toBeCloseTo((545 * 1080) / 606.72, 1);
    expect(middle[2]).toBeCloseTo((4 * 1080) / 606.72, 1);
  });

  it("are counted as they are drawn: a whole scene leaves out who is half out of it, and nobody draws a fifth", () => {
    const all = { width: 1080, height: 1920 };
    const [whole, half] = [at(500, 900), at(-4, 900)];
    const count = (filter: "crown" | "nerd", faces: Float32Array[]) => facesDrawn(filter, faces, all, { x: 0, y: 0, width: 1, height: 1 }, all).length;
    expect([count("crown", [whole, half]), count("nerd", [whole, half]), count("nerd", [half])]).toEqual([2, 1, 1]);
    expect(count("crown", Array(6).fill(whole))).toBe(4);
    expect(count("crown", [at(2000, 900)])).toBe(0);
  });

  it("are looked for in the middle, then higher, then lower; a square photo has one place", () => {
    expect(searchSquares(1080, 1920).map(({ y }) => Math.round(y))).toEqual([420, 134, 706]);
    expect(searchSquares(800, 800)).toEqual([{ x: 0, y: 0, size: 800 }]);
  });
});

describe("seats", () => {
  it("a Post's heads are the Story's, smaller, and stay above the words", () => {
    for (const scene of ["brainiac", "nerd", "dunce", "empty"] as const) {
      for (const people of [1, 2, 3, 4]) {
        const { seats, up } = stageOf(scene, people, 1350);
        expect(seats).toHaveLength(people);
        // The chin is about 140 units under the eyes; the words start near 800.
        for (const { y, scale } of seats) expect(y + 140 * scale, `${scene} ${people}`).toBeLessThan(870);
        expect(1920 - up).toBeGreaterThanOrEqual(1350);
      }
    }
    expect(stageOf("dunce", 1, 1920).up).toBe(0);
  });
});

describe("celebration effects in a group (R7)", () => {
  const ALL = [...CELEBRATION_EFFECT_ORDER];
  const SCENES = ["brainiac", "nerd", "dunce", "empty"] as const;
  const wins = [
    story.payload,
    { ...story.payload, venueName: "Seven Sirens Brewing Company of the Greater Lehigh Valley", venueInstagram: "sevensirensbrewingcompany_lv" },
    { ...story.payload, venueName: null },
  ];
  /** Each face from above the eyebrows to the chin, where the painter seats it. */
  const facesOf = (scene: (typeof SCENES)[number], people: number, height: number): EffectRect[] =>
    stageOf(scene, people, height).seats.map(({ x, y, scale }) => ({ x: x - 62 * scale, y: y - 62 * scale, width: 124 * scale, height: 167 * scale }));
  const within = (x: number, y: number, face: EffectRect): boolean => x > face.x + 1 && x < face.x + face.width - 1 && y > face.y + 1 && y < face.y + face.height - 1;
  const each = (sizes: readonly StoryShareSize[], check: (at: { scene: (typeof SCENES)[number]; people: number; size: StoryShareSize; prepared: PreparedStorySharePayload; faces: EffectRect[]; label: string }) => void) => {
    for (const payload of wins) for (const size of sizes) for (const scene of SCENES) for (const people of [1, 2, 3, 4]) {
      check({ scene, people, size, prepared: prepareStorySharePayload(payload, { size }), faces: facesOf(scene, people, STORY_SHARE_SIZES[size].height), label: `${scene}, ${people} people, ${size}, ${payload.venueName}` });
    }
  };

  it("no hands, firework or confetti on anybody's face, and each still finds room", () => {
    each(STORY_SHARE_SIZE_ORDER, ({ scene, people, size, prepared, faces, label }) => {
      const plan = planCelebration(shareDesignCelebrationStage(prepared, "selfie", size, scene, people));
      const { fireworks, confetti, clapping } = celebrationFootprint(plan);
      const circles = fireworks.map(({ cx, cy, r }) => (face: EffectRect) => Math.hypot(cx - Math.max(face.x, Math.min(cx, face.x + face.width)), cy - Math.max(face.y, Math.min(cy, face.y + face.height))) < r - 2);
      const boxes = [...confetti, ...clapping].map((box) => (face: EffectRect) => box.x < face.x + face.width - 2 && face.x + 2 < box.x + box.width && box.y < face.y + face.height - 2 && face.y + 2 < box.y + box.height);
      expect([...circles, ...boxes].filter((covers) => faces.some(covers)).length, label).toBe(0);
      expect([fireworks.length > 0, clapping.length > 0, confetti.length >= 20, plan.beams.length >= 4], label).toEqual([true, true, true, true]);
      // The picture itself is planned for the same people.
      expect(buildShareDesignSpec(prepared, "selfie", size, { filter: scene, effects: ALL, people }).effects, label).toEqual(celebrationLayers(plan, ALL));
    });
  });

  it("nor at any moment of the video, lasers included", () => {
    const hits = new Set<string>();
    each(["story"], ({ scene, people, prepared, faces, label }) => {
      const { effectsAt } = buildShareDesignAnimation(prepared, "selfie", "story", { filter: scene, effects: ALL, people });
      for (let frame = 0; frame <= 105; frame += 1) {
        const { behind, middle } = effectsAt(frame / 30);
        const corners = (path = "") => [...path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)] as const);
        const points = middle.flatMap(({ path }) => corners(path));
        for (const { path, transform } of behind) {
          if (!transform) continue;
          // The light is gone 80% of the way along.
          const length = Math.max(...corners(path).map(([x]) => x)) * 0.8;
          for (let along = 0; along <= length; along += 8) points.push([transform.x + Math.cos(transform.rotate ?? 0) * along, transform.y + Math.sin(transform.rotate ?? 0) * along]);
        }
        if (points.some(([x, y]) => faces.some((face) => within(x, y, face)))) hits.add(label);
      }
    });
    expect([...hits]).toEqual([]);
  });

  it("one or two people, and the usual filters, are as they were", () => {
    each(STORY_SHARE_SIZE_ORDER, ({ scene, people, size, prepared, label }) => {
      const effectsOf = (filter: SelfieLookId, count?: number) => buildShareDesignSpec(prepared, "selfie", size, { filter, effects: ALL, people: count }).effects;
      if (people <= 2) expect(effectsOf(scene, people), label).toEqual(effectsOf(scene));
      expect(effectsOf("house-lights", people), label).toEqual(effectsOf("house-lights"));
    });
  });
});

describe("keeping up", () => {
  it("blames the phone, never a dim room's slow camera", () => {
    expect(isTooSlow({ drawn: 8, searched: 8, camera: 30 })).toBe(true);
    expect(isTooSlow({ drawn: 8, searched: 8, camera: 8 })).toBe(false);
    expect(isTooSlow({ drawn: 30, searched: 3, camera: 30 })).toBe(true);
    expect(isTooSlow({ drawn: 14, searched: 14, camera: 30 })).toBe(false);
  });

  const run = (seconds: number, perSecond: number, onSlow: () => void, pace = createPace(onSlow), start = 1000) => {
    for (let i = 0; i <= seconds * perSecond; i += 1) {
      pace.drawn();
      pace.searched();
      pace.frame(start + (i * 1000) / perSecond, Math.round((i * 30) / perSecond));
    }
    return pace;
  };
  it("gives up after three slow seconds in a row, once", () => {
    const onSlow = vi.fn();
    run(2.5, 8, onSlow);
    expect(onSlow).not.toHaveBeenCalled();
    run(8, 8, onSlow);
    expect(onSlow).toHaveBeenCalledTimes(1);
    const fine = vi.fn();
    run(10, 20, fine);
    expect(fine).not.toHaveBeenCalled();
  });

  it("a page that was away isn't a slow phone", () => {
    const onSlow = vi.fn();
    const pace = createPace(onSlow);
    for (let i = 1; i < 10; i += 1) pace.frame(i * 60_000, i * 2);
    expect(onSlow).not.toHaveBeenCalled();
  });
});

describe("following the camera", () => {
  const face = new Float32Array(FACE_POINTS * 3).map((_, i) => (i % 97) + 1);
  const stage = (answer: () => Promise<{ faces: Float32Array[]; ms: number }>, isBusy?: () => boolean) => {
    const painter = { keepFrame: vi.fn(), showFrame: vi.fn(), paintOnto: vi.fn((_c: unknown, { faces }: { faces: unknown[] }) => faces.length > 0), isLost: vi.fn(() => false) };
    const [onFresh, onTrouble] = [vi.fn(), vi.fn()];
    const video = Object.assign(document.createElement("video"), {});
    const live = createLiveFaces({
      video,
      painter: painter as unknown as FacePainter,
      tracker: { detect: vi.fn(answer) } as unknown as FaceTracker,
      crop: () => ({ x: 0, y: 0, width: 1, height: 1 }),
      height: 1920,
      onFresh,
      isBusy,
      onTrouble,
    });
    const input: FaceArtInput = { filter: "crown", source: video, crop: { x: 0, y: 0, width: 1, height: 1 }, width: 1080, height: 1920, mirrored: true };
    return { live, painter, onFresh, onTrouble, draw: () => live.artist(recorder().context, input) };
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("shows the plain camera until a face is found, then the very frame it was found in", async () => {
    const { live, painter, onFresh, draw } = stage(async () => ({ faces: [face], ms: 1 }));
    live.onFrame();
    expect(onFresh).toHaveBeenCalledTimes(1);
    expect([draw(), live.hasLooked()]).toEqual([false, false]);
    await settle();
    expect(live.hasLooked()).toBe(true);
    expect(painter.showFrame).toHaveBeenLastCalledWith(painter.keepFrame.mock.calls[0][1]);
    expect(draw()).toBe(true);
    // The next frame goes in the other place, so the one on screen stays whole.
    live.onFrame();
    expect(painter.keepFrame.mock.calls[1][1]).not.toBe(painter.keepFrame.mock.calls[0][1]);
  });

  it("one slow first search doesn't leave a phone guessing where the head is (R9)", async () => {
    vi.useFakeTimers();
    const takes = async (times: number[], usual: number) => {
      const { live, painter } = stage(() => new Promise((resolve) => setTimeout(() => resolve({ faces: [face], ms: 1 }), times.shift() ?? usual)));
      /** In step: the frame is shown when its search ends, never before. */
      const inStep: boolean[] = [];
      for (let i = 0; i < 8; i += 1) {
        const before = painter.showFrame.mock.calls.length;
        live.onFrame();
        inStep.push(painter.showFrame.mock.calls.length === before);
        await vi.advanceTimersByTimeAsync(1000);
      }
      return inStep;
    };
    expect(await takes([900], 45)).toEqual(Array(8).fill(true));
    // A phone that really is slow still guesses, from the third search on.
    expect(await takes([], 100)).toEqual([true, true, true, false, false, false, false, false]);
    vi.useRealTimers();
  });

  it("a phone that is slow only while it makes a clip keeps its filters (V1)", async () => {
    vi.useFakeTimers();
    const slowFor = async (isBusy: () => boolean) => {
      const { live, onTrouble } = stage(() => new Promise((resolve) => setTimeout(() => resolve({ faces: [face], ms: 1 }), 300)), isBusy);
      for (let i = 0; i < 200; i += 1) {
        live.onFrame();
        await vi.advanceTimersByTimeAsync(33);
      }
      return onTrouble.mock.calls;
    };
    expect([await slowFor(() => true), await slowFor(() => false)]).toEqual([[], [["slow"]]]);
    vi.useRealTimers();
  });

  it("says so once when the tracker or the drawing engine stops, and which, and never after it is closed", async () => {
    const broken = stage(async () => Promise.reject(new Error("gone")));
    broken.live.onFrame();
    await settle();
    broken.live.onFrame();
    expect(broken.onTrouble.mock.calls).toEqual([["tracker"]]);
    const lost = stage(async () => ({ faces: [], ms: 1 }));
    lost.painter.isLost.mockReturnValue(true);
    lost.live.onFrame();
    expect(lost.onTrouble.mock.calls).toEqual([["painter"]]);
    const closed = stage(async () => Promise.reject(new Error("closed")));
    closed.live.onFrame();
    closed.live.stop();
    await settle();
    expect(closed.onTrouble).not.toHaveBeenCalled();
  });
});
