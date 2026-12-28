// Where a partner came from before signing up (docs/instagram-growth-plan.md, Phase D1): `/owner/signup?ref=instagram`.
//
// Stored once, on `venues.signup_source`, whose CHECK holds the same list (tests/signup-in-app-browser.test.ts). An unknown
// value is ignored, never refused: a typo in a link must not stop a sign-up. NULL means "we don't know".

export const SIGNUP_SOURCES = ["instagram", "facebook"] as const;

export type SignupSource = (typeof SIGNUP_SOURCES)[number];

export const SIGNUP_SOURCE_PARAM = "ref";

export const parseSignupSource = (value: unknown): SignupSource | null => {
  if (typeof value !== "string") return null;
  const wanted = value.trim().toLowerCase();
  return SIGNUP_SOURCES.find((source) => source === wanted) ?? null;
};
