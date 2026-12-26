"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { AlertTriangle, Camera } from "lucide-react";
import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import { startLivePicture } from "@/lib/socialShare/livePicture";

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
  errorMessage?: string | null;
  mirror?: boolean;
  videoRef?: RefObject<HTMLVideoElement | null>;
  /** The picture to draw live over the camera, as it will be saved. Null stops the drawing (a captured photo covers it). */
  livePicture?: StoryRenderSpec | null;
}

function getStateLabel(state: CameraViewportState, errorMessage?: string | null): string {
  if (state === "requesting") return "Opening camera";
  if (state === "active") return "";
  if (state === "denied") return "Camera access is off";
  if (state === "unsupported") return "Camera unavailable";
  if (state === "error") return errorMessage ?? "Camera failed";
  return "Ready for your victory shot";
}

export function CameraViewport({
  stream,
  state,
  errorMessage,
  mirror = true,
  videoRef,
  livePicture = null,
}: CameraViewportProps) {
  const internalVideoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawnStream, setDrawnStream] = useState<MediaStream | null>(null);
  const activeVideoRef = videoRef ?? internalVideoRef;
  const isActive = state === "active" && stream !== null;
  const stateLabel = getStateLabel(state, errorMessage);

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

    return () => {
      video.srcObject = null;
    };
  }, [activeVideoRef, stream]);

  useEffect(() => {
    const video = activeVideoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !isActive || !livePicture) return;
    return startLivePicture({
      video,
      canvas,
      spec: livePicture,
      mirrored: mirror,
      onFirstFrame: () => setDrawnStream(stream),
    });
  }, [activeVideoRef, isActive, livePicture, mirror, stream]);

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
          <p className="text-base font-black text-white">{stateLabel}</p>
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
