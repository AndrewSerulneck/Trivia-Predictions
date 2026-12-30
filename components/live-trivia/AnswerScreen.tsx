"use client";

import { motion } from "framer-motion";
import { RevealedAnswerBanner } from "@/components/animations/RevealedAnswerBanner";
import type { LiveState } from "@/components/live-trivia/types";
import { ReportButton, type useHeldReport } from "@/components/trivia/ReportQuestionSheet";
import { FORFEIT_TITLE } from "@/lib/liveTriviaPresence";
import { closestGuessLine, liveTriviaVerdict, ownGuess, type LiveTriviaVerdict, type SubmissionResult } from "@/lib/liveTriviaVerdict";
import { getUsername } from "@/lib/storage";

const LABEL: Record<LiveTriviaVerdict, string> = {
  right: "Right",
  wrong: "Wrong",
  closest: "Closest guess!",
  not_closest: "Not the closest",
  checking: "Checking guesses…",
  forfeited: FORFEIT_TITLE,
  no_answer: "No answer",
};

const TONE: Partial<Record<LiveTriviaVerdict, string>> = {
  right: "border-emerald-300/70 bg-emerald-500/20 text-emerald-100",
  closest: "border-cyan-300/70 bg-cyan-500/20 text-cyan-100",
  wrong: "border-rose-300/70 bg-rose-500/20 text-rose-100",
};

/** The 15 seconds after a question: how this player did, and the answer. Give it a key for each question. */
export const AnswerScreen = ({
  state,
  activeKey,
  result,
  isSending,
  sawQuestion,
  report,
}: {
  state: LiveState;
  activeKey: string;
  result: SubmissionResult | undefined;
  /** Their answer is still on its way. */
  isSending: boolean;
  /** They were here while the question could be answered. */
  sawQuestion: boolean;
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
  const closestGuess = result ? result.closestGuess : state.viewerResult?.closestGuess;
  const lines = [
    // A right answer's points can be a moment behind it.
    points > 0 ? `+${points} points` : verdict === "wrong" || verdict === "forfeited" ? "0 points" : "",
    verdict === "closest" ? `You said ${ownGuess(result?.submittedAnswer ?? "", state.revealedAnswer ?? "")}` : "",
    closestGuess ? closestGuessLine(closestGuess, getUsername() ?? "") : "",
    verdict === "no_answer" && !sawQuestion ? "You're in for the next question." : "",
  ].filter(Boolean);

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
        className={`mt-3 rounded-xl border p-3 text-center ${TONE[verdict] ?? "border-sky-300/70 bg-sky-500/20 text-sky-100"}`}
      >
        <p className="text-4xl font-black tracking-wide">{verdict === "checking" && isSending ? "Sending your answer…" : LABEL[verdict]}</p>
        {lines.map((line) => <p key={line} className="text-xl font-bold">{line}</p>)}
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
    </motion.section>
  );
};
