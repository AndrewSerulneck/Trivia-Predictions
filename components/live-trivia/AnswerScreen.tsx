"use client";

import { motion } from "framer-motion";
import { formatCountdown } from "@/components/live-trivia/formatCountdown";
import type { LiveState } from "@/components/live-trivia/types";
import { ReportButton, type useHeldReport } from "@/components/trivia/ReportQuestionSheet";
import { FORFEIT_TITLE, NOT_SENT } from "@/lib/liveTriviaPresence";
import { LIVE_TRIVIA_QUESTIONS_PER_ROUND, revealNextLabel } from "@/lib/liveTriviaShared";
import { CLOSEST_TITLE, closestGuessLine, liveTriviaVerdict, ownGuess, type LiveTriviaVerdict, type SubmissionResult } from "@/lib/liveTriviaVerdict";
import { getUsername } from "@/lib/storage";

const LABEL: Record<LiveTriviaVerdict, string> = {
  right: "Right",
  wrong: "Wrong",
  closest: CLOSEST_TITLE,
  not_closest: "Not the closest",
  checking: "Checking guesses…",
  forfeited: FORFEIT_TITLE,
  no_answer: "No answer",
};

/** One word is as wide as the phone; more of them take more lines. */
const LOOK: Record<LiveTriviaVerdict, string> = {
  right: "text-[clamp(72px,26vw,104px)] text-emerald-400",
  wrong: "text-[clamp(72px,26vw,104px)] text-rose-400",
  closest: "text-[50px] text-cyan-300",
  not_closest: "text-[clamp(50px,15vw,60px)]",
  checking: "text-[52px]",
  forfeited: "text-[52px] text-rose-400",
  no_answer: "text-[clamp(56px,17vw,70px)]",
};

/** The 15 seconds after a question: how this player did, and the answer. Give it a key for each question. */
export const AnswerScreen = ({
  state,
  secondsLeft,
  activeKey,
  result,
  isSending,
  sawQuestion,
  message,
  report,
}: {
  state: LiveState;
  secondsLeft: number;
  activeKey: string;
  result: SubmissionResult | undefined;
  /** Their answer is still on its way. */
  isSending: boolean;
  /** They were here while the question could be answered. */
  sawQuestion: boolean;
  /** Why their answer didn't go, or "". */
  message: string;
  report: ReturnType<typeof useHeldReport>;
}) => {
  const verdict = liveTriviaVerdict(result, isSending);
  // Report (D32): only once the answer is revealed and only for a player who answered (not a forfeit). The open
  // sheet (the page's heldReport) outlives this screen: it stays over the next question until the player sends or closes it.
  const reportSlug =
    state.activePhase === "rest_warning" && state.revealedAnswer && result && verdict !== "forfeited"
      ? state.activeQuestion?.questionId ?? ""
      : "";
  const points = result?.pointsAwarded ?? 0;
  // Someone who sent no answer is told who won it too.
  const closestGuess = result?.closestGuess ?? state.viewerResult?.closestGuess;
  // Someone who couldn't have answered isn't told that they didn't.
  const hasVerdict = verdict !== "no_answer" || sawQuestion;
  const lines = [
    verdict === "closest" ? `You said ${ownGuess(result?.submittedAnswer ?? "", state.revealedAnswer ?? "")}` : "",
    closestGuess ? closestGuessLine(closestGuess, getUsername() ?? "") : "",
    // Too late to try again.
    verdict === "no_answer" ? (message === NOT_SENT ? "Your answer didn't send." : message) : "",
  ].filter(Boolean);
  const next = revealNextLabel({
    questionIndex: state.currentQuestionIndex, questionsPerRound: LIVE_TRIVIA_QUESTIONS_PER_ROUND, roundNumber: state.currentRound, totalRounds: state.totalRounds,
  });

  return (
    <motion.section
      initial={{ opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -28 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-full touch-pan-y flex-col overflow-y-auto px-[16px] pb-[12px] text-center"
    >
      <div className="my-auto flex w-full shrink-0 flex-col items-center gap-[clamp(10px,3.2vh,26px)]">
        <div className="w-full">
          {hasVerdict ? <p className={`font-black leading-none tracking-[-0.03em] ${LOOK[verdict]}`}>{verdict === "checking" && isSending ? "Sending your answer…" : LABEL[verdict]}</p> : null}
          {points > 0 ? <p className="mt-[10px] text-[28px] font-extrabold leading-tight">+{points} points</p> : null}
          {lines.map((line) => <p key={line} className="mt-[6px] text-[20px] font-bold leading-tight text-slate-300">{line}</p>)}
        </div>
        {state.revealedAnswer ? (
          <div className="w-full">
            <p className="text-[17px] font-semibold text-slate-400">Answer</p>
            <p className="mt-[4px] text-[38px] font-black leading-[1.1] [overflow-wrap:anywhere]">{state.revealedAnswer}</p>
          </div>
        ) : null}
        <p className="text-[20px] font-bold tabular-nums text-slate-300">{next} {formatCountdown(secondsLeft)}</p>
      </div>
      {reportSlug ? (
        <div className="flex shrink-0 justify-center">
          <ReportButton
            reported={Boolean(report.reportedKeys[activeKey])}
            onOpen={() => report.open(activeKey, { game: "live", slug: reportSlug })}
            className="min-h-[44px] px-[12px]"
          />
        </div>
      ) : null}
    </motion.section>
  );
};
