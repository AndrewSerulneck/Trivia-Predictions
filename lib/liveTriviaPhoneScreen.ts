/** Which Live Trivia screen the phone shows (docs/live-trivia-phone-hierarchy-plan.md, "How it works today"). Pure. */

export type LiveTriviaPhase = "answering" | "rest_warning" | "mid_game_break" | "pre_game";

export type LiveTriviaPhoneScreen = "join" | "final" | "lobby" | "question" | "answer" | "break";

export type LiveTriviaPhoneScreenInput = {
  /** This player tapped Join. */
  hasJoined: boolean;
  /** This phone has shown them at least one question of the game. */
  hasPlayed: boolean;
  isGameActive: boolean;
  activePhase: LiveTriviaPhase | null;
  /** The break after the last round. */
  isFinalResultsWindow: boolean;
};

/** The first line that holds wins. */
export const selectLiveTriviaPhoneScreen = ({
  hasJoined,
  hasPlayed,
  isGameActive,
  activePhase,
  isFinalResultsWindow,
}: LiveTriviaPhoneScreenInput): LiveTriviaPhoneScreen => {
  if (!hasJoined) return "join";
  if (hasPlayed && (!isGameActive || isFinalResultsWindow)) return "final";
  if (!isGameActive || activePhase === "pre_game") return "lobby";
  if (activePhase === "answering") return "question";
  if (activePhase === "rest_warning") return "answer";
  return "break";
};
