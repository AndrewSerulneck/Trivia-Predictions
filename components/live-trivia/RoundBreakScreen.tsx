"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { EmceeTypeInAnnouncement } from "@/components/animations/EmceeTypeInAnnouncement";
import { LiveTriviaLeaderboardRow } from "@/components/animations/LiveTriviaLeaderboardRow";
import type { LeaderboardEntry, LiveState } from "@/components/live-trivia/types";
import { RankBadge } from "@/components/trivia/RankBadge";

function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// Derives each player's rank change vs the standings as of the previous round
// (positive = moved up). Computed from the displayed entries' round points, so it
// is approximate when players sit outside the returned set.
function computeRankMovement(entries: LeaderboardEntry[]): Map<string, number> {
  const previousRankByUser = new Map<string, number>();
  const previousStandings = entries
    .map((entry) => ({ userId: entry.userId, previousTotal: entry.totalPoints - entry.pointsThisRound }))
    .sort((a, b) => b.previousTotal - a.previousTotal);

  let previousPoints: number | null = null;
  let previousRank = 0;
  previousStandings.forEach((entry, index) => {
    const rank = previousPoints !== null && entry.previousTotal === previousPoints ? previousRank : index + 1;
    previousPoints = entry.previousTotal;
    previousRank = rank;
    previousRankByUser.set(entry.userId, rank);
  });

  const movement = new Map<string, number>();
  for (const entry of entries) {
    const before = previousRankByUser.get(entry.userId);
    if (before != null) movement.set(entry.userId, before - entry.rank);
  }
  return movement;
}

/** Between rounds: when the next one starts, and the leaderboard. */
export const RoundBreakScreen = ({ state, viewerId }: { state: LiveState; viewerId: string }) => {
  // Rank movement is only meaningful once at least one full round precedes the
  // round that just completed.
  const rankMovement = useMemo(() => {
    if ((state.currentRound ?? 0) < 2) return new Map<string, number>();
    return computeRankMovement(state.leaderboard ?? []);
  }, [state.leaderboard, state.currentRound]);

  return (
    <motion.section
      initial={{ opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -28 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4"
    >
      {/* Header: round label + title + break countdown (no card border — sits on page bg) */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-caption font-black uppercase tracking-[0.16em] text-fuchsia-400">
            {typeof state.currentRound === "number" && state.totalRounds
              ? `Round ${state.currentRound} of ${state.totalRounds} · Intermission`
              : "Intermission"}
          </p>
          <p className="mt-1 text-[1.75rem] font-black leading-tight text-white">
            Next round begins in
          </p>
        </div>
        <div className="shrink-0 pt-0.5 text-right">
          <p className="text-caption font-black uppercase tracking-[0.16em] text-amber-500">Break</p>
          <p className="text-3xl font-black tabular-nums leading-none text-amber-300">
            {formatMmSs(state.secondsRemaining)}
          </p>
        </div>
      </div>

      {/* Round category tabs */}
      {(typeof state.currentRound === "number" || typeof state.upcomingRoundNumber === "number") ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {typeof state.currentRound === "number" ? (
            <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/50 px-3 py-2 text-caption font-black uppercase tracking-[0.1em] text-slate-400">
              R{state.currentRound}
              {state.currentRoundCategory ? <span className="ml-1 text-slate-500">· {state.currentRoundCategory}</span> : null}
            </div>
          ) : null}
          {typeof state.upcomingRoundNumber === "number" ? (
            <div
              className="flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-caption font-black uppercase tracking-[0.1em] text-fuchsia-200"
              style={{ borderColor: "rgba(168,85,247,0.6)", background: "rgba(88,28,135,0.35)" }}
            >
              R{state.upcomingRoundNumber}
              {state.upcomingRoundCategory ? <span className="ml-1">· {state.upcomingRoundCategory} ↑</span> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Divider */}
      <div className="h-px w-full bg-slate-800" />

      {/* Emcee announcement */}
      <EmceeTypeInAnnouncement text={state.emceeAnnouncement} />

      {/* In-game leaderboard (this game only, not lifetime venue points) */}
      {state.leaderboard && state.leaderboard.length > 0 ? (
        <div
          key={state.currentRound ?? "lb"}
          className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <p className="text-caption font-black uppercase tracking-[0.16em] text-slate-400">Leaderboard</p>
            <p className="text-caption font-bold uppercase tracking-[0.12em] text-slate-600">This game only</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="text-caption font-black uppercase tracking-[0.1em] text-slate-500">
                  <th className="px-3 py-2">Rank</th>
                  <th className="px-3 py-2">Player</th>
                  {Array.from({ length: state.currentRound ?? 0 }, (_, i) => (
                    <th key={i + 1} className="px-2 py-2 text-right tabular-nums">
                      R{i + 1}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {state.leaderboard.slice(0, 10).map((player, index) => (
                  <LiveTriviaLeaderboardRow
                    key={player.userId}
                    player={player}
                    index={index}
                    isViewer={Boolean(viewerId) && player.userId === viewerId}
                    movement={rankMovement.get(player.userId) ?? 0}
                    currentRound={state.currentRound ?? 0}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {/* Viewer outside the top 10 — minimal rank row (full row data not in state) */}
          {state.viewerRank && state.viewerRank > 10 ? (
            <div className="flex items-center gap-2 border-t border-slate-800 bg-fuchsia-950/30 px-3 py-2.5 ring-1 ring-inset ring-fuchsia-500/50">
              <RankBadge rank={state.viewerRank} />
              <span className="rounded bg-fuchsia-500 px-1.5 py-0.5 text-caption font-black uppercase tracking-wide text-white">
                You
              </span>
              <span className="text-xs font-semibold text-slate-400">
                You&apos;re ranked #{state.viewerRank} this game
              </span>
            </div>
          ) : null}
        </div>
      ) : null}
    </motion.section>
  );
};
