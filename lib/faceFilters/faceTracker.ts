import { facesInPicture, searchSquare, searchSquares, withoutRepeats, type FacePoints, type Square } from "./faceGeometry";
import { TookTooLong, within } from "./patience";

/** Our own copy of the tracker. Cached for a year, so a change is a new folder. */
export const FACE_FILES = "/face/v1";

/** Side of the picture handed to the tracker, in pixels. Bigger costs time and finds nothing more in a selfie. */
const SEARCH_SIZE = 512;

/** A search that takes longer never ends: the tracker went silent. The first one also warms it up. */
const SEARCH_MS = 5000;
const FIRST_SEARCH_MS = 15_000;

/** Most looks at one place in a photo. */
const STILL_LOOKS = 4;

export type TrackerDelegate = "GPU" | "CPU";

export interface TrackerOptions {
  delegate: TrackerDelegate;
  maxFaces: number;
  /** After this the tracker counts as not available. */
  timeoutMs?: number;
}

export interface FoundFaces {
  /** In pixels of `width` × `height`, not mirrored. */
  faces: FacePoints[];
  /** Time the search itself took, ms. */
  ms: number;
}

export interface FaceTracker {
  delegate: TrackerDelegate;
  /** Ms from asking to ready, downloads included. */
  loadMs: number;
  /**
   * Finds faces in a picture of `width` × `height` that `draw` draws.
   * `draw` lets the caller crop: the tracker must see exactly what the player sees.
   */
  detect: (draw: (context: CanvasRenderingContext2D) => void, width: number, height: number, time: number) => Promise<FoundFaces>;
  /** The people in one still photo, in its own pixels. Waits for a search under way, and looks everywhere before giving up. */
  detectStill: (photo: HTMLCanvasElement) => Promise<FacePoints[]>;
  /** Resolves with the number of requests to other sites that were blocked. */
  close: () => Promise<number>;
}

type Reply =
  | { type: "ready"; ms: number }
  | { type: "faces"; id: number; points: Float32Array; ms: number }
  | { type: "closed"; blocked: number }
  | { type: "error"; id?: number; during: string; message: string };

/** The smallest program that uses SIMD: phones that can't run it can't run the tracker. */
const SIMD_PROBE = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);

export const canTrackFaces = (): boolean => {
  try {
    return (
      typeof Worker === "function" &&
      typeof OffscreenCanvas === "function" &&
      typeof createImageBitmap === "function" &&
      typeof WebAssembly === "object" &&
      WebAssembly.validate(SIMD_PROBE) &&
      new OffscreenCanvas(1, 1).getContext("webgl2") !== null
    );
  } catch {
    return false;
  }
};

export const createFaceTracker = async ({ delegate, maxFaces, timeoutMs = 30_000 }: TrackerOptions): Promise<FaceTracker> => {
  if (!canTrackFaces()) throw new Error("This phone can't track faces");
  const started = performance.now();
  const worker = new Worker(`${FACE_FILES}/tracker-worker.js`, { type: "module" });
  const canvas = document.createElement("canvas");
  canvas.width = SEARCH_SIZE;
  canvas.height = SEARCH_SIZE;
  const context = canvas.getContext("2d");
  let waiting: { id: number; resolve: (reply: Extract<Reply, { type: "faces" }>) => void; reject: (error: Error) => void } | null = null;
  let onClosed: ((blocked: number) => void) | null = null;
  let nextId = 1;
  let misses = 0;
  let answered = false;
  let silent = false;

  const stop = (): void => {
    worker.terminate();
    // iPhones cap total canvas memory; a zero-sized canvas gives its share back at once.
    canvas.width = 0;
    waiting?.reject(new Error("The tracker was closed"));
    waiting = null;
  };

  try {
    if (!context) throw new Error("No canvas");
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("The tracker took too long to load")), timeoutMs);
      const fail = (message: string): void => {
        clearTimeout(timer);
        reject(new Error(message));
      };
      worker.onerror = (event) => fail(event.message || "The tracker didn't start");
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (data.type === "error") fail(data.message);
        if (data.type !== "ready") return;
        clearTimeout(timer);
        resolve();
      };
      worker.postMessage({ type: "load", delegate, maxFaces });
    });
  } catch (error) {
    stop();
    throw error;
  }

  worker.onerror = (event) => {
    waiting?.reject(new Error(event.message || "The tracker stopped"));
    waiting = null;
  };
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (data.type === "closed") onClosed?.(data.blocked);
    if ((data.type !== "faces" && data.type !== "error") || !waiting || data.id !== waiting.id) return;
    const { resolve, reject } = waiting;
    waiting = null;
    if (data.type === "faces") resolve(data);
    else reject(new Error(data.message));
  };

  const search = async (draw: (context: CanvasRenderingContext2D) => void, square: Square, time: number): Promise<FoundFaces> => {
    if (!context) throw new Error("No canvas");
    if (silent) throw new Error("The tracker went silent");
    const scale = SEARCH_SIZE / square.size;
    context.setTransform(scale, 0, 0, scale, -square.x * scale, -square.y * scale);
    draw(context);
    const id = nextId++;
    const reply = new Promise<Extract<Reply, { type: "faces" }>>((resolve, reject) => {
      waiting = { id, resolve, reject };
    });
    // Closing can turn this down before anyone is listening.
    reply.catch(() => undefined);
    const ask = async () => {
      const picture = await createImageBitmap(canvas);
      worker.postMessage({ type: "detect", id, picture, time }, [picture]);
      return reply;
    };
    const { points, ms } = await within(answered ? SEARCH_MS : FIRST_SEARCH_MS, ask()).catch((error) => {
      if (error instanceof TookTooLong) silent = true;
      throw error;
    });
    answered = true;
    return { faces: withoutRepeats(facesInPicture(points, square)), ms };
  };
  // One search at a time: a photo waits for the live picture's last one.
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const next = last.then(work);
    last = next.catch(() => undefined);
    return next;
  };
  const lookAt = async (photo: HTMLCanvasElement, square: Square): Promise<FacePoints[]> => {
    let best: FacePoints[] = [];
    // The tracker adds people and settles over a few looks: stop once the count holds.
    for (let look = 0; look < STILL_LOOKS; look += 1) {
      const { faces } = await search((x) => x.drawImage(photo, 0, 0), square, performance.now());
      const grew = faces.length > best.length;
      if (faces.length >= best.length) best = faces;
      if (look > 0 && !grew) break;
    }
    return best;
  };

  return {
    delegate,
    loadMs: performance.now() - started,
    detect: (draw, width, height, time) =>
      inTurn(async () => {
        const found = await search(draw, searchSquare(width, height, misses), time);
        misses = found.faces.length ? 0 : misses + 1;
        return found;
      }),
    detectStill: (photo) =>
      inTurn(async () => {
        for (const square of searchSquares(photo.width, photo.height)) {
          const faces = await lookAt(photo, square);
          if (faces.length) return faces;
        }
        return [];
      }),
    close: () =>
      new Promise((resolve) => {
        // Closing sends the library's last usage report, so wait for it to be blocked; never wait for ever.
        const done = (blocked: number): void => {
          clearTimeout(timer);
          stop();
          resolve(blocked);
        };
        const timer = setTimeout(() => done(0), 1500);
        onClosed = done;
        worker.postMessage({ type: "close" });
      }),
  };
};
