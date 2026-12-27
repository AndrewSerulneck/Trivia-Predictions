import { getTimeZoneParts, listScheduleWindowOccurrences, zonedDateTimeToUtcMs } from "@/lib/categoryBlitzScheduleTime";
import type { PromoGameId } from "@/lib/promo/promoTemplates";
import type { SocialProvider } from "@/lib/social/socialTypes";
import type { OwnerSchedule } from "@/types";

// When an automatic post goes out (docs/instagram-growth-plan.md Phase C3). Worked out from the game as it is now, each time it is
// asked, so moving a game moves its post. Hours are the bar's own clock: 5 PM is 5 PM before and after a clock change. Pure.

export type AutopostSubject = "schedule" | "game" | "whats_on";
export type AutopostCadence = "every_game" | "weekly" | "monthly" | "daily_story";
export type AutopostTiming = "day_before" | "game_day" | "both";
/** Pictures only (I8). */
export type AutopostFormat = "post" | "story";

/** The part of a rule that says when. */
export type AutopostPlan = {
  subject: AutopostSubject;
  scheduleId: string | null;
  game: PromoGameId | null;
  cadence: AutopostCadence;
  timing: AutopostTiming | null;
  /** 0–23. */
  postHour: number;
  /** 0 = Sunday. */
  postWeekday: number | null;
};

export type AutopostSlot = {
  /** The same post, however often it is worked out: `social_posts.occurrence_key`. */
  key: string;
  runAtMs: number;
  /** Never sent from this time on. */
  deadlineMs: number;
  /** The day it goes out, on the bar's clock: "2027-01-07". */
  runDate: string;
  /** When the game it is about starts. Null for a post about no single game. */
  gameStartMs: number | null;
};

export type SlotPlace = {
  /** The rule's game; null for a rule about no scheduled game. */
  schedule: OwnerSchedule | null;
  /** The venue's. A scheduled game has its own. */
  timeZone: string;
};

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
/** An hourly job can miss a run or two. Later than this, the post is left out: late is worse than missing. */
export const SLOT_OPEN_MS = 3 * HOUR_MS;
/** The last moment before a game a post still makes sense. */
const BEFORE_GAME_MS = 10 * 60_000;
/** A game day post goes out at least this long before the game… */
const GAME_DAY_NOTICE_MS = HOUR_MS;
/** …or, when the chosen hour is later than that, this many hours before the game starts, but never earlier than 8 AM. */
const GAME_DAY_HOURS_BEFORE = 2;
const EARLIEST_HOUR = 8;
/** The schedule list helper looks 7 days back and 14 ahead of the date it is given. */
const LIST_STEP_MS = 21 * DAY_MS;
/** A daily Story starts this long before the game's first night. */
const DAILY_LEAD_MS = 7 * DAY_MS;
/** Far enough ahead to hold the next monthly post. */
const LOOK_AHEAD_MS = 70 * DAY_MS;

const pad = (value: number) => String(value).padStart(2, "0");
const dateOf = (ms: number, timeZone: string): string => {
  const { year, month, day } = getTimeZoneParts(new Date(ms), timeZone);
  return `${year}-${pad(month)}-${pad(day)}`;
};
const numbersOf = (date: string) => date.split("-").map(Number) as [number, number, number];
const addDays = (date: string, days: number): string => {
  const [year, month, day] = numbersOf(date);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};
/** 0 = Sunday. */
const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay();
const mondayOf = (date: string): string => addDays(date, -((weekdayOf(date) + 6) % 7));
const atHour = (date: string, hour: number, timeZone: string): number => {
  const [year, month, day] = numbersOf(date);
  return zonedDateTimeToUtcMs(year, month, day, hour, 0, 0, timeZone);
};

export const autopostTimeZone = ({ schedule, timeZone }: SlotPlace): string => schedule?.timezone || timeZone;

type Game = { startMs: number; date: string };

