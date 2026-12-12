// Bar-test flags (lib/speed-trivia-quality/audience.cjs) in plain words. One home: Quick Review and the Question
// Review lists both import these, so a flag reads the same on every screen.
const SHARED: Record<string, string> = {
  "too-long": "Long",
  preamble: "Two sentences",
  "multi-answer": "List answer",
  "answer-in-question": "Gives it away",
  ambiguous: "Ambiguous",
  "possibly-wrong": "Answer may be wrong",
  dated: "Dated",
  "niche-subject": "Niche",
  "obscure-fact": "Obscure fact",
};

export const LIVE_FLAG_LABELS: Record<string, string> = { ...SHARED, "hard-to-spell": "Hard to spell" };
export const SPEED_FLAG_LABELS: Record<string, string> = { ...SHARED, "bad-distractors": "Weak options" };
