"use client";

import { useMemo, type ReactNode } from "react";
import { motion } from "framer-motion";
import { formatShortCountdown } from "@/components/live-trivia/formatCountdown";
import type { LeaderboardEntry, LiveState } from "@/components/live-trivia/types";
import { backBy } from "@/lib/liveTriviaBreak";

/** Longer than this, a category needs smaller letters. */
const LONG_CATEGORY = 18;
/** Room for the sponsor banner, while there is one: it lies over the bottom of the screen. */
const ABOVE_BANNER = "[html:has(.tp-mobile-adhesion-ad)_&]:pb-[124px]";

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

const Movement = ({ places }: { places: number }) =>
  places ? (
    <span className={`ml-[6px] whitespace-nowrap text-footnote font-black tabular-nums ${places > 0 ? "text-emerald-400" : "text-rose-400"}`}>
      {places > 0 ? "▲" : "▼"}
      {Math.abs(places)}
    </span>
  ) : null;

const Row = ({ index, rank, name, movement = 0, round, total, isViewer }: {
  index: number; rank: number; name: string; movement?: number; round?: number; total?: number; isViewer: boolean;
}) => {
  const faint = isViewer ? "text-white" : "text-slate-400";
  return (
    <motion.tr
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.06, duration: 0.3, ease: "easeOut" }}
      data-viewer-row={isViewer || undefined}
      className={`h-[40px] ${isViewer ? "bg-cyan-900" : ""}`}
    >
      <td className={`rounded-l-[10px] pl-[10px] ${faint}`}>{rank}</td>
      <td className="font-extrabold leading-tight text-white [overflow-wrap:anywhere]">
        {name}
        <Movement places={movement} />
      </td>
      <td className={`text-right ${faint}`}>{round === undefined ? null : `+${round}`}</td>
      <td className="rounded-r-[10px] pr-[10px] text-right font-extrabold text-white">{total}</td>
    </motion.tr>
  );
};

/** Between rounds: when to be back and what is next, which never move, then the top 10. */
export const RoundBreakScreen = ({ state, viewerId, viewerName, secondsLeft, endsAt, popUp, ad }: {
  state: LiveState;
  viewerId: string;
  viewerName: string;
  secondsLeft: number;
  endsAt: number;
  popUp: ReactNode;
  /** Lies over the leaderboard, or null. */
  ad: ReactNode;
}) => {
  const board = useMemo(() => (state.leaderboard ?? []).slice(0, 10), [state.leaderboard]);
  // Rank movement is only meaningful once at least one full round precedes the
  // round that just completed.
  const movement = useMemo(
    () => ((state.currentRound ?? 0) < 2 ? new Map<string, number>() : computeRankMovement(board)),
    [board, state.currentRound]
  );
  const category = state.upcomingRoundCategory ?? "";
  const isOnBoard = board.some((player) => player.userId === viewerId);

  return (
    <motion.section
      initial={{ opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -28 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-full flex-col px-[16px]"
    >
      {/* After the last round there is no next one. */}
      {state.upcomingRoundNumber && !state.isFinalResultsWindow ? (
        <div className="shrink-0 pb-[14px] text-center [@media(max-height:600px)]:pb-[8px]">
          {/* `relative`: the digits' own box is taller than they are, and would lie over it. */}
          <p className="relative text-[20px] font-bold leading-tight text-slate-300">Round {state.upcomingRoundNumber} starts in</p>
          <p role="timer" className="text-[112px] font-black leading-[0.98] tabular-nums tracking-[-0.03em] text-white [@media(max-height:600px)]:text-[92px]">
            {formatShortCountdown(secondsLeft)}
          </p>
          {endsAt ? <p className="text-[21px] font-extrabold leading-tight text-white">Back by {backBy(endsAt)}</p> : null}
          {category ? (
            <p className={`mt-[10px] font-black leading-[1.08] text-cyan-300 [@media(max-height:600px)]:mt-[6px] ${category.length > LONG_CATEGORY ? "text-[29px]" : "text-[36px]"}`}>
              {category}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1">
        <div className={`h-full touch-pan-y overflow-y-auto pb-[16px] ${ABOVE_BANNER}`}>
          {board.length ? (
            <table key={state.currentRound ?? "board"} className="w-full table-fixed border-separate border-spacing-0 text-left text-[17px] font-bold tabular-nums">
              <thead>
                <tr className="h-[24px] text-[14px] text-slate-400">
                  <th className="w-[42px]"><span className="sr-only">Place</span></th>
                  <th><span className="sr-only">Player</span></th>
                  <th className="w-[56px] text-right">Round</th>
                  <th className="w-[62px] pr-[10px] text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {board.map((player, index) => (
                  <Row
                    key={player.userId}
                    index={index}
                    rank={player.rank}
                    name={player.username}
                    movement={movement.get(player.userId)}
                    round={player.pointsThisRound}
                    total={player.totalPoints}
                    isViewer={Boolean(viewerId) && player.userId === viewerId}
                  />
                ))}
                {state.viewerRank && !isOnBoard ? <Row index={board.length} rank={state.viewerRank} name={viewerName || "You"} isViewer /> : null}
              </tbody>
            </table>
          ) : null}
        </div>
        <div className={`pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden pb-[14px] ${ABOVE_BANNER}`}>{popUp}</div>
        {ad ? <div className={`absolute -inset-x-[16px] inset-y-0 bg-slate-950 ${ABOVE_BANNER}`}>{ad}</div> : null}
      </div>
    </motion.section>
  );
};
