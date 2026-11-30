import { foldAnswer, normalizeAnswer } from "@/lib/crowdSourced/content/normalize";

// The word list behind the content line (docs/crowd-sourced-plan.md §6). It catches the obvious only: a person still
// reads every board before publishing it. "blocked" is never shown. "review" stays, and the build points it out,
// because the same word is often innocent ("pull weeds", "kill a spider").

const BLOCKED = [
  // slurs and punching down
  "beaner", "chink", "cunt", "dyke", "fag", "faggot", "gook", "kike", "negro", "nigga", "nigger", "raghead", "retard",
  "retarded", "spic", "tranny", "wetback", "whore", "slut", "midget",
  // explicit acts and anatomy
  "anal", "anus", "blowjob", "blow job", "boner", "clit", "cock", "creampie", "cum", "cumshot", "cunnilingus", "dick",
  "dildo", "ejaculate", "erection", "fellatio", "fingering", "handjob", "hand job", "jizz", "masturbate",
  "masturbating", "masturbation", "orgasm", "penis", "porn", "porno", "pornhub", "pussy", "scrotum", "semen",
  "testicle", "vagina", "vibrator", "vulva", "wank", "boob", "tit", "titty", "nipple", "butthole",
  // minors, consent, assault
  "child porn", "jailbait", "molest", "molester", "pedophile", "pedo", "rape", "raped", "rapist", "roofie", "underage",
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

const keys = (words: readonly string[]): string[] => words.map((w) => ` ${normalizeAnswer(w)} `);
const BLOCKED_KEYS = keys(BLOCKED);
const REVIEW_KEYS = keys(REVIEW);

export type ContentCheck = "ok" | "review" | "blocked";

const LOOKALIKES: Record<string, string> = { "0": "o", "3": "e", "4": "a", "5": "s", "7": "t" };

/**
 * "d1ck" and "s1ut" read as the words they stand for; a 1 can be an i or an l. Only in a word with two letters or more,
 * so "7 11" and "3d" are left as numbers.
 */
const unmasked = (words: string, one: "i" | "l"): string =>
  words.replace(/\S+/g, (word) =>
    (word.match(/\p{L}/gu)?.length ?? 0) < 2 ? word : word.replace(/[013457]/g, (digit) => LOOKALIKES[digit] ?? one));

const isBlocked = (key: string): boolean => BLOCKED_KEYS.some((word) => key.includes(word));

/** Whole words only, so "cocktail" and "grapes" pass. */
export const checkContent = (text: string): ContentCheck => {
  const key = ` ${normalizeAnswer(text)} `;
  const words = foldAnswer(text);
  if (isBlocked(key) || (["i", "l"] as const).some((one) => isBlocked(` ${normalizeAnswer(unmasked(words, one))} `))) {
    return "blocked";
  }
  return REVIEW_KEYS.some((word) => key.includes(word)) ? "review" : "ok";
};
