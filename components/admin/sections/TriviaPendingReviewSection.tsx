"use client";

import { useCallback, useRef, useState } from "react";
import { LiveAnswersList } from "@/components/admin/sections/LiveAnswersList";
import { LiveReviewList } from "@/components/admin/sections/LiveReviewList";
import { LiveTriviaQuickReview } from "@/components/admin/sections/LiveTriviaQuickReview";
import { SpeedReviewList } from "@/components/admin/sections/SpeedReviewList";
import { SpeedTriviaQuickReview } from "@/components/admin/sections/SpeedTriviaQuickReview";
import { StoppedTopicsSheet } from "@/components/admin/sections/StoppedTopicsSheet";
import { StopTopicSheet } from "@/components/admin/sections/StopTopicSheet";
import { postTopicStop } from "@/components/admin/sections/stopTopicClient";
import { getErrorMessage } from "@/lib/errors";
import type { TopicChange, TopicStopResult, TopicStopTarget } from "@/types/questionTopicStops";

// Question Review (docs/admin-simplification-plan.md Phase 8, D4): one list per game over the real queues, Live
// (question_candidates) and Speed (speed_trivia_review_queue). "One at a time" is Quick Review over the same queue.
// Answers (Phase 13): Live answers the two AI checks disagree on; its tab shows only when one waits or its load failed
// (F-D7, CR-D.3).
// "Too much of this" (docs/question-topic-stop-plan.md Phase 3): the box, its Undo and the Stopped list live here,
// since one stop takes questions from both games.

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

  const [target, setTarget] = useState<TopicStopTarget | null>(null);
  const [stoppedOpen, setStoppedOpen] = useState(false);
  const [change, setChange] = useState<TopicChange | null>(null);
  const [stopped, setStopped] = useState<TopicStopResult | null>(null);
  const [stopNotice, setStopNotice] = useState("");
  const [undoing, setUndoing] = useState(false);
  const closeStop = useCallback(() => setTarget(null), []);
  const closeStopped = useCallback(() => setStoppedOpen(false), []);

  // The lists reread their own counts; this also covers One at a time and a list filtered to one category.
  const addToTotals = (live: number, speed: number) => setTotals((prev) => ({
    live: prev.live === null ? null : Math.max(0, prev.live + live),
    speed: prev.speed === null ? null : Math.max(0, prev.speed + speed),
  }));

  const onStopped = (result: TopicStopResult) => {
    const rejected = [...result.live, ...result.speed];
    setTarget(null);
    addToTotals(-result.live.length, -result.speed.length);
    setChange((prev) => ({ seq: (prev?.seq ?? 0) + 1, rejected }));
    setStopped(result);
    setStopNotice(`Stopped ${result.stop.term}. Rejected ${rejected.length.toLocaleString()}.`);
  };

  const undoStop = async () => {
    if (!stopped || undoing) return;
    setUndoing(true);
    try {
      const back = await postTopicStop<{ live: string[]; speed: string[] }>({
        action: "undo", id: stopped.stop.id, live: stopped.live, speed: stopped.speed, existed: stopped.existed,
      });
      addToTotals(back.live.length, back.speed.length);
      setChange((prev) => ({ seq: (prev?.seq ?? 0) + 1, rejected: [] }));
      const restored = back.live.length + back.speed.length;
      const rejected = stopped.live.length + stopped.speed.length;
      setStopped(null);
      setStopNotice(restored === rejected ? "Undone." : `Restored ${restored.toLocaleString()} of ${rejected.toLocaleString()}.`);
    } catch (err) {
      setStopNotice(getErrorMessage(err, "Can't undo."));
    } finally {
      setUndoing(false);
    }
  };

  // Removing the stop that the notice offers to Undo leaves nothing to undo it with.
  const onRemoved = (id: string) => {
    if (stopped?.stop.id !== id) return;
    setStopped(null);
    setStopNotice("");
  };

  const stopProps = { onStopTopic: setTarget, topicChange: change };
  const quickProps = { ...stopProps, sheetOpen: target !== null || stoppedOpen };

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
        <button type="button" onClick={() => setStoppedOpen(true)}
          className="ml-auto rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-200">
          Stopped
        </button>
        <button type="button" aria-pressed={oneAtATime} disabled={busy.live || busy.speed || game === "answers"} onClick={toggleOneAtATime}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
            oneAtATime ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}>
          One at a time
        </button>
      </div>

      {stopNotice ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
          <p role="status">{stopNotice}</p>
          {stopped ? (
            <button type="button" disabled={undoing} onClick={() => void undoStop()} className="font-semibold text-indigo-700 underline disabled:opacity-50">Undo</button>
          ) : null}
        </div>
      ) : null}
      {target ? <StopTopicSheet target={target} onClose={closeStop} onStopped={onStopped} /> : null}
      {stoppedOpen ? <StoppedTopicsSheet onClose={closeStopped} onRemoved={onRemoved} /> : null}

      <div className={game === "answers" ? "" : "hidden"}><LiveAnswersList onTotal={setAnswers} onError={onAnswersError} /></div>
      {oneAtATime && game !== "answers" ? (
        game === "speed" ? <SpeedTriviaQuickReview {...quickProps} /> : <LiveTriviaQuickReview {...quickProps} />
      ) : (
        <>
          <div className={game === "live" ? "" : "hidden"}><LiveReviewList key={`live-${listKey}`} onTotal={onLive} onBusy={onLiveBusy} {...stopProps} /></div>
          <div className={game === "speed" ? "" : "hidden"}><SpeedReviewList key={`speed-${listKey}`} onTotal={onSpeed} onBusy={onSpeedBusy} {...stopProps} /></div>
        </>
      )}
    </div>
  );
};
