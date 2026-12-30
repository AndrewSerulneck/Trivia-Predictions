import "server-only";

import { likeTheAnswer, type LiveClosestGuess } from "@/lib/liveTriviaShared";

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

type ParsedGuess = {
  value: number;
  original: string;
};

function collapseWhitespace(value: string): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

// Extracts a numeric value from free-form text, handling:
// - Comma-formatted numbers ("4,000")
// - Currency prefixes ("$42")
// - Word multipliers ("42 million", "3 billion", "10 thousand")
// - Unit suffixes that are discarded ("4,000 feet", "206 mph")
// Returns null if no valid number can be extracted.
export function extractNumericValue(text: string): number | null {
  const raw = collapseWhitespace(String(text ?? ""));
  if (!raw) return null;

  // Strip leading currency symbols.
  const stripped = raw.replace(/^[$€£¥]\s*/, "");

  // Find the first number token (with optional commas and decimal).
  const match = stripped.match(/[+-]?\d[\d,]*(?:\.\d+)?/);
  if (!match?.[0]) return null;

  const numericToken = match[0].replace(/,/g, "");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(numericToken)) return null;

  const base = Number(numericToken);
  if (!Number.isFinite(base)) return null;

  // Check for multiplier word immediately following the number.
  const afterNum = stripped.slice((match.index ?? 0) + match[0].length).trim().toLowerCase();
  if (/^billion\b/.test(afterNum)) return base * 1_000_000_000;
  if (/^million\b/.test(afterNum)) return base * 1_000_000;
  if (/^thousand\b/.test(afterNum)) return base * 1_000;

  return base;
}

export function parseLargePureNumberAnswer(correctTargetRaw: string): number | null {
  const raw = collapseWhitespace(correctTargetRaw);
  if (!raw) return null;

  const compact = raw.replace(/,/g, "");

  // Pure numeric check — catches all standard year answers (e.g. "1453", "1969").
  if (/^[+-]?\d+(?:\.\d+)?$/.test(compact)) {
    const value = Number(compact);
    if (!Number.isFinite(value)) return null;
    if (Math.abs(value) < 100) return null;
    const digitCount = compact.replace(/[^\d]/g, "").length;
    if (digitCount < 3) return null;
    return value;
  }

  // Year with era suffix — catches answers like "753 BC", "500 BCE", "1066 AD".
  // Matches a 3- or 4-digit year optionally followed by BC/BCE/AD/CE (case-insensitive).
  const yearMatch = raw.match(/^(\d{3,4})\s*(BC|BCE|AD|CE)$/i);
  if (yearMatch) {
    const value = Number(yearMatch[1]);
    if (!Number.isFinite(value)) return null;
    return value;
  }

  return null;
}

function parseNumericGuessFromText(valueRaw: string): ParsedGuess | null {
  const raw = collapseWhitespace(valueRaw);
  if (!raw) return null;

  // Try the enhanced extractor first (handles "4,000 feet", "$42 million", etc.)
  const extracted = extractNumericValue(raw);
  if (extracted !== null && Number.isFinite(extracted)) {
    return { value: extracted, original: raw };
  }

  // Narrow fallback: find any numeric token in the string.
  const match = raw.match(/[+-]?\d[\d,]*(?:\.\d+)?/);
  if (!match?.[0]) return null;

  const token = match[0].replace(/,/g, "");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(token)) return null;

  const value = Number(token);
  if (!Number.isFinite(value)) return null;

  return { value, original: raw };
}

export function computeClosestGuessWinners(
  rows: ClosestGuessCandidate[],
  correctNumericAnswer: number
): ClosestGuessWinner[] {
  const numericRows = rows
    .map((row) => {
      const parsed =
        parseNumericGuessFromText(row.submittedAnswer) ??
        parseNumericGuessFromText(row.normalizedAnswer);
      if (!parsed) return null;

      const difference = Math.abs(parsed.value - correctNumericAnswer);
      return {
        answerId: row.answerId,
        userId: row.userId,
        username: collapseWhitespace(row.username || "") || "Player",
        submittedAnswer: parsed.original,
        numericGuess: parsed.value,
        difference,
        isExact: difference === 0,
      } satisfies ClosestGuessWinner;
    })
    .filter((row): row is ClosestGuessWinner => Boolean(row));

  if (numericRows.length === 0) {
    return [];
  }

  const smallestDifference = Math.min(...numericRows.map((row) => row.difference));
  return numericRows.filter((row) => row.difference === smallestDifference);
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
