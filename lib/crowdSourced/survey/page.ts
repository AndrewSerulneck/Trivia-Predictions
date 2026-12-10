// What the survey page says and does with an answer's counts (docs/crowd-sourced-plan.md S3; D105–D107). Safe in the
// browser: no server code and no question list.
import { SURVEY_RULES as RULES } from "@/lib/crowdSourced/survey/rules";

export const SURVEY_COPY = {
  headline: "Type the first thing that pops into your head!",
  subline: "Help build our next game by answering survey questions.",
  adult: "I'm 18 or older",
  privacy: "Privacy",
  placeholder: "Your answer",
  submit: "Submit",
  retry: "Try again",
  failed: "Couldn't save. Try again.",
  skip: "Skip",
  skipped: "Skipped.",
  firstBurst: "First!",
  first: "You're the first to say that",
  friends: "Send it to 3 friends. See if they agree.",
  share: "Send it to friends",
  more: "Answer 10 more questions!",
  allDone: "You've answered them all.",
  off: "Back soon.",
  copied: "Copied.",
} as const;

export const SURVEY_PAGE = {
  shareUrl: "https://hightopchallenge.com/ask",
  /** Below this many answers to a question, a share "in 100" would mean nothing. */
  shareFrom: 20,
  /** "Only" up to this many in 100. */
  rareAt: 3,
  milestones: [25, 50, 100] as readonly number[],
  /** Between sends: the server quietly refuses an answer sooner than its own limit, so the page waits a little longer. */
  sendGapMs: RULES.minAnswerMs + 100,
  /** One retry after a lost connection, this much later. */
  retryAfterMs: 1_000,
  requestTimeoutMs: 10_000,
  momentMs: 700,
  countUpMs: 450,
  introMs: 900,
  endCrowdMs: 1_200,
  tenBurstMs: 1_400,
  milestoneBurstMs: 1_100,
  toastMs: 1_600,
} as const;

/** What one question ended in, as the line under the crowd shows it. `plain` is a quiet refusal: no counts. */
export type Result =
  | { kind: "common" | "rare"; text: string; count: number; unit: "in100" | "others" }
  | { kind: "first" | "plain"; text: string }
  | { kind: "skip" };

/** `same` counts this answer's people, this one included; `total` everyone who answered the question (D93, D107). */
export const resultOf = (text: string, same: number, total: number): Result => {
  const others = same - 1;
  if (others <= 0) return { kind: "first", text };
  if (total < SURVEY_PAGE.shareFrom) return { kind: "common", text, count: others, unit: "others" };
  const share = Math.min(100, Math.max(1, Math.round((100 * same) / total)));
  return { kind: share <= SURVEY_PAGE.rareAt ? "rare" : "common", text, count: share, unit: "in100" };
};

/** The words around the number: [before, after]. */
export const resultWords = (result: Extract<Result, { count: number }>): [string, string] => {
  if (result.unit === "others") return ["You and ", ` ${result.count === 1 ? "other" : "others"} so far`];
  return [result.kind === "rare" ? "You and only " : "You and ", " in 100 said that"];
};

export const resultSentence = (result: Result): string => {
  if (result.kind === "skip") return SURVEY_COPY.skipped;
  if (result.kind === "first") return SURVEY_COPY.first;
  if (!("count" in result)) return "";
  const [before, after] = resultWords(result);
  return `${before}${result.count}${after}`;
};

/** Something the server can keep: it needs a letter or a number. */
export const hasWords = (text: string): boolean => /[\p{L}\p{N}]/u.test(text);

/** The person's own link: whoever opens it counts as one step down their chain. */
export const shareLink = (code: string): string => (code ? `${SURVEY_PAGE.shareUrl}?r=${encodeURIComponent(code)}` : SURVEY_PAGE.shareUrl);
