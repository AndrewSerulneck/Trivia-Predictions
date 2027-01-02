// Entrances on the venue display (docs/tv-live-game-polish-plan.md Phase 3): opacity and one whole `transform` string.
// Given a whole string, framer-motion hands the animation to the browser's compositor, so it stays smooth while a TV
// stick is busy drawing the new screen. Separate `x` / `y` / `scale` props are redrawn by script on every frame instead.
// Plain 2D functions only: a 3D one would leave every element with its own layer for good.

type Offset = { x?: number; y?: number; scale?: number };

export const move = ({ x = 0, y = 0, scale = 1 }: Offset = {}): string => `translate(${x}px, ${y}px) scale(${scale})`;

/** Spread on a `motion` element: fades in from `from` to its place. `still` = already there (reduced motion, a reload). */
export const enterFrom = (from: Offset, still: boolean) => ({
  initial: still ? (false as const) : { opacity: 0, transform: move(from) },
  animate: { opacity: 1, transform: move() },
});
