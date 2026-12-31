import "server-only";

import { gradeWriteInAnswer, normalizeWriteInForStorage } from "@/lib/liveShowdownGrading";
import { LIVE_FORFEIT, likeTheAnswer, type LiveClosestGuess } from "@/lib/liveTriviaShared";

export type ClosestGuessCandidate = {
  answerId: string;
  userId: string;
  username: string | null;
  submittedAnswer: string;
  normalizedAnswer: string;
  isCorrect: boolean;
  pointsAwarded: number;
};

export type ClosestGuessWinner = {
  answerId: string;
  userId: string;
  username: string;
  submittedAnswer: string;
  numericGuess: number;
  difference: number;
  isExact: boolean;
};

function collapseWhitespace(value: string): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

/** A number found in a text, and what stands on each side of it. */
type NumberInText = { value: number; before: string; after: string };

const SMALL_NUMBERS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** How many zeros each word adds. */
const SCALES = new Map([["hundred", 2], ["thousand", 3], ["million", 6], ["billion", 9]]);

/** The correct number, when the text is a player's guess at it. People write a guess more loosely than an answer is written. */
type GuessAt = { correctNumber: number };

/** From here up, a guess of "240k" is 240 thousand. Below it, "10k" is a race. */
const K_IS_THOUSANDS_FROM = 1_000;

/** "1,450", "$42 million", "4,000 feet", ".5", "5 hundred thousand"; in a guess, "240k". Never "m": "100m" is a race. */
const digitsIn = (text: string, guessAt?: GuessAt): NumberInText | null => {
  const match = /(?:(?<!\w)[+-])?(?:\d[\d,]*(?:\.\d+)?|(?<![\w.])\.\d+)/.exec(text);
  if (!match) return null;
  const rest = text.slice(match.index + match[0].length);
  const isThousands = guessAt !== undefined && Math.abs(guessAt.correctNumber) >= K_IS_THOUSANDS_FROM;
  const scales = /^(?:\s*(?:hundred|thousand|million|billion)\b)+/i.exec(rest)?.[0] ?? (isThousands ? /^\s*k\b/i.exec(rest)?.[0] : undefined) ?? "";
  const zeros = (scales.toLowerCase().match(/[a-z]+/g) ?? []).reduce((sum, word) => sum + (word === "k" ? 3 : SCALES.get(word) ?? 0), 0);
  // The zeros go on as text: 4.56 * 1,000,000 isn't always the number "4.56 million" is.
  const value = Number(`${match[0].replace(/,/g, "")}e${zeros}`);
  if (!Number.isFinite(value)) return null;
  return { value, before: text.slice(0, match.index), after: text.slice(match.index + match[0].length + scales.length) };
};

/**
 * "six", "one hundred and twenty", "nineteen eighty-four", "three point one four", "four point five six million"; in a guess, also "one
 * twenty" for 120 and "half a million".
 */
