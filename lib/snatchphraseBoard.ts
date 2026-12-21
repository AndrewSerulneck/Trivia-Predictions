// The phone board's typing rules (docs/snatchphrase-plan.md Phase 3). Pure. A "position" is a letter tile's 0-based index
// among the phrase's letters (SnatchphraseLayout cell `i`); punctuation has no position, so typing never lands on it.
// A tile is editable until its letter is revealed.

import type { SnatchphraseRevealedLetter } from "@/types";

export type SnatchphraseBoardState = {
  /** One entry per letter tile: what the server has revealed there. */
  readonly revealed: ReadonlyArray<string | null>;
  /** One entry per letter tile: what the player typed there. Always null on a revealed tile. */
  readonly typed: ReadonlyArray<string | null>;
  /** The tile the next key lands in; null only when every tile is revealed. */
  readonly cursor: number | null;
};

const isLetter = (value: string): boolean => /^[A-Z]$/.test(value);

export const isEditable = (board: SnatchphraseBoardState, position: number): boolean =>
  position >= 0 && position < board.revealed.length && board.revealed[position] === null;

/** The first editable tile after `position` (-1 = from the start), or null. */
export const nextEditable = (board: SnatchphraseBoardState, position: number): number | null => {
  for (let i = Math.max(0, position + 1); i < board.revealed.length; i += 1) {
    if (board.revealed[i] === null) return i;
  }
  return null;
};

/** The last editable tile before `position`, or null. */
export const prevEditable = (board: SnatchphraseBoardState, position: number): number | null => {
  for (let i = Math.min(position, board.revealed.length) - 1; i >= 0; i -= 1) {
    if (board.revealed[i] === null) return i;
  }
  return null;
};

export const emptyBoard = (letterCount: number): SnatchphraseBoardState => {
  const count = Math.max(0, Math.floor(letterCount));
  return {
    revealed: new Array<string | null>(count).fill(null),
    typed: new Array<string | null>(count).fill(null),
    cursor: count > 0 ? 0 : null,
  };
};

/**
 * Takes the server's list of revealed letters. A revealed letter replaces whatever the player typed there; if the cursor
 * sat on that tile it moves to the next editable one (or the last editable one before it). Letters already revealed stay
 * revealed, so a late or shorter list changes nothing.
 */
export const applyReveal = (
  board: SnatchphraseBoardState,
  letters: ReadonlyArray<SnatchphraseRevealedLetter>,
): SnatchphraseBoardState => {
  const fresh = letters.filter(({ position, letter }) => isEditable(board, position) && isLetter(letter));
  if (fresh.length === 0) return board;
  const revealed = [...board.revealed];
  const typed = [...board.typed];
  for (const { position, letter } of fresh) {
    revealed[position] = letter;
    typed[position] = null;
  }
  const next: SnatchphraseBoardState = { revealed, typed, cursor: board.cursor };
  if (board.cursor !== null && revealed[board.cursor] !== null) {
    return { ...next, cursor: nextEditable(next, board.cursor) ?? prevEditable(next, board.cursor) };
  }
  return next;
};

/** A tapped tile takes the cursor, unless it is revealed. */
export const setCursor = (board: SnatchphraseBoardState, position: number): SnatchphraseBoardState =>
  isEditable(board, position) && board.cursor !== position ? { ...board, cursor: position } : board;

/**
 * Types `text` from the cursor on (one key, or a whole paste), one tile per letter, skipping revealed tiles. Anything that
 * isn't A–Z is dropped (accents are stripped first). The cursor stays on the last tile once there is nowhere to go.
 */
export const typeText = (board: SnatchphraseBoardState, text: string): SnatchphraseBoardState => {
  const letters = text
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  if (letters.length === 0 || board.cursor === null) return board;
  const typed = [...board.typed];
  let cursor: number = board.cursor;
  for (const letter of letters) {
    typed[cursor] = letter;
    const next = nextEditable(board, cursor);
    if (next === null) break;
    cursor = next;
  }
  return { ...board, typed, cursor };
};

/**
 * Backspace. A letter under the cursor goes first (so the last tile, where the cursor rests, can be cleared); otherwise
 * the cursor steps back to the previous editable tile and clears that.
 */
export const eraseOne = (board: SnatchphraseBoardState): SnatchphraseBoardState => {
  if (board.cursor === null) return board;
  const target = board.typed[board.cursor] !== null ? board.cursor : prevEditable(board, board.cursor);
  if (target === null) return board;
  const typed = [...board.typed];
  typed[target] = null;
  return { ...board, typed, cursor: target };
};

/**
 * What the hidden text field holds between keys: one invisible character, so Backspace always has something to delete
 * (and so always sends an event). Not a space: iPhones turn a double space into ". ".
 */
export const INPUT_SENTINEL = "​";

/**
 * What a change to the hidden field meant: `erase` characters gone from the end, then `insert` added. Compared by what
 * changed, not by key presses, because Android keyboards report every key as 229 and may rewrite a word as it is typed.
 */
export const diffInput = (before: string, after: string): { erase: number; insert: string } => {
  const was = before.split(INPUT_SENTINEL).join("");
  const is = after.split(INPUT_SENTINEL).join("");
  // Only the invisible character went: that was a Backspace.
  if (was === "" && is === "" && before.length > after.length) return { erase: 1, insert: "" };
  let same = 0;
  while (same < was.length && same < is.length && was[same] === is[same]) same += 1;
  return { erase: was.length - same, insert: is.slice(same) };
};

/** A change to the hidden field, taken onto the board. */
export const applyInput = (board: SnatchphraseBoardState, before: string, after: string): SnatchphraseBoardState => {
  const { erase, insert } = diffInput(before, after);
  let next = board;
  for (let i = 0; i < erase; i += 1) next = eraseOne(next);
  return typeText(next, insert);
};

/** Every tile shows a letter, revealed or typed. */
export const isComplete = (board: SnatchphraseBoardState): boolean =>
  board.revealed.length > 0 && board.revealed.every((letter, i) => letter !== null || board.typed[i] !== null);

/** The letters in order, as the guess route compares them; "" while the board is incomplete (never sent). */
export const toGuess = (board: SnatchphraseBoardState): string =>
  isComplete(board) ? board.revealed.map((letter, i) => letter ?? board.typed[i]).join("") : "";
