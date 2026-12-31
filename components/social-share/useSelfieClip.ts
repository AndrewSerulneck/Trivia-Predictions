"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SelfieLookId } from "@/lib/socialShare/selfieFilters";
import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import { recordSelfieClip, type ClipRecording, type ClipTake } from "@/lib/socialShare/selfieClip";

/** What the player asked to film. */
interface ClipShot {
  look: SelfieLookId;
  spec: StoryRenderSpec;
}

/** A finished clip, for the review. `faceSeen`: a funny filter was on somebody. */
interface MadeClip extends ClipShot {
  blob: Blob;
  url: string;
  faceSeen: boolean;
}

/**
 * A moving clip of the live picture (docs/funny-selfie-filters-plan.md V1). `phase` is "starting" from the tap to the first
 * picture. The live picture asks for `take` at every camera frame. `onFailed`: it couldn't be made; not said when the player
 * ended it.
 */
export const useSelfieClip = (onFailed: () => void) => {
  const [phase, setPhase] = useState<"starting" | "filming" | null>(null);
  const [made, setMade] = useState<MadeClip | null>(null);
  // One per tap; whatever an earlier one still has to say no longer counts.
  const currentRef = useRef<{ recording: ClipRecording | null } | null>(null);
  const onFailedRef = useRef(onFailed);
  useEffect(() => {
    onFailedRef.current = onFailed;
  });

  const cancel = useCallback(() => {
    currentRef.current?.recording?.cancel();
    currentRef.current = null;
    setPhase(null);
  }, []);
  useEffect(() => cancel, [cancel]);

  /** `drawings`: rejects when the filter's drawings didn't come; the sheet then says so itself. */
  const start = useCallback((shot: ClipShot, drawings: Promise<void>) => {
    if (currentRef.current) return;
    const mine: { recording: ClipRecording | null } = { recording: null };
    currentRef.current = mine;
    setPhase("starting");
    const film = async (): Promise<void> => {
      const ready = await drawings.then(() => true, () => false);
      if (currentRef.current !== mine) return;
      if (!ready) return cancel();
      mine.recording = recordSelfieClip(shot.spec, () => {
        if (currentRef.current === mine) setPhase("filming");
      });
      try {
        const { blob, faceSeen } = await mine.recording.finished;
        if (currentRef.current !== mine) return;
        setMade({ ...shot, blob, faceSeen, url: URL.createObjectURL(blob) });
      } catch (error) {
        if (currentRef.current !== mine) return;
        if (!(error instanceof DOMException && error.name === "AbortError")) onFailedRef.current();
      }
      currentRef.current = null;
      setPhase(null);
    };
    void film();
  }, [cancel]);

  /** Ends it early: a second or more is kept. */
  const stop = useCallback(() => {
    if (currentRef.current?.recording) currentRef.current.recording.stop();
    else cancel();
  }, [cancel]);

  const drop = useCallback(() => {
    cancel();
    setMade(null);
  }, [cancel]);

  // Each clip's address is released when it is dropped or the sheet closes.
  const url = made?.url ?? null;
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const take = useCallback((): ClipTake | null => currentRef.current?.recording?.take ?? null, []);
  return { phase, made, start, stop, cancel, drop, take };
};
