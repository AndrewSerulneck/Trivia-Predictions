/**
 * The round break on the phone (docs/live-trivia-phone-hierarchy-plan.md, Phase 5): the clock, which a question and its answer
 * use too, when it buzzes, and the pop-up that is shown once. Pure, except for the note of the last break that had its pop-up.
 */

/** "Round 1 over", then "Up next: Round 2". */
export const ROUND_OVER_MS = 2_000;
export const UP_NEXT_MS = 3_000;

export const POP_UP = "Good time to order another round or use the restroom.";
export const POP_UP_MS = 6_000;
/** The countdown is seen by itself first. */
export const BEFORE_POP_UP_MS = 1_000;
/** With less than this left, nobody should be sent to the bar. */
const POP_UP_NEEDS_SECONDS = 180;
export const isTimeForPopUp = (secondsLeft: number): boolean => secondsLeft >= POP_UP_NEEDS_SECONDS;

const CORRECT_FROM_MS = 2_000;

/**
 * When a question, its answer or a break ends, by the phone's clock. `seconds` was true at some moment between asking and hearing
 * back, so a slow answer says little: the end already known stays, unless it is 2 seconds or more outside what this answer allows.
 * The next phase ends much later, so it always starts afresh. 0 is none known.
 */
export const phaseEndsAt = (known: number, { askedAt, heardAt, seconds }: { askedAt: number; heardAt: number; seconds: number }): number => {
  const left = seconds * 1000;
  return known > askedAt + left - CORRECT_FROM_MS && known < heardAt + left + CORRECT_FROM_MS ? known : askedAt + left;
};

/** "8:42 PM". Rounded down: early is better than late. */
export const backBy = (endsAt: number): string =>
  new Date(endsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s/g, " ");

const BUZZ_AT = [60, 10];
/** From above a mark to it or below it: a frozen page skips numbers. */
export const isTimeToBuzz = (lowestSoFar: number, seconds: number): boolean => BUZZ_AT.some((mark) => lowestSoFar > mark && seconds <= mark);

const POPPED_KEY = "tp:live-trivia-pop-up";

/** `id`: the player, the game, its day and the round. */
export const hasPoppedUp = (id: string): boolean => {
  try {
    return window.localStorage.getItem(POPPED_KEY) === id;
  } catch {
    return false;
  }
};
export const rememberPopUp = (id: string): void => {
  try {
    window.localStorage.setItem(POPPED_KEY, id);
  } catch {
    // No storage (a private window): a reload shows it again.
  }
};
