// Snatchphrase content rules (docs/snatchphrase-plan.md Phase 1 / C1). Pure: used by
// scripts/validate-snatchphrase-puzzles.cjs, scripts/sync-snatchphrase-puzzles.cjs and their tests. The puzzle file itself
// lives in the PRIVATE writer repo (`hightop-question-writer/snatchphrase/puzzles.json`), never in this public repo.

import {
  ALLOWED_PUNCTUATION,
  SNATCHPHRASE_CATEGORIES,
  MAX_LETTERS,
  MAX_WORD_LETTERS,
  MAX_WORDS,
  MIN_LETTERS,
} from "@/lib/snatchphraseShared";
import { buildLayout, layoutLetterCount, normalizeGuess, type SnatchphraseLayout } from "@/lib/snatchphraseNormalize";

export type SnatchphrasePuzzleStatus = "active" | "retired";

/** A puzzle as written in the content file. `fixture` marks made-up test rows; the sync refuses them. */
export type SnatchphrasePuzzleInput = {
  slug: string;
  category: string;
  phrase: string;
  status?: SnatchphrasePuzzleStatus;
  fixture?: boolean;
};

/** A valid puzzle, with the columns `snatchphrase_bank` stores. */
export type SnatchphrasePuzzleRow = {
  slug: string;
  category: string;
  phrase: string;
  answer_normalized: string;
  letter_count: number;
  word_count: number;
  status: SnatchphrasePuzzleStatus;
  /** The board (buildLayout): word lengths and punctuation. The driver copies it onto each puzzle it starts. */
  layout: SnatchphraseLayout;
  fixture: boolean;
};

export type SnatchphraseValidation = { errors: string[]; puzzles: SnatchphrasePuzzleRow[] };

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 80;
const ALLOWED_CHAR_RE = new RegExp(`^[A-Za-z ${ALLOWED_PUNCTUATION.map((c) => `\\${c}`).join("")}]+$`);
const CATEGORIES = new Set<string>(SNATCHPHRASE_CATEGORIES);

/** The file's puzzle list: a bare array, or `{ "puzzles": [...] }`. */
export const puzzleListOf = (parsed: unknown): unknown[] | null => {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { puzzles?: unknown }).puzzles)) {
    return (parsed as { puzzles: unknown[] }).puzzles;
  }
  return null;
};

/** Errors for one puzzle (empty = valid). `label` prefixes each message. */
const puzzleErrors = (raw: Record<string, unknown>, label: string): string[] => {
  const errors: string[] = [];
  const slug = raw.slug;
  const category = raw.category;
  const phrase = raw.phrase;
  const status = raw.status ?? "active";

  if (typeof slug !== "string" || !SLUG_RE.test(slug) || slug.length > MAX_SLUG_LENGTH) {
    errors.push(`${label}: slug must be lower-case letters/digits joined by single hyphens, ≤ ${MAX_SLUG_LENGTH}`);
  }
  if (typeof category !== "string" || !CATEGORIES.has(category)) {
    errors.push(`${label}: category must be one of ${SNATCHPHRASE_CATEGORIES.join(", ")}`);
  }
  if (status !== "active" && status !== "retired") errors.push(`${label}: status must be "active" or "retired"`);
  if ("fixture" in raw && typeof raw.fixture !== "boolean") errors.push(`${label}: fixture must be true or false`);

  if (typeof phrase !== "string" || phrase.length === 0) {
    errors.push(`${label}: phrase is required`);
    return errors;
  }
  if (phrase !== phrase.trim() || /\s{2,}/.test(phrase) || /[^\S ]/.test(phrase)) {
    errors.push(`${label}: phrase must have single spaces and no leading/trailing space`);
  }
  if (/\d/.test(phrase)) errors.push(`${label}: no digits (spell numbers out)`);
  if (!ALLOWED_CHAR_RE.test(phrase)) {
    errors.push(`${label}: only A–Z letters, spaces and ${ALLOWED_PUNCTUATION.join(" ")} are allowed`);
    return errors;
  }

  const letters = normalizeGuess(phrase).length;
  const words = phrase.split(" ");
  const longest = Math.max(...words.map((w) => normalizeGuess(w).length));
  if (letters < MIN_LETTERS || letters > MAX_LETTERS) {
    errors.push(`${label}: ${letters} letters; must be ${MIN_LETTERS}–${MAX_LETTERS}`);
  }
  if (words.length > MAX_WORDS) errors.push(`${label}: ${words.length} words; at most ${MAX_WORDS}`);
  if (longest > MAX_WORD_LETTERS) errors.push(`${label}: a word has ${longest} letters; at most ${MAX_WORD_LETTERS}`);
  if (layoutLetterCount(buildLayout(phrase)) !== letters) errors.push(`${label}: board and answer don't line up`);
  return errors;
};

/**
 * Checks a whole content file's puzzle list: each puzzle's rules, plus unique slugs and unique answers (two phrases
 * that normalize alike are the same puzzle to a player). Returns every error at once and the rows that are valid.
 */
