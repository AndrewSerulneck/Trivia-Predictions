// How two spellings of a survey answer are compared (docs/crowd-sourced-plan.md Phase 2; the Phase 5 judge uses the same).
// Deliberately conservative: only case, accents, punctuation, a leading article and simple plurals. Anything cleverer is a
// merge a person approves (groupings.ts).

const LEADING_WORD = /^(a|an|the|my|your|their|his|her) (?=.)/;

export const singular = (word: string): string => {
  if (word.length <= 3) return word;
  // "party" and "parties" meet at "partie", which also keeps "cookie" and "cookies" together.
  if (word.endsWith("ies")) return word.slice(0, -1);
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ie`;
  if (/(ch|sh|x|ss|zz)es$/.test(word)) return word.slice(0, -2);
  // "headache" and "headaches" both lose the e, as "couches" does.
  if (/(ch|sh)e$/.test(word)) return word.slice(0, -1);
  if (/[^siu]s$/.test(word)) return word.slice(0, -1);
  return word;
};

/** Case, accents and punctuation set aside, every word kept. */
export const foldText = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’‘`´]/g, "")
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Case, accents, punctuation and a leading article set aside; the words themselves left as typed. */
export const foldAnswer = (text: string): string => foldText(text).replace(LEADING_WORD, "");

/** The comparison key of an answer: folded, with simple plurals alike. Empty when the text has no letters or digits. */
export const normalizeAnswer = (text: string): string => foldAnswer(text).split(" ").map(singular).join(" ");

/** The spelling as it is kept and shown: single spaces, first letter capital. */
export const tidyAnswer = (text: string): string => {
  const tidy = text.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
  const [first = "", ...rest] = [...tidy];
  return first.toUpperCase() + rest.join("");
};
