import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Live Trivia runway (docs/admin-simplification-plan.md Phase 5, D11): "will any venue see a repeat soon?"
// Per active venue × category: left (unseen), use/month (questions SERVED in the last 90 days ÷ 3), months left.
// Per category: pace (Live questions published in the last 30 days) vs the floor (busiest venue's use, D17: no
// repeats at the busiest venue) and the 1.5× target (D11). Use counts `trivia_session_questions`, not
// `venue_seen_questions`: seen rows are deduplicated and a category reset deletes them (CR-B.3 F3).
// A few bounded reads per call, never a query per venue. Admin-only.

const PAGE_SIZE = 1000;
const DAY_MS = 86_400_000;
export const RUNWAY_USE_WINDOW_DAYS = 90;
export const RUNWAY_PACE_WINDOW_DAYS = 30;
export const RUNWAY_TARGET_FACTOR = 1.5;
export const RUNWAY_LOW_MONTHS = 2;
const USE_MONTHS = RUNWAY_USE_WINDOW_DAYS / 30;
const CACHE_MS = 10 * 60_000;

export type RunwayVenueInput = { id: string; name: string; hidden: boolean | null };
export type RunwaySummaryRow = { venue_id: string; category: string; unseen_active: number };
/** One row per question served at a venue (a served slot). */
export type RunwaySeenRow = { venue_id: string; question_id: string };
export type RunwayWarningRow = {
  venue_id: string;
  used_seen: boolean | null;
  repeated_questions: boolean | null;
  created_at: string;
};
export type RunwayQuestionRow = { slug: string; category: string | null; created_at: string };
export type RunwayResetRow = {
  venue_id: string;
  category: string;
  /** Freed questions the venue first saw < 730 days before the reset (Phase 6 repeat guard). */
  freed_within_730d_count: number;
  created_at: string;
};

export type RunwayVenueCategory = {
  category: string;
  left: number;
  usePerMonth: number;
  /** null when the venue uses none of this category (no end in sight). */
  monthsLeft: number | null;
};
export type RunwayVenue = {
  venueId: string;
  venueName: string;
  categories: RunwayVenueCategory[];
  /** Questions freed for reuse in the last 90 days that the venue saw within two years (D11 repeats). */
  repeats90: number;
  /** Nights in the last 90 days the seeder filled a round with already-seen questions (F4). */
  repeatNights90: number;
};
export type RunwayCategory = {
  category: string;
  pace: number;
  busiestUse: number;
  /** The no-repeat floor (D17): the busiest active venue's use a month. */
  floor: number;
  target: number;
  /** Pace under the 1.5× target (Inventory page only). */
  behind: boolean;
  /** Pace under the floor: real work, drives the alert. */
  belowFloor: boolean;
};
export type LiveTriviaRunway = {
  categories: RunwayCategory[];
  venues: RunwayVenue[];
  /**
   * True when any category is under its floor, any venue category has < 2 months left, or an active venue
   * had repeats (a reset inside two years, or a night with seen questions) in the last 30 days.
   */
  alert: boolean;
  generatedAt: string;
};

export const normalizeRunwayCategory = (value: string | null | undefined): string =>
  (value ?? "").trim() || "Uncategorized";

const round1 = (n: number): number => Math.round(n * 10) / 10;