/** Every start of this game between two times, soonest first. */
const gamesBetween = (schedule: OwnerSchedule, fromMs: number, toMs: number): Game[] => {
  const found = new Map<number, Game>();
  // Asked from the middle of a day, so stepping by whole days never skips one when the clocks change.
  const noon = (ms: number) => Math.floor(ms / DAY_MS) * DAY_MS + 17 * HOUR_MS;
  for (let anchor = noon(fromMs); anchor <= toMs + LIST_STEP_MS; anchor += LIST_STEP_MS) {
    for (const { windowStart } of listScheduleWindowOccurrences(schedule, new Date(anchor))) {
      const startMs = windowStart.getTime();
      if (startMs >= fromMs && startMs <= toMs) found.set(startMs, { startMs, date: dateOf(startMs, schedule.timezone) });
    }
    if (schedule.recurringType !== "daily" && schedule.recurringType !== "weekly") break;
  }
  return [...found.values()].sort((a, b) => a.startMs - b.startMs);
};

const slotOf = (key: string, runDate: string, runAtMs: number, gameStartMs: number | null): AutopostSlot => ({
  key,
  runAtMs,
  deadlineMs: Math.min(runAtMs + SLOT_OPEN_MS, gameStartMs === null ? Infinity : gameStartMs - BEFORE_GAME_MS),
  runDate,
  gameStartMs,
});

/** The chosen hour on game day, or earlier when that is too close to the game. Null: there is no decent hour left that day. */
const gameDayRunAt = ({ startMs, date }: Game, hour: number, timeZone: string): number | null => {
  const chosen = atHour(date, hour, timeZone);
  if (chosen <= startMs - GAME_DAY_NOTICE_MS) return chosen;
  const earlier = getTimeZoneParts(new Date(startMs), timeZone).hour - GAME_DAY_HOURS_BEFORE;
  return earlier >= EARLIEST_HOUR ? atHour(date, earlier, timeZone) : null;
};

/** The first game of each week (from Monday) or month. */
const firstOfEach = (games: Game[], periodOf: (date: string) => string): (Game & { period: string })[] => {
  const first = new Map<string, Game & { period: string }>();
  for (const game of games) {
    const period = periodOf(game.date);
    if (!first.has(period)) first.set(period, { ...game, period });
  }
  return [...first.values()];
};

const gameSlots = (plan: AutopostPlan, schedule: OwnerSchedule, fromMs: number, toMs: number): AutopostSlot[] => {
  const timeZone = schedule.timezone;
  const name = `schedule:${plan.scheduleId}`;

  if (plan.cadence === "daily_story") {
    const games = gamesBetween(schedule, fromMs - DAY_MS, toMs + DAILY_LEAD_MS);
    const slots: AutopostSlot[] = [];
    for (let date = dateOf(fromMs, timeZone); atHour(date, 0, timeZone) <= toMs; date = addDays(date, 1)) {
      const today = games.find((game) => game.date === date);
      const runAtMs = today ? gameDayRunAt(today, plan.postHour, timeZone) : atHour(date, plan.postHour, timeZone);
      if (runAtMs === null) continue;
      const next = games.find(({ startMs }) => startMs > runAtMs && startMs <= runAtMs + DAILY_LEAD_MS);
      if (next) slots.push(slotOf(`${name}:day:${date}`, date, runAtMs, next.startMs));
    }
    return slots;
  }

  // The first game of a period can be a month back.
  const games = gamesBetween(schedule, fromMs - 32 * DAY_MS, toMs + 2 * DAY_MS);
  // Weekly and monthly posts are named by their period, so moving a game inside it never posts again.
  const wanted =
    plan.cadence === "weekly"
      ? firstOfEach(games, (date) => `week:${mondayOf(date)}`)
      : plan.cadence === "monthly"
        ? firstOfEach(games, (date) => `month:${date.slice(0, 7)}`)
        : games.map((game) => ({ ...game, period: game.date }));
  return wanted.flatMap((game) => {
    const slots: AutopostSlot[] = [];
    if (plan.timing !== "game_day") {
      const runDate = addDays(game.date, -1);
      slots.push(slotOf(`${name}:${game.period}:day_before`, runDate, atHour(runDate, plan.postHour, timeZone), game.startMs));
    }
    const runAtMs = plan.timing === "day_before" ? null : gameDayRunAt(game, plan.postHour, timeZone);
    if (runAtMs !== null) slots.push(slotOf(`${name}:${game.period}:game_day`, game.date, runAtMs, game.startMs));
    return slots;
  });
};

