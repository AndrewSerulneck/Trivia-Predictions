"use client";

import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { enterFrom, move } from "@/components/venue-screen/fx/enter";
import { StillGlow } from "@/components/venue-screen/fx/StillGlow";
import { stageScale, useFxAt, useFxMoment } from "@/components/venue-screen/fx/useFx";
import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import { SCREEN_COLORS, SCREEN_EASE as EASE } from "@/lib/venueScreenBrand";

/* ------------------------------------------------------------------ *
 * <TvGoLiveTakeover />
 * The 1.8s moment when a venue screen flips from attract mode into a
 * live game. Renders over the game content and removes itself.
 *
 * Authored via Claude Web UI (Prompt H), integrated into the venue screen.
 *
 * Category Blitz color note: the shared authoring preamble said "Category
 * Blitz is emerald," which was stale — this codebase's actual Blitz brand
 * identity is fuchsia → violet (`--ht-game-blitz` in app/globals.css,
 * `CATEGORY_BLITZ_THEME` in lib/venueScreenBrand.ts), corrected here from
 * the same emerald mismatch already fixed in Prompts D and E. Kept as
 * originally authored (fuchsia) — it's the one that's actually on-brand.
 *
 * "Fire once, never replay" is handled ENTIRELY by the caller
 * (VenueScreenClient), not by this component: the caller only mounts
 * <TvGoLiveTakeover> when it client-detects a genuine idle → live
 * transition on a poll AFTER the first (so a page load/reload straight
 * into an already-live game never mounts it), and unmounts it itself via
 * `onComplete`. That sidesteps the original design's local `Date.now()`
 * staleness check and `done` state entirely — both would have required
 * calling `Date.now()` or mutating a ref during render, which this
 * project's stricter hooks lint forbids (see TvQuestionReveal for the same
 * class of fix elsewhere). The one remaining effect below only starts a
 * timer whose callback (not the effect body) calls `onComplete` — the same
 * safe "subscription" pattern already used throughout this codebase.
 *
 * Kept light for TV sticks (docs/tv-live-game-polish-plan.md Phase 3): one
 * wipe, no flash, no blur. The game's own panel mounts only when this is
 * nearly done (GO_LIVE_PANEL_MOUNT_MS), so the two never animate together.
 * ------------------------------------------------------------------ */

export type GameLabel = "Live Trivia" | "Category Blitz" | typeof SNATCHPHRASE_NAME;

export type TvGoLiveTakeoverProps = {
  gameLabel: GameLabel;
  venueName: string;
  onComplete?: () => void;
  /** The takeover's identity (the caller's `liveTakeover.key`); keys its burst so it fires once. */
  momentKey?: string | number;
};

const TOTAL = 1.85; // seconds, end to end

/** Spark mix per game for the mini stinger burst (coins stay gold, as in the ads). */
const SPARKS: Record<GameLabel, readonly string[]> = {
  "Live Trivia": ["#67e8f9", "#22d3ee", "#a5b4fc", "#fde68a"],
  "Category Blitz": ["#f0abfc", "#e879f9", "#c4b5fd", "#fde68a"],
  [SNATCHPHRASE_NAME]: ["#fcd34d", "#fbbf24", "#a5b4fc", "#fde68a"],
};

const RAMPS: Record<GameLabel, [string, string, string]> = {
  "Live Trivia": [SCREEN_COLORS.cyan500, SCREEN_COLORS.blue600, SCREEN_COLORS.violet600],
  "Category Blitz": [SCREEN_COLORS.fuchsia400, SCREEN_COLORS.violet500, SCREEN_COLORS.violet600],
  [SNATCHPHRASE_NAME]: [SCREEN_COLORS.amber500, SCREEN_COLORS.violet500, SCREEN_COLORS.violet600],
};

