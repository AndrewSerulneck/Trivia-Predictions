import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { NUMBER_NAMES, closestGuessNumber, computeClosestGuessWinners, readGuess } = await import("@/lib/liveShowdownClosestGuess");
const { gradeWriteInAnswer } = await import("@/lib/liveShowdownGrading");
const { isLiveTriviaSeedAnswerAllowed } = await import("@/lib/liveTriviaCategoryGate");

// "If the answer is a number, the player with the closest guess wins" (docs/live-trivia-phone-hierarchy-plan.md, Phase 3.3, H31 to H33).

describe("which answers are a number (H32)", () => {
  it.each<[string, number]>([
    ["6", 6], ["0", 0], ["007", 7], ["3.14", 3.14], ["238,900", 238_900], ["1969", 1969], ["-40", -40],
    ["Six", 6], ["Twenty-seven", 27], ["One hundred", 100], ["Nineteen Eighty-Four", 1984],
    ["753 BC", 753], ["500 BCE", 500], ["1066 AD", 1066], ["79 CE", 79],
    ["12 yards", 12], ["23 pairs", 23], ["2 points", 2], ["18 inches", 18], ["26.2 miles", 26.2], ["10km", 10], ["10 minutes", 10], ["Four years", 4],
    ["98.6°F", 98.6], ["0 K", 0], ["$4.56 million", 4_560_000], ["$42", 42], ["3 billion", 3_000_000_000],
  ])("%s", (answer, value) => expect(closestGuessNumber("any", answer)).toBe(value));

  it.each([
    "19th", "6th", "18th Amendment", "1970s", "3/4", "4D", "76ers", "49ers", "1972 Dolphins", "2 Point Conversion", "The 7th inning", "Fahrenheit 451", "The 1975",
    "June 1944", "Super Bowl 1", "One Direction", "seven seas", "Twenty One Pilots", "Two-Face", "10K", "10k", "100m", "7-0", "Paris", "point", "and", "", " ",
  ])("not %j", (answer) => expect(closestGuessNumber("any", answer)).toBeNull());

  it("not a name, and the same answer elsewhere is a year", () => {
    for (const [slug, answer] of [["1984-classic", "1984"], ["eminem-lose-yourself-movie", "8 Mile"], ["first-tv-network-news-magazine", "60 Minutes"]]) {
      expect([slug, closestGuessNumber(slug, answer)]).toEqual([slug, null]);
    }
    expect(closestGuessNumber("bruce-springsteen-born-in-the-usa-album-year", "1984")).toBe(1984);
    expect(gradeWriteInAnswer("nineteen eighty four", "Nineteen Eighty-Four")).toBe(true);
    expect(gradeWriteInAnswer("1983", "1984")).toBe(false);
  });
});

