import { REEL_FPS, REEL_VIDEO_BITRATE } from "@/lib/promo/promoReel";
import { within } from "@/lib/faceFilters/patience";
import type { StoryRenderSpec } from "./contracts";

/**
 * A moving clip of the player with the filter on (docs/funny-selfie-filters-plan.md V1): silent, about 4 seconds, an H.264
 * MP4 the size of a Story. It is made from the live camera picture while that is on screen (livePicture.ts), on the phone:
 * nothing is uploaded, and nothing about the face is kept. It ends on its last picture, held still, so the words can be read.
 */

/** How long it moves, then stands still. */
export const CLIP_SECONDS = 3.5;
export const CLIP_HOLD_S = 1;
/** Stopped by hand before this, there is nothing worth keeping. */
export const CLIP_LEAST_S = 1;
const CLIP_TYPE = "video/mp4";

/** The first picture must be here by then. */
const START_MS = 8000;
/** An encoder that died may never say so. Finishing takes a second or two; after this it won't come. */
const FINISH_MS = 10_000;
/** A camera that gives 60 pictures a second is not followed that fast. */
const CLOSEST_MS = 20;

/** Draws the current picture on the clip's canvas. True: the funny filter is on somebody. */
export type PaintClipPicture = (context: CanvasRenderingContext2D) => boolean;

/** The live picture's side of a clip being made. */
export interface ClipTake {
  /** The look being filmed. It never changes on the way. */
  spec: StoryRenderSpec;
  /** There is a new picture. `paint` isn't called when the clip has no use for it. */
  onPicture: (paint: PaintClipPicture) => void;
  /** The pictures no longer show what they should: the clip is given up. */
  onLost: () => void;
}

export interface FinishedClip {
  blob: Blob;
  /** The funny filter was on somebody at some moment. */
  faceSeen: boolean;
  /** How smooth it is. */
  picturesPerSecond: number;
}

export interface ClipRecording {
  take: ClipTake;
  /** Rejects with an AbortError when the player ended it, and with another error when it couldn't be made. */
  finished: Promise<FinishedClip>;
  /** Ends it early and keeps what there is, if that is long enough. */
  stop: () => void;
  cancel: () => void;
}

const canceled = (): DOMException => new DOMException("Clip canceled.", "AbortError");

/** The video library comes when the player asks for a clip, so the first one starts at once. */
export const loadClipMaker = () => import("mediabunny");

export const recordSelfieClip = (spec: StoryRenderSpec, onStarted?: () => void): ClipRecording => {
  const { width, height } = spec;
  const canvas = document.createElement("canvas");
  const start = async () => {
    const mb = await loadClipMaker();
    if (!(await mb.canEncodeVideo("avc", { width, height, bitrate: REEL_VIDEO_BITRATE }))) throw new Error("This browser can't make video.");
    Object.assign(canvas, { width, height });
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    const target = new mb.BufferTarget();
    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const video = new mb.CanvasSource(canvas, { codec: "avc", bitrate: REEL_VIDEO_BITRATE, keyFrameInterval: 2 });
    // No fixed rate: each picture keeps its own time, as in a phone's own videos.
    output.addVideoTrack(video);
    await output.start();
    return { context, target, output, video };
  };

  let tools: Awaited<ReturnType<typeof start>> | null = null;
  let over = false;
  let startedAt: number | null = null;
  let last = 0;
  let pictures = 0;
  let faceSeen = false;
  let adding: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  let sayDone = (): void => undefined;
  let sayFailed = (_reason: unknown): void => undefined;
  const done = new Promise<void>((resolve) => (sayDone = resolve));
  const failed = new Promise<never>((_resolve, reject) => (sayFailed = reject));
  // It may be over before anybody listens.
  failed.catch(() => undefined);
  const fail = (reason: unknown): void => {
    if (over) return;
    over = true;
    sayFailed(reason);
  };
  /** Keeps it if there is enough; otherwise it ends for `reason`. */
  const end = (reason: unknown): void => {
    if (over) return;
    if (last < CLIP_LEAST_S) return fail(reason);
    over = true;
    sayDone();
  };
  // A phone stops the camera while another app is in front.
  const onHidden = (): void => {
    if (document.visibilityState === "hidden") fail(canceled());
  };

  const onPicture = (paint: PaintClipPicture): void => {
    // While the encoder is busy a picture is left out, so the camera on screen never waits for it.
    if (!tools || over || adding) return;
    const now = performance.now();
    const at = startedAt === null ? 0 : (now - startedAt) / 1000;
    if (startedAt !== null && (at - last) * 1000 < CLOSEST_MS) return;
    try {
      faceSeen = paint(tools.context) || faceSeen;
      adding = tools.video.add(at, 1 / REEL_FPS).then(() => {
        adding = null;
      });
      adding.catch(fail);
    } catch (error) {
      return fail(error);
    }
    last = at;
    pictures += 1;
    if (startedAt !== null) return;
    startedAt = now;
    clearTimeout(timer);
    timer = setTimeout(() => end(new Error("The camera stopped")), CLIP_SECONDS * 1000);
    onStarted?.();
  };

  const make = async (): Promise<FinishedClip> => {
    const starting = start();
    try {
      tools = await Promise.race([starting, failed]);
      await Promise.race([done, failed]);
      const { output, target, video } = tools;
      const finish = async (): Promise<void> => {
        await adding;
        for (let held = 1; held <= CLIP_HOLD_S * REEL_FPS; held += 1) await video.add(last + held / REEL_FPS, 1 / REEL_FPS);
        await output.finalize();
      };
      await within(FINISH_MS, finish());
      if (!target.buffer) throw new Error("The clip came out empty.");
      return { blob: new Blob([target.buffer], { type: CLIP_TYPE }), faceSeen, picturesPerSecond: (pictures - 1) / last };
    } catch (error) {
      over = true;
      void starting.then(({ output }) => output.cancel()).catch(() => undefined);
      throw error;
    } finally {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onHidden);
      // iPhones cap total canvas memory; a zero-sized canvas gives its share back at once.
      canvas.width = 0;
    }
  };

  timer = setTimeout(() => fail(new Error("No picture")), START_MS);
  document.addEventListener("visibilitychange", onHidden);
  return {
    take: { spec, onPicture, onLost: () => fail(new Error("The filter was lost")) },
    finished: make(),
    stop: () => end(canceled()),
    cancel: () => fail(canceled()),
  };
};