export function TvGoLiveTakeover({ gameLabel, venueName, onComplete, momentKey }: TvGoLiveTakeoverProps) {
  const reduceMotion = useReducedMotion();
  const still = Boolean(reduceMotion);
  // A mini version of the stinger's burst (no tagline) at the end of the wipe, in the game's colours.
  const moment = useFxMoment(momentKey !== undefined ? `golive:${momentKey}` : null);
  useFxAt(moment, 340, (fx) => {
    fx.burst({
      key: `golive:${momentKey}:burst`, size: 440 * stageScale(), coins: 9, sparks: 16, shockwave: true,
      sparkColors: SPARKS[gameLabel] ?? SPARKS["Live Trivia"],
    });
  });
  const ramp = RAMPS[gameLabel] ?? RAMPS["Live Trivia"];
  const gradient = `linear-gradient(115deg, ${ramp[0]} 0%, ${ramp[1]} 52%, ${ramp[2]} 100%)`;

  // The caller mounts/unmounts this component to control its lifetime; this
  // effect only starts the "let the caller know we're done" timer.
  useEffect(() => {
    const id = window.setTimeout(() => onComplete?.(), TOTAL * 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires once per mount, by design
  }, []);

  return (
    <motion.div
      className="absolute inset-0 overflow-hidden"
      style={{
        zIndex: 60,
        background: SCREEN_COLORS.canvas,
        color: "#f8fafc",
        transformOrigin: "center",
      }}
      initial={{ opacity: 1, transform: move() }}
      animate={{ opacity: [1, 1, 0], transform: [move(), move(), move({ scale: still ? 1 : 0.93 })] }}
      // An easing per step: a single one is stretched over the whole 1.85 s, which faded the title out after 0.7 s.
      transition={{ duration: TOTAL, times: [0, 0.86, 1], ease: ["linear", "easeIn"] }}
    >
      {/* ---- Wipe: the game's colours sweep across once ---- */}
      <motion.div
        className="absolute inset-0 origin-left"
        style={{ background: gradient }}
        initial={{ transform: reduceMotion ? "scaleX(1)" : "scaleX(0)" }}
        animate={{ transform: "scaleX(1)" }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.42, ease: [0.7, 0, 0.24, 1] }}
      />

      {/* Vignette so the huge type stays readable over the gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(1400px 900px at 50% 50%, rgba(2,6,23,0) 0%, rgba(2,6,23,0.42) 78%, rgba(2,6,23,0.62) 100%)",
        }}
      />

      {/* ---- Content ---- */}
      <div className="relative flex h-full flex-col items-center justify-center" style={{ gap: 18 }}>
        <motion.div
          className="flex items-center"
          style={{ gap: 22 }}
          {...enterFrom({ y: 26 }, still)}
          transition={{ duration: 0.45, ease: EASE, delay: reduceMotion ? 0 : 0.44 }}
        >
          <span className="relative" style={{ width: 18, height: 18, borderRadius: 999, background: "#ffffff" }}>
            <StillGlow color="rgba(255,255,255,0.6)" inset="-20px" />
          </span>
          <span style={{ fontSize: 40, fontWeight: 900, letterSpacing: "0.44em", textTransform: "uppercase" }}>We&apos;re live</span>
        </motion.div>

        <motion.div
          className="relative"
          style={{
            fontSize: 148,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: "-0.045em",
            textAlign: "center",
            padding: "0 80px",
          }}
          {...enterFrom({ scale: 1.32 }, still)}
          transition={{ duration: 0.58, ease: EASE, delay: reduceMotion ? 0 : 0.5 }}
        >
          <StillGlow color="rgba(255,255,255,0.2)" inset="-110px -60px" />
          <span className="relative">{gameLabel}</span>
        </motion.div>

        <motion.div
          style={{ fontSize: 52, fontWeight: 800, letterSpacing: "-0.01em", color: "rgba(248,250,252,0.86)", textAlign: "center", padding: "0 80px" }}
          {...enterFrom({ y: 30 }, still)}
          transition={{ duration: 0.5, ease: EASE, delay: reduceMotion ? 0 : 0.66 }}
        >
          {venueName}
        </motion.div>
      </div>
    </motion.div>
  );
}