export const validateSnatchphrasePuzzles = (list: unknown[]): SnatchphraseValidation => {
  const errors: string[] = [];
  const puzzles: SnatchphrasePuzzleRow[] = [];
  const slugs = new Map<string, number>();
  const answers = new Map<string, string>();

  list.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`#${index + 1}: not an object`);
      return;
    }
    const raw = item as Record<string, unknown>;
    const label = typeof raw.slug === "string" && raw.slug ? raw.slug : `#${index + 1}`;
    const own = puzzleErrors(raw, label);

    if (typeof raw.slug === "string") {
      const seen = slugs.get(raw.slug);
      if (seen !== undefined) own.push(`${label}: duplicate slug (also #${seen})`);
      else slugs.set(raw.slug, index + 1);
    }
    if (typeof raw.phrase === "string") {
      const answer = normalizeGuess(raw.phrase);
      const seen = answers.get(answer);
      if (answer && seen !== undefined) own.push(`${label}: same answer as ${seen}`);
      else if (answer) answers.set(answer, label);
    }

    if (own.length > 0) {
      errors.push(...own);
      return;
    }
    const phrase = raw.phrase as string;
    puzzles.push({
      slug: raw.slug as string,
      category: raw.category as string,
      phrase,
      answer_normalized: normalizeGuess(phrase),
      letter_count: normalizeGuess(phrase).length,
      word_count: phrase.split(" ").length,
      status: (raw.status as SnatchphrasePuzzleStatus | undefined) ?? "active",
      layout: buildLayout(phrase),
      fixture: raw.fixture === true,
    });
  });

  return { errors, puzzles };
};

// ── Sync plan (scripts/sync-snatchphrase-puzzles.cjs) ────────────────────────────────────────────────────────────

/** The bank columns the content file owns. `slug` is the key; the bank's own id, source and timestamps are not here. */
export const SNATCHPHRASE_BANK_COLUMNS = [
  "category",
  "phrase",
  "answer_normalized",
  "letter_count",
  "word_count",
  "status",
  "layout",
] as const;

type BankColumn = (typeof SNATCHPHRASE_BANK_COLUMNS)[number];
export type SnatchphraseBankRow = { slug: string } & Pick<SnatchphrasePuzzleRow, BankColumn>;
export type SnatchphraseBankUpsert = SnatchphraseBankRow & { source: "writer-repo" };
export type SnatchphraseSyncCounts = {
  added: number;
  changed: number;
  retired: number;
  unchanged: number;
  /** In the bank but not in the file: left exactly as they are (the sync never deletes). */
  notInFile: number;
};

/** JSON with object keys sorted, so a jsonb value read back from Postgres (which reorders keys) compares equal. */
const stableJson = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );

/**
 * What a sync would do, given the bank's current rows and the file's valid puzzles. Pure. Only ever adds or updates;
 * a bank row missing from the file is counted, never touched. Retiring is an update to `status: "retired"`.
 */
export const planSnatchphraseSync = (
  existing: SnatchphraseBankRow[],
  puzzles: SnatchphrasePuzzleRow[],
): { upserts: SnatchphraseBankUpsert[]; counts: SnatchphraseSyncCounts; refused?: string } => {
  const bySlug = new Map(existing.map((row) => [row.slug, row]));
  // The bank allows one active row per answer; the upsert is chunked with no transaction, so refuse a clash up front.
  const activeAnswerSlug = new Map(
    existing.filter((row) => row.status === "active").map((row) => [row.answer_normalized, row.slug]),
  );
  const clashes = puzzles.flatMap((puzzle) => {
    const other = puzzle.status === "active" ? activeAnswerSlug.get(puzzle.answer_normalized) : undefined;
    return other && other !== puzzle.slug ? [`${puzzle.slug} has the same answer as active ${other} in the bank`] : [];
  });
  const inFile = new Set(puzzles.map((p) => p.slug));
  const upserts: SnatchphraseBankUpsert[] = [];
  const counts: SnatchphraseSyncCounts = { added: 0, changed: 0, retired: 0, unchanged: 0, notInFile: 0 };
  for (const puzzle of puzzles) {
    const row: SnatchphraseBankUpsert = {
      slug: puzzle.slug,
      category: puzzle.category,
      phrase: puzzle.phrase,
      answer_normalized: puzzle.answer_normalized,
      letter_count: puzzle.letter_count,
      word_count: puzzle.word_count,
      status: puzzle.status,
      layout: puzzle.layout,
      source: "writer-repo",
    };
    const current = bySlug.get(puzzle.slug);
    if (!current) {
      counts.added += 1;
      upserts.push(row);
    } else if (SNATCHPHRASE_BANK_COLUMNS.some((column) => stableJson(current[column]) !== stableJson(row[column]))) {
      if (current.status === "active" && row.status === "retired") counts.retired += 1;
      else counts.changed += 1;
      upserts.push(row);
    } else {
      counts.unchanged += 1;
    }
  }
  for (const slug of bySlug.keys()) if (!inFile.has(slug)) counts.notInFile += 1;
  if (clashes.length > 0) {
    return {
      upserts: [],
      counts,
      refused: `${clashes.join("; ")}. Retire the old slug in one sync, add the new one in the next`,
    };
  }
  return { upserts, counts };
};
