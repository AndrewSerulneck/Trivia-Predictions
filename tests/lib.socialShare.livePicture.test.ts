// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import { LIVE_PICTURE_WIDTH, startLivePicture } from "@/lib/socialShare/livePicture";
import { prepareStoryPainter, renderStoryImage } from "@/lib/socialShare/storyCanvas";

// The selfie drawn live over the camera (docs/instagram-growth-plan.md A2), on a canvas that records its calls.

type Call = [name: string, ...args: unknown[]];
const calls = new Map<HTMLCanvasElement, Call[]>();

const contextFor = (canvas: HTMLCanvasElement) => {
  const log: Call[] = [];
  calls.set(canvas, log);
  const target: Record<string, unknown> = {};
  return new Proxy(target, {
    get: (store, key: string) => {
      if (key in store) return store[key];
      if (key === "measureText") return (text: string) => ({ width: text.length * 10 });
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => ({ addColorStop: () => undefined });
      return (...args: unknown[]) => void log.push([key, ...args]);
    },
    set: (store, key: string, value) => {
      store[key] = value;
      log.push([`${key}=`, value]);
      return true;
    },
  });
};

const spec: StoryRenderSpec = {
  width: 1080,
  height: 1920,
  mirrorPreview: true,
  photoLayers: [
    { photo: { x: 0, y: 0, width: 1080, height: 1920 } },
    { shape: { x: 0, y: 0, width: 1080, height: 1920, fill: { kind: "solid", color: "#ff9a3c" }, composite: "soft-light" } },
  ],
  shapes: [{ x: 0, y: 1500, width: 1080, height: 420, fill: { kind: "solid", color: "#000000" } }],
  textBlocks: [{ text: "LIVE TRIVIA", x: 64, y: 1400, maxWidth: 900, font: "900 84px Arial", color: "#ffffff" }],
};

let frame: (() => void) | null = null;
const camera = (ready = true) => {
  const video = document.createElement("video");
  const size = { readyState: ready ? 4 : 0, videoWidth: ready ? 1280 : 0, videoHeight: ready ? 720 : 0 };
  for (const key of ["readyState", "videoWidth", "videoHeight"] as const) Object.defineProperty(video, key, { get: () => size[key], configurable: true });
  video.requestVideoFrameCallback = (callback) => {
    frame = () => callback(0, {} as VideoFrameCallbackMetadata);
    return 1;
  };
  video.cancelVideoFrameCallback = vi.fn();
  return { video, size };
};
const nextFrame = async () => {
  const run = frame;
  frame = null;
  run?.();
  await new Promise((resolve) => setTimeout(resolve, 0));
};

beforeEach(() => {
  frame = null;
  calls.clear();
  const contexts = new Map<HTMLCanvasElement, unknown>();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    if (!contexts.has(this)) contexts.set(this, contextFor(this));
    return contexts.get(this) as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(new Blob(["x"], { type: "image/png" })));
});
afterEach(() => vi.restoreAllMocks());

const names = (canvas: HTMLCanvasElement) => (calls.get(canvas) ?? []).map(([name]) => name);

