"use client";

import type { ReactNode } from "react";
import { SHARE_DESIGN_NAMES } from "@/lib/socialShare/copyPresets";
import { STORY_SHARE_SIZES, type StoryShareDesign, type StoryShareSize } from "@/lib/socialShare/shareDesigns";
import type { SharePicture } from "./useSharePictures";

interface ShareDesignsViewProps {
  designs: readonly StoryShareDesign[];
  design: StoryShareDesign;
  pictures: Partial<Record<StoryShareDesign, SharePicture>>;
  size: StoryShareSize;
  /** What the picture says, for a screen reader. */
  alt: string;
  /** The animated Story, once it is made. */
  videoUrl: string | null;
  videoPanel: ReactNode;
  onChoose: (design: StoryShareDesign) => void;
  disabled: boolean;
  /** Between the picture and the designs: size and motion. */
  children: ReactNode;
}

const FRAME = "h-full max-h-full w-auto max-w-full rounded-2xl object-contain shadow-[0_18px_44px_rgba(0,0,0,0.5)]";

/** The ready-made designs: no camera needed. */
export const ShareDesignsView = ({ designs, design, pictures, size, alt, videoUrl, videoPanel, onChoose, disabled, children }: ShareDesignsViewProps) => {
  const picture = pictures[design] ?? null;
  const { width, height } = STORY_SHARE_SIZES[size];
  const aspect = size === "story" ? "aspect-[9/16]" : "aspect-[4/5]";
  return (
    <>
      {/* Never collapses on a short phone (iPhone SE): the sheet scrolls instead. */}
      <div className="relative flex min-h-[14rem] flex-1 items-center justify-center">
        {videoUrl ? (
          <video key={videoUrl} src={videoUrl} poster={picture?.url} autoPlay loop muted playsInline width={width} height={height} aria-label={alt} className={FRAME} />
        ) : picture ? (
          <img src={picture.url} alt={alt} width={width} height={height} className={FRAME} />
        ) : (
          <div className={`h-full max-h-full max-w-full animate-pulse rounded-2xl bg-white/[0.06] ${aspect}`} aria-hidden="true" />
        )}
        {videoPanel}
      </div>
      {children}
      <div className="flex shrink-0 justify-center gap-3" role="radiogroup" aria-label="Design">
        {designs.map((option) => {
          const thumbnail = pictures[option];
          const selected = option === design;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={SHARE_DESIGN_NAMES[option]}
              onClick={() => onChoose(option)}
              disabled={disabled}
              className={`tp-player-pressable tp-clean-button flex flex-col items-center gap-1 rounded-xl [&:not(:disabled)]:!min-h-0 [&:not(:disabled)]:!p-1 transition ${
                selected ? "bg-white/[0.12] ring-2 ring-cyan-300" : "opacity-80 hover:opacity-100"
              }`}
            >
              <span className={`block h-20 overflow-hidden rounded-lg bg-white/[0.06] ${aspect}`}>
                {thumbnail ? <img src={thumbnail.url} alt="" className="h-full w-full object-cover" /> : null}
              </span>
              <span className="text-caption font-black text-slate-200">{SHARE_DESIGN_NAMES[option]}</span>
            </button>
          );
        })}
      </div>
    </>
  );
};