const standingSlots = (plan: AutopostPlan, timeZone: string, fromMs: number, toMs: number): AutopostSlot[] => {
  const name = plan.subject === "game" ? `game:${plan.game}` : "whats_on";
  const slots: AutopostSlot[] = [];
  for (let date = dateOf(fromMs, timeZone); atHour(date, 0, timeZone) <= toMs; date = addDays(date, 1)) {
    const period =
      plan.cadence === "daily_story"
        ? `day:${date}`
        : plan.cadence === "weekly" && weekdayOf(date) === plan.postWeekday
          ? `week:${mondayOf(date)}`
          : plan.cadence === "monthly" && date.endsWith("-01")
            ? `month:${date.slice(0, 7)}`
            : null;
    if (period) slots.push(slotOf(`${name}:${period}`, date, atHour(date, plan.postHour, timeZone), null));
  }
  return slots;
};

/** Every post this rule makes between two times, soonest first, at most one a day (the one for the nearer game). */
export const slotsBetween = (plan: AutopostPlan, place: SlotPlace, fromMs: number, toMs: number): AutopostSlot[] => {
  if (plan.subject === "schedule" && !place.schedule) return [];
  const all = place.schedule && plan.subject === "schedule" ? gameSlots(plan, place.schedule, fromMs, toMs) : standingSlots(plan, place.timeZone, fromMs, toMs);
  const byDay = new Map<string, AutopostSlot>();
  for (const slot of all) {
    if (slot.runAtMs < fromMs || slot.runAtMs > toMs || slot.deadlineMs <= slot.runAtMs) continue;
    const other = byDay.get(slot.runDate);
    if (!other || (slot.gameStartMs ?? 0) < (other.gameStartMs ?? 0)) byDay.set(slot.runDate, slot);
  }
  return [...byDay.values()].sort((a, b) => a.runAtMs - b.runAtMs);
};

/** The post that should go out now, if there is one. */
export const dueSlot = (plan: AutopostPlan, place: SlotPlace, nowMs: number): AutopostSlot | null =>
  slotsBetween(plan, place, nowMs - SLOT_OPEN_MS, nowMs).filter(({ deadlineMs }) => deadlineMs > nowMs)[0] ?? null;

/** The next posts, for the job's next look and the bar's list (Phase C4). */
export const nextSlots = (plan: AutopostPlan, place: SlotPlace, nowMs: number, count = 1): AutopostSlot[] => {
  // A game that starts months from now is looked at from its own start.
  const firstMs = place.schedule ? Date.parse(place.schedule.startTime) - DAILY_LEAD_MS - DAY_MS : nowMs;
  const fromMs = Math.max(nowMs + 1, Number.isFinite(firstMs) ? firstMs : 0);
  return slotsBetween(plan, place, fromMs, fromMs + LOOK_AHEAD_MS).slice(0, count);
};

/** The game's next start, or null when it has none left. */
export const nextGameStart = (schedule: OwnerSchedule, nowMs: number): number | null => {
  const fromMs = Math.max(nowMs, Date.parse(schedule.startTime) || 0);
  return gamesBetween(schedule, fromMs, fromMs + 8 * DAY_MS)[0]?.startMs ?? null;
};

export type StarterRule = Pick<AutopostPlan, "cadence" | "timing" | "postHour"> & { formats: AutopostFormat[]; providers: SocialProvider[] };

/** What "We'll advertise your games" starts with for one scheduled game (I16): a post the day before at 5 PM, a Story on the day at noon. */
export const STARTER_RULES: readonly StarterRule[] = [
  { cadence: "every_game", timing: "day_before", postHour: 17, formats: ["post"], providers: ["instagram", "facebook"] },
  { cadence: "every_game", timing: "game_day", postHour: 12, formats: ["story"], providers: ["instagram"] },
];