describe("the number in a guess", () => {
  it.each<[string, number | null]>([
    ["1,450", 1450], ["1550 maybe", 1550], ["about 4,000 feet", 4000], ["$42 million", 42_000_000], ["5 hundred", 500], ["5 hundred thousand", 500_000], ["4.56million", 4_560_000],
    [".5", 0.5], ["-5", -5], ["it's-6", 6], ["10-12", 10], ["no.5", 5],
    ["six", 6], ["Forty Two", 42], ["maybe twenty-one?", 21], ["a hundred", 100], ["one hundred", 100], ["one hundred twenty", 120], ["Two hundred and fifty", 250],
    ["five hundred fifty-four", 554], ["nineteen eighty-four", 1984], ["nineteen hundred", 1900], ["nineteen oh five", 1905], ["twenty twenty", 2020],
    ["two thousand", 2000], ["two thousand and nine", 2009], ["two hundred thirty-eight thousand nine hundred", 238_900], ["a million", 1_000_000],
    ["three point one four", 3.14], ["twenty-six point two miles", 26.2], ["point five", 0.5], ["four point five six million", 4_560_000],
    // Two guesses: the first, as with "1969 or 1970".
    ["six, seven", 6], ["six or seven", 6],
    // Races and the like, not thousands and millions.
    ["10k", 10], ["100m", 100],
    ["__FORFEIT__", null], ["no idea", null], ["and", null], ["what's the point", null], ["", null],
  ])("%j is %j", (guess, value) => expect(readGuess(guess)).toBe(value));

  // C10: thousands only where the answer is in thousands. "10k" for a race of 10 km is 10.
  it.each<[string, number, number]>([
    ["240k", 238_900, 240_000], ["240 K", 238_900, 240_000], ["5.2k", 5_280, 5_200], ["about 230k miles", 238_900, 230_000], ["1k", 1_000, 1_000], ["y2k", 2009, 2000],
    ["10k", 10, 10], ["10k", 999, 10], ["240km", 238_900, 240], ["240 kilometers", 238_900, 240], ["240 thousand", 238_900, 240_000], ["240,000", 238_900, 240_000],
  ])("%j for %d is %d", (guess, correct, value) => expect(readGuess(guess, correct)).toBe(value));

  // C11
  it.each<[string, number]>([
    ["half a million", 500_000], ["Half million", 500_000], ["about half a billion", 500_000_000], ["half a thousand", 500],
    ["one twenty", 120], ["one twenty-five", 125], ["two seventy", 270], ["five fifty-four", 554], ["one twenty thousand", 120_000],
    ["six seven", 6], ["one two", 1], ["six, seventy", 6], ["one half", 1], ["half", NaN], ["a million", 1_000_000], ["twenty twenty", 2020], ["zero zero seven", 0],
  ])("%j is %d", (guess, value) => expect(readGuess(guess) ?? NaN).toBe(value));

  it("an answer is read as before: these aren't amounts there", () => {
    for (const answer of ["one twenty", "Half a million", "240k"]) expect([answer, closestGuessNumber("any", answer)]).toEqual([answer, null]);
  });
});

// ── The real questions ───────────────────────────────────────────────────────────────────────────────────────────

interface Question { slug: string; question: string; answer: string; acceptableAnswers?: string[] }
const DIR = path.join(process.cwd(), "data/live-trivia/categories");
const questions = readdirSync(DIR).filter((file) => file.endsWith(".json")).flatMap((file) => (JSON.parse(readFileSync(path.join(DIR, file), "utf8")) as { questions: Question[] }).questions);
const numbers = questions.filter((q) => closestGuessNumber(q.slug, q.answer) !== null);

/** A question that asks for an amount, an age, a year, a score or a code. */
const ASKS_FOR_A_NUMBER =
  /how (?:many|much|old|long|far|tall|fast|high)|\bdiameter\b|\bcelsius\b|(?:what|which) (?:exact |same )*(?:\w+ )?year|(?:what|which) .*\b(?:number|numbered|score|age|temperature|value|length|distance|angle|amount|record)\b|what is pi\b/i;
/** Read by a person, who said the answer is an amount though the question doesn't sound like it. */
const AMOUNTS = new Set([
  "year-first-super-bowl-aired", // Super Bowl 1
]);
/** Starts with a number and is still graded as words: read by a person. */
const WORDS = [
  "18th Amendment", "1970s", "1972 Dolphins", "1972 Miami Dolphins", "19th", "2 Point Conversion", "2016 Golden State Warriors", "21st Amendment", "22nd Amendment", "26th Amendment",
  "3/4", "49ers", "4D", "6th", "76ers", "Hundred Years' War", "Million Dollar Baby", "One Direction", "Seven Years' War", "Three-second rule", "Twenty One Pilots", "Two-Face", "seven seas",
];

