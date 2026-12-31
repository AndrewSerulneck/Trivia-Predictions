"use client";

import type { ComponentType, ReactNode, RefObject } from "react";
import { Image as ImageIcon, LayoutTemplate, SwitchCamera, Timer, Video } from "lucide-react";
import type { FaceKit } from "@/lib/faceFilters/faceKit";
import type { FaceTrouble } from "@/lib/faceFilters/liveFaces";
import { SHARE_CHOOSE_PHOTO_LABEL, SHARE_CLIP_LABEL, SHARE_USE_DESIGN_LABEL } from "@/lib/socialShare/copyPresets";
import type { LiveView } from "@/lib/socialShare/livePicture";
import { CameraViewport, type CameraViewportState } from "./CameraViewport";
import type { FilterTrayState } from "./useFilterTray";
import { SHUTTER_TIMER_SECONDS } from "./useShutterTimer";

interface SelfieStageProps {
  state: CameraViewportState;
  stream: MediaStream | null;
  mirrored: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  liveView: (() => LiveView | null) | null;
  faceKit: FaceKit | null;
  onFaceTrouble: (trouble: FaceTrouble) => void;
  /** The seconds left on the timer, over the picture. */
  count: number | null;
  /** Moves the row of filters with a finger on the picture; empty while it may not. */
  drag: Partial<FilterTrayState["pictureDrag"]>;
  /** The finished picture, which covers the camera. */
  children?: ReactNode;
}

/** Where the selfie is taken and then looked at. Swiping sideways changes the filter in both. */
export const SelfieStage = ({ state, stream, mirrored, videoRef, liveView, faceKit, onFaceTrouble, count, drag, children }: SelfieStageProps) => (
  // Never collapses on a short phone: the sheet scrolls instead (up and down stays the page's).
  <div className="relative flex min-h-[min(24rem,52dvh)] flex-1 touch-pan-y select-none" {...drag}>
    <CameraViewport stream={stream} state={state} mirror={mirrored} videoRef={videoRef} liveView={liveView} faceKit={faceKit} onFaceTrouble={onFaceTrouble} />
    {children}
    {count !== null ? (
      <p role="timer" aria-live="assertive" className="pointer-events-none absolute inset-0 z-[6] flex items-center justify-center text-[8rem] font-black leading-none text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.7)]">
        {count}
      </p>
    ) : null}
  </div>
);

type ControlProps = {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Under the icon. */
  text: string;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
};

const Control = ({ icon: Icon, text, label, onClick, pressed, disabled = false }: ControlProps) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={pressed}
    disabled={disabled}
    className="tp-player-pressable flex min-w-0 flex-col items-center gap-1 !border-0 !bg-transparent !p-0 [&:not(:disabled)]:!p-0 transition disabled:opacity-40"
  >
    <span className={`flex h-11 w-11 items-center justify-center rounded-full ${pressed ? "bg-white text-slate-950" : "bg-white/[0.10] text-white"}`}>
      <Icon className="h-5 w-5" aria-hidden />
    </span>
    <span className="text-caption font-black leading-tight text-slate-200">{text}</span>
  </button>
);

interface CameraControlsProps {
  ready: boolean;
  counting: boolean;
  /** A clip is being made: nothing else may be started. */
  filming: boolean;
  timerOn: boolean;
  canFlip: boolean;
  /** This phone can make a clip, and this player is offered one. */
  canClip: boolean;
  clipOn: boolean;
  onClip: () => void;
  onTimer: () => void;
  onFlip: () => void;
  onPhoto: () => void;
  onDesign: () => void;
}

/** Under the filters, whose ring is the shutter. A photo or a design is always one tap away. */
export const CameraControls = ({ ready, counting, filming, timerOn, canFlip, canClip, clipOn, onClip, onTimer, onFlip, onPhoto, onDesign }: CameraControlsProps) => (
  <div className={`grid items-center ${["grid-cols-3", "grid-cols-4", "grid-cols-5"][Number(canFlip) + Number(canClip)]}`}>
    <Control icon={ImageIcon} text="Photo" label={SHARE_CHOOSE_PHOTO_LABEL} onClick={onPhoto} disabled={filming} />
    {canClip ? <Control icon={Video} text={SHARE_CLIP_LABEL} label={SHARE_CLIP_LABEL} onClick={onClip} pressed={clipOn} disabled={counting || filming} /> : null}
    <Control icon={Timer} text={`${SHUTTER_TIMER_SECONDS} sec`} label={`Timer, ${SHUTTER_TIMER_SECONDS} sec`} onClick={onTimer} pressed={timerOn} disabled={counting || filming} />
    {canFlip ? <Control icon={SwitchCamera} text="Flip" label="Flip camera" onClick={onFlip} disabled={!ready || counting || filming} /> : null}
    <Control icon={LayoutTemplate} text="Design" label={SHARE_USE_DESIGN_LABEL} onClick={onDesign} disabled={filming} />
  </div>
);
