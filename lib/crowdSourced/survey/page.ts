// What the survey page says and its timings (docs/crowd-sourced-plan.md S3, S7; D105–D107, D116). No count of any kind
// is shown (D116). Safe in the browser: no server code and no question list.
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
  /** Screen readers only: nothing about the answer is shown. */
  saved: "Saved.",
  skipped: "Skipped.",
  friends: "Send it to 3 friends. See if they agree.",
  share: "Send it to friends",
  more: "Answer 10 more questions!",
  allDone: "You've answered them all.",
  off: "Back soon.",
  copied: "Copied.",
} as const;

export const SURVEY_PAGE = {
  shareUrl: "https://hightopchallenge.com/ask",
  milestones: [25, 50, 100] as readonly number[],
  /** Between sends: the server quietly refuses an answer sooner than its own limit, so the page waits a little longer. */
  sendGapMs: RULES.minAnswerMs + 100,
  /** One retry after a lost connection, this much later. */
  retryAfterMs: 1_000,
  requestTimeoutMs: 10_000,
  momentMs: 700,
  /** The sparks around the next question. */
  sparkMs: 450,
  introMs: 900,
  endCrowdMs: 1_200,
  tenBurstMs: 1_400,
  milestoneBurstMs: 1_100,
  toastMs: 1_600,
} as const;

/** Something the server can keep: it needs a letter or a number. */
export const hasWords = (text: string): boolean => /[\p{L}\p{N}]/u.test(text);

/** The person's own link: whoever opens it counts as one step down their chain. */
export const shareLink = (code: string): string => (code ? `${SURVEY_PAGE.shareUrl}?r=${encodeURIComponent(code)}` : SURVEY_PAGE.shareUrl);
