"use client";

import type { RefObject } from "react";
import { motion } from "framer-motion";
import { Flag } from "lucide-react";
import { AnimatedQuestionText } from "@/components/animations/AnimatedQuestionText";
import { LiveTriviaCountdownTimer } from "@/components/animations/LiveTriviaCountdownTimer";
import type { LiveState } from "@/components/live-trivia/types";
import { QuestionImage } from "@/components/trivia/QuestionImage";
import type { useHeldReport } from "@/components/trivia/ReportQuestionSheet";

/** A question, while it can be answered. Give it a key for each question. */
export const QuestionScreen = ({
  state,
  progressPct,
  answer,
  onAnswerChange,
  onSubmit,
  inputRef,
  locked,
  submitted,
  isSubmitting,
  report,
}: {
  state: LiveState;
  progressPct: number;
  answer: string;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  /** Answered, or forfeited. */
  locked: boolean;
  submitted: boolean;
  isSubmitting: boolean;
  report: ReturnType<typeof useHeldReport>;
}) => {
  return (
    <motion.section
      initial={{ opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -28 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl border border-emerald-400/60 bg-slate-900 p-4"
    >
      <p className="text-base font-black uppercase tracking-[0.14em] text-emerald-300">
        Round {state.currentRound} · Question {state.currentQuestionIndex}
      </p>
      {state.currentRoundCategory ? (
        <p className="mt-1 text-base font-bold uppercase tracking-[0.1em] text-emerald-100/90">
          Category: {state.currentRoundCategory}
        </p>
      ) : null}
      {state.activeQuestion?.isClosestGuess ? (
        <p className="mt-2 inline-block rounded-lg border border-amber-400/60 bg-amber-950/40 px-2 py-1 text-sm font-black uppercase tracking-wide text-amber-200">
          🎯 Closest Guess — nearest answer wins 10 points
        </p>
      ) : null}
      {state.activeQuestion?.imageUrl ? (
        <QuestionImage key={state.activeQuestion.questionId} src={state.activeQuestion.imageUrl} />
      ) : null}
      <p className="mt-2 text-3xl font-extrabold tracking-tight leading-tight">
        {state.activeQuestion?.question ? (
          <AnimatedQuestionText text={state.activeQuestion.question} />
        ) : (
          "Question loading…"
        )}
      </p>
      {!state.activeQuestion ? (
        <p className="mt-1 text-sm text-slate-400">Hang tight — syncing question from server.</p>
      ) : null}
      <LiveTriviaCountdownTimer secondsRemaining={state.secondsRemaining} progressPct={progressPct} />
      {report.held && report.minimized ? (
        <button
          type="button"
          onClick={report.restore}
          className="tp-clean-button mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-600 px-3 py-1.5 text-footnote font-bold text-slate-200"
        >
          <Flag aria-hidden="true" className="h-3.5 w-3.5" />
          Finish report
        </button>
      ) : null}
      <input
        ref={inputRef}
        value={answer}
        onChange={(e) => onAnswerChange(e.target.value)}
        disabled={locked || isSubmitting}
        placeholder="Type your answer..."
        className="mt-3 w-full rounded-xl border border-slate-600 bg-slate-800 px-3 py-3 text-2xl font-semibold"
      />
      <button
        type="button"
        disabled={locked || isSubmitting || answer.trim().length === 0}
        onClick={onSubmit}
        className={`tp-clean-button mt-3 w-full rounded-xl py-3 text-2xl font-black text-slate-950 ${
          submitted
            ? "cursor-default bg-emerald-600"
            : "bg-emerald-500 disabled:opacity-50"
        }`}
      >
        {submitted ? "Answer Locked!" : isSubmitting ? "Submitting..." : "Submit"}
      </button>
    </motion.section>
  );
};
