"use client";

import { CELEBRATION_EFFECT_ORDER, type CelebrationEffect } from "@/lib/socialShare/celebrationEffects";
import {
  SHARE_EFFECT_NAMES,
  SHARE_MOTION_NAMES,
  SHARE_SIZE_NAMES,
  SHARE_VIDEO_CANCEL,
  SHARE_VIDEO_FAILED,
  SHARE_VIDEO_MAKING,
  SHARE_VIDEO_RETRY,
} from "@/lib/socialShare/copyPresets";
import { selfieLookName, type SelfieLookId } from "@/lib/socialShare/selfieFilters";
import { STORY_SHARE_SIZE_ORDER, type StoryShareSize } from "@/lib/socialShare/shareDesigns";

// The choices under a picture. The review of a selfie and the ready-made designs show the same ones.

/** Still picture, or the animated Story (docs/share-win-celebration-plan.md Phase 2; Story size only). */
export type StoryMotion = keyof typeof SHARE_MOTION_NAMES;

// In pixels: small phones get a smaller rem, and a disabled button isn't held to the site's minimum height.
const PILL = "tp-player-pressable tp-clean-button h-9 min-h-[36px] rounded-full text-sm font-black transition disabled:opacity-50";
const ON = "bg-white text-slate-950";
const OFF_CHIP = "bg-white/[0.08] text-slate-300 hover:text-white";
const OFF_TOGGLE = "text-slate-300 hover:text-white";

export const FilterPicker = ({ filters, filter, onChoose, disabled }: { filters: readonly SelfieLookId[]; filter: SelfieLookId; onChoose: (next: SelfieLookId) => void; disabled: boolean }) => (
  <div className="flex shrink-0 flex-wrap justify-center gap-1.5" role="radiogroup" aria-label="Filter">
    {filters.map((option) => (
      <button
        key={option}
        type="button"
        role="radio"
        aria-checked={filter === option}
        onClick={() => onChoose(option)}
        disabled={disabled}
        className={`${PILL} whitespace-nowrap px-3 ${filter === option ? ON : OFF_CHIP}`}
      >
        {selfieLookName(option)}
      </button>
    ))}
  </div>
);

export const EffectChips = ({ effects, onToggle, disabled }: { effects: readonly CelebrationEffect[]; onToggle: (effect: CelebrationEffect) => void; disabled: boolean }) => (
  // Two by two on the narrowest phones, one row from 340px.
  <div className="grid shrink-0 grid-cols-2 gap-2 min-[340px]:flex min-[340px]:flex-wrap min-[340px]:justify-center" role="group" aria-label="Effects">
    {CELEBRATION_EFFECT_ORDER.map((effect) => (
      <button
        key={effect}
        type="button"
        onClick={() => onToggle(effect)}
        aria-pressed={effects.includes(effect)}
        disabled={disabled}
        className={`${PILL} px-4 ${effects.includes(effect) ? ON : OFF_CHIP}`}
      >
        {SHARE_EFFECT_NAMES[effect]}
      </button>
    ))}
  </div>
);

interface SizeAndMotionProps {
  size: StoryShareSize;
  onSize: (next: StoryShareSize) => void;
  /** This browser can make the video and the picture is a Story; false hides Still / Animated. */
  motionAvailable: boolean;
  animated: boolean;
  /** Animated needs an effect to move. */
  canAnimate: boolean;
  onMotion: (next: StoryMotion) => void;
  disabled: boolean;
}

export const SizeAndMotion = ({ size, onSize, motionAvailable, animated, canAnimate, onMotion, disabled }: SizeAndMotionProps) => (
  <div className="flex shrink-0 flex-wrap justify-center gap-2">
    <div className="inline-flex rounded-full bg-white/[0.08] p-1" role="group" aria-label="Picture size">
      {STORY_SHARE_SIZE_ORDER.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onSize(option)}
          aria-pressed={size === option}
          disabled={disabled}
          className={`${PILL} min-w-[5.5rem] px-4 ${size === option ? ON : OFF_TOGGLE}`}
        >
          {SHARE_SIZE_NAMES[option]}
        </button>
      ))}
    </div>
    {motionAvailable ? (
      <div className="inline-flex rounded-full bg-white/[0.08] p-1" role="group" aria-label="Motion">
        {(Object.keys(SHARE_MOTION_NAMES) as StoryMotion[]).map((option) => {
          const selected = option === "animated" ? animated : !animated;
          return (
            <button
              key={option}
              type="button"
              onClick={() => onMotion(option)}
              aria-pressed={selected}
              disabled={disabled || (option === "animated" && !canAnimate)}
              className={`${PILL} px-4 ${selected ? ON : OFF_TOGGLE}`}
            >
              {SHARE_MOTION_NAMES[option]}
            </button>
          );
        })}
      </div>
    ) : null}
  </div>
);

/** Over the picture while the video is made: progress and Cancel (back to Still), or Try again. */
export const VideoPanel = ({ failed, progress, onCancel, onRetry }: { failed: boolean; progress: number; onCancel: () => void; onRetry: () => void }) => (
  <div className="absolute inset-x-0 bottom-3 z-[6] mx-auto flex w-[min(12rem,calc(100%-1.5rem))] flex-col items-center gap-2 rounded-2xl bg-slate-950/[0.88] p-3 text-center shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
    <p role={failed ? "alert" : "status"} className="text-sm font-black text-white">
      {failed ? SHARE_VIDEO_FAILED : `${SHARE_VIDEO_MAKING} ${Math.round(progress * 100)}%`}
    </p>
    {failed ? null : (
      <progress
        max={100}
        value={Math.round(progress * 100)}
        aria-label={SHARE_VIDEO_MAKING}
        className="h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-cyan-300 [&::-webkit-progress-bar]:bg-white/[0.12] [&::-webkit-progress-value]:bg-cyan-300"
      />
    )}
    <button
      type="button"
      onClick={failed ? onRetry : onCancel}
      className="tp-player-pressable tp-clean-button h-9 rounded-full bg-white/[0.12] px-4 text-sm font-black text-white transition hover:bg-white/[0.18]"
    >
      {failed ? SHARE_VIDEO_RETRY : SHARE_VIDEO_CANCEL}
    </button>
  </div>
);
