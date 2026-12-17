"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { createTvSheet, drawTvCrowd, type TvSheet } from "@/components/venue-screen/crowdSourced/drawTvCrowd";
import { labelBox, STAGE_AT } from "@/components/venue-screen/crowdSourced/geometry";
import { createTvCrowd, GROUP_FLOOR, TV_STAGE, type TvCrowd, type TvCrowdScene } from "@/components/venue-screen/crowdSourced/tvCrowd";
import { TvCsTipOff } from "@/components/venue-screen/crowdSourced/TvCsTipOff";
import { createFrameWatchdog, type FxTier } from "@/components/venue-screen/fx/fxQuality";
import type { People } from "@/lib/crowdSourced/live";
import { CROWD_SOURCED_TV_COLORS as C, SCREEN_EASE } from "@/lib/venueScreenBrand";
import type { TvShot } from "@/lib/venueScreenCrowdSourcedRound";

/** An answer longer than this takes the smaller type, and two lines. */
const LONG_LABEL = 12;

/** Below the lit groups: the banner hides only people nobody has guessed, never an answer. */
const BANNER_TOP = GROUP_FLOOR + 30;

/** Between frames while the crowd only stands about. */
const IDLE_GAP_MS: Record<FxTier, number> = { full: 40, lite: 100, off: Infinity };

export const tvCrowdScene = (shot: TvShot): TvCrowdScene => ({
  slots: shot.slots.length,
  groups: shot.slots.flatMap((s, slot) => (s ? [{ slot, count: s.points, tint: s.by ?? ("lit" as const) }] : [])),
  levels: shot.slots.map((s, i) => {
    if (shot.flare) return 0.85;
    if (s) return s.by ? 0.6 : 0.4;
    return i < shot.lit ? 0.16 : 0;
  }),
});

interface Engine {
  crowd: TvCrowd;
  levels: number[];
  shown: number[];
  /** The first scene is put straight there: a screen that has just opened replays nothing. */
  begun: boolean;
  shrugged: string | null;
  draw: (t: number) => void;
  /** Draws now, and keeps going for as long as something moves. */
  wake: () => void;
}

const newEngine = (): Engine => ({
  crowd: createTvCrowd(), levels: [], shown: [], begun: false, shrugged: null, draw: () => undefined, wake: () => undefined,
});

const useCrowdCanvas = (scene: TvCrowdScene, shrugId: string | null, tier: FxTier, pending: boolean) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const tierRef = useRef(tier);
  useEffect(() => {
    const engine = (engineRef.current ??= newEngine());
    const paper = canvas.current;
    const c = paper?.getContext("2d");
    if (!paper || !c) return undefined;
    const sheet: TvSheet | null = createTvSheet();
    if (!sheet) return undefined;
    const watchdog = createFrameWatchdog();
    let slow = false;
    let raf = 0;
    let lastDraw = -Infinity;
    let lastFrame = 0;
    engine.draw = (t) => {
      const k = tierRef.current === "full" ? Math.min(1.5, window.devicePixelRatio || 1) : 1;
      if (paper.width !== Math.round(TV_STAGE.w * k)) {
        paper.width = Math.round(TV_STAGE.w * k);
        paper.height = Math.round(TV_STAGE.h * k);
      }
      // Spotlights ease toward their strength; with effects off they are simply there.
      engine.shown = engine.levels.map((to, i) => {
        const at = engine.shown[i] ?? 0;
        return tierRef.current === "off" || Math.abs(to - at) < 0.02 ? to : at + (to - at) * 0.2;
      });
      drawTvCrowd(c, sheet, engine.crowd.figures(t, !slow && tierRef.current !== "off"), engine.shown, k);
      lastDraw = t;
    };
    const busyAt = (t: number): boolean => engine.crowd.busy(t) || engine.levels.some((to, i) => engine.shown[i] !== to);
    const loop = () => {
      raf = 0;
      const t = performance.now();
      const busy = busyAt(t);
      if (busy && lastFrame && watchdog.sample(t - lastFrame, t)) slow = true;
      lastFrame = busy ? t : 0;
      const gap = slow ? Infinity : IDLE_GAP_MS[tierRef.current];
      if (busy || t - lastDraw >= gap) engine.draw(t);
      if (busy || gap !== Infinity) raf = window.requestAnimationFrame(loop);
    };
    engine.wake = () => {
      engine.draw(performance.now());
      if (!raf) {
        lastFrame = 0;
        watchdog.reset();
        raf = window.requestAnimationFrame(loop);
      }
    };
    engine.wake();
    return () => {
      window.cancelAnimationFrame(raf);
      engine.draw = () => undefined;
      engine.wake = () => undefined;
    };
  }, []);

  const key = JSON.stringify(scene);
  const latest = useRef(scene);
  useEffect(() => {
    latest.current = scene;
    tierRef.current = tier;
  });
  useEffect(() => {
    const engine = engineRef.current;
    if (pending || !engine) return;
    const t = performance.now();
    const animate = engine.begun && tierRef.current !== "off";
    engine.begun = true;
    engine.levels = latest.current.levels;
    engine.crowd.set(latest.current, t, animate);
    if (shrugId && engine.shrugged !== shrugId && animate) engine.crowd.shrug(t);
    engine.shrugged = shrugId;
    engine.wake();
  }, [key, shrugId, pending, tier]);

  return canvas;
};

