"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  normalizeCameraSessionError,
  type StoryCameraSession,
  type StoryCameraSessionError,
} from "@/lib/socialShare/cameraSession";
import type { StoryCameraFacing } from "@/lib/socialShare/contracts";
import { webStoryPlatform } from "@/lib/socialShare/platform/webStoryPlatform";
import type { CameraViewportState } from "./CameraViewport";

export type StoryCameraResult = { opened: true; usedFallback: boolean } | { opened: false; error: StoryCameraSessionError };

const stateOf = ({ code }: StoryCameraSessionError): CameraViewportState => {
  if (code === "permission-denied") return "denied";
  return code === "unknown" ? "error" : "unsupported";
};

const hasEnded = (session: StoryCameraSession): boolean =>
  session.stream.getVideoTracks?.()[0]?.readyState === "ended";

/**
 * The share sheet's camera. It opens as soon as `active` is true (the tap on "Take a victory selfie" is the player's
 * yes; the phone then asks its own question) and is let go the moment `active` is false or the sheet closes.
 * `onResult` hears about each opening once; flipping the camera isn't an opening.
 */
export const useStoryCamera = (active: boolean, onResult: (result: StoryCameraResult) => void) => {
  const [state, setState] = useState<CameraViewportState>("idle");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facing, setFacing] = useState<StoryCameraFacing>("user");
  const [canFlip, setCanFlip] = useState(false);
  const sessionRef = useRef<StoryCameraSession | null>(null);
  // Only the newest request may change anything: a permission question can be answered long after the player moved on.
  const requestRef = useRef(0);
  const askingRef = useRef<AbortController | null>(null);
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  });

  const release = useCallback(() => {
    requestRef.current += 1;
    askingRef.current?.abort();
    askingRef.current = null;
    sessionRef.current?.stop();
    sessionRef.current = null;
    setStream(null);
  }, []);

  const open = useCallback(async (asked: StoryCameraFacing): Promise<StoryCameraResult | null> => {
    // Let go first: a phone runs one camera at a time.
    release();
    const request = requestRef.current;
    const asking = new AbortController();
    askingRef.current = asking;
    setState("requesting");
    try {
      const session = await webStoryPlatform.requestCameraSession(asked, asking.signal);
      if (request !== requestRef.current) {
        session.stop();
        return null;
      }
      sessionRef.current = session;
      // Another app took the camera, or it was unplugged. While the page is hidden, coming back reopens it (below).
      session.stream.getVideoTracks?.()[0]?.addEventListener?.("ended", () => {
        if (sessionRef.current !== session || document.visibilityState !== "visible") return;
        release();
        setState("error");
      });
      setStream(session.stream);
      setFacing(session.facing);
      setState("active");
      void webStoryPlatform.hasSecondCamera().then((second) => {
        if (request === requestRef.current) setCanFlip(second);
      });
      return { opened: true, usedFallback: session.usedFallback };
    } catch (unknownError) {
      if (request !== requestRef.current) return null;
      const error = normalizeCameraSessionError(unknownError);
      setState(stateOf(error));
      return { opened: false, error };
    }
  }, [release]);

  const start = useCallback(async () => {
    const result = await open("user");
    if (result) onResultRef.current(result);
  }, [open]);

  const flip = useCallback(async () => {
    const result = await open(facing === "user" ? "environment" : "user");
    // The other camera wouldn't open: go back to the one that did.
    if (result && !result.opened) await open(facing);
  }, [facing, open]);

  /**
   * Before going back to the live view: the phone may have ended the camera while a picture covered it. Heard about
   * ("error") or not, it reopens. A "no" from the player, or no camera at all, is left alone.
   */
  const wake = useCallback(() => {
    if (state === "error" || (sessionRef.current && hasEnded(sessionRef.current))) void open(facing);
  }, [facing, open, state]);

  useEffect(() => {
    if (!active) return;
    // After the effect, not in it: opening changes state at once.
    let canceled = false;
    void Promise.resolve().then(() => {
      if (!canceled) return start();
    });
    return () => {
      canceled = true;
      release();
      setState("idle");
    };
  }, [active, release, start]);

  useEffect(() => {
    if (!active) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") wake();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [active, wake]);

  return { state, stream, mirrored: facing === "user", canFlip, start, flip, wake };
};
