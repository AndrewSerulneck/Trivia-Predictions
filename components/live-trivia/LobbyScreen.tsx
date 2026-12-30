"use client";

import ScheduleUpdatedToast from "@/components/ui/ScheduleUpdatedToast";
import { formatCountdown } from "@/components/live-trivia/formatCountdown";
import type { LiveState } from "@/components/live-trivia/types";
import { getUsername } from "@/lib/storage";

/** Joined, and no game is on. */
export const LobbyScreen = ({
  state,
  secondsRemaining,
  scheduleJustUpdated,
}: {
  state: LiveState;
  /** Until the next game, ticking on the phone. */
  secondsRemaining: number;
  scheduleJustUpdated: boolean;
}) => {
  const lobbyUsername = getUsername();
  return (
    <>
      {/* ── Check-in confirmation card ── */}
      <section className="rounded-2xl border-2 border-emerald-400 bg-emerald-500/10 p-5 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-400/60 bg-emerald-500/20 text-4xl">
          ✓
        </div>
        <p className="text-xl font-black uppercase tracking-[0.16em] text-emerald-400">You&apos;re In the Lobby</p>
        {lobbyUsername ? (
          <p className="mt-1 text-3xl font-black text-white">{lobbyUsername}</p>
        ) : null}
        <p className="mt-2 text-xl font-semibold text-emerald-100/90">
          You&apos;re checked in and ready. Keep this screen open — you&apos;ll be placed into the game automatically when it begins.
        </p>
        <p className="mt-2 text-lg font-semibold text-emerald-300/70">No further action needed.</p>
      </section>

      {/* ── Countdown ── */}
      <section className="rounded-2xl border border-amber-400/60 bg-slate-900 p-4 text-center">
        <div className="mb-2 flex justify-center">
          <ScheduleUpdatedToast show={scheduleJustUpdated} />
        </div>
        {state.nextSchedule ? (
          <>
            <p className="text-sm uppercase tracking-[0.14em] text-amber-300">Game Begins In</p>
            <p className="mt-2 text-4xl font-black tabular-nums text-amber-200">{formatCountdown(secondsRemaining)}</p>
          </>
        ) : (
          <>
            <p className="text-sm uppercase tracking-[0.14em] text-amber-300">Live Trivia Status</p>
            <p className="mt-2 text-lg font-black text-amber-100">No Live Trivia is currently scheduled for this venue.</p>
          </>
        )}
        {state.nextSchedule?.firstRoundCategory ? (
          <p className="mt-4 rounded-xl border border-amber-300/50 bg-amber-950/30 p-4 text-3xl font-bold text-amber-100">
            Opening category: {state.nextSchedule.firstRoundCategory}
          </p>
        ) : null}
      </section>

      {/* ── What to expect ── */}
      <section className="rounded-2xl border border-slate-700 bg-slate-900 p-5">
        <p className="text-sm font-black uppercase tracking-[0.14em] text-slate-400">What to Expect</p>
        <ul className="mt-3 space-y-2">
          <li className="flex items-start gap-3 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-3">
            <span className="mt-0.5 text-xl">⏱</span>
            <span className="text-base font-semibold text-slate-100">60 seconds to type your answer for each question. Don&apos;t close or switch tabs during live play.</span>
          </li>
          <li className="flex items-start gap-3 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-3">
            <span className="mt-0.5 text-xl">🏆</span>
            <span className="text-base font-semibold text-slate-100">Correct answers earn +10 points. Closest numeric guess wins if no one gets it exactly right.</span>
          </li>
          <li className="flex items-start gap-3 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-3">
            <span className="mt-0.5 text-xl">🚀</span>
            <span className="text-base font-semibold text-slate-100">The game will start automatically. You&apos;ll see the first question appear on this screen.</span>
          </li>
        </ul>
      </section>
    </>
  );
};
