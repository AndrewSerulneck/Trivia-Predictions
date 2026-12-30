import { isForfeit } from "@/lib/liveTriviaPresence";
import { likeTheAnswer, type LiveClosestGuess } from "@/lib/liveTriviaShared";

/** How a question ended for this player, in words and as a reaction (docs/live-trivia-phone-hierarchy-plan.md, Phase 3 B and C). Pure. */

/** What the phone knows about one of this player's answers. */
export type SubmissionResult = {
  isCorrect: boolean;
  submittedAnswer: string;
  pointsAwarded: number;
  /** The server hasn't settled who was closest. */
  pendingClosestGuess: boolean;
  closestGuess?: LiveClosestGuess;
};

/** `checking`: it isn't settled, or their answer is still on its way. Nothing is shown early and corrected after. */
export type LiveTriviaVerdict = "right" | "wrong" | "closest" | "not_closest" | "checking" | "forfeited" | "no_answer";

export const liveTriviaVerdict = (result: SubmissionResult | undefined, isSending = false): LiveTriviaVerdict => {
  if (!result) return isSending ? "checking" : "no_answer";
  if (isForfeit(result.submittedAnswer)) return "forfeited";
  if (result.pendingClosestGuess) return "checking";
  if (result.closestGuess && result.closestGuess.outcome !== "exact") return result.closestGuess.outcome;
  return result.isCorrect ? "right" : "wrong";
};

export type LiveTriviaReaction = "LIVE_TRIVIA_CORRECT" | "LIVE_TRIVIA_WRONG" | "LIVE_TRIVIA_STREAK" | "LIVE_TRIVIA_CLOSEST";

const STREAK = 3;

/** `streak`: right answers in a row in this round, this one included. Null: nothing plays. */
export const liveTriviaReaction = (verdict: LiveTriviaVerdict, streak: number): LiveTriviaReaction | null => {
  if (verdict === "closest") return "LIVE_TRIVIA_CLOSEST";
  if (verdict === "right") return streak >= STREAK ? "LIVE_TRIVIA_STREAK" : "LIVE_TRIVIA_CORRECT";
  return verdict === "wrong" ? "LIVE_TRIVIA_WRONG" : null;
};

/** H26, on the screen and in the animation. */
export const CLOSEST_TITLE = "Your guess was the closest!";

const NAMES_SHOWN = 3;
const list = (names: string[]): string => {
  const shown = names.length > NAMES_SHOWN ? [...names.slice(0, NAMES_SHOWN - 1), `${names.length - NAMES_SHOWN + 1} others`] : names;
  return shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}` : shown[0] ?? "";
};

/** Who won a closest-guess question, in plain words: "Jess was closest: 1,450". "" when that has been said already. */
export const closestGuessLine = (closestGuess: LiveClosestGuess, viewerName: string): string => {
  const { exact, outcome, winners, winningGuess } = closestGuess;
  if (outcome === "exact") return "";
  if (outcome === "closest") {
    const me = winners.findIndex((name) => name.toLowerCase() === viewerName.trim().toLowerCase());
    return winners.length > 1 ? `Tied with ${list(winners.filter((_, i) => i !== me))}` : "";
  }
  if (exact) return `${list(winners)} got it exactly`;
  return `${list(winners)} ${winners.length > 1 ? "were" : "was"} closest: ${winningGuess}`;
};

/** This player's own guess, written the way the answer is when it is only a number. */
export const ownGuess = (submittedAnswer: string, correctAnswer: string): string =>
  /^\d+$/.test(submittedAnswer) ? likeTheAnswer(Number(submittedAnswer), correctAnswer) : submittedAnswer;
