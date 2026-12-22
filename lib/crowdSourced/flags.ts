// The only readers of Crowd Sourced's switches (docs/crowd-sourced-plan.md §7).

const truthy = (value: string | undefined): boolean => ["1", "true", "yes", "on"].includes((value ?? "").trim().toLowerCase());

/** Off (the default): no tile, and the page and every API route answer 404. Inlined at build time: flipping it needs a redeploy. */
export const isCrowdSourcedEnabled = (): boolean => truthy(process.env.NEXT_PUBLIC_CROWD_SOURCED_ENABLED);

/** Server-only. On, the game can be played at hidden venues while the public flag is off. */
export const isCrowdSourcedRehearsalEnabled = (): boolean => truthy(process.env.CROWD_SOURCED_REHEARSAL_ENABLED);

/** Server-only kill switch. On, no answer is sent to the AI judge; matching goes on without it. */
export const isCrowdSourcedAiJudgeOff = (): boolean => truthy(process.env.CROWD_SOURCED_AI_JUDGE_OFF);

/** False only when nobody anywhere can play, so a route can answer before reading anything. */
export const isCrowdSourcedReachable = (): boolean => isCrowdSourcedEnabled() || isCrowdSourcedRehearsalEnabled();

export const isCrowdSourcedOpenAt = (venue: { hidden: boolean }): boolean =>
  isCrowdSourcedEnabled() || (isCrowdSourcedRehearsalEnabled() && venue.hidden);

/**
 * Off (the default): no game night, Prize or Share to social entry anywhere a partner or player can see (D7). Inlined at
 * build time: flipping it needs a redeploy. It does nothing where the game itself is off.
 */
export const isCrowdSourcedPrizesEnabled = (): boolean => truthy(process.env.NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED);

/** Partners may schedule game nights. Never on rehearsal alone: the partner pages can't read that switch. */
export const canScheduleCrowdSourced = (): boolean => isCrowdSourcedPrizesEnabled() && isCrowdSourcedEnabled();

export const areNightsOpenAt = (venue: { hidden: boolean }): boolean => isCrowdSourcedPrizesEnabled() && isCrowdSourcedOpenAt(venue);

/**
 * Server-only. Off (the default): the survey page and every /api/ask route answer 404 (docs/crowd-sourced-plan.md S1,
 * D96). Independent of the game's switches: the page asks questions for the game but never names it.
 */
export const isCrowdSurveyEnabled = (): boolean => truthy(process.env.CROWD_SURVEY_ENABLED);

export type PlayerSurveyInvite = "off" | "web" | "all";

/**
 * Server-only. Who sees the survey pop up on Venue Home (docs/player-survey-invite-plan.md P8): `web` is the website only,
 * `all` adds the apps. Anything else, or the survey itself off, is `off`.
 */
export const playerSurveyInvite = (): PlayerSurveyInvite => {
  const value = (process.env.PLAYER_SURVEY_INVITE ?? "").trim().toLowerCase();
  return isCrowdSurveyEnabled() && (value === "web" || value === "all") ? value : "off";
};
