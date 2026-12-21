// Snatchphrase (docs/snatchphrase-plan.md D4): how a phrase and a guess are compared, and how a phrase becomes a board.
// Pure. Shared by the content scripts, the engine and the phone/TV boards, so all of them agree on what a "letter" is.

/** A cell on the board: a letter tile (its 0-based position among the phrase's letters) or punctuation shown as is. */
export type SnatchphraseCell = { kind: "letter"; i: number } | { kind: "punct"; ch: string };

/** One word of the board, in order. Words wrap as wholes; spaces are the gaps between them. */
export type SnatchphraseWord = { word: SnatchphraseCell[] };

export type SnatchphraseLayout = SnatchphraseWord[];

/**
 * The comparable form of a guess or a phrase (D4): accents stripped, upper-cased, only A–Z kept. Two strings match
 * when their normalized forms are equal; there is no typo tolerance.
 */
export const normalizeGuess = (raw: string): string =>
  String(raw ?? "")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toUpperCase()
    .replace(/[^A-Z]+/g, "");

/**
 * The board for a phrase. Each character that normalizes to exactly one letter is a tile, numbered in reading order
 * (so tile `i` shows `normalizeGuess(phrase)[i]`); any other non-space character is punctuation, shown from the
 * start. Throws on a character that normalizes to more than one letter (e.g. `ß`): the content rules allow only
 * ASCII letters, so the board and the answer could not line up.
 */
export const buildLayout = (phrase: string): SnatchphraseLayout => {
  const words = String(phrase ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let next = 0;
  return words.map((text) => ({
    word: Array.from(text).map((ch): SnatchphraseCell => {
      const letters = normalizeGuess(ch);
      if (letters.length === 0) return { kind: "punct", ch };
      if (letters.length > 1) throw new Error(`"${ch}" is not one letter`);
      const cell: SnatchphraseCell = { kind: "letter", i: next };
      next += 1;
      return cell;
    }),
  }));
};

/** How many letter tiles a layout has. Equals `normalizeGuess(phrase).length` for the phrase it was built from. */
export const layoutLetterCount = (layout: SnatchphraseLayout): number =>
  layout.reduce((sum, w) => sum + w.word.filter((c) => c.kind === "letter").length, 0);
