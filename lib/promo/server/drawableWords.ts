// Words a server can draw (docs/instagram-growth-plan.md Phase C1). A browser borrows an installed font for a character the picture
// typefaces lack; a server has no other font, so it would draw an empty box. Pure.

/** What every picture typeface holds: Latin-1 and common punctuation (read from the files, 2026-12-27). */
export const DRAWABLE = /[\u0020-\u007e\u00a0-\u00ff\u0131\u0152\u0153\u2013\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2039\u203a\u20ac\u2122]/;

/** Letters that don't come apart into a plain letter and an accent. */
const PLAIN: Record<string, string> = { ł: "l", Ł: "L", đ: "d", Đ: "D", ħ: "h", Ħ: "H", ŋ: "n", Ŋ: "N", ŧ: "t", Ŧ: "T", ẞ: "SS", "‑": "-", "′": "'", "″": '"' };

const drawable = (char: string): string => {
  if (DRAWABLE.test(char)) return char;
  return [...(PLAIN[char] ?? char.normalize("NFD"))].filter((part) => DRAWABLE.test(part)).join("");
};

/** "Żubrówka Bar 🍺" → "Zubrówka Bar". An accent we lack becomes the plain letter; an emoji or another alphabet is left out. */
export const drawableText = (text: string): string => {
  const kept = [...text.normalize("NFC").replace(/\s/g, " ")].map(drawable).join("");
  return kept === text ? text : kept.replace(/ {2,}/g, " ").trim();
};

/** The same, for every text inside a plain value. */
export const drawableWords = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value), (_key, entry: unknown) => (typeof entry === "string" ? drawableText(entry) : entry)) as T;
