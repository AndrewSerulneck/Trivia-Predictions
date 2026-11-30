// The only readers of Crowd Sourced's switches (docs/crowd-sourced-plan.md §7).

const truthy = (value: string | undefined): boolean => ["1", "true", "yes", "on"].includes((value ?? "").trim().toLowerCase());

/** Off (the default): no tile, and the page and every API route answer 404. Inlined at build time: flipping it needs a redeploy. */
export const isCrowdSourcedEnabled = (): boolean => truthy(process.env.NEXT_PUBLIC_CROWD_SOURCED_ENABLED);

/** Server-only. On, the game can be played at hidden venues while the public flag is off. */
export const isCrowdSourcedRehearsalEnabled = (): boolean => truthy(process.env.CROWD_SOURCED_REHEARSAL_ENABLED);

/** False only when nobody anywhere can play, so a route can answer before reading anything. */
export const isCrowdSourcedReachable = (): boolean => isCrowdSourcedEnabled() || isCrowdSourcedRehearsalEnabled();

export const isCrowdSourcedOpenAt = (venue: { hidden: boolean }): boolean =>
  isCrowdSourcedEnabled() || (isCrowdSourcedRehearsalEnabled() && venue.hidden);