const Label = ({ slot, slots, shot, animate }: { slot: number; slots: number; shot: TvShot; animate: boolean }) => {
  const answer = shot.slots[slot];
  if (!answer) return null;
  const box = labelBox(slot, slots);
  const long = answer.label.length > LONG_LABEL;
  return (
    <motion.div
      data-slot={slot}
      initial={animate ? { y: 60, scale: 0.5, opacity: 0 } : false}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      transition={{ duration: 0.6, ease: SCREEN_EASE }}
      className="absolute rounded-[20px] border-[3px] px-[10px] py-1 text-center"
      style={{ left: box.left, top: box.top, width: box.width, background: "rgba(10,3,16,0.82)", borderColor: answer.by ? C.team[answer.by] : C.cream }}
    >
      <span className="line-clamp-2 break-words font-black text-white" style={{ fontSize: box.compact ? (long ? 28 : 30) : long ? 32 : 36, lineHeight: 1.15 }}>
        {answer.label}
      </span>
      <span className="flex items-center justify-center gap-2 font-black" style={{ fontSize: box.compact ? 28 : 32, lineHeight: 1.2, color: C.lime }}>
        {answer.by ? (
          <span style={{ color: C.team[answer.by] }}>
            <TeamMark team={answer.by} className="h-[22px] w-[22px]" />
          </span>
        ) : null}
        {answer.points}
      </span>
    </motion.div>
  );
};

/** The middle of the screen: the crowd and its spotlights, the found answers, the Swing, the Tip-Off over it all. */
export const TvCsStage = ({
  shot, people, tier, pending,
}: {
  shot: TvShot;
  people: People;
  tier: FxTier;
  /** The moment isn't decided yet: the crowd waits, so it isn't moved twice. */
  pending: boolean;
}) => {
  const animate = tier !== "off";
  const scene = tvCrowdScene(shot);
  const canvas = useCrowdCanvas(scene, shot.shrugId, tier, pending);
  return (
    <div
      data-testid="tv-cs-stage"
      data-lean={shot.lean ?? undefined}
      className="absolute motion-reduce:!transform-none"
      style={{
        left: STAGE_AT.left,
        top: STAGE_AT.top,
        width: TV_STAGE.w,
        height: TV_STAGE.h,
        transformOrigin: "50% 100%",
        transform: shot.lean ? `rotate(${shot.lean === "walk_ins" ? 2.5 : -2.5}deg) translateX(${shot.lean === "walk_ins" ? 24 : -24}px)` : "none",
        transition: "transform .8s cubic-bezier(.16,1,.3,1)",
      }}
    >
      <canvas ref={canvas} aria-hidden="true" className="absolute left-0 top-0" style={{ width: TV_STAGE.w, height: TV_STAGE.h }} />
      <AnimatePresence initial={false}>
        {shot.slots.map((s, i) => (s && !shot.tipOff ? <Label key={i} slot={i} slots={shot.slots.length} shot={shot} animate={animate} /> : null))}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {shot.banner ? (
          <motion.p
            key={shot.banner.text}
            data-banner
            initial={animate ? { y: -30, scale: 0.9, opacity: 0 } : false}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.45, ease: SCREEN_EASE }}
            className="absolute inset-x-10 rounded-[22px] px-6 py-4 text-center font-black"
            style={{ top: BANNER_TOP, fontSize: 50, background: C.team[shot.banner.team], color: "#1c0a02", zIndex: 4 }}
          >
            {shot.banner.text}
          </motion.p>
        ) : null}
      </AnimatePresence>
      {shot.note ? (
        <p className="absolute left-1/2 -translate-x-1/2 rounded-full px-8 py-2 font-extrabold" style={{ bottom: 20, fontSize: 36, background: C.card, color: C.muted }}>
          {shot.note}
        </p>
      ) : null}
      <AnimatePresence initial={false}>
        {shot.tipOff ? <TvCsTipOff key="tip-off" tipOff={shot.tipOff} people={people} animate={animate} /> : null}
      </AnimatePresence>
    </div>
  );
};
