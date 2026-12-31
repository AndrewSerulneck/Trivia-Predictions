/** Animations with a picture: AnimationOverlay plays them from ANIMATION_REGISTRY, one at a time. */
export type GameplayAnimationType =
  | "BINGO_SQUARE"
  | "BINGO_WIN"
  | "BINGO_NEAR_WIN"
  | "SPEED_TRIVIA_CORRECT"
  | "SPEED_TRIVIA_WRONG"
  | "SPEED_TRIVIA_ROUND_COMPLETE"
  | "LIVE_TRIVIA_CORRECT"
  | "LIVE_TRIVIA_WRONG"
  | "LIVE_TRIVIA_STREAK"
  | "LIVE_TRIVIA_CLOSEST"
  | "LIVE_TRIVIA_ROUND_BREAK"
  | "FANTASY_SCORE_UP"
  | "FANTASY_LIVE_COLLECT"
  | "LIVE_TRIVIA_CHAMPION"
  | "CATEGORY_BLITZ_CHAMPION"
  | "CATEGORY_BLITZ_MODE_FLIP";

/**
 * A buzz with no overlay picture: the moment is drawn by its own component
 * (the Category Blitz letter die), so triggerAnimation plays the haptic and
 * queues nothing. List them in HAPTIC_ONLY_ANIMATIONS (lib/nativeHaptics.ts) too.
 */
export type HapticOnlyAnimationType = "CATEGORY_BLITZ_DIE_BOUNCE" | "CATEGORY_BLITZ_DIE_LAND";

export type AnimationType = GameplayAnimationType | HapticOnlyAnimationType;

export interface AnimationPayload {
  inputRect?: DOMRect | null;
  categoryName?: string;
  roundNumber?: number;
  /** LIVE_TRIVIA_ROUND_BREAK: absent after the last round. */
  nextRoundNumber?: number;
  /** Which full-screen flip treatment CategoryBlitzModeFlipTakeover should play
   *  (docs/category-blitz-mode-b-plan.md §4b) — dev-selectable via
   *  lib/categoryBlitzModes.ts until one variant is picked as the shipped default. */
  modeFlipVariant?: "card" | "splitFlap" | "overspin";
  /** Which way the mode-flip takeover is turning: "toReverse" (standard →
   *  Majority Rules, magenta landing face) or "toStandard" (Majority Rules →
   *  standard, green landing face). Defaults to "toReverse" when omitted so
   *  every existing trigger site keeps its current behavior untouched. See
   *  docs/category-blitz-mode-flip-reverse-transition-plan.md. */
  modeFlipDirection?: "toReverse" | "toStandard";
  /** SPEED_TRIVIA_CORRECT, LIVE_TRIVIA_CORRECT and LIVE_TRIVIA_CLOSEST: the points the server actually awarded (Challenge multiplier
   *  included). Absent while the answer is still being saved — the badge's points chip
   *  waits for it rather than guessing a number. */
  pointsAwarded?: number;
}

export type GameplayAnimationProps = {
  onComplete: () => void;
  payload?: AnimationPayload;
};
