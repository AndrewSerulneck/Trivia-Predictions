// Where the funny selfie filters are switched on (docs/funny-selfie-filters-plan.md F4). Who gets which one is
// selfieFiltersFor.ts. This is the only reader of NEXT_PUBLIC_FUNNY_SELFIES: `own` is our own venues, `all` is every venue,
// anything else (or nothing) is off. Inlined at build time, so a change needs a redeploy.

/** Our own two venues, for the first stage of the release. */
export const FUNNY_SELFIE_OWN_VENUES: readonly string[] = ["venue-hightop-test", "venue-pacific-street"];

export const areFunnySelfiesOnAt = (venueId: string): boolean => {
  const setting = (process.env.NEXT_PUBLIC_FUNNY_SELFIES ?? "").trim().toLowerCase();
  return setting === "all" || (setting === "own" && FUNNY_SELFIE_OWN_VENUES.includes(venueId));
};
