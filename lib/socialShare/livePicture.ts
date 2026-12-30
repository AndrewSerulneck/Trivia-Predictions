import type { FaceKit } from "@/lib/faceFilters/faceKit";
import type { FaceTrouble } from "@/lib/faceFilters/liveFaces";
import type { StoryRenderSpec } from "./contracts";
import { paintStoryPicture, prepareStoryPainter, shownPart, VIDEO_HAS_FRAME, type StoryPainter } from "./storyCanvas";

/**
 * The selfie as it will be saved, drawn live over the camera. It uses the very painter that draws the saved picture
 * (`prepareStoryPainter`), so the two can't differ in anything but size, sharpness and mirroring: people expect to see
 * themselves as in a mirror, and the saved picture is the right way round. The words are never mirrored.
 */
export interface LivePictureInput {
  video: HTMLVideoElement;
  canvas: HTMLCanvasElement;
  /** The picture without celebration effects; they are added to the captured photo. */
  spec: StoryRenderSpec;
  mirrored: boolean;
  /** Draws the spec's `faceArt`. Absent (still loading): the plain photo. */
  faceKit?: FaceKit | null;
  /** The funny filter can't keep up on this phone, or stopped working. */
  onFaceTrouble?: (trouble: FaceTrouble) => void;
  /** Called once, when the first frame is on the canvas: until then the plain camera shows. */
  onFirstFrame?: () => void;
}

/** Drawing width: sharp on a phone, and well under half the pixels of the saved picture. */
export const LIVE_PICTURE_WIDTH = 720;

/** After a font or the logo didn't load. */
const RETRY_MS = 2000;

const hasFrame = (video: HTMLVideoElement): boolean => video.readyState >= VIDEO_HAS_FRAME && video.videoWidth > 0 && video.videoHeight > 0;

/**
 * Calls `onFrame` for each new camera frame (where the browser can't say, for each screen refresh with a new one).
 * `shown`: how many frames the camera has given, those we missed included.
 */
const watchFrames = (video: HTMLVideoElement, onFrame: (shown?: number) => void): (() => void) => {
  let stopped = false;
  let handle = 0;
  let lastTime = -1;
  const byFrame = typeof video.requestVideoFrameCallback === "function";
  const next = (): void => {
    if (stopped) return;
    handle = byFrame ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
  };
  const tick = (_now: number, frame?: VideoFrameCallbackMetadata): void => {
    if (stopped) return;
    if (byFrame || video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      onFrame(frame?.presentedFrames);
    }
    next();
  };
  next();
  return () => {
    stopped = true;
    if (byFrame) video.cancelVideoFrameCallback(handle);
    else cancelAnimationFrame(handle);
  };
};

/** Draws until the returned function is called. If the picture can't be drawn, the plain camera stays on screen. */
export const startLivePicture = ({ video, canvas, spec, mirrored, faceKit, onFaceTrouble, onFirstFrame }: LivePictureInput): (() => void) => {
  const scale = LIVE_PICTURE_WIDTH / spec.width;
  const width = LIVE_PICTURE_WIDTH;
  const height = Math.round(spec.height * scale);
  let stopped = false;
  let preparing = false;
  let retryAt = 0;
  let painter: StoryPainter | null = null;
  // The frame, words and logo don't change between camera frames, so they are drawn once.
  let still: HTMLCanvasElement | null = null;
  const faces = spec.faceArt && faceKit
    ? faceKit.live({
        video,
        crop: () => shownPart(video.videoWidth, video.videoHeight, spec),
        height: spec.height,
        onFresh: () => paint(),
        onTrouble: (trouble) => onFaceTrouble?.(trouble),
      })
    : null;

  const prepare = async (): Promise<void> => {
    preparing = true;
    const ready = await prepareStoryPainter({ source: video, spec, faceArtist: faces?.artist, exportMirrored: mirrored });
    if (stopped) return;
    const layer = document.createElement("canvas");
    layer.width = width;
    layer.height = height;
    const context = layer.getContext("2d");
    if (!context) return;
    context.scale(scale, scale);
    paintStoryPicture(context, { ...ready, paintBase: () => undefined }, null);
    canvas.width = width;
    canvas.height = height;
    still = layer;
    painter = ready;
  };

  const paint = (): void => {
    if (stopped || !hasFrame(video)) return;
    if (!painter || !still) {
      // Rejected = a font or the logo didn't load: leave the plain camera up and try again a little later.
      if (!preparing && performance.now() >= retryAt) {
        void prepare().catch(() => {
          preparing = false;
          retryAt = performance.now() + RETRY_MS;
        });
      }
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) return;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    painter.paintBase(context);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(still, 0, 0);
    onFirstFrame?.();
    onFirstFrame = undefined;
  };

  // With a funny filter, following the faces decides when there is something new to draw.
  const stopWatching = watchFrames(video, (shown) => (faces && painter && hasFrame(video) ? faces.onFrame(shown) : paint()));
  return () => {
    stopped = true;
    stopWatching();
    faces?.stop();
    painter = null;
    // iPhones cap total canvas memory; a zero-sized canvas gives its share back at once.
    if (still) still.width = 0;
    still = null;
  };
};