const wordsIn = (text: string, guessAt?: GuessAt): NumberInText | null => {
  const words = [...text.toLowerCase().matchAll(/[a-z]+/g)].map((match) => ({ word: match[0], start: match.index, end: match.index + match[0].length }));
  /** The word at `index`, when only a space or a hyphen parts it from the one before: "six, seven" is two numbers. */
  const wordAt = (index: number, first: number): string => {
    const here = words[index];
    if (!here || (index > first && !/^[\s-]+$/.test(text.slice(words[index - 1].end, here.start)))) return "";
    return here.word;
  };

  const readFrom = (first: number): { value: number; next: number } | null => {
    const at = (index: number) => wordAt(index, first);
    const underHundred = (index: number): { value: number; next: number } | null => {
      const small = SMALL_NUMBERS.indexOf(at(index));
      if (small >= 0) return { value: small, next: index + 1 };
      const tens = TENS.indexOf(at(index));
      if (tens < 0) return null;
      const unit = SMALL_NUMBERS.indexOf(at(index + 1));
      return unit >= 1 && unit <= 9 ? { value: (tens + 2) * 10 + unit, next: index + 2 } : { value: (tens + 2) * 10, next: index + 1 };
    };
    const afterAnd = (index: number) => (at(index) === "and" ? index + 1 : index);
    /** Up to the word thousand, million or billion: "four hundred and thirty-five", or a year. */
    const group = (index: number): { value: number; next: number } | null => {
      const start = underHundred(index) ?? (SCALES.has(at(index)) ? { value: 1, next: index } : null);
      if (!start) return null;
      if (at(start.next) === "hundred") {
        const rest = underHundred(afterAnd(start.next + 1));
        return rest ? { value: start.value * 100 + rest.value, next: rest.next } : { value: start.value * 100, next: start.next + 1 };
      }
      if (start.value < (guessAt ? 1 : 10)) return start;
      const isOh = at(start.next) === "oh";
      const rest = underHundred(isOh ? start.next + 1 : start.next);
      return rest && (isOh ? rest.value < 10 : rest.value >= 10) ? { value: start.value * 100 + rest.value, next: rest.next } : start;
    };
    const decimals = (index: number): { digits: string; next: number } => {
      let digits = "";
      let next = index + 1;
      for (let part = at(index) === "point" ? underHundred(next) : null; part; part = underHundred(next)) {
        digits += part.value;
        next = part.next;
      }
      return digits ? { digits, next } : { digits, next: index };
    };

    if (guessAt && at(first) === "half") {
      const scale = at(first + 1) === "a" ? first + 2 : first + 1;
      const zeros = SCALES.get(at(scale));
      return zeros ? { value: Number(`0.5e${zeros}`), next: scale + 1 } : null;
    }

    let total: number | null = null;
    let next = first;
    for (let below = Infinity; ; ) {
      const whole: { value: number; next: number } | null = group(total === null ? next : afterAnd(next)) ?? (total === null && decimals(next).digits ? { value: 0, next } : null);
      if (!whole) break;
      const { digits, next: end } = decimals(whole.next);
      const zeros = SCALES.get(at(end)) ?? 0;
      if (zeros >= below) break;
      total = (total ?? 0) + Number(`${whole.value}${digits ? `.${digits}` : ""}e${zeros}`);
      next = zeros ? end + 1 : end;
      if (!zeros) break;
      below = zeros;
    }
    return total === null ? null : { value: total, next };
  };

  for (let index = 0; index < words.length; index += 1) {
    const found = readFrom(index);
    if (found) return { value: found.value, before: text.slice(0, words[index].start), after: text.slice(words[found.next - 1].end) };
  }
  return null;
};

const numberIn = (text: string, guessAt?: GuessAt): NumberInText | null => digitsIn(text, guessAt) ?? wordsIn(text, guessAt);

/** The number a player wrote, whatever stands around it. Null for a forfeit or "no idea". */
export const readGuess = (text: string, correctNumber = 0): number | null => numberIn(collapseWhitespace(text), { correctNumber })?.value ?? null;

/**
 * Answers that look like an amount and are a name (H32). By slug, because "60 Minutes" and "8 Mile" can't be told apart from "10
 * minutes" by reading them. tests/lib.live-trivia-number-answers.test.ts fails for a new question that may belong here.
 */
export const NUMBER_NAMES: ReadonlySet<string> = new Set([
  "it-was-a-bright-cold-day", // 1984, the novel
  "1984-classic",
  "1984-truth-is-what-state-says",
  "quiz-show-scandals-1950s-show-name", // Twenty-One
  "eminem-lose-yourself-movie", // 8 Mile
  "first-tv-network-news-magazine", // 60 Minutes
]);

/** All that may stand after the number in an answer. "0 K" is kelvin; "10K" is a race. */
const isUnit = (text: string): boolean =>
  /^\s*(?:bce?|ad|ce|yards?|pairs?|points?|inch(?:es)?|miles?|km|minutes?|years?|°\s?[cf])?$/i.test(text) || /^\sK$/.test(text);

/**
 * The number the closest guess is measured from, or null when the question is graded like any other. The one place this is decided: the
 * phone's label, how an answer is graded when it's sent, who is paid, the AI judge and the answer audit all ask here.
 */
