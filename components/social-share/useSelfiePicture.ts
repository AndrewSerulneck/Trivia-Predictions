"use client";

import { useEffect, useState } from "react";
import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import { webStoryPlatform } from "@/lib/socialShare/platform/webStoryPlatform";

/** The photo under the filter: a still copy of the camera's frame, or a photo chosen on the phone. */
export interface SelfieSource {
  kind: "selfie" | "photo";
  canvas: HTMLCanvasElement;
}

interface DrawnSelfie {
  source: SelfieSource;
  spec: StoryRenderSpec;
  blob: Blob;
  url: string;
}

/**
 * The finished selfie, redrawn from the same photo whenever the filter, size or effects (`spec`) change. The old
 * picture stays on screen until the new one lands, but only one drawn from the current `spec` is `ready` to share.
 */
export const useSelfiePicture = (source: SelfieSource | null, spec: StoryRenderSpec) => {
  const [drawn, setDrawn] = useState<DrawnSelfie | null>(null);
  const [failure, setFailure] = useState<{ source: SelfieSource; spec: StoryRenderSpec } | null>(null);

  useEffect(() => {
    if (!source) return;
    let canceled = false;
    webStoryPlatform.captureFrame({ source: source.canvas, spec }).then(
      (blob) => {
        if (canceled) return;
        setDrawn({ source, spec, blob, url: URL.createObjectURL(blob) });
      },
      () => {
        if (!canceled) setFailure({ source, spec });
      }
    );
    return () => {
      canceled = true;
    };
  }, [source, spec]);

  // Each picture's address is released when the next one replaces it, and when the sheet closes.
  const url = drawn?.url ?? null;
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const picture = source !== null && drawn?.source === source ? drawn : null;
  return {
    picture,
    ready: picture !== null && picture.spec === spec,
    failed: source !== null && failure?.source === source && failure.spec === spec,
  };
};
