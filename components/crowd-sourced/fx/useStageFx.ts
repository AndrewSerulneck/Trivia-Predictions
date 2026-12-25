"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createRunner } from "@/components/crowd-sourced/fx/dom";
import { fitPlay, handedOver, playFor, sceneOf } from "@/components/crowd-sourced/fx/plays";
import { crowdSound } from "@/components/crowd-sourced/fx/sound";
import { createStageEngine, reducedMotion, type CrowdStageEngine } from "@/components/crowd-sourced/fx/stage";
import type { PublicView } from "@/lib/crowdSourced/view";
import type { GameNow } from "@/lib/crowdSourced/words";
import { haptic } from "@/lib/haptics";

export interface StageFx {
  root: RefObject<HTMLDivElement | null>;
  stage: CrowdStageEngine;
  /** The two sides are coming in over the first question. Null otherwise. */
  takeover: { onDone: () => void } | null;
  /** Ends the moment being played. Never stops a tap from doing what it would have done. */
  skip: () => void;
}

/**
 * Plays each moment once (docs/crowd-sourced-plan.md Phase 8). It only ever follows the game: the screen has already
 * changed when this runs, no deadline waits for it, and a moment that can't be played leaves the finished picture.
 */
export const useStageFx = (game: GameNow, moments: readonly string[], offsetMs: number): StageFx => {
  const root = useRef<HTMLDivElement>(null);
  const [stage] = useState(createStageEngine);
  const [runner] = useState(createRunner);
  /** The moments whose takeover is over. */
  const [met, setMet] = useState<readonly string[] | null>(null);
  const before = useRef<PublicView | null>(null);
  const heard = useRef<readonly string[] | null>(null);
  const shown = useRef("");
  const playingUntil = useRef(0);

  const stop = useCallback(() => {
    runner.cancel();
    crowdSound.hush();
  }, [runner]);

  useLayoutEffect(() => {
    const { view } = game;
    const prev = before.current;
    const fresh = heard.current !== moments;
    before.current = view;
    heard.current = moments;
    const scene = sceneOf(game);
    const key = JSON.stringify(scene);
    const moved = prev?.phaseKey !== view.phaseKey;
    const whole = fresh ? playFor(prev, game, moments) : handedOver(prev, game);
    if (!whole && !moved && key === shown.current) return;
    shown.current = key;
    const left = view.deadlineAt === null ? Infinity : view.deadlineAt - (Date.now() + offsetMs);
    const play = whole ? fitPlay(whole, left) : null;
    if (moved || play) stop();
    playingUntil.current = play ? performance.now() + play.lengthMs : 0;
    stage.show(scene, play);
    if (whole?.haptic) haptic(whole.haptic);
    if (!play || document.hidden) return;
    crowdSound.play(play.sounds);
    if (root.current) runner.run(root.current, play.dom, reducedMotion());
  }, [game, moments, offsetMs, runner, stage, stop]);

  const takeover = moments !== met && game.view.phase === "board_intro" && moments.includes("board:1:intro");
  const onDone = useCallback(() => setMet(moments), [moments]);

  const skip = useCallback(() => {
    if (performance.now() >= playingUntil.current) return;
    playingUntil.current = 0;
    stop();
    stage.settle();
    // The lamps and the lean are the browser's own transitions.
    for (const animation of root.current?.getAnimations?.({ subtree: true }) ?? []) {
      if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
    }
    setMet(moments);
  }, [moments, stage, stop]);

  useEffect(() => {
    const onHidden = () => {
      if (!document.hidden) return;
      runner.cancel();
      crowdSound.rest();
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      runner.cancel();
      crowdSound.rest();
    };
  }, [runner]);

  return { root, stage, takeover: takeover ? { onDone } : null, skip };
};