export const closestGuessNumber = (slug: string, answer: string): number | null => {
  if (NUMBER_NAMES.has(slug)) return null;
  const found = numberIn(collapseWhitespace(answer).replace(/^[$€£¥]\s*/, ""));
  return found && !found.before && isUnit(found.after) ? found.value : null;
};

const hasDigit = (text: string): boolean => /\d/.test(normalizeWriteInForStorage(text));

/** Every phone's refresh asks about every guess again, each second, and grading one is slow. */
const acceptedBefore = new Map<string, boolean>();
const ACCEPTED_BEFORE_MAX = 5_000;

/** 98.5 and 98.7 are as far from 98.6 as each other, which subtracting them doesn't say. */
const distance = (left: number, right: number): number => Math.round(Math.abs(left - right) * 1e6) / 1e6;

/** The grading rules read an answer in words as words, so a part of it passes: "4" for "Four hundred thirty-five". */
const isAnotherNumber = (guess: string, answer: string): boolean => {
  if (/\d/.test(answer)) return false;
  const [guessed, accepted] = [readGuess(guess), readGuess(answer)];
  return guessed !== null && accepted !== null && distance(guessed, accepted) > 0;
};

/**
 * Right by the rules every other question is graded by: "six" for 6, "46" where the key also accepts it (H33). A part of the answer
 * with no number in it is not: "yards" for "12 yards".
 */
const isAccepted = (guess: string, answers: readonly string[]): boolean => {
  const key = JSON.stringify([guess, answers]);
  const before = acceptedBefore.get(key);
  if (before !== undefined) return before;
  const accepted = answers.some((answer) => !isAnotherNumber(guess, answer) && gradeWriteInAnswer(guess, answer) && (hasDigit(guess) || !hasDigit(answer)));
  if (acceptedBefore.size >= ACCEPTED_BEFORE_MAX) acceptedBefore.clear();
  acceptedBefore.set(key, accepted);
  return accepted;
};

/** `answers`: the official answer and every other accepted one. If anybody has it exactly, only they win; if not, the nearest number. */
export function computeClosestGuessWinners(
  rows: ClosestGuessCandidate[],
  correctNumber: number,
  answers: readonly string[]
): ClosestGuessWinner[] {
  const guesses = rows.flatMap((row): ClosestGuessWinner[] => {
    const submittedAnswer = collapseWhitespace(row.submittedAnswer);
    if (submittedAnswer === LIVE_FORFEIT) return [];
    const number = readGuess(submittedAnswer, correctNumber) ?? readGuess(row.normalizedAnswer, correctNumber);
    const isExact = (number !== null && distance(number, correctNumber) === 0) || isAccepted(submittedAnswer, answers);
    if (number === null && !isExact) return [];
    return [{
      answerId: row.answerId,
      userId: row.userId,
      username: collapseWhitespace(row.username || "") || "Player",
      submittedAnswer,
      numericGuess: number ?? correctNumber,
      difference: isExact || number === null ? 0 : distance(number, correctNumber),
      isExact,
    }];
  });

  const smallestDifference = Math.min(...guesses.map((guess) => guess.difference));
  return guesses.filter((guess) => guess.difference === smallestDifference);
}

/** How a closest-guess question ended for one answer, or for someone who sent none. Null when nobody sent a number. */
export const describeClosestGuess = (
  winners: ClosestGuessWinner[],
  correctAnswer: string,
  answerId: string | null
): LiveClosestGuess | null => {
  const [first] = winners;
  if (!first) return null;
  const inOrder = [...winners].sort((a, b) => a.username.localeCompare(b.username));
  const guesses = [...new Set(inOrder.map((winner) => winner.numericGuess))].sort((a, b) => a - b);
  return {
    outcome: !winners.some((winner) => winner.answerId === answerId) ? "not_closest" : first.isExact ? "exact" : "closest",
    exact: first.isExact,
    tied: winners.length > 1,
    winners: inOrder.map((winner) => winner.username),
    winningGuess: first.isExact ? correctAnswer : guesses.map((guess) => likeTheAnswer(guess, correctAnswer)).join(" and "),
  };
};
