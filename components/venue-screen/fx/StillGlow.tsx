import { memo } from "react";

// A soft light behind something, drawn once as a plain gradient (docs/tv-live-game-polish-plan.md Phase 3). Use it where
// a `text-shadow` or `box-shadow` would be blurred again each second or on every frame. The parent must be `relative`.

type StillGlowProps = {
  color: string;
  /** How far past the parent it reaches, as CSS `inset` ("-40px -60px"). */
  inset: string;
};

export const StillGlow = memo(function StillGlow({ color, inset }: StillGlowProps) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute"
      style={{ inset, background: `radial-gradient(closest-side, ${color}, transparent)` }}
    />
  );
});
