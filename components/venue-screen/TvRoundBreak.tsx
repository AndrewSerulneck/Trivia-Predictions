"use client";

import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AutoScaleToFit } from "@/components/venue-screen/AutoScaleToFit";
import { enterFrom } from "@/components/venue-screen/fx/enter";
import { StillGlow } from "@/components/venue-screen/fx/StillGlow";
import { pointIn, stageScale, useFx } from "@/components/venue-screen/fx/useFx";
import { EmptyBoard } from "@/components/venue-screen/TvEmptyBoard";
import { SCREEN_COLORS, SCREEN_EASE as EASE, getPodiumAccent, withAlpha } from "@/lib/venueScreenBrand";

/* ------------------------------------------------------------------ *
 * <TvRoundBreak />
 * The intermission between questions/rounds on the Live Trivia TV feed.
 *
 * Two animation scopes, deliberately separated:
 *   - The title, clock and list fade and slide in ONCE per round (keyed on round).
 *   - Leaderboard rows stay mounted across polls so framer-motion `layout`
 *     can slide them to new places, and only when the order changes: without
 *     `layoutDependency` it measures every row on every clock tick.
 *
 * Authored via Claude Web UI (Prompt B), integrated into the venue screen.
 * The countdown is derived PURELY from `nowMs`/`updatedAtMs` (both plain
 * numbers already ticking once a second in VenueScreenClient) rather than
 * calling `Date.now()` locally, as this project's hooks lint requires (see
 * TvQuestionReveal). Nothing loops: a TV stick holds this screen for minutes
 * (docs/tv-live-game-polish-plan.md Phase 3).
 * ------------------------------------------------------------------ */

export type LeaderboardEntry = {
  id: string;
  name: string;
  score: number;
  /** Rank before this round, for the movement chip. Optional. */
  previousRank?: number;
};

export type TvRoundBreakProps = {
  roundNumber: number;
  leaderboard: LeaderboardEntry[];
  secondsRemaining: number;
  /** The parent's ticking clock (VenueScreenClient's `nowMs`). */
  nowMs: number;
  /** Server timestamp the current state (incl. secondsRemaining) was computed at. */
  updatedAtMs: number;
  totalRounds?: number;
  /** Rows shown before the list is capped. */
  maxRows?: number;
  /** The game's stable id; scopes "who led last time" for the coin pop when a player takes 1st (plan §4 Phase 5). */
  gameId?: string;
};

const GRADIENT = `linear-gradient(90deg, ${SCREEN_COLORS.cyan500} 0%, ${SCREEN_COLORS.blue600} 52%, ${SCREEN_COLORS.violet600} 100%)`;

// Podium accents come from the shared getPodiumAccent() (lib/venueScreenBrand.ts)
// rather than a hand-rolled gold/silver/bronze copy — see CATEGORY_TEST.md's
// counterpart note in TvBlitzResults.tsx for why Category Blitz's podium
// deliberately stays out of this centralization (its 2nd/3rd intentionally use
// the Blitz fuchsia/violet family instead of literal metals).
const PODIUM_WASH_ALPHA = [0.12, 0.09, 0.1];

/** When a new leader's coins pop, after the panel appears: the list has settled by then. */
const LEADER_POP_MS = 700;

function urgency(seconds: number) {
  if (seconds <= 5) return { main: "#ef4444", glow: "#fca5a5" };
  if (seconds <= 10) return { main: SCREEN_COLORS.amber500, glow: SCREEN_COLORS.amber400 };
  return { main: SCREEN_COLORS.cyan400, glow: SCREEN_COLORS.cyan500 };
}