describe("the live picture", () => {
  it("waits for the camera, then draws every frame, with the words drawn once", async () => {
    const { video, size } = camera(false);
    const canvas = document.createElement("canvas");
    const onFirstFrame = vi.fn();
    const stop = startLivePicture({ video, canvas, spec, mirrored: true, onFirstFrame });
    await nextFrame();
    expect(calls.size).toBe(0);
    Object.assign(size, { readyState: 4, videoWidth: 1280, videoHeight: 720 });
    await nextFrame(); // loads
    await nextFrame();
    await nextFrame();
    await nextFrame();
    expect([canvas.width, canvas.height]).toEqual([LIVE_PICTURE_WIDTH, 1280]);
    expect(onFirstFrame).toHaveBeenCalledTimes(1);
    const log = calls.get(canvas)!;
    expect(log.filter(([name, source]) => name === "drawImage" && source === video)).toHaveLength(3);
    expect(names(canvas)).not.toContain("fillText");
    const words = [...calls.values()].flat().filter(([name]) => name === "fillText");
    expect(words).toHaveLength(1);
    stop();
    expect(video.cancelVideoFrameCallback).toHaveBeenCalled();
    await nextFrame();
    expect(log.filter(([name, source]) => name === "drawImage" && source === video)).toHaveLength(3);
  });

  it("shows the photo as a mirror and never mirrors the words", async () => {
    const { video } = camera();
    const canvas = document.createElement("canvas");
    startLivePicture({ video, canvas, spec, mirrored: true });
    await nextFrame();
    await nextFrame();
    expect(calls.get(canvas)).toContainEqual(["scale", -1, 1]);
    const still = [...calls.keys()].find((other) => other !== canvas && names(other).includes("fillText"))!;
    expect(calls.get(still)).not.toContainEqual(["scale", -1, 1]);
  });

  it("draws the photo with exactly the steps the saved picture uses", async () => {
    const { video } = camera();
    const live = document.createElement("canvas");
    startLivePicture({ video, canvas: live, spec, mirrored: false });
    await nextFrame();
    await nextFrame();
    const saved = document.createElement("canvas");
    (await prepareStoryPainter({ source: video, spec })).paintBase(saved.getContext("2d")!);
    const base = calls.get(live)!.slice(1, 1 + calls.get(saved)!.length); // after its one setTransform
    expect(base).toEqual(calls.get(saved));
    expect(base).toContainEqual(["globalCompositeOperation=", "soft-light"]);
  });

  it("leaves the plain camera up when the logo can't load, without trying again every frame", async () => {
    class BrokenImage {
      onerror: (() => void) | null = null;
      set src(_value: string) {
        broken();
        queueMicrotask(() => this.onerror?.());
      }
    }
    const broken = vi.fn();
    vi.stubGlobal("Image", BrokenImage);
    const { video } = camera();
    const onFirstFrame = vi.fn();
    const withLogo = { ...spec, images: [{ src: "/logo.png", x: 0, y: 0, width: 10, height: 10 }] };
    startLivePicture({ video, canvas: document.createElement("canvas"), spec: withLogo, mirrored: true, onFirstFrame });
    for (let i = 0; i < 4; i += 1) await nextFrame();
    expect(onFirstFrame).not.toHaveBeenCalled();
    expect(broken).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe("a logo that fails to load once", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is tried again after 2 s, and the filter appears", async () => {
    const asked = vi.fn();
    vi.stubGlobal("Image", class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        asked();
        const works = asked.mock.calls.length > 1;
        queueMicrotask(() => (works ? this.onload?.() : this.onerror?.()));
      }
    });
    let now = 10_000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const { video } = camera();
    const onFirstFrame = vi.fn();
    const withLogo = { ...spec, images: [{ src: "/logo.png", x: 0, y: 0, width: 10, height: 10 }] };
    startLivePicture({ video, canvas: document.createElement("canvas"), spec: withLogo, mirrored: true, onFirstFrame });
    await nextFrame();
    now += 1999;
    await nextFrame();
    expect(asked).toHaveBeenCalledTimes(1);
    now += 1;
    await nextFrame(); // loads
    await nextFrame();
    expect(asked).toHaveBeenCalledTimes(2);
    expect(onFirstFrame).toHaveBeenCalledTimes(1);
  });
});

describe("a tilted picture", () => {
  it("turns the logo and the words about their own place", async () => {
    vi.stubGlobal("Image", class {
      onload: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    });
    const { video } = camera();
    await renderStoryImage({
      source: video,
      spec: { ...spec, images: [{ src: "/logo.png", x: 100, y: 200, width: 40, height: 60, rotate: -0.04 }], textBlocks: [{ ...spec.textBlocks[0], rotate: -0.04 }] },
    });
    const log = [...calls.values()].flat();
    expect(log).toContainEqual(["translate", 120, 230]);
    expect(log).toContainEqual(["translate", 64, 1400]);
    expect(log.filter(([name, by]) => name === "rotate" && by === -0.04)).toHaveLength(2);
    vi.unstubAllGlobals();
  });
});
