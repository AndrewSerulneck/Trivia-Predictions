import { foldText, normalizeAnswer, singular } from "@/lib/crowdSourced/content/normalize";

// The word list behind the content line (docs/crowd-sourced-plan.md §6). It catches the obvious only: a person still
// reads every board before publishing it. "blocked" is never shown. "review" stays, and the build points it out,
// because the same word is often innocent ("pull weeds", "kill a spider").

const SLURS = [
  "beaner", "chink", "cunt", "dyke", "fag", "faggot", "gook", "kike", "negro", "negroes", "nigga", "nigger",
  "raghead", "retard", "retarded", "spic", "tranny", "wetback", "whore", "whored", "slut", "midget",
];

const BLOCKED = [
  // slurs and punching down
  ...SLURS,
  // explicit acts and anatomy
  "anal", "anus", "anuses", "blowjob", "blow job", "boner", "clit", "cock", "cocksucker", "creampie", "cum",
  "cumshot", "cunnilingus", "dick", "dickhead", "dildo", "dildoes", "ejaculate", "ejaculated", "erection", "fellatio",
  "fingering", "handjob", "hand job", "jizz", "jizzed", "masturbate", "masturbated", "masturbating", "masturbation",
  "motherfucker", "orgasm", "orgasmed", "penis", "penises", "porn", "porno", "pornhub", "pussy", "scrotum", "semen",
  "testicle", "vagina", "vibrator", "vulva", "wank", "wanked", "boob", "tit", "titty", "nipple", "butthole",
  // minors, consent, assault
  "child porn", "jailbait", "molest", "molested", "molester", "pedophile", "pedo", "rape", "raped", "rapist",
  "roofie", "underage",
  // drunk driving, self-harm, illegal drugs
  "drunk driving", "drive drunk", "driving drunk", "dui", "suicide", "self harm", "kill myself", "kill yourself",
  "cocaine", "coke line", "heroin", "meth", "methamphetamine", "fentanyl", "lsd", "ecstasy pill", "mdma",
];

const REVIEW = [
  "sex", "sexting", "nude", "naked", "ass", "butt", "hooker", "stripper", "condom",
  "kid", "child", "children", "baby", "teen", "teenager", "student",
  "kill", "murder", "gun", "shoot", "punch", "fight",
  "drug", "weed", "pot", "joint", "high", "edible", "pill", "drive", "driving",
  "trump", "biden", "obama", "democrat", "republican", "maga", "election", "vote", "politic", "politician",
  "god", "jesus", "church", "pray", "bible", "muslim", "christian", "jew", "jewish",
  "fat", "ugly", "gay", "lesbian", "trans",
  // not really answers
  "idk", "i dont know", "dont know", "n a", "no idea",
];

const words = (text: string): string[] => text.split(" ").filter(Boolean);
const BLOCKED_PHRASES = BLOCKED.map((w) => words(normalizeAnswer(w)));
const SLUR_KEYS = new Set(SLURS.map(normalizeAnswer));
const REVIEW_KEYS = REVIEW.map((w) => ` ${normalizeAnswer(w)} `);

export type ContentCheck = "ok" | "review" | "blocked";

// ---------------------------------------------------------------------------------------------------------------------
// Readings of the text (CR1.3, F8). Each is blocked if any is, and only whole words count, so "cocktail", "grapes",
// "Scunthorpe" and "analysis" pass.

/** Cyrillic and Greek letters drawn like Latin ones, after lower-casing. */
const LOOKALIKE_LETTERS: Record<string, string> = {
  а: "a", в: "b", е: "e", ё: "e", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", х: "x", і: "i", ї: "i",
  ј: "j", ѕ: "s", ԁ: "d", ԛ: "q", ԝ: "w", ɡ: "g",
  α: "a", β: "b", ε: "e", η: "n", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x", ς: "s", ϳ: "j",
};

/** The lunate sigma looks like a c, but NFKD turns it into a final sigma. */
export const latinLetters = (text: string): string =>
  [...text.replace(/[ϲϹ]/g, "c").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()]
    .map((c) => LOOKALIKE_LETTERS[c] ?? c)
    .join("");

/** Stands for the one letter a `*` hides ("c*nt"). A letter, so folding keeps it; no word contains it. */
const ANY = "ǂ";

const LOOKALIKE_SIGNS: Record<string, string> = { "0": "o", "3": "e", "4": "a", "5": "s", "7": "t", "9": "g", "@": "a", $: "s" };

/**
 * "d1ck", "$lut", "f@g", "n!gger", "c*nt". Only in a word with two letters or more, so "7 11", "3d" and "$5" are left
 * alone, and `!`, `|` and `*` only between letters, so "yahoo!" and "hello!" are too. A 1, `!` or `|` can be an i or an l.
 */
const unmasked = (text: string, one: "i" | "l"): string =>
  text.replace(/\S+/g, (word) =>
    (word.match(/\p{L}/gu)?.length ?? 0) < 2
      ? word
      : word
          .replace(/(?<=\p{L})\*+(?=\p{L})/gu, (stars) => ANY.repeat(stars.length))
          .replace(/(?<=\p{L})[!|](?=\p{L})/gu, one)
          .replace(/[0345679@$1]/g, (sign) => LOOKALIKE_SIGNS[sign] ?? one));

/** "n i g g e r" and "c.u.n.t" (folded to single letters): three or more in a row are one word. */
const joinedLetters = (folded: string): string =>
  folded.replace(/(?<!\S)\p{L}(?: \p{L}){2,}(?!\S)/gu, (run) => run.replaceAll(" ", ""));

/** "sluttt" and "niggggger": a letter repeated more than twice, cut to two and to one. */
const cutRepeats = (folded: string): string[] => [
  folded,
  folded.replace(/(\p{L})\1{2,}/gu, "$1$1"),
  folded.replace(/(\p{L})\1{2,}/gu, "$1"),
];

const readings = (text: string): string[][] => {
  const latin = latinLetters(text);
  const folded = new Set([latin, unmasked(latin, "i"), unmasked(latin, "l")].map(foldText));
  const all = new Set([...folded].flatMap(cutRepeats).flatMap((f) => [f, joinedLetters(f)]));
  return [...all].map((reading) => words(normalizeAnswer(reading)));
};

const sameWord = (typed: string, listed: string): boolean =>
  typed.length === listed.length && [...typed].every((c, i) => c === listed[i] || c === ANY);

const hasPhrase = (typed: string[], phrase: string[]): boolean =>
  typed.some((_, start) => phrase.every((word, i) => typed[start + i] !== undefined && sameWord(typed[start + i], word)));

/** For slurs only: "cu nt", "nig ger". Two neighbouring pieces of one to three letters, read as one word. */
const splitSlur = (typed: string[]): boolean =>
  typed.some((word, i) => {
    const next = typed[i + 1];
    if (!next || !/^\p{L}{1,3}$/u.test(word) || !/^\p{L}{1,3}$/u.test(next)) return false;
    const joined = singular(word + next);
    return [...SLUR_KEYS].some((slur) => sameWord(joined, slur));
  });

const isBlocked = (text: string): boolean =>
  readings(text).some((typed) => splitSlur(typed) || BLOCKED_PHRASES.some((phrase) => hasPhrase(typed, phrase)));

/** Whole words only, so "cocktail" and "grapes" pass. */
export const checkContent = (text: string): ContentCheck => {
  if (isBlocked(text)) return "blocked";
  const key = ` ${normalizeAnswer(text)} `;
  return REVIEW_KEYS.some((word) => key.includes(word)) ? "review" : "ok";
};
