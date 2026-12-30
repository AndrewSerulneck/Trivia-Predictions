"use client";

import { AnimatePresence, motion } from "framer-motion";
import { RevealedAnswerBanner } from "@/components/animations/RevealedAnswerBanner";
import type { LiveState, SubmissionResult } from "@/components/live-trivia/types";
import { ReportButton, type useHeldReport } from "@/components/trivia/ReportQuestionSheet";

type FeedbackState =
  | "right"
  | "wrong"
  | "pending_closest_guess"
  | "unsubmitted_late_joiner"
  | "unsubmitted_inactive";

/** The 15 seconds after a question: how this player did, and the answer. Give it a key for each question. */
export const AnswerScreen = ({
  state,
  activeKey,
  result,
  sawQuestion,
  report,
}: {
  state: LiveState;
  activeKey: string;
  result: SubmissionResult | undefined;
  /** They were here while the question could be answered. */
  sawQuestion: boolean;
  report: ReturnType<typeof useHeldReport>;
}) => {
  // Report (D32): only once the answer is revealed and only for a player who answered (not a forfeit). The open
  // sheet (the page's heldReport) outlives this screen: it stays over the next question until the player sends or closes it.
  const viewerAnsweredThisQuestion = Boolean(
    (result && !result.forfeited) ||
      (state.viewerResult &&
        state.viewerResult.roundNumber === state.currentRound &&
        state.viewerResult.questionIndex === state.currentQuestionIndex &&
        state.viewerResult.submittedAnswer !== "__FORFEIT__")
  );
  const reportSlug =
    state.activePhase === "rest_warning" && state.revealedAnswer && viewerAnsweredThisQuestion
      ? state.activeQuestion?.questionId ?? ""
      : "";
  const feedbackState: FeedbackState = !result
    ? sawQuestion
      ? "unsubmitted_inactive"
      : "unsubmitted_late_joiner"
    : result.pendingClosestGuess
    ? "pending_closest_guess"
    : result.isCorrect
    ? "right"
    : "wrong";
  const feedbackLabel =
    feedbackState === "right"
      ? "RIGHT"
      : feedbackState === "wrong"
      ? "WRONG"
      : feedbackState === "pending_closest_guess"
      ? "CLOSEST GUESS SCORING"
      : feedbackState === "unsubmitted_inactive"
      ? "NO ANSWER LOGGED"
      : "SKIPPED";
  const feedbackSubcopy =
    feedbackState === "right"
      ? "+10 points"
      : feedbackState === "wrong"
      ? "0 points"
      : feedbackState === "pending_closest_guess"
      ? (state.emceeAnnouncement ? "See emcee announcement below." : "Evaluating closest numeric guess...")
      : feedbackState === "unsubmitted_inactive"
      ? "No answer logged, stay ready for the next one."
      : "Joining mid-round? Next question is coming right up!";

  return (
    <motion.section
      initial={{ opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -28 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl border border-fuchsia-400/60 bg-slate-900 p-4 text-center"
    >
      <p className="text-base font-black uppercase tracking-[0.14em] text-fuchsia-300">Next question in:</p>
      <p className="mt-2 text-5xl font-black tabular-nums text-fuchsia-200">{state.secondsRemaining}s</p>
      <motion.div
        key={`feedback-${activeKey}`}
        initial={{ scale: 0.88, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 22, delay: 0.05 }}
        className={`mt-3 rounded-xl border p-3 text-center ${
          feedbackState === "right"
            ? "border-emerald-300/70 bg-emerald-500/20 text-emerald-100"
            : feedbackState === "wrong"
            ? "border-rose-300/70 bg-rose-500/20 text-rose-100"
            : "border-sky-300/70 bg-sky-500/20 text-sky-100"
        }`}
      >
        <p className="text-4xl font-black tracking-wide">{feedbackLabel}</p>
        <p className="text-xl font-bold">{feedbackSubcopy}</p>
        {!result ? <p className="mt-1 text-xs">Question expired.</p> : null}
      </motion.div>
      <RevealedAnswerBanner answer={state.revealedAnswer} animationKey={activeKey} />
      {reportSlug ? (
        <div className="mt-2 flex justify-center">
          <ReportButton
            reported={Boolean(report.reportedKeys[activeKey])}
            onOpen={() => report.open(activeKey, { game: "live", slug: reportSlug })}
          />
        </div>
      ) : null}
      <AnimatePresence>
        {state.emceeAnnouncement ? (
          <motion.p
            key={`emcee-${activeKey}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-3 rounded-xl border border-amber-300/70 bg-amber-950/50 p-3 text-base font-bold text-amber-100"
          >
            Emcee: {state.emceeAnnouncement}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </motion.section>
  );
};
