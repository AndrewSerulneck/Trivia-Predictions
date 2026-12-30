"use client";

import ScheduleUpdatedToast from "@/components/ui/ScheduleUpdatedToast";
import { formatCountdown } from "@/components/live-trivia/formatCountdown";
import type { LiveState } from "@/components/live-trivia/types";

export const RULE_LINES = [
  "60 seconds to type your answer.",
  "15 seconds between questions.",
  "Correct answers award +10 points.",
  "Some number questions go to the closest guess.",
  "New players can join any time.",
  "Leave before answering and you forfeit the question. Once you've answered, you're free to go until the next one.",
  "If you wish to leave the game, click 'Back to Home Page' any time.",
  "Click 'Join Live Trivia!' to enter the lobby."
];

/** Before the player has joined: when the next game is, and how it's played. */
export const JoinScreen = ({
  state,
  secondsRemaining,
  canJoin,
  shouldPulse,
  rulesVisibleCount,
  scheduleJustUpdated,
  onJoin,
}: {
  state: LiveState;
  /** Until the next game, ticking on the phone. */
  secondsRemaining: number;
  canJoin: boolean;
  shouldPulse: boolean;
  rulesVisibleCount: number;
  scheduleJustUpdated: boolean;
  onJoin: () => void;
}) => {
  return (
    <>
      <section className="rounded-2xl border border-amber-400/60 bg-slate-900 p-4 text-center">
        <p className="text-xs uppercase tracking-[0.14em] text-amber-300">Live Trivia Status</p>
        <div className="mt-2 flex justify-center">
          <ScheduleUpdatedToast show={scheduleJustUpdated} />
        </div>
        {!state.isGameActive ? (
          <p className="mt-2 text-2xl font-black tabular-nums text-amber-200">
            Next Live Trivia in {formatCountdown(secondsRemaining)}
          </p>
        ) : null}
        {!state.isGameActive && !state.nextSchedule ? (
          <p className="mt-2 text-sm font-semibold text-amber-100">No live session is scheduled for this venue yet.</p>
        ) : null}
        {state.isGameActive ? (
          <p className="mt-2 text-sm font-semibold text-emerald-200">Live game detected. You can join now.</p>
        ) : null}
        {state.nextSchedule?.firstRoundCategory ? (
          <p className="mt-4 rounded-xl border border-amber-300/50 bg-amber-950/30 p-4 text-2xl font-bold text-amber-100">
            Opening category: {state.nextSchedule.firstRoundCategory}
          </p>
        ) : null}
      </section>

      <button
        type="button"
        disabled={!canJoin}
        onClick={onJoin}
        className={`tp-clean-button w-full rounded-xl py-10 text-3xl font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-50 ${
          shouldPulse ? "animate-pulse border-2 border-rose-300 bg-rose-300" : "bg-cyan-400"
        }`}
      >
        Join Live Trivia!
      </button>

      <section className="rounded-2xl border border-cyan-400/60 bg-slate-900 p-5">
        <p className="text-sm font-black uppercase tracking-[0.14em] text-cyan-300">Live Trivia Rules</p>
        <ul className="mt-3 space-y-2 text-xl font-semibold leading-snug text-slate-100">
          {RULE_LINES.map((rule, index) => {
            const visible = index < rulesVisibleCount;
            return (
              <li
                key={rule}
                className={`rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-3 transition-all duration-500 ${
                  visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
                }`}
              >
                {rule}
              </li>
            );
          })}
        </ul>
      </section>

      <button
        type="button"
        disabled={!canJoin}
        onClick={onJoin}
        className={`tp-clean-button w-full rounded-xl py-10 text-3xl font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-50 ${
          shouldPulse ? "animate-pulse border-2 border-rose-300 bg-rose-300" : "bg-cyan-400"
        }`}
      >
        Join Live Trivia!
      </button>
    </>
  );
};
