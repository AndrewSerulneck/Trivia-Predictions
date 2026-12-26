import { getTimeZoneParts, listScheduleWindowOccurrences, zonedDateTimeToUtcMs } from "@/lib/categoryBlitzScheduleTime";
import { WEEKDAY_OPTIONS } from "@/lib/ownerScheduleDisplay";
import type { PostRow, WhatsOnSubject } from "@/lib/promo/posts/postTypes";
import { whatsOnSubject } from "@/lib/promo/posts/postWords";
import type { PromoPrizeSource } from "@/lib/promo/promoPrizes";
import { promoOptions, promoTimeLabel } from "@/lib/promo/promoSubjects";
import { promoGameForSchedule, promoTemplateFor, type PromoGameId } from "@/lib/promo/promoTemplates";
import type { OwnerSchedule } from "@/types";

// The "What's on" post (docs/instagram-growth-plan.md Phase B2): a bar's games for the next 7 days, or for a month. Built from the
// lists the dashboard has already loaded. A schedule that starts later, or a one-off that is over, is never listed.

export type WhatsOnRange = "week" | "month";

/** Games with no schedule. A seasonal one (Squares, the Bracket) has no day to give, so it isn't listed. */
const STANDING_ROWS: Partial<Record<PromoGameId, Omit<PostRow, "name">>> = {
  category_blitz: { day: "Daily", time: "Any time" },
  snatchphrase: { day: "Daily", time: "Any time" },
  pickem: { day: "Weekly", time: null },
  nfl_pickem: { day: "Weekly", time: null },
};

const DAY_MS = 86_400_000;
const FALLBACK_TIME_ZONE = "America/New_York";
/** With less than this left of a month, "in January" is the month people plan for. */
const MONTH_NEARLY_OVER_MS = 7 * DAY_MS;

type Span = { from: number; to: number; period: string };

const spanOf = (range: WhatsOnRange, nowMs: number, timeZone: string): Span => {
  if (range === "week") return { from: nowMs, to: nowMs + 7 * DAY_MS, period: "this week" };
  const { year, month } = getTimeZoneParts(new Date(nowMs), timeZone);
  const startOf = (offset: number) => zonedDateTimeToUtcMs(year + Math.floor((month - 1 + offset) / 12), ((month - 1 + offset) % 12) + 1, 1, 0, 0, 0, timeZone);
  const next = startOf(1);
  const [from, to] = next - nowMs < MONTH_NEARLY_OVER_MS ? [next, startOf(2)] : [nowMs, next];
  return { from, to, period: `in ${new Date(from).toLocaleString("en-US", { timeZone, month: "long" })}` };
};

/** NFL Pick 'Em is the 18 weeks of the regular season, from the Thursday after Labor Day. (lib/nflWeekUtils.ts is server-only.) */
const inNflSeason = ({ from, to }: Span): boolean => {
  const year = new Date(from).getUTCFullYear();
  return [year - 1, year].some((season) => {
    const firstOfSeptember = new Date(Date.UTC(season, 8, 1)).getUTCDay();
    const kickoff = Date.UTC(season, 8, 1 + ((8 - firstOfSeptember) % 7) + 3);
    return kickoff < to && from < kickoff + (17 * 7 + 5) * DAY_MS;
  });
};

const ORDER = WEEKDAY_OPTIONS.map(({ key }) => key);
const FULL_DAYS: Record<string, string> = { sun: "Sundays", mon: "Mondays", tue: "Tuesdays", wed: "Wednesdays", thu: "Thursdays", fri: "Fridays", sat: "Saturdays" };

/** "Thu", "Tue & Thu", "Mon–Fri", "4 days", "Daily". */
const daysLabel = (keys: readonly string[]): string => {
  const days = ORDER.filter((key) => keys.includes(key)).map((key) => WEEKDAY_OPTIONS.find((day) => day.key === key)!.label);
  if (days.length === 7) return "Daily";
  if (days.length <= 2) return days.join(" & ");
  const first = ORDER.indexOf(ORDER.find((key) => keys.includes(key))!);
  const inARow = ORDER.slice(first, first + days.length).every((key) => keys.includes(key));
  if (inARow) return `${days[0]}–${days[days.length - 1]}`;
  return days.length === 3 ? days.join(", ") : `${days.length} days`;
};

const rowOf = (schedule: OwnerSchedule, span: Span, range: WhatsOnRange): (PostRow & { startMs: number }) | null => {
  const game = promoGameForSchedule(schedule.gameType);
  if (!game || !schedule.isActive) return null;
  // The list helper looks two weeks past the date it is given, so a series that starts later is asked from its own start.
  const from = Math.max(span.from, Date.parse(schedule.startTime) || 0);
  const shown = listScheduleWindowOccurrences(schedule, new Date(from)).filter(
    ({ windowStart, windowEnd }) => windowEnd.getTime() > span.from && windowStart.getTime() < span.to,
  );
  const first = shown[0]?.windowStart;
  if (!first) return null;
  const weekdays = [...new Set(shown.map(({ windowStart }) => getTimeZoneParts(windowStart, schedule.timezone).weekday as string))];
  const repeats = schedule.recurringType === "daily" || schedule.recurringType === "weekly";
  const day =
    range === "week"
      ? daysLabel(weekdays)
      : !repeats
        ? first.toLocaleString("en-US", { timeZone: schedule.timezone, month: "short", day: "numeric" })
        : weekdays.length === 1
          ? FULL_DAYS[weekdays[0]]
          : daysLabel(weekdays);
  return { day, name: promoTemplateFor(game).name, time: promoTimeLabel(first.toISOString(), schedule.timezone) || null, startMs: first.getTime() };
};

export type WhatsOnInput = {
  schedules: readonly OwnerSchedule[];
  prizes: readonly PromoPrizeSource[];
  nowMs: number;
  range: WhatsOnRange;
};

/** Scheduled games soonest first, then the ones always open. Null with fewer than two games: that is one game's own post. */
export const whatsOn = ({ schedules, prizes, nowMs, range }: WhatsOnInput): WhatsOnSubject | null => {
  const span = spanOf(range, nowMs, schedules[0]?.timezone || FALLBACK_TIME_ZONE);
  const shown = schedules.flatMap((schedule) => {
    const row = rowOf(schedule, span, range);
    return row ? [{ schedule, row }] : [];
  });
  const scheduled = shown
    .map(({ row }) => row)
    .sort((a, b) => a.startMs - b.startMs)
    .map(({ day, name, time }): PostRow => ({ day, name, time }));
  // Only the schedules listed above: a game set for next month is still open every day this week.
  const standing = promoOptions({ schedules: shown.map(({ schedule }) => schedule), prizes, nowMs }).flatMap(({ game, scheduleId }): PostRow[] => {
    const row = scheduleId || (game === "nfl_pickem" && !inNflSeason(span)) ? undefined : STANDING_ROWS[game];
    return row ? [{ ...row, name: promoTemplateFor(game).name }] : [];
  });
  const rows = [...scheduled, ...standing];
  return rows.length < 2 ? null : whatsOnSubject(rows, span.period);
};
