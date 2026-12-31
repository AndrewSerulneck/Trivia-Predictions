"use client";

import { useEffect, useState } from "react";
import type { FacePoints } from "@/lib/faceFilters/faceGeometry";
import type { FaceKit } from "@/lib/faceFilters/faceKit";
import type { FaceArtist, StoryRenderSpec } from "@/lib/socialShare/contracts";
import { webStoryPlatform } from "@/lib/socialShare/platform/webStoryPlatform";

/** One look for the people in a photo. `done`: they are known, whatever becomes of the kit that found them. */
export interface FaceSearch {
  by: FaceKit;
  faces: Promise<FacePoints[]>;
  done: boolean;
}

/** The photo under the filter: a still copy of the camera's frame, or a photo chosen on the phone. */
export interface SelfieSource {
  kind: "selfie" | "photo";
  canvas: HTMLCanvasElement;
  /** Where the faces are, once a funny filter has asked. Kept only here, so they go when the photo goes. */
  search?: FaceSearch;
}

/** How the photo is drawn: one object per choice. */
export interface SelfieDrawing {
  spec: StoryRenderSpec;
  faceArtist: FaceArtist | null;
}

interface DrawnSelfie {
  source: SelfieSource;
  drawing: SelfieDrawing;
  blob: Blob;
  url: string;
}

/**
 * The finished selfie, redrawn from the same photo whenever the filter, size or effects (`drawing`) change. The old
 * picture stays on screen until the new one lands, but only one drawn from the current `drawing` is `ready` to share. Null: not known yet (a funny filter is
 * looking for faces).
 */
export const useSelfiePicture = (source: SelfieSource | null, drawing: SelfieDrawing | null) => {
  const [drawn, setDrawn] = useState<DrawnSelfie | null>(null);
  const [failure, setFailure] = useState<{ source: SelfieSource; drawing: SelfieDrawing } | null>(null);

  useEffect(() => {
    if (!source || !drawing) return;
    let canceled = false;
    webStoryPlatform.captureFrame({ source: source.canvas, ...drawing }).then(
      (blob) => {
        if (canceled) return;
        setDrawn({ source, drawing, blob, url: URL.createObjectURL(blob) });
      },
      () => {
        if (!canceled) setFailure({ source, drawing });
      }
    );
    return () => {
      canceled = true;
    };
  }, [drawing, source]);

  // Each picture's address is released when the next one replaces it, and when the sheet closes.
  const url = drawn?.url ?? null;
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const picture = source !== null && drawn?.source === source ? drawn : null;
  return {
    picture,
    ready: picture !== null && picture.drawing === drawing,
    failed: source !== null && failure?.source === source && failure.drawing === drawing,
  };
};
