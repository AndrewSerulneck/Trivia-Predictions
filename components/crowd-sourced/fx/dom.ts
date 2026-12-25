// Moves the words on the screen (docs/crowd-sourced-plan.md Phase 8). Every element is already where and what it should
// be; these only bring it in, so cancelling at any point leaves the right screen. Elements are found by `data-fx`.
import type { DomCue, DomEffect } from "@/components/crowd-sourced/fx/plays";

const FRAMES: Record<DomEffect, Keyframe[]> = {
  rise: [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
  fade: [{ opacity: 0 }, { opacity: 1 }],
  left: [{ opacity: 0, transform: "translateX(-48px)" }, { opacity: 1, transform: "none" }],
  right: [{ opacity: 0, transform: "translateX(48px)" }, { opacity: 1, transform: "none" }],
  pop: [
    { opacity: 0, transform: "scale(0.7)" },
    { opacity: 1, transform: "scale(1.06)", offset: 0.7 },
    { opacity: 1, transform: "none" },
  ],
  bump: [{ transform: "none" }, { transform: "scale(1.22)", offset: 0.35 }, { transform: "none" }],
  slam: [
    { opacity: 0, transform: "scale(1.7)", easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
    { opacity: 1, transform: "scale(0.94)", offset: 0.65, easing: "ease-out" },
    { opacity: 1, transform: "none" },
  ],
  land: [{ transform: "scale(0.6)" }, { transform: "scale(1.12)", offset: 0.6 }, { transform: "none" }],
  nudge: [{ transform: "none" }, { transform: "translateY(-5px)", offset: 0.33 }, { transform: "translateY(1px)", offset: 0.67 }, { transform: "none" }],
  settle: [{ transform: "scale(1.05)" }, { transform: "scale(0.985)", offset: 0.6 }, { transform: "none" }],
};

/** What moves without appearing. With Reduce Motion there's nothing left of it. */
const ONLY_MOVES: ReadonlySet<DomEffect> = new Set<DomEffect>(["bump", "land", "nudge", "settle"]);

/** How long a pop takes to land and to shrink away, and at most this much of its life. */
const POP = { inMs: 320, outMs: 340, share: 0.35 } as const;

/** What is left of an effect without movement. Null: nothing. */
export const framesFor = (effect: DomEffect, reduced: boolean): Keyframe[] | null =>
  !reduced ? FRAMES[effect] : ONLY_MOVES.has(effect) ? null : FRAMES.fade;

export interface Runner {
  run: (root: HTMLElement, cues: readonly DomCue[], reduced: boolean) => void;
  /** Stops everything where the screen already is. */
  cancel: () => void;
}

const easeOut = (p: number): number => 1 - (1 - p) ** 3;

export const createRunner = (): Runner => {
  let animations: Animation[] = [];
  let counts: { stop: () => void }[] = [];

  const animate = (el: Element, frames: Keyframe[], at: number, over: number, easing: string): void => {
    if (typeof el.animate !== "function") return;
    // Before it starts the element waits out of sight; afterwards it is itself again.
    animations.push(el.animate(frames, { delay: at, duration: Math.max(1, over), easing, fill: "backwards" }));
  };

  const count = (el: Element, cue: Extract<DomCue, { kind: "count" }>, reduced: boolean): void => {
    const started = performance.now() + cue.at;
    let wrote = "";
    let raf = 0;
    const write = (n: number): void => {
      wrote = String(n);
      if (el.textContent !== wrote) el.textContent = wrote;
    };
    const tick = (): void => {
      const p = Math.min(1, Math.max(0, (performance.now() - started) / Math.max(1, cue.over)));
      // Without movement the number changes once, when it would have started to count.
      write(Math.round(cue.from + (cue.to - cue.from) * (reduced ? Number(p > 0) : easeOut(p))));
      raf = p < 1 ? requestAnimationFrame(tick) : 0;
    };
    tick();
    counts.push({
      stop: () => {
        if (raf) cancelAnimationFrame(raf);
        // Unless the screen has moved on and shows another number by now.
        if (el.textContent === wrote) write(cue.to);
      },
    });
  };

  const fly = (root: HTMLElement, el: Element, cue: Extract<DomCue, { kind: "fly" }>, reduced: boolean): void => {
    const from = root.querySelector(`[data-fx="${cue.from}"]`)?.getBoundingClientRect();
    const to = root.querySelector(`[data-fx="${cue.to}"]`)?.getBoundingClientRect();
    const self = el.getBoundingClientRect();
    if (!to || !self.width) return;
    const place = (r: DOMRect, dx = 0, dy = 0): string =>
      `translate(${Math.round(r.left + r.width / 2 - self.left - self.width / 2 + dx)}px, ${Math.round(r.top + r.height / 2 - self.top - self.height / 2 + dy)}px)`;
    if (reduced || !from) {
      animate(el, [{ opacity: 0, transform: place(to, 0, 30) }, { opacity: 1, transform: place(to, 0, 30), offset: 0.4 }, { opacity: 0, transform: place(to, 0, 30) }], cue.at, cue.over, "linear");
      return;
    }
    const side = to.left < from.left ? -1 : 1;
    const middle = new DOMRect((from.left + to.left) / 2, (from.top + to.top) / 2, (from.width + to.width) / 2, 0);
    animate(
      el,
      [
        { opacity: 0, transform: `${place(from)} scale(0.8)` },
        { opacity: 1, transform: `${place(from, 0, -14)} scale(1.15)`, offset: 0.2 },
        { opacity: 1, transform: `${place(middle, -side * 36)} scale(1.15)`, offset: 0.6 },
        { opacity: 1, transform: `${place(to)} scale(0.7)`, offset: 0.92 },
        { opacity: 0, transform: `${place(to)} scale(0.5)` },
      ],
      cue.at, cue.over, "ease-in-out",
    );
  };

  /** Lands like a banner, waits to be read, then shrinks into the row that goes on saying it. */
  const pop = (root: HTMLElement, el: Element, cue: Extract<DomCue, { kind: "pop" }>, reduced: boolean): void => {
    const landed = Math.min(POP.share, POP.inMs / cue.over);
    const leaves = 1 - Math.min(POP.share, POP.outMs / cue.over);
    const self = el.getBoundingClientRect();
    const to = root.querySelector(`[data-fx="${cue.to}"]`)?.getBoundingClientRect();
    // Where it is going may be out of sight (the answers, with the keyboard up).
    if (reduced || !to?.width || !self.width || !self.height) {
      animate(el, [{ opacity: 0 }, { opacity: 1, offset: landed }, { opacity: 1, offset: leaves }, { opacity: 0 }], cue.at, cue.over, "linear");
      return;
    }
    const x = Math.round(to.left + to.width / 2 - self.left - self.width / 2);
    const y = Math.round(to.top + to.height / 2 - self.top - self.height / 2);
    const [from, over, rest] = FRAMES.slam;
    animate(
      el,
      [
        from, { ...over, offset: landed * 0.65 }, { ...rest, offset: landed }, { ...rest, offset: leaves, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
        { opacity: 0, transform: `translate(${x}px, ${y}px) scale(${(to.width / self.width).toFixed(3)}, ${(to.height / self.height).toFixed(3)})` },
      ],
      cue.at, cue.over, "linear",
    );
  };

  return {
    run: (root, cues, reduced) => {
      for (const cue of cues) {
        for (const el of root.querySelectorAll(`[data-fx="${cue.target}"]`)) {
          if (cue.kind === "fly") fly(root, el, cue, reduced);
          else if (cue.kind === "pop") pop(root, el, cue, reduced);
          else if (cue.kind === "enter") {
            const frames = framesFor(cue.effect, reduced);
            if (frames) animate(el, frames, cue.at, cue.over, cue.effect === "slam" && !reduced ? "linear" : "cubic-bezier(0.2, 0.8, 0.3, 1)");
          } else count(el, cue, reduced);
        }
      }
    },
    cancel: () => {
      for (const animation of animations) animation.cancel();
      for (const c of counts) c.stop();
      animations = [];
      counts = [];
    },
  };
};
