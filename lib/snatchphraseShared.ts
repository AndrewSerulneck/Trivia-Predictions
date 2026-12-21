// Snatchphrase (docs/snatchphrase-plan.md): constants and pure helpers shared by the server engine, the API routes, the
// phone game, the TV and the content scripts. No "server-only", no Supabase, no Node built-ins: keep it importable
// from the browser, the edge and `node --import tsx` scripts alike.

import { fnv1aHash } from "@/lib/hash";

/** The on-screen name (D10). Every screen reads it from here; the internal id `snatchphrase` never changes. */
export const SNATCHPHRASE_NAME = "Snatchphrase";

/** Internal id: tables, routes, game keys, `ChallengeGameType`, `game_sessions.game_type`. */
export const SNATCHPHRASE_GAME_ID = "snatchphrase";

const truthy = (value: string | undefined): boolean => {
  const v = (value ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
};

/**
 * Master switch (D12). Off (the default) = fully inert: no venue tile, no TV mode, every Snatchphrase route 404s.
 * Read as a literal `process.env.NEXT_PUBLIC_…` so Next inlines it into browser bundles.
 * The flag's old name (before the 2026-12 rename; docs/snatchphrase-rename-plan.md D6) is the fallback until Cleanup C1.
 */
export const isSnatchphraseEnabled = (): boolean =>
  truthy(process.env.NEXT_PUBLIC_SNATCHPHRASE_ENABLED ?? process.env.NEXT_PUBLIC_CATCHPHRASE_ENABLED);

// ── Timing (server clock only; lib/snatchphraseClock.ts derives everything from these) ────────────────────────────

/** One letter appears every this many ms; the first at `startedAt + REVEAL_INTERVAL_MS`. Mirrored in SQL. */
export const REVEAL_INTERVAL_MS = 10_000;

/** Winner / answer card between puzzles. */
export const SOLVED_HOLD_MS = 8_000;

/** Standings after the last puzzle of a match. */
export const MATCH_STANDINGS_MS = 30_000;

/** Puzzles per match (D7). Mirrored by the `puzzle_index` check in SQL. */
export const PUZZLES_PER_MATCH = 5;

/** A match nobody has driven for this long is abandoned by the next drive. */
export const STALE_MATCH_MS = 10 * 60_000;

/** A puzzle shown at a venue is not shown there again for this many days (when the bank allows). */
export const NO_REPEAT_DAYS = 30;

/**
 * How long past a card's end a look-only reader (TV, venue home) keeps showing it while waiting for a game page to
 * start the next puzzle. Past this, nobody is driving the room and it reads idle. Covers the phones' 0–1.5 s kick
 * jitter, a slow network and one missed kick.
 */
export const DRIVE_GRACE_MS = 15_000;

/** A solve still unpaid this long after it happened is paid by the next drive (credit repair). Mirrored in SQL. */
export const CREDIT_REPAIR_AFTER_MS = 30_000;

/** Players listed in a match's standings. */
export const STANDINGS_LIMIT = 10;

// ── Puzzle content limits (keep a puzzle ≤ 200 s and its longest word on a 289 px phone) ─────────────────────────

export const MIN_LETTERS = 8;
export const MAX_LETTERS = 20;
export const MAX_WORDS = 5;
export const MAX_WORD_LETTERS = 11;

/** Punctuation a phrase may contain besides letters and single spaces. Shown on the board from the start. */
export const ALLOWED_PUNCTUATION = ["'", "-", "&", ".", ",", "!", "?", ":"] as const;

/** Categories a puzzle may carry (Phase C1 starting list; Andrew may edit). */
export const SNATCHPHRASE_CATEGORIES = [
  "Phrase",
  "Thing",
  "Place",
  "Person",
  "Food & Drink",
  "Movie",
  "TV Show",
  "Song",
  "Sports",
  "Around the House",
  "Bar Talk",
] as const;

export type SnatchphraseCategory = (typeof SNATCHPHRASE_CATEGORIES)[number];

/**
 * Realtime channel for one room. The room id is hashed, never embedded, so a client can't read a venue id (or a
 * future pooled room id) back out of its channel name. Same input → same channel, so server and clients meet.
 */
export const snatchphraseChannelName = (roomId: string): string => `snatchphrase:${fnv1aHash(roomId).toString(36)}`;
