import type { FaceKit } from "@/lib/faceFilters/faceKit";
import type { FaceTrouble } from "@/lib/faceFilters/liveFaces";
import type { StoryRenderSpec } from "./contracts";
import type { LiveFaces } from "@/lib/faceFilters/liveFaces";
import type { ClipTake } from "./selfieClip";
import { paintStoryPicture, prepareStoryPainter, shownPart, VIDEO_HAS_FRAME, type StoryPainter } from "./storyCanvas";

/** What the camera shows: one look, or two while the player swipes from one to the next. */
export interface LiveView {
  left: StoryRenderSpec;
  /** Covers the right part of the picture. Null: `left` is all there is. */
  right: StoryRenderSpec | null;
  /** How much of the picture `right` covers, 0–1. */
  covered: number;
  /** A clip being made: it gets every picture too, full size and the right way round. */
  clip?: ClipTake | null;
}

/**
 * The selfie as it will be saved, drawn live over the camera. It uses the very painter that draws the saved picture
 * (`prepareStoryPainter`), so the two can't differ in anything but size, sharpness and mirroring: people expect to see
 * themselves as in a mirror, and the saved picture is the right way round. The words are never mirrored.
 */
export interface LivePictureInput {
  video: HTMLVideoElement;
  canvas: HTMLCanvasElement;
  /**
   * Asked at every camera frame. The specs are without celebration effects (those are added to the captured photo), all
   * one size, and the same object each time for the same look: a new object is prepared afresh. Null: draw nothing now.
   */
  view: () => LiveView | null;
  mirrored: boolean;
  /** Draws the specs' `faceArt`. Absent (still loading): the plain photo. */
  faceKit?: FaceKit | null;
  /** The funny filter can't keep up on this phone, or stopped working. */
  onFaceTrouble?: (trouble: FaceTrouble) => void;
  /**
   * True: the picture is on the canvas. False: the look asked for is taking too long and the canvas is standing still, so
   * the plain camera should show. Said only when it changes.
   */
  onShown?: (shown: boolean) => void;
}

/** Drawing width: sharp on a phone, and well under half the pixels of the saved picture. */
export const LIVE_PICTURE_WIDTH = 720;

/** After a font or the logo didn't load. */
const RETRY_MS = 2000;

/** How long the last look may stand still on screen while the next one loads. A normal swipe takes far less. */
const SLOW_LOOK_MS = 500;

/** Looks kept ready: the one on screen and its two neighbors. iPhones cap total canvas memory. */
const LOOKS_KEPT = 3;

/** Two looks at once are too much for this phone when the pictures of a swipe come this far apart, this many in a row. */
const SLOW_SWIPE_MS = 90;
const SLOW_SWIPE_PICTURES = 4;

