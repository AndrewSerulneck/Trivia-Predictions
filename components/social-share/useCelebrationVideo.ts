"use client";

import { useEffect, useState } from "react";
import {
  canMakeCelebrationVideo,
  encodeCelebrationVideo,
  type CelebrationVideoInput,
} from "@/lib/socialShare/celebrationVideo";

/** The animated Story for one `input` (an object made per choice: a new choice is a new object). */
type StoryVideo =
  | { input: CelebrationVideoInput; status: "making"; progress: number }
  | { input: CelebrationVideoInput; status: "ready"; blob: Blob; url: string }
  | { input: CelebrationVideoInput; status: "failed" };

/** Can this browser make the animated Story? One cheap check per open; nothing is downloaded. No → Animated never shows. */
export const useCanMakeVideo = (isOpen: boolean): boolean => {
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    if (!isOpen) return;
    let canceled = false;
    void canMakeCelebrationVideo().then((result) => {
      if (!canceled) setSupported(result);
    });
    return () => {
      canceled = true;
    };
  }, [isOpen]);
  return supported;
};

/**
 * Animated: makes the video on the phone for the current choice (docs/share-win-celebration-plan.md Phase 2). A new
 * choice (design, filter, effect, selfie, size, Still, closing) cancels the one being made.
 */
export const useCelebrationVideo = (input: CelebrationVideoInput | null) => {
  const [video, setVideo] = useState<StoryVideo | null>(null);

  useEffect(() => {
    if (!input) return;
    const controller = new AbortController();
    void encodeCelebrationVideo(input, {
      signal: controller.signal,
      onProgress: (progress) => {
        if (!controller.signal.aborted) setVideo({ input, status: "making", progress });
      },
    }).then((blob) => {
      if (controller.signal.aborted) return;
      setVideo({ input, status: "ready", blob, url: URL.createObjectURL(blob) });
    }, () => {
      if (!controller.signal.aborted) setVideo({ input, status: "failed" });
    });
    return () => controller.abort();
  }, [input]);

  // Each video's object URL is released when it is replaced or the sheet closes.
  const readyUrl = video?.status === "ready" ? video.url : null;
  useEffect(() => () => {
    if (readyUrl) URL.revokeObjectURL(readyUrl);
  }, [readyUrl]);

  const current = input !== null && video?.input === input ? video : null;
  return {
    ready: current?.status === "ready" ? { blob: current.blob, url: current.url } : null,
    failed: current?.status === "failed",
    progress: current?.status === "making" ? current.progress : 0,
  };
};
