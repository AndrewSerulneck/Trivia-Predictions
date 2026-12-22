// Every number behind the survey page (docs/crowd-sourced-plan.md §13, S1; D96, D97, D100). Defaults Andrew can change.

export const SURVEY_RULES = {
  /** Characters in a question and in a topic, after trimming (the admin, the sheet and the database all hold to them). */
  questionMax: 120,
  topicMax: 40,
  /** Questions the server picks at a time (D96). The page asks for the next ones by itself, up to `run`. */
  sitting: 10,
  /** Questions in a row, skips included, before the page stops to offer sharing or more (D151). */
  run: 100,
  /** The same, in the pop up on Venue Home (docs/player-survey-invite-plan.md P6): then it says thank you and closes. */
  inviteRun: 10,
  /** A question stops being asked once this many people have answered it (D96, D97). */
  peopleTarget: 100,
  /** The next tranche opens to everyone once the open one has this share of its answers (D100). */
  openNextAt: 0.9,
  /** While two tranches are open, the lower one's questions take at most this many places in a sitting, first. */
  lowerTrancheSlots: 5,
  /** Spicy questions in one sitting, never the first (D96). Relaxed only when nothing else is left to ask. */
  spicyMax: 3,
  /** An answer this soon after its question was served, or after the person's last answer, is refused quietly. */
  minAnswerMs: 1_500,
  /** Characters in an answer, after trimming. */
  answerMax: 60,
  /** How long one server instance reuses the per-question counts (§8: never per visitor). */
  countsCacheMs: 60_000,
  /** How long one server instance goes before checking whether the questions changed (D110; never per visitor). */
  questionsCacheMs: 60_000,
  /** A sitting's served questions can be answered for this long. */
  sittingTtlMs: 24 * 60 * 60 * 1000,
  /** One person's answers and skips, counted in the database. */
  respondentPerMinute: 30,
  respondentPerDay: 200,
  /** The person's own share code (D91: chains). No 0/O, 1/I/L. */
  codeLength: 6,
  codeAlphabet: "23456789ABCDEFGHJKMNPQRSTUVWXYZ",
  /** The `s` link tag, kept as given when it fits; anything else is dropped. */
  sourceMax: 32,
  /** Admin: the longest time window dropped or restored at once (CR3.2; the database refuses more). */
  windowMaxDays: 7,
  /** Admin: arrivals per hour shown, for spotting when a flood began (CR3.2). */
  arrivalsHours: 48,
  /** The cookie that stops repeat answers: one year, sent only to /api/ask. */
  cookieName: "tp_ask",
  cookieMaxAgeSeconds: 365 * 24 * 60 * 60,
} as const;

// Rate limits by address are buckets in lib/rateLimit.ts (crowdSurvey*), like every other public route's.