describe("the real questions", () => {
  it("every number answer is one, and the names aren't (counted 2026-12-30: 187)", () => {
    const slugs = new Set(questions.map((q) => q.slug));
    expect([...NUMBER_NAMES].filter((slug) => !slugs.has(slug))).toEqual([]);
    expect(numbers.length).toBeGreaterThanOrEqual(180);
    // Every answer that is only digits.
    expect(questions.filter((q) => /^[\d,.]+$/.test(q.answer) && !NUMBER_NAMES.has(q.slug) && closestGuessNumber(q.slug, q.answer) === null).map((q) => q.slug)).toEqual([]);
  });

  /**
   * Failing for a new question? Read it. If the answer is an amount, a year, an age, a score or a code, add its slug to AMOUNTS here. If it
   * is a name ("1984" the novel, "60 Minutes"), add its slug to NUMBER_NAMES in lib/liveShowdownClosestGuess.ts, or "1983" can win.
   */
  it("a number that may be a name has been read by a person", () => {
    expect(numbers.filter((q) => !ASKS_FOR_A_NUMBER.test(q.question) && !AMOUNTS.has(q.slug)).map((q) => `${q.slug}: ${q.answer}`)).toEqual([]);
  });

  /** Failing for a new question? "30 feet" is an amount: add "feet" to `isUnit` in lib/liveShowdownClosestGuess.ts. "30 Rock" is a name: add it to WORDS here. */
  it("an answer that starts with a number and isn't one has been read by a person", () => {
    // Not "U2" or "H2O".
    const startsWithANumber = (answer: string) => /^\W*\d/.test(answer) || readGuess(/^[a-z]+\b/i.exec(answer)?.[0] ?? "") !== null;
    const words = questions.filter((q) => startsWithANumber(q.answer) && !NUMBER_NAMES.has(q.slug) && closestGuessNumber(q.slug, q.answer) === null).map((q) => q.answer);
    expect([...new Set(words)].filter((answer) => !WORDS.includes(answer))).toEqual([]);
  });

  it("everything the key accepts is exact, not just close (H33)", () => {
    const guess = (submittedAnswer: string) => ({ answerId: "a", userId: "u", username: null, submittedAnswer, normalizedAnswer: "", isCorrect: false, pointsAwarded: 0 });
    const close = numbers.flatMap((q) => {
      const key = [q.answer, ...(q.acceptableAnswers ?? [])];
      return key.filter((typed) => !computeClosestGuessWinners([guess(typed)], closestGuessNumber(q.slug, q.answer) ?? NaN, key)[0]?.isExact).map((typed) => `${q.slug}: ${typed}`);
    });
    expect(close).toEqual([]);
  });

  /** Whole numbers that aren't the answer and still win as if they were. Each is one the ordinary grading rules let through (H33). */
  const ALSO_EXACT: Record<string, number[]> = {
    "adult-rib-count": [12], // 12 pairs
    "average-body-temperature-fahrenheit": [98],
    "human-chromosome-pairs": [46],
    "earths-rotation-axis-tilt-degrees": [23],
    "rounded-to-two-decimal-places-what-is-pi-the-number-celebrated-every-march-14": [3],
    "soccer-penalty-kick-distance": [11], // 11 meters
    "masters-golf-lowest-score": [20], // 20 under par
    "mlb-perfect-game-count": [23],
    "marathon-distance-miles": [26],
    "squid-game-reality-show-prize": [4], // $4.56 million
    "digital-tv-transition-year-us": [12], // June 12, 2009
  };
  /** Failing for a new question? A wrong number is being paid as exact. Fix the accepted answers, or add it here if it should win. */
  it("no other whole number wins as an exact answer (C5)", { timeout: 120_000 }, () => {
    const answered = Array.from({ length: 561 }, (_, value) => ({ answerId: String(value), userId: String(value), username: null, submittedAnswer: String(value), normalizedAnswer: "", isCorrect: false, pointsAwarded: 0 }));
    const found = numbers.flatMap((q) => {
      const correct = closestGuessNumber(q.slug, q.answer) ?? NaN;
      const exact = answered.filter((guess) => Number(guess.submittedAnswer) !== correct && computeClosestGuessWinners([guess], correct, [q.answer, ...(q.acceptableAnswers ?? [])])[0]?.isExact);
      return exact.length > 0 ? [[q.slug, exact.map((guess) => Number(guess.submittedAnswer))]] : [];
    });
    expect(Object.fromEntries(found)).toEqual(ALSO_EXACT);
  });

  it("the questions that can fill a round are the same as before", () => {
    // Until Phase 3.3 the rule also let in any number of 100 or more, which is never over two words.
    for (const answer of ["1,200,000", "753 BC", "6", "Six", "12 yards"]) expect([answer, isLiveTriviaSeedAnswerAllowed(answer)]).toEqual([answer, true]);
    expect(isLiveTriviaSeedAnswerAllowed("one hundred twenty yards")).toBe(false);
  });
});