export function TvRoundBreak({
  roundNumber,
  leaderboard,
  secondsRemaining,
  nowMs,
  updatedAtMs,
  totalRounds,
  maxRows = 8,
  gameId,
}: TvRoundBreakProps) {
  const reduceMotion = useReducedMotion();
  const still = Boolean(reduceMotion);
  const fx = useFx();

  /* Countdown interpolated purely from props (see file header). */
  const elapsedSinceUpdate = Math.max(0, (nowMs - updatedAtMs) / 1000);
  const live = Math.max(0, secondsRemaining - elapsedSinceUpdate);
  const shown = Math.ceil(live - 0.001);
  const tone = urgency(live);

  const ranked = useMemo(
    () => [...leaderboard].sort((a, b) => b.score - a.score).slice(0, maxRows),
    [leaderboard, maxRows],
  );
  const order = ranked.map((entry) => entry.id).join("|");

  // A player who moves into 1st since the last round break gets a coin pop on their row. The previous leader is
  // remembered by the fx engine for the page's life, so a reload (nothing remembered) never pops. If the panel goes
  // away (or re-runs) before the pop, the old leader is put back so the change isn't used up unseen.
  const leaderId = ranked[0]?.id;
  const leaderRowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!gameId || !leaderId) return undefined;
    const previous = fx.remember(`leader:${gameId}`, leaderId);
    if (previous === undefined || previous === leaderId) return undefined;
    let popped = false;
    const id = window.setTimeout(() => {
      popped = true;
      fx.burst({ key: `${gameId}:${roundNumber}:first:${leaderId}`, at: pointIn(leaderRowRef.current, 0.16), size: 300 * stageScale(), coins: 9, sparks: 14, gravity: false });
    }, LEADER_POP_MS);
    return () => {
      window.clearTimeout(id);
      if (!popped) fx.remember(`leader:${gameId}`, previous);
    };
  }, [fx, gameId, leaderId, roundNumber]);

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden" style={{ color: "#f8fafc" }}>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(1000px 620px at 8% -10%, rgba(6,182,212,0.15), transparent 60%)," +
            "radial-gradient(900px 640px at 96% 108%, rgba(124,58,237,0.20), transparent 62%)",
        }}
      />

      <div className="absolute inset-x-0 top-0" style={{ height: 10, background: GRADIENT }} />

      <AutoScaleToFit className="relative flex flex-col" style={{ padding: "40px 96px 36px" }}>
        {/* ---- Title + countdown ---- */}
        <div className="flex items-start justify-between" style={{ gap: 56 }}>
          <div key={`title-${roundNumber}`}>
            <motion.div
              className="flex items-center"
              style={{ gap: 18 }}
              {...enterFrom({ x: -40 }, still)}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <span style={{ width: 14, height: 14, borderRadius: 999, background: GRADIENT }} />
              <span
                style={{
                  fontSize: 30,
                  fontWeight: 800,
                  letterSpacing: "0.32em",
                  textTransform: "uppercase",
                  color: SCREEN_COLORS.cyan300,
                }}
              >
                Round {roundNumber}
                {totalRounds ? ` of ${totalRounds}` : ""} complete
              </span>
            </motion.div>

            <motion.h1
              style={{
                fontSize: 88,
                fontWeight: 900,
                lineHeight: 1,
                letterSpacing: "-0.035em",
                marginTop: 10,
              }}
              {...enterFrom({ x: -40 }, still)}
              transition={{ duration: 0.5, ease: EASE, delay: 0.06 }}
            >
              Round break
            </motion.h1>
          </div>

          {/* Countdown to the next round */}
          <motion.div
            key={`clock-${roundNumber}`}
            className="flex shrink-0 flex-col items-end"
            {...enterFrom({ y: -28 }, still)}
            transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
          >
            <span
              style={{
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: "0.3em",
                textTransform: "uppercase",
                color: "#94a3b8",
              }}
            >
              Next round in
            </span>
            <div className="relative flex items-baseline" style={{ gap: 14, marginTop: 6 }}>
              <StillGlow color={`${tone.glow}2e`} inset="-34px -50px" />
              <span
                className="relative"
                style={{
                  fontSize: 112,
                  fontWeight: 900,
                  lineHeight: 0.9,
                  color: tone.main,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {shown}
              </span>
              <span style={{ fontSize: 40, fontWeight: 800, color: "#94a3b8" }}>s</span>
            </div>
          </motion.div>
        </div>

        {/* ---- Leaderboard ----
            One fade and slide for the whole list, once per round; rows survive
            polls so `layout` can slide them when places change. */}
        <motion.div
          key={`board-${roundNumber}`}
          className="flex flex-1 flex-col"
          style={{ gap: 8, marginTop: 22 }}
          // Sideways, never down: an offset past the bottom edge makes AutoScaleToFit shrink the panel.
          {...enterFrom({ x: -40 }, still)}
          transition={{ duration: 0.55, ease: EASE, delay: 0.14 }}
        >
          {ranked.length === 0 ? <EmptyBoard /> : null}
          <AnimatePresence initial={false}>
            {ranked.map((entry, i) => {
              const accent = i < 3 ? getPodiumAccent(i + 1) : null;
              const podium = accent ? { ring: accent.ring, text: accent.text, wash: withAlpha(accent.text, PODIUM_WASH_ALPHA[i]) } : null;
              const delta = entry.previousRank != null ? entry.previousRank - (i + 1) : 0;

              return (
                <motion.div
                  key={entry.id}
                  ref={i === 0 ? leaderRowRef : undefined}
                  layout={still ? false : "position"}
                  layoutDependency={order}
                  className="flex items-center"
                  style={{
                    gap: 32,
                    padding: "0 40px",
                    height: podium ? 86 : 72,
                    borderRadius: 20,
                    background: podium ? podium.wash : "rgba(15,23,42,0.55)",
                    border: `1px solid ${podium ? podium.ring : "rgba(148,163,184,0.14)"}`,
                    boxShadow: podium ? `inset 4px 0 0 0 ${podium.text}` : "none",
                  }}
                  initial={still ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={still ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.5, ease: EASE, layout: { duration: 0.65, ease: EASE } }}
                >
                  <span
                    style={{
                      width: 72,
                      fontSize: podium ? 62 : 50,
                      fontWeight: 900,
                      lineHeight: 1,
                      color: podium ? podium.text : "#94a3b8",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {i + 1}
                  </span>

                  <span
                    className="flex-1 truncate"
                    style={{ fontSize: podium ? 54 : 46, fontWeight: podium ? 800 : 700, letterSpacing: "-0.01em" }}
                  >
                    {entry.name}
                  </span>

                  {delta !== 0 && (
                    <span
                      style={{
                        fontSize: 26,
                        fontWeight: 800,
                        letterSpacing: "0.04em",
                        color: delta > 0 ? SCREEN_COLORS.emerald300 : "#94a3b8",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {delta > 0 ? `▲ ${delta}` : `▼ ${Math.abs(delta)}`}
                    </span>
                  )}

                  <span
                    style={{
                      minWidth: 190,
                      textAlign: "right",
                      fontSize: podium ? 58 : 50,
                      fontWeight: 900,
                      color: podium ? podium.text : "#f8fafc",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {entry.score.toLocaleString()}
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      </AutoScaleToFit>
    </div>
  );
}
