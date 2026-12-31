"use client";

import type { KeyboardEvent } from "react";
import { CLIP_SECONDS } from "@/lib/socialShare/selfieClip";
import { selfieLookName, type SelfieLookId } from "@/lib/socialShare/selfieFilters";
import type { FilterTrayState } from "./useFilterTray";

/** Fixed pictures of an AI-made person, never the player. Cached for good: a new picture is a new name. */
const pictureOf = (look: SelfieLookId): string => `/brand/web/selfie-${look}-v1.webp`;

const ARROWS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

interface Shutter {
  ready: boolean;
  counting: boolean;
  /** The ring films instead of taking a picture. "on": it does so now; "starting": in a moment. */
  clip?: "off" | "ready" | "starting" | "on";
  onPress: () => void;
}

/** Around the ring, filling as the clip runs. It starts by itself when it appears. */
const RING = 2 * Math.PI * 36.5;
const ClipProgress = () => (
  <svg viewBox="0 0 78 78" aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -ml-[39px] -mt-[39px] h-[78px] w-[78px] -rotate-90">
    <circle cx="39" cy="39" r="36.5" fill="none" strokeWidth="5" className="stroke-red-500" strokeDasharray={RING} strokeDashoffset={RING}>
      <animate attributeName="stroke-dashoffset" from={RING} to="0" dur={`${CLIP_SECONDS}s`} fill="freeze" />
    </circle>
  </svg>
);

const shutterLabel = ({ counting, clip = "off" }: Shutter): string => {
  if (counting) return "Stop the timer";
  if (clip === "off") return "Take the picture";
  return clip === "ready" ? "Record a clip" : "Stop recording";
};

/**
 * The filters, in a row that slides under a ring. The one in the ring is on; with a `shutter`, the ring takes the picture.
 * Sizes are in pixels because useFilterTray.ts counts in them, and small phones get a smaller rem.
 */
export const FilterTray = ({ tray, shutter }: { tray: FilterTrayState; shutter?: Shutter }) => {
  const { filters, nearest, disabled, attach, onScroll, onTouch, slideTo, ringDrag } = tray;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = ARROWS[event.key];
    if (!step || disabled) return;
    event.preventDefault();
    const to = Math.max(0, Math.min(filters.length - 1, filters.indexOf(nearest) + step));
    slideTo(to);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus({ preventScroll: true });
  };
  return (
    <div className="shrink-0">
      {/* Each round picture says its own name. */}
      <p aria-hidden="true" className="text-center text-footnote font-black leading-5 text-white">{selfieLookName(nearest)}</p>
      <div className="relative">
        <div
          ref={attach}
          role="radiogroup"
          aria-label="Filter"
          onScroll={onScroll}
          onPointerDown={onTouch}
          onWheel={onTouch}
          onKeyDown={onKeyDown}
          className={`flex h-[84px] snap-x snap-mandatory items-center gap-[12px] px-[calc(50%-30px)] [scrollbar-width:none] data-[dragged]:snap-none [&::-webkit-scrollbar]:hidden ${disabled ? "overflow-x-hidden" : "overflow-x-auto"}`}
        >
          {filters.map((look, place) => (
            <button
              key={look}
              type="button"
              role="radio"
              aria-checked={look === nearest}
              tabIndex={look === nearest ? 0 : -1}
              onClick={() => slideTo(place)}
              disabled={disabled}
              className="h-[60px] w-[60px] shrink-0 snap-center overflow-hidden !rounded-full !border-0 !bg-slate-800 !p-0 [&:not(:disabled)]:!p-0"
            >
              <span className="sr-only">{selfieLookName(look)}</span>
              <img src={pictureOf(look)} alt="" width={60} height={60} draggable={false} className="pointer-events-none h-full w-full object-cover" />
            </button>
          ))}
        </div>
        {shutter ? (
          <button
            type="button"
            {...ringDrag}
            onClick={shutter.onPress}
            disabled={!shutter.ready}
            aria-label={shutterLabel(shutter)}
            className={`tp-player-pressable absolute left-1/2 top-1/2 -ml-[39px] -mt-[39px] flex h-[78px] w-[78px] touch-pan-y items-center justify-center !rounded-full !border-[5px] ${shutter.clip === "ready" ? "!border-red-500" : "!border-white"} !bg-transparent !p-0 [&:not(:disabled)]:!p-0 transition disabled:opacity-40`}
          >
            {shutter.counting || shutter.clip === "starting" || shutter.clip === "on" ? <span className="h-6 w-6 rounded-md bg-white shadow-[0_2px_10px_rgba(0,0,0,0.6)]" aria-hidden="true" /> : null}
          </button>
        ) : (
          <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -ml-[39px] -mt-[39px] h-[78px] w-[78px] rounded-full border-[5px] border-white" />
        )}
        {shutter?.clip === "on" ? <ClipProgress /> : null}
      </div>
    </div>
  );
};
