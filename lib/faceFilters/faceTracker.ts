import { facesInPicture, searchSquare, withoutRepeats, type FacePoints } from "./faceGeometry";

/** Our own copy of the tracker. Cached for a year, so a change is a new folder. */
export const FACE_FILES = "/face/v1";

/** Side of the picture handed to the tracker, in pixels. Bigger costs time and finds nothing more in a selfie. */
const SEARCH_SIZE = 512;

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
   * Finds faces in `source`, drawn by `draw` into a picture of `width` × `height`. One search at a time.
   * `draw` lets the caller crop: the tracker must see exactly what the player sees.
   */
  detect: (draw: (context: CanvasRenderingContext2D) => void, width: number, height: number, time: number) => Promise<FoundFaces>;
  setMaxFaces: (maxFaces: number) => void;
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

  return {
    delegate,
    loadMs: performance.now() - started,
    detect: async (draw, width, height, time) => {
      if (waiting) throw new Error("Still searching the last picture");
      if (!context) throw new Error("No canvas");
      const square = searchSquare(width, height, misses);
      const scale = SEARCH_SIZE / square.size;
      context.setTransform(scale, 0, 0, scale, -square.x * scale, -square.y * scale);
      draw(context);
      const id = nextId++;
      const reply = new Promise<Extract<Reply, { type: "faces" }>>((resolve, reject) => {
        waiting = { id, resolve, reject };
      });
      // Closing can turn this down before anyone is listening.
      reply.catch(() => undefined);
      const picture = await createImageBitmap(canvas);
      worker.postMessage({ type: "detect", id, picture, time }, [picture]);
      const { points, ms } = await reply;
      const faces = withoutRepeats(facesInPicture(points, square));
      misses = faces.length ? 0 : misses + 1;
      return { faces, ms };
    },
    setMaxFaces: (count) => worker.postMessage({ type: "faces", maxFaces: count }),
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