interface Look {
  painter: StoryPainter | null;
  /** The frame, words and logo don't change between camera frames, so they are drawn once. */
  still: HTMLCanvasElement | null;
  preparing: boolean;
  retryAt: number;
}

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
export const startLivePicture = ({ video, canvas, view, mirrored, faceKit, onFaceTrouble, onShown }: LivePictureInput): (() => void) => {
  const looks = new Map<StoryRenderSpec, Look>();
  let stopped = false;
  let shown: boolean | null = null;
  let waitingSince: number | null = null;
  let faces: LiveFaces | null = null;
  // The look whose photo the faces are searched in; two funny looks in one swipe share the search.
  let searched: StoryRenderSpec | null = null;
  let lastSwipePicture = 0;
  let slowPictures = 0;
  let canSwipe = true;
  let filming: { take: ClipTake; look: Look } | null = null;
  let filterDrawn = false;

  const show = (now: boolean): void => {
    if (shown === now) return;
    shown = now;
    onShown?.(now);
  };
  const forget = (look: Look): void => {
    // iPhones cap total canvas memory; a zero-sized canvas gives its share back at once.
    if (look.still) look.still.width = 0;
  };
  const drop = (spec: StoryRenderSpec, look: Look): void => {
    looks.delete(spec);
    forget(look);
  };

  const cropOf = (spec: StoryRenderSpec) => shownPart(video.videoWidth, video.videoHeight, spec);
  const drawFaces: LiveFaces["artist"] = (context, input) => {
    filterDrawn = faces !== null && searched !== null && faces.artist(context, { ...input, crop: cropOf(searched), pixels: filming?.take.spec.width });
    return filterDrawn;
  };
  /** Follows faces only while a look on screen needs them. */
  const followFaces = ({ left, right }: LiveView): void => {
    searched = faceKit ? ([left, right].find((spec) => spec?.faceArt) ?? null) : null;
    if (!searched) {
      faces?.stop();
      faces = null;
    } else if (!faces && faceKit) {
      const first = searched;
      faces = faceKit.live({
        video,
        crop: () => cropOf(searched ?? first),
        height: first.height,
        isBusy: () => filming !== null,
        onFresh: () => paint(),
        onTrouble: (trouble) => onFaceTrouble?.(trouble),
      });
    }
  };

  /** `width`: of the canvas the look is drawn on. */
  const prepare = async (spec: StoryRenderSpec, look: Look, width: number, asMirror: boolean, wanted: () => boolean): Promise<void> => {
    look.preparing = true;
    const painter = await prepareStoryPainter({ source: video, spec, faceArtist: drawFaces, exportMirrored: asMirror });
    if (stopped || !wanted()) return;
    const scale = width / spec.width;
    const still = document.createElement("canvas");
    still.width = width;
    still.height = Math.round(spec.height * scale);
    const context = still.getContext("2d");
    if (!context) return;
    context.scale(scale, scale);
    paintStoryPicture(context, { ...painter, paintBase: () => undefined }, null);
    Object.assign(look, { painter, still });
  };
  /** The look, if it can be drawn now; otherwise it is being prepared. */
  const ready = (spec: StoryRenderSpec | null): Look | null => {
    if (!spec) return null;
    const look = looks.get(spec) ?? { painter: null, still: null, preparing: false, retryAt: 0 };
    // Back in at the end: the first ones are the longest unused.
    looks.delete(spec);
    looks.set(spec, look);
    if (look.painter) return look;
    // Rejected = a font or the logo didn't load: try again a little later.
    if (!look.preparing && performance.now() >= look.retryAt) {
      void prepare(spec, look, LIVE_PICTURE_WIDTH, mirrored, () => looks.get(spec) === look).catch(() => {
        look.preparing = false;
        look.retryAt = performance.now() + RETRY_MS;
      });
    }
    return null;
  };

  const draw = (context: CanvasRenderingContext2D, { painter, still }: Look): void => {
    if (!painter || !still) return;
    const scale = LIVE_PICTURE_WIDTH / painter.width;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    painter.paintBase(context);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(still, 0, 0);
  };

  /** The picture once more for the clip: the saved picture isn't a mirror, and is sharper than the one on screen. */
  const film = (take: ClipTake | null): void => {
    if (filming?.take !== take) {
      if (filming) forget(filming.look);
      filming = take && { take, look: { painter: null, still: null, preparing: false, retryAt: 0 } };
    }
    if (!filming || !take) return;
    // No tracker: a clip without its filter is never made.
    if (take.spec.faceArt && !faceKit) return take.onLost();
    const { look } = filming;
    const { painter, still } = look;
    if (painter && still) {
      // It would open on the bare face.
      if (take.spec.faceArt && !faces?.hasLooked()) return;
      take.onPicture((context) => {
        filterDrawn = false;
        painter.paintBase(context);
        context.drawImage(still, 0, 0);
        return filterDrawn;
      });
    } else if (!look.preparing) void prepare(take.spec, look, take.spec.width, false, () => filming?.look === look).catch(take.onLost);
  };

  const paint = (): void => {
    if (stopped || !hasFrame(video)) return;
    const asked = view();
    if (!asked) return;
    const { left, right, covered } = asked;
    const [one, other] = [ready(left), ready(right)];
    const [main, spare] = right && covered >= 0.5 ? [other, one] : [one, other];
    for (const [spec, look] of looks) {
      if (looks.size <= LOOKS_KEPT) break;
      if (spec !== left && spec !== right) drop(spec, look);
    }
    const look = main ?? (right ? spare : null);
    const now = performance.now();
    if (!look?.still) {
      waitingSince ??= now;
      if (now - waitingSince >= SLOW_LOOK_MS) show(false);
      return;
    }
    waitingSince = null;
    const context = canvas.getContext("2d");
    if (!context) return;
    if (canvas.width !== look.still.width || canvas.height !== look.still.height) {
      canvas.width = look.still.width;
      canvas.height = look.still.height;
    }
    if (one && other && canSwipe) {
      slowPictures = lastSwipePicture && now - lastSwipePicture > SLOW_SWIPE_MS ? slowPictures + 1 : 0;
      if (slowPictures >= SLOW_SWIPE_PICTURES) canSwipe = false;
      lastSwipePicture = now;
      draw(context, one);
      context.save();
      context.beginPath();
      const from = Math.round(canvas.width * (1 - covered));
      context.rect(from, 0, canvas.width - from, canvas.height);
      context.clip();
      draw(context, other);
      context.restore();
    } else {
      if (!right) lastSwipePicture = 0;
      draw(context, look);
    }
    show(true);
    film(asked.clip ?? null);
  };

  // With a funny filter, following the faces decides when there is something new to draw.
  const stopWatching = watchFrames(video, (camera) => {
    if (stopped || !hasFrame(video)) return;
    const now = view();
    if (!now) return;
    followFaces(now);
    if (faces && looks.get(now.left)?.painter) faces.onFrame(camera);
    else paint();
  });
  return () => {
    stopped = true;
    stopWatching();
    faces?.stop();
    for (const [spec, look] of looks) drop(spec, look);
    // Without the faces found here the clip would go on without its filter. A usual look goes on with the next live picture.
    if (filming?.take.spec.faceArt) filming.take.onLost();
    if (filming) forget(filming.look);
  };
};
