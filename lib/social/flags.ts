// The ONE reader of NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED (docs/partner-social-promo-plan.md §4.6) and SOCIAL_AUTOPOST_ENABLED, and the list of venues
// that have Connect and Post now (docs/instagram-growth-plan.md C2).
//
// Off (the default), or a venue that isn't listed = every /api/owner/social/** route answers 404 and the Share to social
// sheet has no Post now box. Share / Download / Copy caption are NOT behind it. Being NEXT_PUBLIC_, a change needs a
// redeploy. Meta's deauthorize / data-deletion callbacks are not behind it either (Meta must always reach them).

const truthy = (value: string | undefined): boolean => /^(1|true|yes|on)$/i.test((value ?? "").trim());

/** The env switch alone. Only the login callback asks it directly (it learns the venue from Meta's answer). */
export const isSocialPublishEnabled = (): boolean => truthy(process.env.NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED);

/**
 * Our own two venues, and Hightop Demo Bar: a hidden venue with its own sign-in, for Meta's App Review (M2; removed once
 * approved, docs/instagram-growth-plan_M2_SUBMISSION.md section 6). Until Meta's App Review (M2), Meta lets only people with a role on our app connect an account, so
 * another bar would meet an error at Facebook. Opening it to more bars is C-Ship.
 */
export const SOCIAL_POST_NOW_VENUES: readonly string[] = ["venue-hightop-test", "venue-pacific-street", "venue-hightop-demo-bar"];

/** The gate for every owner social route (app/api/owner/social) and for the box on the sheet. */
export const isSocialPostNowLive = (venueId: string): boolean => isSocialPublishEnabled() && SOCIAL_POST_NOW_VENUES.includes(venueId);

/**
 * Automatic posting (Phase C3), off unless set. A server setting, not NEXT_PUBLIC_, but like any Vercel variable it needs a
 * redeploy. Off = the hourly job reads nothing and posts nothing. To stop at once without one, pause the rules.
 */
export const isSocialAutopostEnabled = (): boolean => isSocialPublishEnabled() && truthy(process.env.SOCIAL_AUTOPOST_ENABLED);
