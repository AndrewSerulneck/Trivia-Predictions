"use client";

import { InviteFriendButton } from "@/components/social-share/InviteFriendButton";
import { StoryShareLauncher } from "@/components/social-share/StoryShareLauncher";
import { RankBadge } from "@/components/trivia/RankBadge";
import type { FinalStandings, LiveState, PlayedStats } from "@/components/live-trivia/types";
import { LIVE_TRIVIA_QUESTIONS_PER_ROUND } from "@/lib/liveTriviaShared";
import type { buildLiveTriviaStorySharePayload } from "@/lib/socialShare/storyPayloads";
import { getUsername } from "@/lib/storage";

/** The game is over: this player's result, and the standings while the server still sends them. */
export const FinalScreen = ({
  state,
  standings,
  stats,
  sharePayload,
  onExit,
}: {
  state: LiveState;
  standings: FinalStandings | null;
  /** This phone's own count. */
  stats: PlayedStats;
  sharePayload: ReturnType<typeof buildLiveTriviaStorySharePayload> | null;
  onExit: () => void;
}) => {
  const viewerUsername = getUsername() ?? "—";
  return (
    <div className="space-y-3">
      {state.leaderboard && state.leaderboard.length > 0 && standings ? (
        <>
          {/* Section 1 — Game Over banner (viewer's own stats) */}
          <div className="flex items-center gap-3 rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#1c1400] to-[#2d1f00] px-4 py-4">
            <img
              src="/brand/live-trivia-icon.png"
              alt=""
              aria-hidden="true"
              className="h-12 w-12 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="text-caption font-black uppercase tracking-[0.14em] text-amber-500">
                {standings.isChampion ? "Game Over · Champion" : "Game Over"}
              </p>
              <p className="truncate text-xl font-black leading-tight text-white">{viewerUsername}</p>
              <p className="truncate text-caption text-slate-500">
                {state.venueName ?? state.scheduleTitle ?? "Live Trivia Showdown"}
                {state.totalRounds
                  ? ` · ${state.totalRounds * LIVE_TRIVIA_QUESTIONS_PER_ROUND} questions · ${state.totalRounds} round${
                      state.totalRounds !== 1 ? "s" : ""
                    }`
                  : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-3xl font-black tabular-nums leading-none text-amber-300">
                {standings.viewerScore}
              </p>
              <p className="text-caption font-black uppercase tracking-[0.12em] text-amber-600">Points</p>
            </div>
          </div>

          {/* Section 2 — Final standings podium (left = 2nd, center = 1st, right = 3rd) */}
          <div className="rounded-2xl border border-slate-700/70 bg-slate-900 px-4 py-4">
            <p className="mb-3 text-caption font-black uppercase tracking-[0.14em] text-slate-500">Final Standings</p>
            <div className="flex items-end justify-center gap-2">
              {[standings.podium[1], standings.podium[0], standings.podium[2]].map(
                (entry, slot) => {
                  if (!entry) return <div key={`empty-${slot}`} className="flex-1" />;
                  const ordinal = entry.rank === 1 ? "1ST" : entry.rank === 2 ? "2ND" : "3RD";
                  const cardClass =
                    entry.rank === 1
                      ? "min-h-36 border-amber-400/60 bg-amber-500/10"
                      : entry.rank === 2
                      ? "min-h-28 border-slate-600 bg-slate-800/50"
                      : "min-h-24 border-slate-700 bg-slate-800/30";
                  const badgeClass =
                    entry.rank === 1
                      ? "bg-amber-400 text-slate-900"
                      : entry.rank === 2
                      ? "bg-slate-300 text-slate-900"
                      : "bg-amber-700 text-amber-50";
                  return (
                    <div
                      key={entry.userId}
                      className={`flex flex-1 flex-col items-center justify-end rounded-xl border px-2 pb-3 pt-3 text-center ${cardClass}`}
                    >
                      <span
                        className={`inline-flex items-center justify-center rounded-md px-2 py-0.5 text-caption font-black tracking-wider ${badgeClass}`}
                      >
                        {ordinal}
                      </span>
                      <p className="mt-2 w-full truncate text-xs font-bold text-slate-100">{entry.username}</p>
                      <p className="mt-0.5 text-lg font-black tabular-nums text-white">{entry.totalPoints}</p>
                    </div>
                  );
                }
              )}
            </div>
            {/* Viewer row — shown only when viewer is not in the top 3 */}
            {state.viewerRank != null && state.viewerRank > 3 && (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-800/50 px-3 py-2.5">
                <RankBadge rank={state.viewerRank} />
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-100">{viewerUsername}</span>
                <span className="shrink-0 text-base font-black tabular-nums text-white">
                  {standings.viewerScore}
                </span>
              </div>
            )}
          </div>

          {/* Section 3 — Your round-by-round */}
          {state.viewerRoundByRound && state.viewerRoundByRound.length > 0 ? (
            <div className="rounded-2xl border border-slate-700/70 bg-slate-900 px-4 py-4">
              <p className="mb-3 text-caption font-black uppercase tracking-[0.14em] text-slate-500">
                Your Round-by-Round{state.viewerRank ? ` · #${state.viewerRank}` : ""}
              </p>
              <div className="space-y-4">
                {state.viewerRoundByRound.map((round) => {
                  const pct = (round.correctCount / LIVE_TRIVIA_QUESTIONS_PER_ROUND) * 100;
                  const barColor = pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-cyan-500" : "bg-rose-500";
                  return (
                    <div key={round.roundNumber}>
                      <div className="mb-1.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-black text-slate-200">Round {round.roundNumber}</p>
                          {round.category ? (
                            <p className="truncate text-caption text-slate-500">{round.category}</p>
                          ) : null}
                        </div>
                        <span className="shrink-0 text-xl font-black tabular-nums text-slate-100">{round.points}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="mt-1 text-caption text-slate-600">
                        {round.correctCount} of {LIVE_TRIVIA_QUESTIONS_PER_ROUND} correct
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Section 4 — Stats bar */}
          <div className="grid grid-cols-3 gap-2">
            <div className="flex flex-col items-center rounded-2xl border border-emerald-400/30 bg-emerald-600/15 py-3">
              <span className="text-xl font-black tabular-nums text-emerald-300">
                {standings.rankGained != null
                  ? standings.rankGained > 0
                    ? `▲ ${standings.rankGained}`
                    : standings.rankGained < 0
                    ? `▼ ${Math.abs(standings.rankGained)}`
                    : "—"
                  : "—"}
              </span>
              <span className="mt-0.5 text-caption font-black uppercase tracking-[0.1em] text-emerald-600">Rank Gained</span>
            </div>
            <div className="flex flex-col items-center rounded-2xl border border-cyan-400/30 bg-cyan-600/15 py-3">
              <span className="text-xl font-black tabular-nums text-cyan-300">{standings.correctRate}%</span>
              <span className="mt-0.5 text-caption font-black uppercase tracking-[0.1em] text-cyan-600">Correct Rate</span>
            </div>
            <div className="flex flex-col items-center rounded-2xl border border-amber-400/30 bg-amber-900/20 py-3">
              <span className="text-xl font-black tabular-nums text-amber-300">×{stats.bestStreak}</span>
              <span className="mt-0.5 text-caption font-black uppercase tracking-[0.1em] text-amber-600">Best Streak</span>
            </div>
          </div>

          {/* The same key in both layouts: the screen switches between them a few minutes in, and an open sheet must survive it. */}
          {sharePayload ? (
            <StoryShareLauncher key="share" payload={sharePayload} />
          ) : null}
          {sharePayload ? <InviteFriendButton tone="game" /> : null}

          {/* Section 5 — Back to venue */}
          <button
            type="button"
            onClick={onExit}
            className="w-full rounded-2xl bg-rose-500 px-4 py-3.5 text-sm font-black uppercase tracking-[0.1em] text-white transition-colors hover:bg-rose-400"
          >
            Back to venue
          </button>
        </>
      ) : (
        <>
          {/* No venue standings available — fall back to individual stats. */}
          {/* Section 1 — Game Over banner (viewer's own stats) */}
          <div
            className="flex items-center gap-3 rounded-2xl px-4 py-4"
            style={{ background: "linear-gradient(135deg, #1c1400, #2d1f00)", border: "1px solid rgba(251,191,36,0.35)" }}
          >
            <div
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl"
              style={{ background: "linear-gradient(135deg, #78350f, #b45309, #f59e0b)", border: "2px solid rgba(251,191,36,0.5)" }}
              aria-hidden="true"
            >
              ⭐
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-caption font-black uppercase tracking-[0.14em] text-amber-500">Game Over</p>
              <p className="truncate text-xl font-black leading-tight text-white">{viewerUsername}</p>
              <p className="truncate text-caption text-slate-500">
                {state.venueName ?? state.scheduleTitle ?? "Live Trivia Showdown"}
                {state.totalRounds
                  ? ` · ${state.totalRounds * LIVE_TRIVIA_QUESTIONS_PER_ROUND} questions · ${state.totalRounds} round${
                      state.totalRounds !== 1 ? "s" : ""
                    }`
                  : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-3xl font-black tabular-nums leading-none text-amber-300">
                {stats.correct * 10}
              </p>
              <p className="text-caption font-black uppercase tracking-[0.12em] text-amber-600">Points</p>
            </div>
          </div>

          {/* Round-by-round breakdown */}
          {Object.keys(stats.byRound).length > 0 ? (
            <div
              className="rounded-2xl px-4 py-4"
              style={{ background: "#111827", border: "1px solid rgba(51,65,85,0.7)" }}
            >
              <p className="mb-3 text-caption font-black uppercase tracking-[0.14em] text-slate-500">
                Your Round-by-Round
              </p>
              <div className="space-y-4">
                {Object.entries(stats.byRound)
                  .sort(([a], [b]) => Number(a) - Number(b))
                  .map(([roundNum, data]) => {
                    const score = data.correct * 10;
                    const pct = data.total > 0 ? (data.correct / data.total) * 100 : 0;
                    const barBg =
                      pct >= 70
                        ? "linear-gradient(90deg, #10b981, #34d399)"
                        : pct >= 40
                        ? "linear-gradient(90deg, #0891b2, #22d3ee)"
                        : "linear-gradient(90deg, #be123c, #f43f5e)";
                    return (
                      <div key={roundNum}>
                        <div className="mb-1.5 flex items-baseline justify-between">
                          <span className="text-sm font-black text-slate-200">Round {roundNum}</span>
                          <span className="text-xl font-black tabular-nums text-slate-100">{score}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{ width: `${pct}%`, background: barBg }}
                          />
                        </div>
                        <p className="mt-1 text-caption text-slate-600">
                          {data.correct} of {data.total} correct
                        </p>
                      </div>
                    );
                  })}
              </div>
            </div>
          ) : null}

          {/* Stat pills */}
          <div className="grid grid-cols-3 gap-2">
            <div
              className="flex flex-col items-center rounded-2xl py-3"
              style={{ background: "rgba(5,150,105,0.15)", border: "1px solid rgba(52,211,153,0.3)" }}
            >
              <span className="text-xl font-black tabular-nums text-emerald-300">{stats.correctRate}%</span>
              <span className="mt-0.5 text-caption font-black uppercase tracking-[0.1em] text-emerald-600">Correct Rate</span>
            </div>
            <div
              className="flex flex-col items-center rounded-2xl py-3"
              style={{ background: "rgba(8,145,178,0.15)", border: "1px solid rgba(34,211,238,0.3)" }}
            >
              <span className="text-xl font-black tabular-nums text-cyan-300">{stats.total}</span>
              <span className="mt-0.5 text-caption font-black uppercase tracking-[0.1em] text-cyan-600">Answered</span>
            </div>
            <div
              className="flex flex-col items-center rounded-2xl py-3"
              style={{ background: "rgba(120,53,15,0.2)", border: "1px solid rgba(251,191,36,0.3)" }}
            >
              <span className="text-xl font-black tabular-nums text-amber-300">×{stats.bestStreak}</span>
              <span className="mt-0.5 text-caption font-black uppercase tracking-[0.1em] text-amber-600">Best Streak</span>
            </div>
          </div>

          {sharePayload ? (
            <StoryShareLauncher key="share" payload={sharePayload} />
          ) : null}
          {sharePayload ? <InviteFriendButton tone="game" /> : null}

          {/* Back to venue */}
          <button
            type="button"
            onClick={onExit}
            className="w-full rounded-2xl bg-rose-500 px-4 py-3.5 text-sm font-black uppercase tracking-[0.1em] text-white transition-colors hover:bg-rose-400"
          >
            Back to Venue
          </button>
        </>
      )}
    </div>
  );
};