export const computeLiveTriviaRunway = (input: {
  venues: readonly RunwayVenueInput[];
  summary: readonly RunwaySummaryRow[];
  seen: readonly RunwaySeenRow[];
  questions: readonly RunwayQuestionRow[];
  resets: readonly RunwayResetRow[];
  warnings?: readonly RunwayWarningRow[];
  now: Date;
}): LiveTriviaRunway => {
  const slugCategory = new Map<string, string>();
  const totals = new Map<string, number>();
  const published = new Map<string, number>();
  const paceFrom = input.now.getTime() - RUNWAY_PACE_WINDOW_DAYS * DAY_MS;
  for (const q of input.questions) {
    const category = normalizeRunwayCategory(q.category);
    slugCategory.set(q.slug, category);
    totals.set(category, (totals.get(category) ?? 0) + 1);
    if (Date.parse(q.created_at) >= paceFrom) published.set(category, (published.get(category) ?? 0) + 1);
  }

  const seenCount = new Map<string, Map<string, number>>(); // venue -> category -> seen
  for (const row of input.seen) {
    const category = slugCategory.get(row.question_id);
    if (!category) continue;
    const byCategory = seenCount.get(row.venue_id) ?? new Map<string, number>();
    byCategory.set(category, (byCategory.get(category) ?? 0) + 1);
    seenCount.set(row.venue_id, byCategory);
  }

  const unseen = new Map<string, number>(); // `${venue}\u0000${category}`
  for (const row of input.summary) {
    unseen.set(`${row.venue_id}\u0000${normalizeRunwayCategory(row.category)}`, Math.max(0, row.unseen_active));
  }

  // Active = shown to players and in use in the window; a hidden, test or idle venue is no repeat risk.
  const active = input.venues.filter((v) => !v.hidden && (seenCount.get(v.id)?.size ?? 0) > 0);

  const repeatsByVenue = new Map<string, number>();
  const resetFrom = input.now.getTime() - RUNWAY_USE_WINDOW_DAYS * DAY_MS;
  const alertResetFrom = input.now.getTime() - RUNWAY_PACE_WINDOW_DAYS * DAY_MS;
  let recentRepeats = false;
  for (const r of input.resets) {
    const at = Date.parse(r.created_at);
    const repeats = Math.max(0, r.freed_within_730d_count);
    if (at < resetFrom || repeats === 0) continue;
    repeatsByVenue.set(r.venue_id, (repeatsByVenue.get(r.venue_id) ?? 0) + repeats);
    if (at >= alertResetFrom && active.some((v) => v.id === r.venue_id)) recentRepeats = true;
  }

  const repeatNights = new Map<string, number>();
  for (const w of input.warnings ?? []) {
    const at = Date.parse(w.created_at);
    if (at < resetFrom || !(w.used_seen || w.repeated_questions)) continue;
    repeatNights.set(w.venue_id, (repeatNights.get(w.venue_id) ?? 0) + 1);
    if (at >= alertResetFrom && active.some((v) => v.id === w.venue_id)) recentRepeats = true;
  }

  const busiest = new Map<string, number>();
  let lowAnywhere = false;
  const venues: RunwayVenue[] = active.map((v) => {
    const categories: RunwayVenueCategory[] = [...totals.entries()].map(([category, total]) => {
      const use = (seenCount.get(v.id)?.get(category) ?? 0) / USE_MONTHS;
      const left = unseen.get(`${v.id}\u0000${category}`) ?? total;
      const monthsLeft = use > 0 ? round1(left / use) : null;
      if (use > (busiest.get(category) ?? 0)) busiest.set(category, use);
      if (monthsLeft !== null && monthsLeft < RUNWAY_LOW_MONTHS) lowAnywhere = true;
      return { category, left, usePerMonth: round1(use), monthsLeft };
    });
    categories.sort(
      (a, b) =>
        (a.monthsLeft ?? Number.POSITIVE_INFINITY) - (b.monthsLeft ?? Number.POSITIVE_INFINITY) ||
        a.category.localeCompare(b.category),
    );
    return { venueId: v.id, venueName: v.name, categories, repeats90: repeatsByVenue.get(v.id) ?? 0,
      repeatNights90: repeatNights.get(v.id) ?? 0,
    };
  });
  venues.sort(
    (a, b) =>
      (a.categories[0]?.monthsLeft ?? Number.POSITIVE_INFINITY) -
        (b.categories[0]?.monthsLeft ?? Number.POSITIVE_INFINITY) || a.venueName.localeCompare(b.venueName),
  );

  const categories: RunwayCategory[] = [...totals.keys()]
    .map((category) => {
      const pace = published.get(category) ?? 0;
      const busiestUse = busiest.get(category) ?? 0;
      const target = round1(busiestUse * RUNWAY_TARGET_FACTOR);
      return {
        category,
        pace,
        busiestUse: round1(busiestUse),
        floor: round1(busiestUse),
        target,
        behind: pace < target,
        belowFloor: pace < busiestUse,
      };
    })
    .sort((a, b) => Number(b.belowFloor) - Number(a.belowFloor) || Number(b.behind) - Number(a.behind) || a.category.localeCompare(b.category));

  return {
    categories,
    venues,
    alert: lowAnywhere || recentRepeats || categories.some((c) => c.belowFloor),
    generatedAt: input.now.toISOString(),
  };
};

