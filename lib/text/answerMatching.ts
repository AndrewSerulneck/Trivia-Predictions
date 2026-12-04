// Pure text helpers for comparing typed answers, shared by Live Trivia grading (lib/liveShowdownGrading.ts) and the
// Crowd Sourced judge (lib/crowdSourced/judge.ts). Moved here unchanged; a change affects both games.

export function isStandaloneNumber(value: string): boolean {
  return /^[+-]?\d+(?:\.\d+)?$/.test(value);
}

export function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

const WORD_TO_NUMBER = new Map<string, number>([
  ["zero", 0],
  ["one", 1],
  ["two", 2],
  ["three", 3],
  ["four", 4],
  ["five", 5],
  ["six", 6],
  ["seven", 7],
  ["eight", 8],
  ["nine", 9],
  ["ten", 10],
  ["eleven", 11],
  ["twelve", 12],
  ["thirteen", 13],
  ["fourteen", 14],
  ["fifteen", 15],
  ["sixteen", 16],
  ["seventeen", 17],
  ["eighteen", 18],
  ["nineteen", 19],
  ["twenty", 20],
  ["thirty", 30],
  ["forty", 40],
  ["fifty", 50],
  ["sixty", 60],
  ["seventy", 70],
  ["eighty", 80],
  ["ninety", 90],
  ["hundred", 100],
]);

const UNIT_WORDS = new Set([
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
]);

export function normalizeSpelledNumbersToDigits(value: string): string {
  const tokens = value.split(" ").filter(Boolean);
  const output: string[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]!;

    if (isStandaloneNumber(token)) {
      output.push(String(Number(token)));
      continue;
    }

    if (token === "one" && tokens[i + 1] === "hundred") {
      output.push("100");
      i += 1;
      continue;
    }

    if (token === "hundred") {
      output.push("100");
      continue;
    }

    const maybeNumber = WORD_TO_NUMBER.get(token);
    if (maybeNumber === undefined) {
      output.push(token);
      continue;
    }

    if (maybeNumber >= 20 && maybeNumber % 10 === 0) {
      const next = tokens[i + 1];
      if (next && UNIT_WORDS.has(next)) {
        const nextValue = WORD_TO_NUMBER.get(next) ?? 0;
        output.push(String(maybeNumber + nextValue));
        i += 1;
        continue;
      }
    }

    output.push(String(maybeNumber));
  }

  return collapseWhitespace(output.join(" "));
}

export function damerauLevenshteinDistance(left: string, right: string): number {
  const leftLen = left.length;
  const rightLen = right.length;

  if (leftLen === 0) return rightLen;
  if (rightLen === 0) return leftLen;

  const matrix: number[][] = Array.from({ length: leftLen + 1 }, () => Array(rightLen + 1).fill(0));

  for (let i = 0; i <= leftLen; i += 1) matrix[i][0] = i;
  for (let j = 0; j <= rightLen; j += 1) matrix[0][j] = j;

  for (let i = 1; i <= leftLen; i += 1) {
    for (let j = 1; j <= rightLen; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      const deletion = matrix[i - 1][j] + 1;
      const insertion = matrix[i][j - 1] + 1;
      const substitution = matrix[i - 1][j - 1] + cost;
      let best = Math.min(deletion, insertion, substitution);

      if (
        i > 1 &&
        j > 1 &&
        left[i - 1] === right[j - 2] &&
        left[i - 2] === right[j - 1]
      ) {
        best = Math.min(best, matrix[i - 2][j - 2] + 1);
      }

      matrix[i][j] = best;
    }
  }

  return matrix[leftLen][rightLen];
}
