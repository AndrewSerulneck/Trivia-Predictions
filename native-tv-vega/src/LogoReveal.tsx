import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, useWindowDimensions } from "react-native";
import bright from "../assets/image/htc_reveal_bright_v1.webp";
import glint from "../assets/image/htc_reveal_glint_v1.webp";
import glow from "../assets/image/htc_reveal_glow_v1.webp";
import logo from "../assets/image/htc_reveal_logo_v1.webp";
import type { RevealPhase } from "./revealGate";
import {
  holdGlowCurve,
  REVEAL_BOXES,
  REVEAL_FADE_MS,
  REVEAL_HOLD_GLOW,
  REVEAL_MIN_MS,
  REVEAL_STAGE,
  REVEAL_START_TIMEOUT_MS,
  revealCurve,
  type RevealCurve,
  type RevealLayer,
} from "./revealTimeline";
import { CANVAS, FocusCatcher } from "./Screens";

// Draws the logo reveal over the WebView (docs/tv-logo-reveal-plan.md Phase 4): an opaque navy cover and four bundled
// pictures. One native-driven clock moves them all, so a busy JavaScript thread can't make it stutter. It only draws:
// useRevealCover.ts decides when it goes. A new `key` for every appearance.

const PICTURES = 4;

type Props = {
  phase: RevealPhase;
  /** The WebView exists: creating it can hold up the first frames. */
  canStart: boolean;
  /** "Can't connect." fades in over the frozen logo instead of the cover fading out: what's behind may be an error page. */
  offline: boolean;
  onPlaying: () => void;
  onUnusable: () => void;
};

const turns = ({ inputRange, outputRange }: RevealCurve) => ({ inputRange, outputRange: outputRange.map((deg) => `${deg}deg`) });

const createMovement = (stage: number) => {
  const clock = new Animated.Value(0);
  const breath = new Animated.Value(0);
  const read = (curve: { inputRange: number[]; outputRange: number[] | string[] }) =>
    clock.interpolate({ ...curve, extrapolate: "clamp" });
  const move = (layer: RevealLayer) => {
    const { inputRange, outputRange } = revealCurve(layer, "x");
    return { translateX: read({ inputRange, outputRange: outputRange.map((x) => x * stage) }) };
  };
  const turn = (layer: RevealLayer) => ({ rotate: read(turns(revealCurve(layer, "rotate"))) });
  const size = (layer: RevealLayer) => ({ scale: read(revealCurve(layer, "scale")) });
  const opacity = (layer: RevealLayer) => read(revealCurve(layer, "opacity"));
  return {
    clock,
    breath,
    fade: new Animated.Value(1),
    glow: { opacity: Animated.multiply(opacity("glow"), breath.interpolate(holdGlowCurve())) },
    logo: { opacity: opacity("logo"), transform: [size("logo")] },
    band: { transform: [move("band"), turn("band")] },
    // Undoes the band's turn before its own move, or the logo swims inside the light.
    bright: { transform: [turn("bright"), move("bright")] },
    glint: { opacity: opacity("glint"), transform: [turn("glint"), size("glint")] },
  };
};

/** A layer's box, centred on its parent's centre. */
const boxStyle = (layer: RevealLayer, parent: { width: number; height: number }, stage: number) => {
  const { width, height, x, y } = REVEAL_BOXES[layer];
  return {
    position: "absolute" as const,
    left: ((parent.width - width) / 2 + x) * stage,
    top: ((parent.height - height) / 2 + y) * stage,
    width: width * stage,
    height: height * stage,
  };
};

export const LogoReveal = ({ phase, canStart, offline, onPlaying, onUnusable }: Props) => {
  const { width, height } = useWindowDimensions();
  const stage = Math.min(width / REVEAL_STAGE.width, height / REVEAL_STAGE.height);
  const [movement] = useState(() => createMovement(stage));
  const [picturesReady, setPicturesReady] = useState(false);
  const loaded = useRef(new Set<RevealLayer>());
  const settled = useRef(false);
  const parked = phase === "parked";

  const giveUp = useCallback(() => {
    if (settled.current) return;
    settled.current = true;
    onUnusable();
  }, [onUnusable]);

  useEffect(() => {
    if (picturesReady || parked) return;
    const timer = setTimeout(giveUp, REVEAL_START_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [giveUp, parked, picturesReady]);

  useEffect(() => {
    if (!picturesReady || !canStart || phase !== "up" || settled.current) return;
    let frame = requestAnimationFrame(() => {
      // The second frame: the first one drew the pictures, still invisible.
      frame = requestAnimationFrame(() => {
        settled.current = true;
        Animated.timing(movement.clock, {
          toValue: REVEAL_MIN_MS,
          duration: REVEAL_MIN_MS,
          easing: Easing.linear,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (!finished) return;
          Animated.loop(
            Animated.timing(movement.breath, {
              toValue: 1,
              duration: REVEAL_HOLD_GLOW.periodMs,
              easing: Easing.linear,
              useNativeDriver: true,
            }),
          ).start();
        });
        onPlaying();
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [canStart, movement, onPlaying, phase, picturesReady]);

  useEffect(() => {
    if (phase !== "lifting") return;
    if (offline) {
      movement.clock.stopAnimation();
      movement.breath.stopAnimation();
      return;
    }
    Animated.timing(movement.fade, {
      toValue: 0,
      duration: REVEAL_FADE_MS,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [movement, offline, phase]);

  useEffect(
    () => () => {
      movement.clock.stopAnimation();
      movement.breath.stopAnimation();
      movement.fade.stopAnimation();
    },
    [movement],
  );

  const picture = (layer: RevealLayer) => ({
    onLoad: () => {
      loaded.current.add(layer);
      if (loaded.current.size === PICTURES) setPicturesReady(true);
    },
    onError: giveUp,
    fadeDuration: 0,
  });
  const screen = { width: width / stage, height: height / stage };
  const { logo: logoBox, band: bandBox } = REVEAL_BOXES;

  return (
    <Animated.View style={[styles.cover, { opacity: movement.fade }]}>
      {parked ? null : (
        <>
          <Animated.Image source={glow} {...picture("glow")} style={[boxStyle("glow", screen, stage), movement.glow]} />
          <Animated.View style={[boxStyle("logo", screen, stage), movement.logo]}>
            <Animated.Image source={logo} {...picture("logo")} style={boxStyle("logo", logoBox, stage)} />
            <Animated.View style={[boxStyle("band", logoBox, stage), styles.window, movement.band]}>
              <Animated.Image source={bright} {...picture("bright")} style={[boxStyle("bright", bandBox, stage), movement.bright]} />
            </Animated.View>
            <Animated.Image source={glint} {...picture("glint")} style={[boxStyle("glint", logoBox, stage), movement.glint]} />
          </Animated.View>
        </>
      )}
      {offline && phase === "lifting" ? null : <FocusCatcher />}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: CANVAS, overflow: "hidden" },
  window: { overflow: "hidden" },
});
