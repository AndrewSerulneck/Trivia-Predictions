// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import { CLIP_HOLD_S, CLIP_LEAST_S, CLIP_SECONDS, recordSelfieClip } from "@/lib/socialShare/selfieClip";

// The moving clip's recorder (docs/funny-selfie-filters-plan.md V1). The encoder is a stand-in; tests/browser/funny-selfie.mjs runs the real one.

const mb = vi.hoisted(() => ({
  can: true,
  added: [] as number[],
  add: vi.fn(),
  start: vi.fn(),
  finalize: vi.fn(),
  cancel: vi.fn(),
}));
vi.mock("mediabunny", () => ({
  canEncodeVideo: async () => mb.can,
  BufferTarget: class {
    buffer = new ArrayBuffer(8);
  },
  Mp4OutputFormat: class {},
  CanvasSource: class {
    add = mb.add;
  },
  Output: class {
    addVideoTrack = (): void => undefined;
    start = mb.start;
    finalize = mb.finalize;
    cancel = mb.cancel;
  },
}));
await import("mediabunny");

const spec: StoryRenderSpec = { width: 1080, height: 1920, mirrorPreview: true, textBlocks: [] };
const settle = () => vi.advanceTimersByTimeAsync(0);
const hide = (state: string) => {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
};
const begin = async () => {
  const onStarted = vi.fn();
  const recording = recordSelfieClip(spec, onStarted);
  const outcome = recording.finished.then((clip) => clip, (error: Error) => error.name === "AbortError" ? "ended by the player" : "failed");
  await settle();
  const paint = vi.fn(() => true);
  /** Camera pictures, `ms` apart. */
  const film = async (count: number, ms = 33) => {
    for (let i = 0; i < count; i += 1) {
      recording.take.onPicture(paint);
      await vi.advanceTimersByTimeAsync(ms);
    }
  };
  return { ...recording, onStarted, outcome, paint, film };
};

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(mb, { can: true, added: [] });
  mb.add.mockReset().mockImplementation(async (at: number) => void mb.added.push(at));
  for (const call of [mb.start, mb.finalize, mb.cancel]) call.mockReset().mockResolvedValue(undefined);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
});
afterEach(() => {
  hide("visible");
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a clip", () => {
  it("starts at the first picture, ends by itself, and holds its last picture for a second", async () => {
    const { film, outcome, onStarted, paint, take } = await begin();
    await vi.advanceTimersByTimeAsync(2000);
    expect(onStarted).not.toHaveBeenCalled();
    await film(110);
    const made = await outcome;
    expect(made).toMatchObject({ faceSeen: true, blob: expect.objectContaining({ type: "video/mp4" }) });
    expect(onStarted).toHaveBeenCalledTimes(1);
    const moving = paint.mock.calls.length;
    expect(mb.added[0]).toBe(0);
    expect(mb.added[moving - 1]).toBeGreaterThan(CLIP_SECONDS - 0.1);
    expect(mb.added.at(-1)! - mb.added[moving - 1]).toBeCloseTo(CLIP_HOLD_S);
    expect(mb.added).toEqual([...mb.added].sort((a, b) => a - b));
    // Over is over.
    take.onPicture(paint);
    expect(paint).toHaveBeenCalledTimes(moving);
  });

  it("leaves pictures out while the encoder is busy, and keeps time", async () => {
    mb.add.mockImplementation((at: number) => new Promise<void>((done) => setTimeout(() => done(void mb.added.push(at)), 90)));
    const { film, outcome, paint } = await begin();
    await film(108);
    expect(paint.mock.calls.length).toBeLessThan(40);
    const [clip] = await Promise.all([outcome, vi.advanceTimersByTimeAsync(5000)]);
    expect(clip).toMatchObject({ faceSeen: true });
    expect(mb.added.at(-1)).toBeGreaterThan(CLIP_SECONDS + CLIP_HOLD_S - 0.2);
  });

  it("doesn't follow a camera of 60 pictures a second that fast", async () => {
    const { cancel, film, outcome, paint } = await begin();
    await film(60, 16);
    expect(paint).toHaveBeenCalledTimes(30);
    cancel();
    await outcome;
  });

  it("says when the filter was never on anybody", async () => {
    const { film, outcome, paint } = await begin();
    paint.mockReturnValue(false);
    await film(110);
    expect(await outcome).toMatchObject({ faceSeen: false });
  });
});

describe("ended early", () => {
  it("by the player: a second is kept, less is not", async () => {
    const kept = await begin();
    await kept.film(Math.ceil((CLIP_LEAST_S * 1000) / 33) + 2);
    kept.stop();
    expect(await kept.outcome).toMatchObject({ faceSeen: true });
    const short = await begin();
    await short.film(10);
    short.stop();
    expect(await short.outcome).toBe("ended by the player");
    expect(mb.cancel).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the player cancels", "ended by the player", ({ cancel }: Awaited<ReturnType<typeof begin>>) => cancel()],
    ["another app comes in front", "ended by the player", () => hide("hidden")],
    ["the filter is lost", "failed", ({ take }: Awaited<ReturnType<typeof begin>>) => take.onLost()],
  ])("%s: nothing is kept", async (_name, how, happen) => {
    const recording = await begin();
    await recording.film(60);
    happen(recording);
    expect(await recording.outcome).toBe(how);
    expect([mb.finalize.mock.calls.length, mb.cancel.mock.calls.length]).toEqual([0, 1]);
  });
});

describe("what can go wrong", () => {
  it("the camera stops soon after the start: failed", async () => {
    const { film, outcome } = await begin();
    await film(5);
    await vi.advanceTimersByTimeAsync(CLIP_SECONDS * 1000);
    expect(await outcome).toBe("failed");
  });

  it("no picture ever comes", async () => {
    const { outcome } = await begin();
    await vi.advanceTimersByTimeAsync(8000);
    expect(await outcome).toBe("failed");
  });

  it("the encoder never opens, and the player gives up", async () => {
    mb.start.mockReturnValue(new Promise(() => undefined));
    const { outcome, cancel } = await begin();
    cancel();
    expect(await outcome).toBe("ended by the player");
  });

  it.each([
    ["this phone can't", () => Object.assign(mb, { can: false })],
    ["the encoder stops", () => mb.add.mockRejectedValue(new Error("gone"))],
    ["the file can't be finished", () => mb.finalize.mockRejectedValue(new Error("gone"))],
    ["the encoder goes silent halfway", () => mb.add.mockImplementation((at: number) => new Promise<void>((done) => void (at < 2 && done())))],
    ["the file is never finished", () => mb.finalize.mockReturnValue(new Promise(() => undefined))],
  ])("%s", async (_name, breakIt) => {
    breakIt();
    const { film, outcome } = await begin();
    await film(110);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await Promise.race([outcome, "still going"])).toBe("failed");
    expect(mb.cancel.mock.calls.length).toBe(mb.can ? 1 : 0);
  });
});
