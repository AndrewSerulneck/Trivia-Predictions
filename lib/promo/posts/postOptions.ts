import { promoOptions, type PromoOption, type PromoOptionsInput } from "@/lib/promo/promoSubjects";
import type { PromoGameId } from "@/lib/promo/promoTemplates";
import { SEASONAL_GAME_WINDOWS, seasonalCalendarDate } from "@/lib/seasonalGames";

// What a bar can post about right now (docs/instagram-growth-plan.md Phase B3): the upcoming scheduled games and the standing
// ones, less those out of season. Built from lists the dashboard has already loaded: no extra read.

export const DAY_MS = 86_400_000;

/** The days a post is about. */
export type Span = { from: number; to: number };

/** NFL Pick 'Em is the 18 weeks of the regular season, from the Thursday after Labor Day. (lib/nflWeekUtils.ts is server-only.) */
export const inNflSeason = ({ from, to }: Span): boolean => {
  const year = new Date(from).getUTCFullYear();
  return [year - 1, year].some((season) => {
    const firstOfSeptember = new Date(Date.UTC(season, 8, 1)).getUTCDay();
    const kickoff = Date.UTC(season, 8, 1 + ((8 - firstOfSeptember) % 7) + 3);
    return kickoff < to && from < kickoff + (17 * 7 + 5) * DAY_MS;
  });
};

const inSeason = (game: PromoGameId, span: Span): boolean => {
  if (game === "nfl_pickem") return inNflSeason(span);
  // A prize left on after the big game must not advertise it.
  if (game === "squares" || game === "bracket") return seasonalCalendarDate(new Date(span.from)) <= SEASONAL_GAME_WINDOWS[game].closesAfter;
  return true;
};

/** `span`: the days the post is about; the next 7 when it isn't given. */
export const postOptions = ({ span, ...input }: PromoOptionsInput & { span?: Span }): PromoOption[] => {
  const days = span ?? { from: input.nowMs, to: input.nowMs + 7 * DAY_MS };
  return promoOptions(input).filter(({ game }) => inSeason(game, days));
};
