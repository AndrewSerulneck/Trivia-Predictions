"use client";

import { useEffect, useRef, type RefObject } from "react";
import { motion } from "framer-motion";
import { Flag } from "lucide-react";
import { AnimatedQuestionText } from "@/components/animations/AnimatedQuestionText";
import { ClockBar, ClockNumber } from "@/components/live-trivia/Clock";
import type { LiveState } from "@/components/live-trivia/types";
import { useQuestionFit } from "@/components/live-trivia/useQuestionFit";
import { QuestionImage } from "@/components/trivia/QuestionImage";
import type { useHeldReport } from "@/components/trivia/ReportQuestionSheet";

/**
 * A question, while it can be answered. Give it a key for each question.
 *
 * One tree for both layouts: `compact` (the keyboard is up, or the screen is as short) only changes classes. A new <input> would
 * close the keyboard in the middle of a word.
 */
export const QuestionScreen = ({
  state,
  secondsLeft,
  share,
  compact,
  answer,
  onTakePart,
  onAnswerChange,
  onSubmit,
  inputRef,
  locked,
  submitted,
  isSubmitting,
  hint,
  message,
  report,
}: {
  state: LiveState;
  secondsLeft: number;
  /** How much of the time that is, from 0 to 100. */
  share: number;
  /** The seconds are in the top bar then. */
  compact: boolean;
  answer: string;
  /** They tapped the box, or typed: from now on leaving can cost them. */
  onTakePart: () => void;
  onAnswerChange: (answer: string) => void;
  onSubmit: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  /** Answered, forfeited, or out of time. */
  locked: boolean;
  submitted: boolean;
  isSubmitting: boolean;
  /** The one rule to know right now, or "". */
  hint: string;
  /** Why the answer didn't go, or "". Said in place of the hint. */
  message: string;
  report: ReturnType<typeof useHeldReport>;
}) => {
  const question = state.activeQuestion;
  const text = question?.question ?? "Loading…";
  const picture = question?.imageUrl ?? "";
  const space = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  useQuestionFit(space, words, { text, compact, picture: Boolean(picture) });

  // The keyboard opens by itself, once the box is there: the screen before it leaves first. Not over a picture, which is seen
  // large until the player taps the box (H24, H25), and not while they are writing a report.
  const opensKeyboard = Boolean(question) && !picture && !(report.held && !report.minimized);
  const hasOpened = useRef(false);
  useEffect(() => {
    if (!opensKeyboard || hasOpened.current) return;
    hasOpened.current = true;
    inputRef.current?.focus({ preventScroll: true });
  }, [inputRef, opensKeyboard]);

  // Over a picture the keyboard starts closed, so they have read the hint by the time they type: the picture gets its room.
  const line = message || (picture && compact ? "" : hint);
  const canSend = !locked && !isSubmitting && answer.trim().length > 0;
  return (
    <motion.section
      initial={{ opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -28 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={`flex h-full flex-col px-[16px] ${compact ? "pb-[8px]" : "pb-[20px]"}`}
    >
      {compact ? <ClockBar seconds={secondsLeft} share={share} className="mb-[8px] h-[5px] w-full shrink-0" /> : null}
      <div key="question" ref={space} className="flex min-h-0 flex-1 touch-pan-y flex-col overflow-y-auto">
        {picture ? (
          <div className={`flex flex-1 flex-col ${compact ? "min-h-[40px]" : "max-h-[280px] min-h-[64px]"}`}>
            <QuestionImage src={picture} credit={question?.imageCredit} fit={question?.imageFit} fill={compact ? "bare" : "credited"} />
          </div>
        ) : null}
        <div ref={words} className={`w-full shrink-0 ${picture ? "mt-[8px]" : "my-auto"}`}>
          {question?.isClosestGuess ? (
            <p className={`mb-[4px] font-extrabold leading-tight text-cyan-300 ${compact ? "text-[15px]" : "text-[17px]"}`}>Closest guess wins</p>
          ) : null}
          <p className={`py-[0.1em] text-[length:var(--lt-question,24px)] font-extrabold tracking-[-0.01em] ${compact ? "leading-[1.15]" : "leading-[1.2]"}`}>
            {question ? <AnimatedQuestionText text={text} /> : text}
          </p>
        </div>
      </div>
      {compact ? null : (
        <div className="my-[12px] flex shrink-0 items-center gap-[14px]">
          <ClockNumber seconds={secondsLeft} className="text-[56px]" />
          <ClockBar seconds={secondsLeft} share={share} className="h-[8px] min-w-0 flex-1" />
        </div>
      )}
      {report.held && report.minimized ? (
        <button
          type="button"
          onClick={report.restore}
          className="tp-clean-button mb-[8px] inline-flex shrink-0 items-center gap-[6px] self-start rounded-full px-[12px] py-[6px] text-footnote !font-bold text-slate-200"
        >
          <Flag aria-hidden="true" className="h-[14px] w-[14px]" />
          Finish report
        </button>
      ) : null}
      <div
        key="answer"
        className={`flex shrink-0 ${
          submitted ? "items-center rounded-[14px] border-2 border-slate-700 bg-slate-900" : compact ? "mt-[8px] gap-[8px]" : "flex-col gap-[10px]"
        }`}
      >
        <input
          ref={inputRef}
          value={answer}
          onClick={onTakePart}
          onChange={(e) => {
            onTakePart();
            onAnswerChange(e.target.value);
          }}
          disabled={locked || isSubmitting}
          aria-label="Your answer"
          placeholder="Type your answer"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          className={`min-w-0 px-[14px] !font-bold text-white disabled:opacity-100 ${compact ? "h-[48px] !text-[20px]" : "h-[56px] !text-[22px]"} ${
            submitted ? "flex-1 !border-0 bg-transparent" : `!rounded-[14px] !border-2 bg-slate-900 ${locked ? "!border-slate-700" : "!border-cyan-400"} ${compact ? "flex-1" : "w-full shrink-0"}`
          }`}
        />
        <button
          type="button"
          disabled={!canSend}
          onClick={onSubmit}
          // Taps the button without closing the keyboard.
          onPointerDown={(event) => event.preventDefault()}
          className={`shrink-0 whitespace-nowrap !border-0 !font-black ${
            submitted
              ? "pr-[14px] text-[18px] text-emerald-400"
              : `!rounded-[14px] bg-cyan-400 text-slate-950 disabled:opacity-45 ${compact ? "h-[48px] px-[16px] text-[19px]" : "h-[56px] w-full text-[22px]"}`
          }`}
        >
          {submitted ? "Locked in" : isSubmitting ? "Sending…" : "Submit"}
        </button>
      </div>
      {line ? (
        <p
          role={message ? "alert" : undefined}
          className={`shrink-0 text-center font-semibold leading-[1.3] ${message ? "text-amber-300" : "text-slate-300"} ${compact ? "mt-[6px] text-footnote" : "mt-[12px] text-[clamp(13px,3.9vw,15px)]"}`}
        >
          {line}
        </p>
      ) : null}
    </motion.section>
  );
};
