// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FACE_POINTS } from "@/lib/faceFilters/faceGeometry";
import type { FacePainter } from "@/lib/faceFilters/facePainter";
import type { FaceArtInput } from "@/lib/socialShare/contracts";

// What the tracker and the kit do when the phone lets them down (docs/funny-selfie-filters-plan.md F-CR.1). The worker and
// the painter are stand-ins; tests/browser/funny-selfie.mjs breaks the real ones.

const mocks = vi.hoisted(() => ({ createFacePainter: vi.fn() }));
vi.mock("@/lib/faceFilters/facePainter", () => ({ createFacePainter: mocks.createFacePainter }));

const { createFaceTracker } = await import("@/lib/faceFilters/faceTracker");
const { openFaceKit } = await import("@/lib/faceFilters/faceKit");

type Sent = { type: string; id?: number; delegate?: string };
/** What the worker answers to a search: a reply, or nothing at all. */
let answer: (sent: Sent, worker: FakeWorker) => object | null;
let loads: (delegate: string) => boolean;
let workers: FakeWorker[] = [];
class FakeWorker {
  onmessage: ((event: { data: object }) => void) | null = null;
  onerror: unknown = null;
  sent: Sent[] = [];
  delegate = "";
  constructor() {
    workers.push(this);
  }
  postMessage(message: Sent): void {
    this.sent.push(message);
    if (message.delegate) this.delegate = message.delegate;
    const reply =
      message.type === "load" ? (loads(this.delegate) ? { type: "ready", ms: 1 } : { type: "error", during: "load", message: "no" })
      : message.type === "detect" ? answer(message, this)
      : { type: "closed", blocked: 0 };
    if (reply) setTimeout(() => this.onmessage?.({ data: reply }), 0);
  }
  terminate(): void {}
}
const found = ({ id }: Sent) => ({ type: "faces", id, points: new Float32Array(FACE_POINTS * 3).fill(0.5), ms: 1 });
const setHidden = (hidden: boolean): void => {
  Object.defineProperty(document, "visibilityState", { value: hidden ? "hidden" : "visible", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
};
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
/** How it ended, without waiting for it. */
const watch = (work: Promise<unknown>) => {
  const seen = { now: "waiting" };
  work.then(() => (seen.now = "done"), () => (seen.now = "failed"));
  return seen;
};
const photo = () => Object.assign(document.createElement("canvas"), { width: 1080, height: 1080 });

beforeEach(() => {
  vi.useFakeTimers();
  workers = [];
  answer = found;
  loads = () => true;
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("OffscreenCanvas", class { getContext() { return {}; } });
  vi.stubGlobal("createImageBitmap", async () => ({ close: () => undefined }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ setTransform: () => undefined, drawImage: () => undefined } as never);
});
afterEach(() => {
  setHidden(false);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a tracker that goes silent (R4)", () => {
  const open = async () => {
    const opening = createFaceTracker({ delegate: "GPU", maxFaces: 4 });
    await pass(1);
    return opening;
  };
  const search = (tracker: Awaited<ReturnType<typeof open>>) => watch(tracker.detect(() => undefined, 1080, 1920, 1));

  it("gets 15 s for its first search, which warms it up, and 5 s for each later one", async () => {
    answer = () => null;
    const cold = search(await open());
    await pass(14_900);
    expect(cold.now).toBe("waiting");
    await pass(200);
    expect(cold.now).toBe("failed");

    answer = found;
    const tracker = await open();
    const fine = search(tracker);
    await pass(1);
    expect(fine.now).toBe("done");
    answer = () => null;
    const silent = search(tracker);
    await pass(4_900);
    expect(silent.now).toBe("waiting");
    await pass(200);
    expect(silent.now).toBe("failed");
  });

  it("isn't asked again: a photo waiting behind the silent search is turned down with it", async () => {
    const tracker = await open();
    search(tracker);
    await pass(1);
    answer = () => null;
    search(tracker);
    const still = watch(tracker.detectStill(photo()));
    await pass(5_100);
    expect(still.now).toBe("failed");
    expect(workers[0].sent.filter(({ type }) => type === "detect")).toHaveLength(2);
  });

  it("a page that was away isn't a silent tracker: the time starts again when it is back", async () => {
    const tracker = await open();
    search(tracker);
    await pass(1);
    answer = () => null;
    const away = search(tracker);
    await pass(3_000);
    setHidden(true);
    await pass(60_000);
    setHidden(false);
    await pass(4_900);
    expect(away.now).toBe("waiting");
    await pass(200);
    expect(away.now).toBe("failed");
  });
});

describe("the kit", () => {
  const painter = () => {
    let lose = (): void => undefined;
    const lost = new Promise<void>((resolve) => (lose = resolve));
    const made = {
      prepare: vi.fn(async () => undefined),
      keepFrame: vi.fn(),
      showFrame: vi.fn(),
      paintOnto: vi.fn(() => true),
      isLost: vi.fn(() => false),
      lost,
      dispose: vi.fn(),
    } satisfies FacePainter;
    mocks.createFacePainter.mockResolvedValue(made);
    return { made, lose };
  };
  const open = async (...how: Parameters<typeof openFaceKit>) => {
    const opening = openFaceKit(...how);
    opening.catch(() => undefined);
    await pass(2);
    return opening;
  };
  const face = new Float32Array(FACE_POINTS * 3).fill(500);
  const input = (): FaceArtInput => ({ filter: "crown", source: photo(), crop: { x: 0, y: 0, width: 1, height: 1 }, width: 1080, height: 1080, mirrored: false });
  const page = {} as CanvasRenderingContext2D;

  it("tries the graphics chip first, then the plain processor; after a tracker failure only the plain one (R5)", async () => {
    painter();
    await open("crown");
    loads = (delegate) => delegate === "CPU";
    await open("crown");
    loads = () => true;
    await open("crown", "CPU");
    expect(workers.map(({ delegate }) => delegate)).toEqual(["GPU", "GPU", "CPU", "CPU"]);
  });

  it("never passes off a photo without its filter as finished once the drawing engine is gone (R2)", async () => {
    const { made } = painter();
    const kit = await open("crown");
    const draw = kit.stillArtist([face]);
    expect(draw(page, input())).toBe(true);
    made.isLost.mockReturnValue(true);
    expect(() => draw(page, input())).toThrow();
    // Still there, but it drew nothing.
    made.isLost.mockReturnValue(false);
    made.paintOnto.mockReturnValue(false);
    expect(() => draw(page, input())).toThrow();
    // Nobody in this part of the photo is no failure.
    expect(kit.stillArtist([])(page, input())).toBe(false);
  });

  it("says when the drawing engine is taken away", async () => {
    const { lose } = painter();
    const kit = await open("crown");
    const told = watch(kit.lost);
    await pass(1);
    expect(told.now).toBe("waiting");
    lose();
    await pass(1);
    expect(told.now).toBe("done");
  });

  it("gives up on drawings that don't come, and has them at once if they come later (R8)", async () => {
    const { made } = painter();
    const kit = await open("crown");
    let arrive = (): void => undefined;
    const slow = new Promise<undefined>((resolve) => (arrive = () => resolve(undefined)));
    made.prepare.mockReturnValue(slow);
    const first = watch(kit.prepare("nerd"));
    await pass(8_100);
    expect(first.now).toBe("failed");
    arrive();
    const second = watch(kit.prepare("nerd"));
    await pass(1);
    expect(second.now).toBe("done");
  });
});
