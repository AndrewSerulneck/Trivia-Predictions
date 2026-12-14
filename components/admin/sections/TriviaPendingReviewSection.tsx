"use client";

import { useCallback, useRef, useState } from "react";
import { LiveAnswersList } from "@/components/admin/sections/LiveAnswersList";
import { LiveReviewList } from "@/components/admin/sections/LiveReviewList";
import { LiveTriviaQuickReview } from "@/components/admin/sections/LiveTriviaQuickReview";
import { SpeedReviewList } from "@/components/admin/sections/SpeedReviewList";
import { SpeedTriviaQuickReview } from "@/components/admin/sections/SpeedTriviaQuickReview";

// Question Review (docs/admin-simplification-plan.md Phase 8, D4): one list per game over the real queues, Live
// (question_candidates) and Speed (speed_trivia_review_queue). "One at a time" is Quick Review over the same queue.
// Answers (Phase 13): Live answers the two AI checks disagree on; its tab shows only when one waits or its load failed
// (F-D7, CR-D.3).

type Game = "live" | "speed";
type Tab = Game | "answers";
type Totals = Record<Game, number | null>;

const TABS: ReadonlyArray<{ game: Game; label: string }> = [
  { game: "live", label: "Live" },
  { game: "speed", label: "Speed" },
];

export const TriviaPendingReviewSection = () => {
  const [game, setGame] = useState<Tab>("live");
  const [answers, setAnswers] = useState(0);
  const [answersFailed, setAnswersFailed] = useState(false);
  const onAnswersError = useCallback((message: string | null) => setAnswersFailed(message !== null), []);
  const [oneAtATime, setOneAtATime] = useState(false);
  const [totals, setTotals] = useState<Totals>({ live: null, speed: null });
  // Lists remount (fresh read) after One at a time, which decides from the same queue; that is why the tab counts
  // don't change while One at a time is open.
  const [listKey, setListKey] = useState(0);
  // Opens on the tab with questions, once both first counts are in; never moves after that.
  const first = useRef<Totals>({ live: null, speed: null });

  const onTotal = useCallback((which: Game, total: number) => {
    setTotals((prev) => ({ ...prev, [which]: total }));
    if (first.current[which] !== null) return;
    first.current = { ...first.current, [which]: total };
    const { live, speed } = first.current;
    if (live === 0 && speed !== null && speed > 0) setGame("speed");
  }, []);
  const onLive = useCallback((total: number) => onTotal("live", total), [onTotal]);
  const onSpeed = useCallback((total: number) => onTotal("speed", total), [onTotal]);

  // A list reports busy while a request is in flight; One at a time waits, since switching unmounts the list mid-request.
  const [busy, setBusy] = useState<Record<Game, boolean>>({ live: false, speed: false });
  const onLiveBusy = useCallback((value: boolean) => setBusy((prev) => ({ ...prev, live: value })), []);
  const onSpeedBusy = useCallback((value: boolean) => setBusy((prev) => ({ ...prev, speed: value })), []);

  const toggleOneAtATime = () => {
    if (oneAtATime) setListKey((prev) => prev + 1);
    setOneAtATime((prev) => !prev);
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mr-2 text-base font-semibold text-slate-900">Question Review</h2>
        {[...TABS, ...(answers > 0 || answersFailed || game === "answers" ? [{ game: "answers" as const, label: "Answers" }] : [])].map((tab) => {
          const active = tab.game === game;
          const total = tab.game === "answers" ? answers : totals[tab.game];
          return (
            <button key={tab.game} type="button" aria-pressed={active} onClick={() => setGame(tab.game)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium ${
                active ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}>
              {tab.label}
              {total !== null ? (
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${active ? "bg-amber-400 text-slate-900" : "bg-white text-slate-700"}`}>
                  {total.toLocaleString()}
                </span>
              ) : null}
            </button>
          );
        })}
        <button type="button" aria-pressed={oneAtATime} disabled={busy.live || busy.speed || game === "answers"} onClick={toggleOneAtATime}
          className={`ml-auto rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
            oneAtATime ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}>
          One at a time
        </button>
      </div>

      <div className={game === "answers" ? "" : "hidden"}><LiveAnswersList onTotal={setAnswers} onError={onAnswersError} /></div>
      {oneAtATime && game !== "answers" ? (
        game === "speed" ? <SpeedTriviaQuickReview /> : <LiveTriviaQuickReview />
      ) : (
        <>
          <div className={game === "live" ? "" : "hidden"}><LiveReviewList key={`live-${listKey}`} onTotal={onLive} onBusy={onLiveBusy} /></div>
          <div className={game === "speed" ? "" : "hidden"}><SpeedReviewList key={`speed-${listKey}`} onTotal={onSpeed} onBusy={onSpeedBusy} /></div>
        </>
      )}
    </div>
  );
};
