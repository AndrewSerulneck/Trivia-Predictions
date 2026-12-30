"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { AlertTriangle, Camera } from "lucide-react";
import type { FaceKit } from "@/lib/faceFilters/faceKit";
import type { FaceTrouble } from "@/lib/faceFilters/liveFaces";
import { SHARE_CAMERA_COPY } from "@/lib/socialShare/copyPresets";
import { startLivePicture, type LiveView } from "@/lib/socialShare/livePicture";

export type CameraViewportState =
  | "idle"
  | "requesting"
  | "active"
  | "denied"
  | "unsupported"
  | "error";

interface CameraViewportProps {
  stream: MediaStream | null;
  state: CameraViewportState;
  mirror?: boolean;
  videoRef?: RefObject<HTMLVideoElement | null>;
  /** The picture to draw live over the camera, as it will be saved. Null stops the drawing (a captured photo covers it). */
  liveView?: (() => LiveView | null) | null;
  /** Draws a funny filter; null while it loads. */
  faceKit?: FaceKit | null;
  onFaceTrouble?: (trouble: FaceTrouble) => void;
}

export function CameraViewport({
  stream,
  state,
  mirror = true,
  videoRef,
  liveView = null,
  faceKit = null,
  onFaceTrouble,
}: CameraViewportProps) {
  const internalVideoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawnStream, setDrawnStream] = useState<MediaStream | null>(null);
  const activeVideoRef = videoRef ?? internalVideoRef;
  const isActive = state === "active" && stream !== null;
  const copy = SHARE_CAMERA_COPY[state === "active" ? "requesting" : state];

  useEffect(() => {
    const video = activeVideoRef.current;
    if (!video) {
      return;
    }

    video.srcObject = stream;
    if (stream) {
      void video.play().catch(() => {
        // Mobile browsers may defer playback until layout/user activation settles.
      });
    }

    // iPhones pause it when the player looks at another app.
    const resume = () => {
      if (stream && document.visibilityState === "visible") void video.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", resume);

    return () => {
      document.removeEventListener("visibilitychange", resume);
      video.srcObject = null;
    };
  }, [activeVideoRef, stream]);

  useEffect(() => {
    const video = activeVideoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !isActive || !liveView) return;
    return startLivePicture({
      video,
      canvas,
      view: liveView,
      mirrored: mirror,
      faceKit,
      onFaceTrouble,
      onShown: (shown) => setDrawnStream(shown ? stream : null),
    });
  }, [activeVideoRef, faceKit, isActive, liveView, mirror, onFaceTrouble, stream]);

  return (
    <section className="tp-story-camera-viewport" aria-label="Story camera preview">
      <video
        ref={activeVideoRef}
        className={`tp-story-camera-video ${mirror ? "tp-story-camera-video-mirrored" : ""} ${
          isActive ? "opacity-100" : "opacity-0"
        }`}
        playsInline
        muted
        autoPlay
      />
      {/* Covers the plain camera once its first frame is drawn. */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`absolute inset-0 z-[1] h-full w-full bg-slate-950 object-contain ${
          isActive && drawnStream === stream ? "opacity-100" : "opacity-0"
        }`}
      />

      {!isActive ? (
        <div className="absolute inset-0 z-[1] flex flex-col items-center justify-center gap-3 px-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-cyan-200/30 bg-cyan-300/10 text-cyan-100">
            {state === "denied" || state === "unsupported" || state === "error" ? (
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            ) : (
              <Camera className="h-7 w-7" aria-hidden="true" />
            )}
          </div>
          <p role={state === "requesting" || state === "idle" ? undefined : "alert"} className="text-base font-black text-white">{copy.title}</p>
          {copy.detail ? <p className="-mt-2 text-sm font-bold text-slate-300">{copy.detail}</p> : null}
          {state === "requesting" ? (
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-cyan-300" />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="pointer-events-none absolute inset-0 z-[2] rounded-[32px] ring-1 ring-inset ring-white/[0.12]" />
    </section>
  );
}