const readAll = async <T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> => {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await build(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message || "Failed to read the Live Trivia runway.");
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return rows;
};

let cache: { at: number; value: LiveTriviaRunway } | null = null;

/**
 * Six bounded reads (venues, summary, 90 days of served questions, the active Live bank, resets, warnings); cached 10
 * minutes per instance. Served rows are ~12k a quarter today (13 pages of 1,000); admin pages and the daily brief only.
 */
export const loadLiveTriviaRunway = async (): Promise<LiveTriviaRunway> => {
  const nowMs = Date.now();
  if (cache && nowMs - cache.at < CACHE_MS) return cache.value;
  const admin = supabaseAdmin;
  if (!admin) throw new Error("Supabase admin client is not configured.");
  const since = new Date(nowMs - RUNWAY_USE_WINDOW_DAYS * DAY_MS).toISOString();

  const today = new Date(nowMs).toISOString().slice(0, 10);
  const sinceDay = since.slice(0, 10);
  const [venueRows, summary, served, questions, resets, warnings] = await Promise.all([
    readAll<{ id: string; name: string; display_name: string | null; hidden: boolean | null }>((from, to) =>
      admin.from("venues").select("id, name, display_name, hidden").order("id").range(from, to),
    ),
    readAll<RunwaySummaryRow>((from, to) =>
      admin
        .from("venue_live_trivia_inventory_summary")
        .select("venue_id, category, unseen_active")
        .order("venue_id")
        .order("category")
        .range(from, to),
    ),
    readAll<{ question_id: string; trivia_schedules: { venue_id: string | null } | { venue_id: string | null }[] | null }>(
      (from, to) =>
        admin
          .from("trivia_session_questions")
          .select("question_id, trivia_schedules!inner(venue_id)")
          .gte("occurrence_date", sinceDay)
          .lte("occurrence_date", today)
          .order("occurrence_date")
          .order("schedule_id")
          .order("round_number")
          .order("question_index")
          .range(from, to),
    ),
    readAll<RunwayQuestionRow>((from, to) =>
      admin
        .from("trivia_questions")
        .select("slug, category, created_at")
        .eq("status", "active")
        .eq("question_pool", "live_showdown")
        .not("slug", "is", null)
        .order("slug")
        .range(from, to),
    ),
    readAll<RunwayResetRow>((from, to) =>
      admin
        .from("venue_category_resets")
        .select("venue_id, category, freed_within_730d_count, created_at")
        .gte("created_at", since)
        .order("created_at")
        .range(from, to),
    ),
    readAll<RunwayWarningRow>((from, to) =>
      admin
        .from("venue_question_warnings")
        .select("venue_id, used_seen, repeated_questions, created_at")
        .gte("created_at", since)
        .or("used_seen.eq.true,repeated_questions.eq.true")
        .order("created_at")
        .range(from, to),
    ),
  ]);

  const seen: RunwaySeenRow[] = [];
  for (const row of served) {
    const schedule = Array.isArray(row.trivia_schedules) ? row.trivia_schedules[0] : row.trivia_schedules;
    if (schedule?.venue_id) seen.push({ venue_id: schedule.venue_id, question_id: row.question_id });
  }

  const value = computeLiveTriviaRunway({
    venues: venueRows.map((v) => ({ id: v.id, name: v.display_name || v.name, hidden: v.hidden })),
    summary,
    seen,
    questions,
    resets,
    warnings,
    now: new Date(nowMs),
  });
  cache = { at: nowMs, value };
  return value;
};
