import { LIVE_TRIVIA_QUESTIONS_PER_ROUND } from "@/lib/liveTriviaShared";
import { formatNextLiveTriviaWhen } from "@/lib/venueScreenIdleLine";

/** Which Live Trivia screen the phone shows (docs/live-trivia-phone-hierarchy-plan.md, "How it works today" and Phase 6). Pure. */

export type LiveTriviaPhase = "answering" | "rest_warning" | "mid_game_break";

/** `later`: the next game is on another day. `late`: a question is on, and they wait for it to end. */
export type LiveTriviaPhoneScreen = "loading" | "none" | "later" | "join" | "joined" | "late" | "question" | "answer" | "break" | "final";

export type LiveTriviaPhoneScreenInput = {
  /** This phone has shown them at least one question of the game. */
  hasPlayed: boolean;
  isGameActive: boolean;
  activePhase: LiveTriviaPhase | null;
  /** The break after the last round. */
  isFinalResultsWindow: boolean;
  /** How they came into the game that is on. `unknown`: they haven't looked yet. `late`: they are waiting. */
  arrival: "unknown" | "late" | "in";
  nextGame: "none" | "later" | "today";
  /** They tapped Join for the next game. */
  hasJoined: boolean;
};

/** The first line that holds wins. */
export const selectLiveTriviaPhoneScreen = ({
  hasPlayed, isGameActive, activePhase, isFinalResultsWindow, arrival, nextGame, hasJoined,
}: LiveTriviaPhoneScreenInput): LiveTriviaPhoneScreen => {
  if (isGameActive && arrival === "unknown") return "loading";
  // After the last round everyone sees the results, whether or not they played. Once the game is off, only those who did.
  if (isGameActive ? isFinalResultsWindow : hasPlayed) return "final";
  if (!isGameActive) return nextGame !== "today" ? nextGame : hasJoined ? "joined" : "join";
  if (activePhase === "answering") return arrival === "late" ? "late" : "question";
  if (activePhase === "rest_warning") return "answer";
  return "break";
};

/** Fewer of the 60 seconds left than this, and someone new waits for the next question (H17). */
const FAIR_START_SECONDS = 45;

/** Asked once, of the first thing the phone hears of a game. */
export const arrivesLate = ({ isInGame, activePhase, secondsRemaining }: {
  /** They were in it before, or tapped Join: they never wait (H19). */
  isInGame: boolean;
  activePhase: LiveTriviaPhase;
  secondsRemaining: number;
}): boolean => !isInGame && activePhase === "answering" && secondsRemaining < FAIR_START_SECONDS;

/** What someone who waits is told. */
export const lateWords = ({ questionIndex, roundNumber, totalRounds }: { questionIndex: number; roundNumber: number; totalRounds: number }): string => {
  const isLastOfRound = questionIndex >= LIVE_TRIVIA_QUESTIONS_PER_ROUND;
  if (isLastOfRound && roundNumber >= totalRounds) return "This is the last question. Results are next.";
  return `Question ${questionIndex} has already started. You'll play from ${isLastOfRound ? `round ${roundNumber + 1}` : `question ${questionIndex + 1}`}.`;
};

/** `line`: "Every Thursday · 8:00 PM", in the phone's own zone. On its own day a game can be joined (H21). */
export const liveTriviaDay = (
  next: { startTime: string; recurringDays?: readonly string[] | null },
  secondsLeft: number,
): { isToday: boolean; line: string } => {
  const startsAt = Date.parse(next.startTime);
  const when = formatNextLiveTriviaWhen({ startsAt: next.startTime, recurringDays: next.recurringDays }, startsAt - secondsLeft * 1000);
  // No line: its time has come, and the server hasn't said yet that it's on.
  return { isToday: when?.showCountdown ?? true, line: when?.line ?? "" };
};
