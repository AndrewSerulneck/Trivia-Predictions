import type { FaceArtist } from "@/lib/socialShare/contracts";
import { facesInCrop, type FacePoints } from "./faceGeometry";
import { createFacePainter } from "./facePainter";
import { createFaceTracker, type TrackerDelegate } from "./faceTracker";
import { MAX_FUNNY_FACES, STILL_MOMENT, type FunnyFilterId } from "./filters";
import { createLiveFaces, type LiveFaces, type LiveFacesInput } from "./liveFaces";
import { within } from "./patience";

/** Drawings not here by then didn't come. They may still arrive for the next time they are asked for. */
const DRAWINGS_MS = 8000;

/**
 * Everything the share sheet needs for funny filters: one tracker and one painter, for the live camera, the finished
 * photo and the animated Story. Loaded only when a funny filter is about to show (components/social-share/useFaceKit.ts).
 * Nothing it sees or finds is stored, logged or sent.
 */
export interface FaceKit {
  /** Fetches a filter's pictures. Rejects when they don't come: the rest still works, and it is safe to ask again. */
  prepare: (filter: FunnyFilterId) => Promise<void>;
  /** Follows faces in the camera. */
  live: (input: Omit<LiveFacesInput, "painter" | "tracker">) => LiveFaces;
  /** The people in a photo, in its own pixels. Keep the answer with the photo, and drop them together. */
  find: (photo: HTMLCanvasElement) => Promise<FacePoints[]>;
  /** Draws on those people, the same way every time. Throws when it can't: a picture without its filter never counts as finished. */
  stillArtist: (faces: readonly FacePoints[]) => FaceArtist;
  /** The phone took the drawing engine back. This kit is of no more use; another one may be. */
  isLost: () => boolean;
  /** Settles when that happens. */
  lost: Promise<void>;
  close: () => void;
}

/**
 * Rejects where the phone can't do it, or when something doesn't load. `first`: the filter about to show; its pictures are
 * fetched beside the tracker, not after it. `delegate` "CPU": the graphics chip has already failed to run the tracker.
 */
export const openFaceKit = async (first: FunnyFilterId | null = null, delegate: TrackerDelegate = "GPU"): Promise<FaceKit> => {
  const painting = createFacePainter().then(async (painter) => {
    // Its pictures can fail alone: they are asked for again when it is shown.
    if (first) await painter.prepare(first).catch(() => undefined);
    return painter;
  });
  // The phone's graphics chip is the faster way; where it isn't allowed, the plain one.
  const plain = () => createFaceTracker({ delegate: "CPU", maxFaces: MAX_FUNNY_FACES });
  const tracking = delegate === "CPU" ? plain() : createFaceTracker({ delegate, maxFaces: MAX_FUNNY_FACES }).catch(plain);
  const [painted, tracked] = await Promise.allSettled([painting, tracking]);
  if (painted.status === "rejected" || tracked.status === "rejected") {
    if (painted.status === "fulfilled") painted.value.dispose();
    if (tracked.status === "fulfilled") void tracked.value.close();
    throw painted.status === "rejected" ? painted.reason : new Error("No face tracker");
  }
  const [painter, tracker] = [painted.value, tracked.value];
  return {
    prepare: (filter) => within(DRAWINGS_MS, painter.prepare(filter)),
    live: (input) => createLiveFaces({ ...input, painter, tracker }),
    find: tracker.detectStill,
    stillArtist: (faces) => (context, { filter, source, crop, width, height, mirrored }) => {
      const photo = source as HTMLCanvasElement;
      const seen = facesInCrop(faces, photo, crop, { width, height });
      if (seen.length === 0) return false;
      painter.keepFrame(photo, 0);
      painter.showFrame(0);
      const drawn = painter.paintOnto(context, { filter, faces: seen, width, height, crop, time: STILL_MOMENT, mirrored });
      if (!drawn || painter.isLost()) throw new Error("The filter couldn't be drawn");
      return true;
    },
    isLost: painter.isLost,
    lost: painter.lost,
    close: () => {
      painter.dispose();
      void tracker.close();
    },
  };
};
