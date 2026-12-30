"use client";

import { useRef, type ComponentType, type PointerEvent, type ReactNode, type RefObject } from "react";
import { Image as ImageIcon, LayoutTemplate, SwitchCamera, Timer } from "lucide-react";
import type { FaceKit } from "@/lib/faceFilters/faceKit";
import type { FaceTrouble } from "@/lib/faceFilters/liveFaces";
import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import { SHARE_CHOOSE_PHOTO_LABEL, SHARE_USE_DESIGN_LABEL } from "@/lib/socialShare/copyPresets";
import type { SelfieLookId } from "@/lib/socialShare/selfieFilters";
import { CameraViewport, type CameraViewportState } from "./CameraViewport";
import { SHUTTER_TIMER_SECONDS } from "./useShutterTimer";

/** A sideways swipe is at least this long, and more sideways than up or down. */
const SWIPE_PX = 40;

/** The filter `step` places along; past the last comes the first. */
export const filterAfter = (filter: SelfieLookId, step: 1 | -1, order: readonly SelfieLookId[]): SelfieLookId =>
  order[(order.indexOf(filter) + step + order.length) % order.length];

interface SelfieStageProps {
  state: CameraViewportState;
  stream: MediaStream | null;
  mirrored: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  livePicture: StoryRenderSpec | null;
  faceKit: FaceKit | null;
  onFaceTrouble: (trouble: FaceTrouble) => void;
  /** The seconds left on the timer, over the picture. */
  count: number | null;
  onSwipe: (step: 1 | -1) => void;
  /** The finished picture, which covers the camera. */
  children?: ReactNode;
}

/** Where the selfie is taken and then looked at. Swiping sideways changes the filter in both. */
export const SelfieStage = ({ state, stream, mirrored, videoRef, livePicture, faceKit, onFaceTrouble, count, onSwipe, children }: SelfieStageProps) => {
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const onPointerUp = ({ clientX, clientY }: PointerEvent) => {
    const start = startRef.current;
    startRef.current = null;
    if (!start) return;
    const [dx, dy] = [clientX - start.x, clientY - start.y];
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
  };
  return (
    // Never collapses on a short phone: the sheet scrolls instead (up and down stays the page's).
    <div
      className="relative flex min-h-[min(24rem,52dvh)] flex-1 touch-pan-y select-none"
      onPointerDown={({ clientX, clientY }) => {
        startRef.current = { x: clientX, y: clientY };
      }}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        startRef.current = null;
      }}
    >
      <CameraViewport stream={stream} state={state} mirror={mirrored} videoRef={videoRef} livePicture={livePicture} faceKit={faceKit} onFaceTrouble={onFaceTrouble} />
      {children}
      {count !== null ? (
        <p role="timer" aria-live="assertive" className="pointer-events-none absolute inset-0 z-[6] flex items-center justify-center text-[8rem] font-black leading-none text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.7)]">
          {count}
        </p>
      ) : null}
    </div>
  );
};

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
  timerOn: boolean;
  canFlip: boolean;
  onShutter: () => void;
  onTimer: () => void;
  onFlip: () => void;
  onPhoto: () => void;
  onDesign: () => void;
}

/** One row, as in a phone's own camera: the shutter in the middle. A photo or a design is always one tap away. */
export const CameraControls = ({ ready, counting, timerOn, canFlip, onShutter, onTimer, onFlip, onPhoto, onDesign }: CameraControlsProps) => (
  <div className="grid grid-cols-5 items-center">
    <Control icon={ImageIcon} text="Photo" label={SHARE_CHOOSE_PHOTO_LABEL} onClick={onPhoto} />
    <Control icon={Timer} text={`${SHUTTER_TIMER_SECONDS} sec`} label={`Timer, ${SHUTTER_TIMER_SECONDS} sec`} onClick={onTimer} pressed={timerOn} disabled={counting} />
    <button
      type="button"
      onClick={onShutter}
      disabled={!ready}
      aria-label={counting ? "Stop the timer" : "Take the picture"}
      className="tp-player-pressable mx-auto flex h-[4.5rem] w-[4.5rem] items-center justify-center !rounded-full !border-4 !border-white !bg-transparent !p-1 [&:not(:disabled)]:!p-1 transition disabled:opacity-40"
    >
      <span className={counting ? "h-6 w-6 rounded-md bg-white" : "h-full w-full rounded-full bg-white"} aria-hidden="true" />
    </button>
    {canFlip ? <Control icon={SwitchCamera} text="Flip" label="Flip camera" onClick={onFlip} disabled={!ready || counting} /> : <span />}
    <Control icon={LayoutTemplate} text="Design" label={SHARE_USE_DESIGN_LABEL} onClick={onDesign} />
  </div>
);
