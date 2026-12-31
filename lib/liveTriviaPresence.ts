import { LIVE_FORFEIT } from "@/lib/liveTriviaShared";

/**
 * Leaving in the middle of Live Trivia (docs/live-trivia-phone-hierarchy-plan.md, H14, H15, H19, H20): a player who has answered may
 * go; one who hasn't forfeits that question after five seconds, and only that one. Pure, except for the small note kept in
 * localStorage. components/live-trivia/useLeaving.ts listens for the player going and coming back.
 */

/** The line under the answer box: the first until they have answered once, the second on that first answer only (H14, H23). */
export const LEAVE_WARNING = "If you close the game before answering, you forfeit the question.";
export const MAY_LEAVE = "You can leave until the next question.";

/** Time to come back from a notification or a slip of the thumb. */
export const AWAY_GRACE_MS = 5_000;

export const FORFEIT_TITLE = "Question forfeited";
export const forfeitMessage = (isNativeApp: boolean): string =>
  isNativeApp ? "Stay in the app until you've answered." : "Stay on this page until you've answered.";

export const TIMES_UP = "Time's up.";
export const NOT_SENT = "Didn't send. Try again.";

/** How the question on the phone stands. `none`: there isn't one to answer, or this player isn't playing yet. */
export type QuestionStatus = "open" | "sending" | "answered" | "forfeited" | "none";

/** How it stood when they left. */
export type Leaving = { key: string; status: QuestionStatus; at: number };

/**
 * They were away, or still are. `missed`: that question is over, so there is nothing left to forfeit and nothing may be sent: the
 * server would take it for the question that is on now.
 */
export const afterLeaving = ({
  left,
  backAt,
  now,
  key,
  endsAt,
}: {
  left: Leaving;
  /** When being away ended: now, or when the page they came back to began to load. */
  backAt: number;
  now: number;
  /** The question on the phone, "" for none. */
  key: string;
  /** When that question stops taking answers. 0 when it doesn't take any. */
  endsAt: number;
}): "stay" | "forfeit" | "missed" => {
  if (left.status !== "open" || backAt - left.at <= AWAY_GRACE_MS) return "stay";
  return key === left.key && now < endsAt ? "forfeit" : "missed";
};

/** What the phone keeps of one player's game, for when the app is closed and opened again. Having one means they are in the game. */
export type LiveTriviaMemory = {
  game: string;
  /** They left this question without answering. */
  leaving: { key: string; at: number } | null;
  /** The last question that is done with. `sending`: it may not have arrived. */
  last: { key: string; status: "sending" | "answered" | "forfeited"; text: string } | null;
  /** The first question they answered. None: they are still told that leaving forfeits. */
  firstAnswer?: string;
  /**
   * They have tapped the answer box, typed or answered. Until then nothing is sent for them, so that a look at the game doesn't
   * count towards a partner's minimum number of players (H12).
   */
  hasTakenPart?: boolean;
};

/** "" until there is a game. The same schedule is played again next week, so its date is part of it. */
export const liveTriviaGame = (
  userId: string,
  state: { isGameActive: boolean; scheduleId?: string; occurrenceDate?: string } | null
): string => (userId && state?.isGameActive && state.scheduleId ? [userId, state.scheduleId, state.occurrenceDate ?? ""].join("|") : "");

const MEMORY_KEY = "tp:live-trivia-game";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Null when there is none, or it is of another player or another game. */
export const recallLiveTrivia = (game: string): LiveTriviaMemory | null => {
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(MEMORY_KEY) ?? "null");
    if (!game || !isRecord(kept) || kept.game !== game) return null;
    const { leaving, last } = kept;
    return {
      game,
      leaving: isRecord(leaving) && typeof leaving.key === "string" && typeof leaving.at === "number" ? { key: leaving.key, at: leaving.at } : null,
      last:
        isRecord(last) && typeof last.key === "string" && typeof last.text === "string" &&
        (last.status === "sending" || last.status === "answered" || last.status === "forfeited")
          ? { key: last.key, status: last.status, text: last.text }
          : null,
      firstAnswer: typeof kept.firstAnswer === "string" ? kept.firstAnswer : undefined,
      hasTakenPart: kept.hasTakenPart === true || undefined,
    };
  } catch {
    return null;
  }
};

/** Remembers that they are in this game, and what `change` says. Another game's note is written over. */
export const rememberLiveTrivia = (game: string, change: Partial<Omit<LiveTriviaMemory, "game">> = {}): void => {
  if (!game) return;
  try {
    const kept = recallLiveTrivia(game) ?? { game, leaving: null, last: null };
    window.localStorage.setItem(MEMORY_KEY, JSON.stringify({ ...kept, ...change }));
  } catch {
    // No storage (a private window): closing the page then forgets the game, as it always did.
  }
};

export const isForfeit = (submittedAnswer: string | null | undefined): boolean => submittedAnswer === LIVE_FORFEIT;
