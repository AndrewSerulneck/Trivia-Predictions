import type { FaceArtist, PhotoCrop } from "@/lib/socialShare/contracts";
import { createFaceFollower } from "./faceGeometry";
import { PICTURE_WIDTH, type FacePainter } from "./facePainter";
import type { FaceTracker } from "./faceTracker";

/**
 * Follows faces in the live camera. In step: the frame on screen is the frame that was searched, so a filter never trails
 * behind the head. When a search takes too long for that, every frame is drawn at once and the face's place is guessed a
 * little ahead. Drawing itself never waits for a search.
 */
export interface LiveFaces {
  /** A new camera frame. `shown`: how many the camera has shown so far, where the browser says. */
  onFrame: (shown?: number) => void;
  /** The first search is over: from now on the filter is on everybody there is. */
  hasLooked: () => boolean;
  artist: FaceArtist;
  stop: () => void;
}

/** "slow": this phone can't keep up. The others: that part stopped working; opening it again may help. */
export type FaceTrouble = "slow" | "tracker" | "painter";

export interface LiveFacesInput {
  video: HTMLVideoElement;
  painter: FacePainter;
  tracker: FaceTracker;
  /** The part of the camera picture on show. */
  crop: () => PhotoCrop;
  /** The height of the picture drawn, at PICTURE_WIDTH wide. */
  height: number;
  /** There is something new to draw. */
  onFresh: () => void;
  /** The phone is making a clip as well: being slow now says nothing about the filter alone. */
  isBusy?: () => boolean;
  /** Said once, and then it stops. */
  onTrouble: (trouble: FaceTrouble) => void;
}

/** From frame to faces, ms: slower than the first and it stops keeping step; faster than the second and it starts again. */
const TOO_SLOW_FOR_STEP_MS = 56;
const FAST_ENOUGH_FOR_STEP_MS = 36;
/** The first searches are slow on every phone and say nothing about the next ones. */
const WARM_UP_SEARCHES = 2;

/** Under this many pictures a second (or searches, while guessing ahead) for BAD_SECONDS in a row is too slow to be fun. */
const LEAST_DRAWN = 12;
const LEAST_SEARCHED = 5;
const BAD_SECONDS = 3;

/** One second of work. `camera`: the frames the camera gave; a dim room can make those few, which is not the phone's fault. */
export interface LiveSecond {
  drawn: number;
  searched: number;
  camera: number;
}

export const isTooSlow = ({ drawn, searched, camera }: LiveSecond): boolean =>
  (drawn < LEAST_DRAWN && camera > drawn * 1.25) || (searched < LEAST_SEARCHED && camera >= LEAST_SEARCHED * 2);

/** Calls `onSlow` once, after BAD_SECONDS slow seconds in a row. */
export const createPace = (onSlow: () => void) => {
  let since = 0;
  let bad = 0;
  let firstShown = 0;
  let second: LiveSecond = { drawn: 0, searched: 0, camera: 0 };
  const start = (now: number, shown: number): void => {
    since = now;
    firstShown = shown;
    second = { drawn: 0, searched: 0, camera: 0 };
  };
  return {
    drawn: () => void (second.drawn += 1),
    searched: () => void (second.searched += 1),
    /** `now` in ms. */
    frame: (now: number, shown?: number): void => {
      second.camera += 1;
      const seen = shown ?? firstShown + second.camera;
      const took = now - since;
      if (since && took < 1000) return;
      // The first frame, or the page was away: nothing to judge.
      if (since && took < 2500) {
        const each = (count: number): number => (count * 1000) / took;
        bad = isTooSlow({ drawn: each(second.drawn), searched: each(second.searched), camera: each(Math.max(second.camera, seen - firstShown)) }) ? bad + 1 : 0;
        if (bad === BAD_SECONDS) onSlow();
      }
      start(now, seen);
    },
  };
};

export const createLiveFaces = ({ video, painter, tracker, crop, height, onFresh, isBusy, onTrouble }: LiveFacesInput): LiveFaces => {
  const follower = createFaceFollower();
  let stopped = false;
  let searching = false;
  let missed = false;
  let found = false;
  let guessing = false;
  let trip = 0;
  let searches = 0;
  let shown: 0 | 1 | null = null;
  const trouble = (why: FaceTrouble): void => {
    if (stopped) return;
    stopped = true;
    onTrouble(why);
  };
  const pace = createPace(() => trouble("slow"));

  const show = (slot: 0 | 1): void => {
    shown = slot;
    painter.showFrame(slot);
    pace.drawn();
    onFresh();
  };
  const search = (): void => {
    if (stopped) return;
    if (searching) {
      missed = true;
      return;
    }
    searching = true;
    missed = false;
    const time = performance.now();
    const next = shown === 0 ? 1 : 0;
    const inStep = !guessing;
    if (inStep) painter.keepFrame(video, next);
    const part = crop();
    const [w, h] = [video.videoWidth, video.videoHeight];
    tracker
      .detect((x) => x.drawImage(video, part.x * w, part.y * h, part.width * w, part.height * h, 0, 0, PICTURE_WIDTH, height), PICTURE_WIDTH, height, time)
      .then(({ faces }) => {
        if (stopped) return;
        follower.update(faces, time);
        found = true;
        pace.searched();
        const took = performance.now() - time;
        searches += 1;
        if (searches > WARM_UP_SEARCHES) trip = trip ? trip * 0.9 + took * 0.1 : took;
        // Only change over well past the line, never back and forth.
        if (trip > TOO_SLOW_FOR_STEP_MS) guessing = true;
        else if (trip < FAST_ENOUGH_FOR_STEP_MS) guessing = false;
        searching = false;
        if (inStep) show(next);
        if (missed) search();
      })
      .catch(() => trouble("tracker"));
  };

  return {
    onFrame: (camera) => {
      if (stopped) return;
      if (painter.isLost()) return trouble("painter");
      // Starting up is slow for everybody, so the first find starts the clock.
      if (found && !isBusy?.()) pace.frame(performance.now(), camera);
      if (guessing) {
        const slot = shown === 0 ? 1 : 0;
        painter.keepFrame(video, slot);
        show(slot);
      }
      search();
      if (!found) onFresh();
    },
    hasLooked: () => found,
    artist: (context, { filter, crop: part, width, height: pictureHeight, mirrored, pixels }) => {
      if (shown === null) return false;
      const now = performance.now();
      const faces = follower.at(guessing ? now : 0).map(({ points }) => points);
      return painter.paintOnto(context, { filter, faces, width, height: pictureHeight, crop: part, time: now / 1000, mirrored, pixels });
    },
    stop: () => {
      stopped = true;
      follower.reset();
    },
  };
};
