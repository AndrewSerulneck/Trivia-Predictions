import "server-only";

import { readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";

import {
  buildLiveTriviaOccurrenceSeedSlots,
  djb2,
  getLiveShowdownState,
  loadActiveLiveTriviaSeedQuestionPool,
  loadVenueSeenQuestions,
  type TriviaScheduleRow as EngineScheduleRow,
} from "@/lib/liveShowdownEngine";
import {
  GATED_LIVE_CATEGORIES,
  getLiveTriviaCorrectAnswer,
  isLiveCategoryOffered,
  isLiveTriviaSeedAnswerAllowed,
  liveCategoryMinimum,
} from "@/lib/liveTriviaCategoryGate";
import { wakeAutopostRules } from "@/lib/social/autopostRules";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { broadcastLiveTrivia } from "@/lib/liveTriviaBroadcast";
import {
  cascadeScheduleChangeToRewards,
  emptyCascadeReport,
  mergeScheduleChangePreviews,
  previewScheduleChangeToRewards,
  rewardCascadeRecurrence,
  settleVenueBeforeScheduleChange,
  type CascadeRecurrence,
  type GameSlotCascadeReport,
  type PendingScheduleChange,
  type ScheduleChangePreview,
  type ScheduleChangeSettlement,
} from "@/lib/rewardGameSlotCascade";
import { scheduleRunWeekdays } from "@/lib/rewardGameSlots";

const QUESTIONS_PER_ROUND = 15;

// A local-only convenience: on Vercel the bundle is read-only, so the write fails and is skipped.
// The canonical JSON changes only through the repo (CLAUDE.md "Live Trivia"); the database row is
// what the admin delete actually changes.
function removeLiveTriviaQuestionFromJson(slug: string): void {
  const dir = join(process.cwd(), "data", "live-trivia", "categories");
  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  } catch {
    return;
  }
  for (const file of files) {
    const filePath = join(dir, file);
    try {
      const raw = JSON.parse(readFileSync(filePath, "utf-8")) as {
        categoryName?: string;
        questions: Array<{ slug?: string }>;
      };
      const before = raw.questions.length;
      raw.questions = raw.questions.filter((q) => String(q.slug ?? "").trim() !== slug);
      if (raw.questions.length !== before) {
        writeFileSync(filePath, JSON.stringify(raw, null, 2), "utf-8");
        return;
      }
    } catch {
      // skip unreadable files
    }
  }
}
const ANSWERING_MS = 60_000;
const REST_WARNING_MS = 15_000;
const QUESTION_BLOCK_MS = ANSWERING_MS + REST_WARNING_MS; // 75 sec
const MID_GAME_BREAK_MS = 525_000; // 8 min 45 sec
const QUESTION_WINDOW_MS = QUESTIONS_PER_ROUND * QUESTION_BLOCK_MS; // 18 min 45 sec
const ROUND_MS = QUESTION_WINDOW_MS + MID_GAME_BREAK_MS; // 27 min 30 sec
const BLOCKED_LIVE_SHOWDOWN_CATEGORIES = new Set(["fantasy epics"]);

type LiveShowdownQuestionRow = {
  id: string;
  slug: string | null;
  question: string;
  category: string | null;
  options: unknown;
  correct_answer: number;
  question_pool: "anytime_blitz" | "live_showdown";
};

type TriviaScheduleRow = {
  id: string;
  title: string;
  start_time: string;
  timezone: string;
  recurring_type: "none" | "daily" | "weekly" | "monthly" | "yearly" | null;
  recurring_days: string[] | null;
  num_rounds: number;
  venue_id: string | null;
  intermission_ad_delay_seconds: number | null;
  lobby_ad_enabled: boolean | null;
  created_at: string;
  updated_at: string;
};

type TriviaScheduleRowLegacy = Omit<TriviaScheduleRow, "recurring_type" | "recurring_days">;

export type AdminLiveShowdownScheduleQuestion = {
  id: string;
  scheduleId: string;
  questionId: string;
  roundNumber: number;
  questionIndex: number;
  question: string;
  category: string | null;
  options: string[];
  correctAnswer: number;
  difficulty: string | null;
};

export type AdminLiveShowdownSchedule = {
  id: string;
  title: string;
  startTime: string;
  timezone: string;
  recurringType: "none" | "daily" | "weekly" | "monthly" | "yearly";
  recurringDays: string[];
  numRounds: number;
  venueId: string | null;
  intermissionAdDelaySeconds: number;
  lobbyAdEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

function normalizeRecurringDays(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const normalized = value
    .map((entry) => String(entry ?? "").trim().toLowerCase())
    .filter((entry): entry is (typeof WEEKDAY_KEYS)[number] =>
      WEEKDAY_KEYS.includes(entry as (typeof WEEKDAY_KEYS)[number])
    );
  return Array.from(new Set(normalized));
}

function getAdminClient(): NonNullable<typeof supabaseAdmin> {
  if (!supabaseAdmin) {
    throw new Error("Supabase admin client is not configured.");
  }
  return supabaseAdmin;
}

// PostgREST returns at most 1,000 rows per request, and the Live bank is far larger
// (3,922 active on 2026-12-11), so every admin read of the pool pages through it.
const ADMIN_POOL_PAGE_SIZE = 1000;

type AdminPoolQuestionRow = LiveShowdownQuestionRow & { difficulty: string | null };

// Active Live Trivia questions (never the Speed pool), optionally one category, in slug order.
// `trivia_questions` is the runtime truth: Sync Live Trivia imports every JSON change, so the
// admin tools never read the bundled JSON as newer than the database (CR-B F1).
async function loadActiveLivePoolRows(
  admin: NonNullable<typeof supabaseAdmin>,
  category: string | null
): Promise<AdminPoolQuestionRow[]> {
  const rows: AdminPoolQuestionRow[] = [];
  for (let from = 0; ; from += ADMIN_POOL_PAGE_SIZE) {
    let query = admin
      .from("trivia_questions")
      .select("id, slug, question, category, options, correct_answer, question_pool, difficulty")
      .eq("question_pool", "live_showdown")
      .eq("status", "active");
    if (category !== null) query = query.eq("category", category);
    const { data, error } = await query
      .not("slug", "is", null)
      .order("slug", { ascending: true })
      .range(from, from + ADMIN_POOL_PAGE_SIZE - 1);
    if (error) {
      throw new Error(error.message || "Failed to load question pool.");
    }
    const batch = (data ?? []) as AdminPoolQuestionRow[];
    rows.push(...batch);
    if (batch.length < ADMIN_POOL_PAGE_SIZE) break;
  }
  return rows;
}

// Swaps a single seeded session slot for a fresh active question, used when an
// admin deletes a question that is still mapped to today's or a future
// occurrence. The replacement is deterministic per slot (djb2-seeded) so repeated
// calls converge on the same pick, avoids questions already used in the same
// occurrence, and records the new slug in venue_seen_questions.
export async function replaceSessionQuestion(
  scheduleId: string,
  occurrenceDate: string,
  roundNumber: number,
  questionIndex: number,
  venueId: string,
  excludeSlug: string
): Promise<void> {
  const admin = getAdminClient();
  const safeVenueId = String(venueId ?? "").trim();
  const safeExcludeSlug = String(excludeSlug ?? "").trim();

  // Slugs already used anywhere in this occurrence, so we don't introduce a repeat.
  const { data: usedData, error: usedError } = await admin
    .from("trivia_session_questions")
    .select("question_id")
    .eq("schedule_id", scheduleId)
    .eq("occurrence_date", occurrenceDate);
  if (usedError) {
    throw new Error(usedError.message || "Failed to load occurrence question usage.");
  }
  const usedSlugs = new Set(
    ((usedData ?? []) as Array<{ question_id: string | null }>)
      .map((row) => String(row.question_id ?? "").trim())
      .filter(Boolean)
  );
  if (safeExcludeSlug) usedSlugs.add(safeExcludeSlug);

  const { data: excludedQuestionData, error: excludedQuestionError } = safeExcludeSlug
    ? await admin
        .from("trivia_questions")
        .select("category")
        .eq("slug", safeExcludeSlug)
        .limit(1)
        .maybeSingle<{ category: string | null }>()
    : { data: null, error: null };
  if (excludedQuestionError) {
    throw new Error(excludedQuestionError.message || "Failed to load deleted question category.");
  }
  const targetCategory = excludedQuestionData?.category
    ? normalizeCategory(excludedQuestionData.category)
    : null;

  let venueSeenSlugs = new Set<string>();
  if (safeVenueId) {
    venueSeenSlugs = new Set((await loadVenueSeenQuestions(admin, safeVenueId)).keys());
  }

  // Active candidates in a deterministic base order (slug); the deleted slug is in usedSlugs.
  const poolData = await loadActiveLivePoolRows(admin, null);

  const candidates = poolData
    .map((row) => ({ ...row, slug: String(row.slug ?? "").trim() }))
    .filter(
      (row) =>
        Boolean(row.slug) &&
        !usedSlugs.has(row.slug) &&
        !isBlockedLiveShowdownCategory(row.category) &&
        isLiveShowdownEligibleAnswer(getCorrectAnswer(row))
    );
  if (candidates.length === 0) {
    throw new Error("No eligible replacement question is available for this slot.");
  }

  const categoryCandidates = targetCategory
    ? candidates.filter((row) => normalizeCategory(row.category) === targetCategory)
    : [];
  const categoryPreferredCandidates = categoryCandidates.length > 0 ? categoryCandidates : candidates;
  const unseenCandidates = categoryPreferredCandidates.filter((row) => !venueSeenSlugs.has(row.slug));
  const replacementCandidates = unseenCandidates.length > 0 ? unseenCandidates : categoryPreferredCandidates;

  const seed = djb2(`${scheduleId}${occurrenceDate}${roundNumber}${questionIndex}`);
  const newSlug = replacementCandidates[seed % replacementCandidates.length]!.slug;

  const { error: updateError } = await admin
    .from("trivia_session_questions")
    .update({ question_id: newSlug })
    .eq("schedule_id", scheduleId)
    .eq("occurrence_date", occurrenceDate)
    .eq("round_number", roundNumber)
    .eq("question_index", questionIndex);
  if (updateError) {
    throw new Error(updateError.message || "Failed to replace session question.");
  }

  if (safeVenueId) {
    const { error: seenError } = await admin
      .from("venue_seen_questions")
      .upsert({ venue_id: safeVenueId, question_id: newSlug }, { onConflict: "venue_id,question_id", ignoreDuplicates: true });
    if (seenError) {
      throw new Error(seenError.message || "Failed to record replacement in venue seen questions.");
    }
  }
}

function clampRounds(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(24, Math.floor(value)));
}

function mapScheduleRow(row: TriviaScheduleRow): AdminLiveShowdownSchedule {
  const recurringType =
    row.recurring_type === "daily" ||
    row.recurring_type === "weekly" ||
    row.recurring_type === "monthly" ||
    row.recurring_type === "yearly"
      ? row.recurring_type
      : "none";
  return {
    id: row.id,
    title: row.title,
    startTime: row.start_time,
    timezone: row.timezone,
    recurringType,
    recurringDays: normalizeRecurringDays(row.recurring_days),
    numRounds: row.num_rounds,
    venueId: row.venue_id ?? null,
    intermissionAdDelaySeconds: Math.max(
      0,
      Math.min(300, Math.floor(Number(row.intermission_ad_delay_seconds ?? 10)))
    ),
    lobbyAdEnabled: Boolean(row.lobby_ad_enabled ?? true),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapScheduleRowLegacy(row: TriviaScheduleRowLegacy): AdminLiveShowdownSchedule {
  return mapScheduleRow({ ...row, recurring_type: "none", recurring_days: null });
}

function isMissingRecurringColumnError(message: string | undefined): boolean {
  const normalized = String(message ?? "").toLowerCase();
  const mentionsRecurringColumn =
    normalized.includes("recurring_type") || normalized.includes("recurring_days");
  return mentionsRecurringColumn && (normalized.includes("does not exist") || normalized.includes("schema cache"));
}

function toWordCount(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function isStandaloneNumeric(value: string): boolean {
  return /^[+-]?\d+(?:\.\d+)?$/.test(value.trim());
}

function coerceOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => String(entry ?? "").trim());
}

function isLiveShowdownEligibleAnswer(value: string): boolean {
  const normalized = value.trim();
  if (!normalized) return false;
  if (isStandaloneNumeric(normalized)) return true;
  return toWordCount(normalized) <= 2;
}

function getCorrectAnswer(row: Pick<LiveShowdownQuestionRow, "options" | "correct_answer">): string {
  const options = coerceOptions(row.options);
  const answerIndex = Number.isInteger(row.correct_answer) ? row.correct_answer : -1;
  if (answerIndex < 0 || answerIndex >= options.length) return "";
  return String(options[answerIndex] ?? "").trim();
}

function normalizeCategory(value: string | null | undefined): string {
  const normalized = String(value ?? "").trim();
  return normalized || "General";
}

function isBlockedLiveShowdownCategory(category: string | null | undefined): boolean {
  const normalized = normalizeCategory(category).toLowerCase();
  return BLOCKED_LIVE_SHOWDOWN_CATEGORIES.has(normalized);
}

function shuffleInPlace<T>(list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = dtf.formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second)
  );
  return asUtc - date.getTime();
}

function zonedDateTimeToUtcIso(dateValue: string, timeValue: string, timeZone: string): string {
  const match = `${dateValue}T${timeValue}`.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) {
    throw new Error("Target date and start time are required.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const localUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);

  let guessMs = localUtcMs;
  for (let i = 0; i < 3; i += 1) {
    const offset = getTimeZoneOffsetMs(new Date(guessMs), timeZone);
    guessMs = localUtcMs - offset;
  }
  return new Date(guessMs).toISOString();
}

async function buildLiveShowdownQuestionMatrix(params: {
  numRounds: number;
  venueId: string;
  occurrenceDate: string;
  scheduleSeed: string;
}): Promise<string[]> {
  const admin = getAdminClient();
  const numRounds = clampRounds(Number(params.numRounds));
  const totalNeeded = numRounds * QUESTIONS_PER_ROUND;
  const questions = await loadActiveLiveTriviaSeedQuestionPool(admin);

  const seedResult = buildLiveTriviaOccurrenceSeedSlots({
    questions,
    seenSlugs: new Set(),
    scheduleId: params.scheduleSeed,
    occurrenceDate: params.occurrenceDate,
    venueId: params.venueId,
    numRounds,
    questionsPerRound: QUESTIONS_PER_ROUND,
  });

  if (seedResult.slots.length === 0) {
    throw new Error("No eligible Live Showdown categories are available for seeding.");
  }

  const flat = seedResult.slots.map((slot) => slot.slug);
  if (flat.length < totalNeeded) {
    throw new Error(`Unable to produce required question matrix: ${flat.length}/${totalNeeded} slots filled.`);
  }
  return flat.slice(0, totalNeeded);
}

function computeNextSlot(params: {
  totalRounds: number;
  currentRound: number;
  currentQuestionIndex: number | null;
  activePhase: "answering" | "rest_warning" | "mid_game_break";
}): { round: number; questionIndex: number } | null {
  const { totalRounds, currentRound, currentQuestionIndex, activePhase } = params;
  const currentQ = currentQuestionIndex ?? QUESTIONS_PER_ROUND;

  if (activePhase === "mid_game_break") {
    if (currentRound >= totalRounds) return null;
    return { round: currentRound + 1, questionIndex: 1 };
  }

  if (currentQ < QUESTIONS_PER_ROUND) {
    return { round: currentRound, questionIndex: currentQ + 1 };
  }
  if (currentRound >= totalRounds) {
    return null;
  }
  return { round: currentRound + 1, questionIndex: 1 };
}

export async function listAdminLiveShowdownSchedules(limit = 30): Promise<AdminLiveShowdownSchedule[]> {
  const admin = getAdminClient();
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const withRecurring = await admin
    .from("trivia_schedules")
    .select("id, title, start_time, timezone, recurring_type, recurring_days, num_rounds, venue_id, intermission_ad_delay_seconds, lobby_ad_enabled, created_at, updated_at")
    .order("start_time", { ascending: false })
    .limit(safeLimit);

  if (withRecurring.error && isMissingRecurringColumnError(withRecurring.error.message)) {
    const legacy = await admin
      .from("trivia_schedules")
      .select("id, title, start_time, timezone, num_rounds, venue_id, intermission_ad_delay_seconds, lobby_ad_enabled, created_at, updated_at")
      .order("start_time", { ascending: false })
      .limit(safeLimit);
    if (legacy.error) {
      throw new Error(legacy.error.message || "Failed to list Live Showdown schedules.");
    }
    return ((legacy.data ?? []) as TriviaScheduleRowLegacy[]).map(mapScheduleRowLegacy);
  }

  if (withRecurring.error) {
    throw new Error(withRecurring.error.message || "Failed to list Live Showdown schedules.");
  }

  return ((withRecurring.data ?? []) as TriviaScheduleRow[]).map(mapScheduleRow);
}

// A one-off game that started more than this long ago has certainly ended (no
// Live Trivia game runs anywhere near a day), so it is never read.
const VENUE_SCHEDULE_ONE_OFF_LOOKBACK_MS = 24 * 60 * 60_000;

/**
 * The Live Trivia schedules for the given venues that can still have a game, in
 * ONE venue-filtered read: every recurring row, plus one-off rows that started
 * within the last day or are still ahead.
 *
 * listAdminLiveShowdownSchedules reads the newest N rows platform-wide and leaves
 * the venue filter to the caller, so its cost grows with the whole platform and an
 * old recurring schedule can fall outside the window. This read is venue-scoped
 * and drops long-ended one-offs in SQL, so a venue's years of past games can never
 * crowd its recurring schedule out of the limit. Unlike
 * listAdminLiveShowdownSchedules it has no missing-`recurring_type`-column
 * fallback on purpose: production has `recurring_type` and `recurring_days`
 * (checked 2026-10-04) and the SQL filter above needs them, so a missing column
 * should fail loudly here (the description degrades to "no time"). Used by the reward picker,
 * createReward and the reward descriptions on every venue-home load
 * (docs/reward-descriptions-plan.md). The caller still decides which occurrences
 * count (hasLiveOrUpcomingOccurrence in lib/liveTriviaScheduleSlots.ts).
 */
export async function listVenueLiveShowdownSchedules(
  venueIds: readonly string[],
  now: Date = new Date(),
  limit = 200,
): Promise<AdminLiveShowdownSchedule[]> {
  const ids = [...new Set(venueIds.map((id) => String(id ?? "").trim()).filter(Boolean))];
  if (ids.length === 0) return [];
  const admin = getAdminClient();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const oneOffCutoff = new Date(now.getTime() - VENUE_SCHEDULE_ONE_OFF_LOOKBACK_MS).toISOString();
  const { data, error } = await admin
    .from("trivia_schedules")
    .select("id, title, start_time, timezone, recurring_type, recurring_days, num_rounds, venue_id, intermission_ad_delay_seconds, lobby_ad_enabled, created_at, updated_at")
    .in("venue_id", ids)
    .or(`recurring_type.neq.none,start_time.gte.${oneOffCutoff}`)
    .order("start_time", { ascending: false })
    .limit(safeLimit);
  if (error) {
    throw new Error(error.message || "Failed to list venue Live Showdown schedules.");
  }
  return ((data ?? []) as TriviaScheduleRow[]).map(mapScheduleRow);
}

/**
 * listVenueLiveShowdownSchedules over rows already read (Phase R7: a schedule change's
 * settle reads its venue's schedules once, with loadLiveTriviaSchedulesForVenues). The SQL
 * filters in JS: the venues, every recurring row (`recurring_type <> 'none'`, so a null type
 * is out, as in SQL) plus one-offs that started within the last day or are still ahead;
 * newest first, at most `limit`. Pure.
 */
export const venueSchedulesFromRows = (
  rows: readonly EngineScheduleRow[],
  venueIds: readonly string[],
  now: Date = new Date(),
  limit = 200,
): AdminLiveShowdownSchedule[] => {
  const ids = new Set(venueIds.map((id) => String(id ?? "").trim()).filter(Boolean));
  const oneOffCutoffMs = now.getTime() - VENUE_SCHEDULE_ONE_OFF_LOOKBACK_MS;
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  return rows
    .filter((row) => ids.has(String(row.venue_id ?? "").trim()))
    .filter(
      (row) =>
        (row.recurring_type != null && row.recurring_type !== "none") || Date.parse(row.start_time) >= oneOffCutoffMs,
    )
    .sort((a, b) => Date.parse(b.start_time) - Date.parse(a.start_time))
    .slice(0, safeLimit)
    .map((row) => mapScheduleRow({ ...row, created_at: "", updated_at: "" }));
};

/**
 * The IANA timezone of each given schedule, in ONE trivia_schedules read — for
 * dating a Live Trivia game win in the game's own zone (attachRewardWinDescriptions,
 * lib/rewards.ts). Blank zones are left out so the caller falls back; a read
 * error throws so the caller can decide how to degrade.
 */
export async function listScheduleTimezones(scheduleIds: readonly string[]): Promise<Map<string, string>> {
  const ids = [...new Set(scheduleIds.map((id) => String(id ?? "").trim()).filter(Boolean))];
  const zones = new Map<string, string>();
  if (ids.length === 0) return zones;
  const { data, error } = await getAdminClient()
    .from("trivia_schedules")
    .select("id, timezone")
    .in("id", ids);
  if (error) {
    throw new Error(error.message || "Failed to read Live Showdown schedule timezones.");
  }
  for (const row of (data ?? []) as Array<{ id: string; timezone: string | null }>) {
    const zone = String(row.timezone ?? "").trim();
    if (zone) zones.set(row.id, zone);
  }
  return zones;
}

export async function createAdminLiveShowdownSchedule(params: {
  title: string;
  targetDate: string;
  startTime: string;
  timezone: string;
  recurringType?: "none" | "daily" | "weekly" | "monthly" | "yearly";
  recurringDays?: string[];
  numRounds: number;
  venueId: string;
  intermissionAdDelaySeconds?: number;
  lobbyAdEnabled?: boolean;
}): Promise<AdminLiveShowdownSchedule> {
  const admin = getAdminClient();

  const title = String(params.title ?? "").trim();
  const targetDate = String(params.targetDate ?? "").trim();
  const startTime = String(params.startTime ?? "").trim();
  const timezone = String(params.timezone ?? "America/New_York").trim() || "America/New_York";
  const recurringType = normalizeScheduleRecurringType(params.recurringType);
  const recurringDays = normalizeRecurringDays(params.recurringDays);
  const venueId = String(params.venueId ?? "").trim();
  const numRounds = clampRounds(Number(params.numRounds));
  const intermissionAdDelaySeconds = Math.max(
    0,
    Math.min(300, Math.floor(Number(params.intermissionAdDelaySeconds ?? 10)))
  );
  const lobbyAdEnabled = params.lobbyAdEnabled !== false;

  if (!title || !targetDate || !startTime || !venueId) {
    throw new Error("title, targetDate, startTime, timezone, numRounds, and venueId are required.");
  }
  if (recurringType === "weekly" && recurringDays.length === 0) {
    throw new Error("Weekly recurring schedules require at least one recurring day.");
  }

  const startTimeIso = zonedDateTimeToUtcIso(targetDate, startTime, timezone);
  const sampledQuestionSlugs = await buildLiveShowdownQuestionMatrix({
    numRounds,
    venueId,
    occurrenceDate: targetDate,
    scheduleSeed: `admin-create:${venueId}:${startTimeIso}:${title}`,
  });

  const scheduleInsert = await admin
    .from("trivia_schedules")
    .insert({
      title,
      start_time: startTimeIso,
      timezone,
      recurring_type: recurringType,
      recurring_days: recurringDays,
      num_rounds: numRounds,
      venue_id: venueId,
      intermission_ad_delay_seconds: intermissionAdDelaySeconds,
      lobby_ad_enabled: lobbyAdEnabled,
    })
    .select("id, title, start_time, timezone, recurring_type, recurring_days, num_rounds, venue_id, intermission_ad_delay_seconds, lobby_ad_enabled, created_at, updated_at")
    .single();

  let schedule: TriviaScheduleRow | null = null;
  if (scheduleInsert.error && isMissingRecurringColumnError(scheduleInsert.error.message)) {
    const legacyInsert = await admin
      .from("trivia_schedules")
      .insert({
        title,
        start_time: startTimeIso,
        timezone,
        num_rounds: numRounds,
        venue_id: venueId,
        intermission_ad_delay_seconds: intermissionAdDelaySeconds,
        lobby_ad_enabled: lobbyAdEnabled,
      })
      .select("id, title, start_time, timezone, num_rounds, venue_id, intermission_ad_delay_seconds, lobby_ad_enabled, created_at, updated_at")
      .single();
    if (legacyInsert.error || !legacyInsert.data) {
      throw new Error(legacyInsert.error?.message || "Failed to create Live Showdown schedule.");
    }
    schedule = { ...(legacyInsert.data as TriviaScheduleRowLegacy), recurring_type: "none", recurring_days: null };
  } else if (scheduleInsert.error || !scheduleInsert.data) {
    throw new Error(scheduleInsert.error?.message || "Failed to create Live Showdown schedule.");
  } else {
    schedule = scheduleInsert.data as TriviaScheduleRow;
  }
  const sessionRows: Array<{
    schedule_id: string;
    question_id: string;
    round_number: number;
    question_index: number;
  }> = [];

  let cursor = 0;
  for (let round = 1; round <= numRounds; round += 1) {
    for (let questionIndex = 1; questionIndex <= QUESTIONS_PER_ROUND; questionIndex += 1) {
      sessionRows.push({
        schedule_id: schedule.id,
        question_id: sampledQuestionSlugs[cursor]!,
        round_number: round,
        question_index: questionIndex,
      });
      cursor += 1;
    }
  }

  const mappingInsert = await admin.from("trivia_session_questions").insert(sessionRows);
  if (mappingInsert.error) {
    await admin.from("trivia_schedules").delete().eq("id", schedule.id);
    throw new Error(mappingInsert.error.message || "Failed to seed Live Showdown session questions.");
  }

  await broadcastLiveTrivia(venueId, "schedule_updated", { scheduleId: schedule.id });
  return mapScheduleRow(schedule);
}

export async function resetLiveShowdownAnswersForSchedule(scheduleIdRaw: string): Promise<{ deleted: number }> {
  const admin = getAdminClient();
  const scheduleId = String(scheduleIdRaw ?? "").trim();
  if (!scheduleId) {
    throw new Error("scheduleId is required.");
  }

  const { data, error } = await admin
    .from("live_showdown_answers")
    .delete()
    .eq("schedule_id", scheduleId)
    .select("id");

  if (error) {
    throw new Error(error.message || "Failed to reset Live Showdown answers.");
  }

  return { deleted: Array.isArray(data) ? data.length : 0 };
}

const normalizeScheduleRecurringType = (value: unknown): AdminLiveShowdownSchedule["recurringType"] =>
  value === "daily" || value === "weekly" || value === "monthly" || value === "yearly" ? value : "none";

/** What the cascade is told after an edit; shared by the real edit and its preview. */
const editCascadeInputs = (edit: {
  recurringType: AdminLiveShowdownSchedule["recurringType"];
  recurringDays: string[];
  startTimeIso: string;
  timezone: string;
}): { survivingWeekdays: string[]; survivingRecurrence: CascadeRecurrence } => {
  return {
    survivingWeekdays: scheduleRunWeekdays({
      recurringType: edit.recurringType,
      recurringDays: edit.recurringDays,
      startTime: edit.startTimeIso,
      timezone: edit.timezone,
    }),
    survivingRecurrence: rewardCascadeRecurrence(edit),
  };
};

/** A cancel, from the cascade's side: nothing survives. */
const cancelChange = (): PendingScheduleChange => ({ survivingWeekdays: [], survivingRecurrence: null, schedule: null });

/**
 * Every venue an edit touches, with what its cascade is told: the schedule's venue
 * after the edit and, on a move, the venue it left (from there the game is simply
 * gone). The ONE list the A3 preview and the R1 pre-change settle both use.
 */
const venueChangesForEdit = (params: {
  previousVenueId: string | null;
  venueId: string;
  schedule: NonNullable<PendingScheduleChange["schedule"]>;
  cascade: { survivingWeekdays: string[]; survivingRecurrence: CascadeRecurrence };
}): Array<{ venueId: string; change: PendingScheduleChange }> => {
  const here = { venueId: params.venueId, change: { ...params.cascade, schedule: params.schedule } };
  if (!params.previousVenueId || params.previousVenueId === params.venueId) return [here];
  return [
    here,
    {
      venueId: params.previousVenueId,
      change: { survivingWeekdays: [], survivingRecurrence: null, schedule: params.schedule },
    },
  ];
};

/**
 * Phase R1: pay what each touched venue owes BEFORE the schedule, its questions or
 * its answers are touched. Throws ScheduleChangeSettlementError (nothing written yet)
 * when a payout can't be confirmed; returns the prizes rule 4 may then retire.
 */
const settleBeforeScheduleChange = async (
  scheduleId: string,
  venues: ReadonlyArray<{ venueId: string | null; change: PendingScheduleChange }>,
): Promise<ScheduleChangeSettlement> => {
  const settled: ScheduleChangeSettlement = { settledCampaignIds: new Set(), weekCloses: new Map() };
  const nowMs = Date.now();
  for (const { venueId, change } of venues) {
    const result = await settleVenueBeforeScheduleChange({ venueId, scheduleId, change, nowMs });
    for (const id of result.settledCampaignIds) settled.settledCampaignIds.add(id);
    for (const [id, plan] of result.weekCloses) settled.weekCloses.set(id, plan);
  }
  return settled;
};

/** The columns that decide when a schedule's games run; read before an edit (R7). */
const SCHEDULE_TIMING_COLUMNS = "start_time, timezone, recurring_type, recurring_days, num_rounds, venue_id";

type ScheduleTimingRow = Pick<
  TriviaScheduleRow,
  "start_time" | "timezone" | "recurring_type" | "recurring_days" | "num_rounds" | "venue_id"
>;

/**
 * Does an edit move any game: its start, zone, recurrence, days, length (rounds) or venue?
 * A title or ad edit doesn't, so it settles, cascades and previews nothing (R7). A missing
 * stored row counts as moved. Pure.
 */
export const scheduleEditMovesGames = (
  stored: ScheduleTimingRow | null,
  edit: {
    startTimeIso: string;
    timezone: string;
    recurringType: AdminLiveShowdownSchedule["recurringType"];
    recurringDays: string[];
    numRounds: number;
    venueId: string;
  },
): boolean => {
  if (!stored) return true;
  const days = (value: unknown) => [...normalizeRecurringDays(value)].sort().join(",");
  return (
    Date.parse(String(stored.start_time ?? "")) !== Date.parse(edit.startTimeIso) ||
    String(stored.timezone ?? "").trim() !== edit.timezone ||
    normalizeScheduleRecurringType(stored.recurring_type) !== edit.recurringType ||
    days(stored.recurring_days) !== days(edit.recurringDays) ||
    clampRounds(Number(stored.num_rounds)) !== edit.numRounds ||
    String(stored.venue_id ?? "").trim() !== edit.venueId
  );
};

/**
 * What cancelling (`edit: null`) or editing a Live Trivia schedule WOULD do to its
 * venue's prizes (Phase A3 warning). Mirrors deleteAdminLiveShowdownSchedule and
 * updateAdminLiveShowdownSchedule's cascade calls, including a move to another
 * venue, as a dry run: no writes, no payouts. One venue_id read plus the cascade's
 * own reads.
 */
export const previewLiveShowdownScheduleChange = async (params: {
  scheduleId: string;
  edit: {
    targetDate: string;
    startTime: string;
    timezone: string;
    recurringType?: string;
    recurringDays?: string[];
    numRounds: number;
    venueId: string;
  } | null;
}): Promise<ScheduleChangePreview> => {
  const scheduleId = String(params.scheduleId ?? "").trim();
  if (!scheduleId) throw new Error("scheduleId is required.");
  const { data: existing, error } = await getAdminClient()
    .from("trivia_schedules")
    .select(SCHEDULE_TIMING_COLUMNS)
    .eq("id", scheduleId)
    .maybeSingle<ScheduleTimingRow>();
  if (error) throw new Error(error.message || "Failed to fetch existing schedule.");
  const previousVenueId = String(existing?.venue_id ?? "").trim() || null;

  if (!params.edit) {
    return previewScheduleChangeToRewards({ scheduleId, venueId: previousVenueId, ...cancelChange() });
  }

  const timezone = String(params.edit.timezone ?? "").trim() || "America/New_York";
  const recurringType = normalizeScheduleRecurringType(params.edit.recurringType);
  const recurringDays = normalizeRecurringDays(params.edit.recurringDays);
  const venueId = String(params.edit.venueId ?? "").trim();
  const startTimeIso = zonedDateTimeToUtcIso(params.edit.targetDate, params.edit.startTime, timezone);
  const numRounds = clampRounds(Number(params.edit.numRounds));
  if (!scheduleEditMovesGames(existing, { startTimeIso, timezone, recurringType, recurringDays, numRounds, venueId })) {
    return { ending: [], shrinking: [] };
  }
  const schedule = { startTime: startTimeIso, timezone, recurringType, recurringDays, numRounds, venueId };
  const previews: ScheduleChangePreview[] = [];
  for (const target of venueChangesForEdit({
    previousVenueId,
    venueId,
    schedule,
    cascade: editCascadeInputs({ recurringType, recurringDays, startTimeIso, timezone }),
  })) {
    previews.push(await previewScheduleChangeToRewards({ scheduleId, venueId: target.venueId, ...target.change }));
  }
  return mergeScheduleChangePreviews(...previews);
};

export async function updateAdminLiveShowdownSchedule(params: {
  id: string;
  title: string;
  targetDate: string;
  startTime: string;
  timezone: string;
  recurringType?: "none" | "daily" | "weekly" | "monthly" | "yearly";
  recurringDays?: string[];
  numRounds: number;
  venueId: string;
  intermissionAdDelaySeconds?: number;
  lobbyAdEnabled?: boolean;
  // `rewardCascade` reports what this edit did to rewards pinned to the schedule.
  // Returned rather than only logged so the partner can be told — a silently
  // retired reward is one they are still advertising to players.
}): Promise<AdminLiveShowdownSchedule & { rewardCascade: GameSlotCascadeReport }> {
  const admin = getAdminClient();

  const scheduleId = String(params.id ?? "").trim();
  const title = String(params.title ?? "").trim();
  const targetDate = String(params.targetDate ?? "").trim();
  const startTime = String(params.startTime ?? "").trim();
  const timezone = String(params.timezone ?? "America/New_York").trim() || "America/New_York";
  const recurringType = normalizeScheduleRecurringType(params.recurringType);
  const recurringDays = normalizeRecurringDays(params.recurringDays);
  const venueId = String(params.venueId ?? "").trim();
  const numRounds = clampRounds(Number(params.numRounds));
  const intermissionAdDelaySeconds = Math.max(
    0,
    Math.min(300, Math.floor(Number(params.intermissionAdDelaySeconds ?? 10)))
  );
  const lobbyAdEnabled = params.lobbyAdEnabled !== false;

  if (!scheduleId) throw new Error("id is required.");
  if (!title || !targetDate || !startTime || !venueId) {
    throw new Error("title, targetDate, startTime, timezone, numRounds, and venueId are required.");
  }
  if (recurringType === "weekly" && recurringDays.length === 0) {
    throw new Error("Weekly recurring schedules require at least one recurring day.");
  }

  const startTimeIso = zonedDateTimeToUtcIso(targetDate, startTime, timezone);

  // The existing row's timing columns: whether rounds changed, whether the edit moves
  // any game at all (R7), and venue_id so a schedule MOVED to another venue can retire
  // the rewards the old venue pinned to it — from that venue's side the game is gone.
  const { data: existing, error: fetchError } = await admin
    .from("trivia_schedules")
    .select(SCHEDULE_TIMING_COLUMNS)
    .eq("id", scheduleId)
    .maybeSingle<ScheduleTimingRow>();

  if (fetchError) {
    throw new Error(fetchError.message || "Failed to fetch existing schedule.");
  }

  const previousVenueId = String(existing?.venue_id ?? "").trim() || null;
  const oldNumRounds = clampRounds(Number(existing?.num_rounds ?? 1));
  const roundsChanged = oldNumRounds !== numRounds;
  const movesGames = scheduleEditMovesGames(existing, {
    startTimeIso,
    timezone,
    recurringType,
    recurringDays,
    numRounds,
    venueId,
  });
  // One set of inputs for the settle and the cascade after the write (R7).
  const cascadeInputs = editCascadeInputs({ recurringType, recurringDays, startTimeIso, timezone });

  // Built before the settle: a read with no writes, so a failure refuses the edit with
  // nothing paid or written (R7).
  const newQuestionSlugs = roundsChanged
    ? await buildLiveShowdownQuestionMatrix({
        numRounds,
        venueId,
        occurrenceDate: targetDate,
        scheduleSeed: `admin-update:${scheduleId}`,
      })
    : null;

  // Phase R1: pay what's owed while the schedule still reads as it is now. Throws
  // (nothing written) when a payout can't be confirmed. An edit that moves no game
  // (a title or ad change) owes nothing new and skips it.
  const settlement = movesGames
    ? await settleBeforeScheduleChange(
        scheduleId,
        venueChangesForEdit({
          previousVenueId,
          venueId,
          schedule: { startTime: startTimeIso, timezone, recurringType, recurringDays, numRounds, venueId },
          cascade: cascadeInputs,
        }),
      )
    : null;

  // If rounds changed, replace the question matrix
  if (newQuestionSlugs) {
    // Delete existing session questions
    const { error: deleteQuestionsError } = await admin
      .from("trivia_session_questions")
      .delete()
      .eq("schedule_id", scheduleId);

    if (deleteQuestionsError) {
      throw new Error(deleteQuestionsError.message || "Failed to remove old session questions.");
    }

    // Insert new session questions
    const sessionRows: Array<{
      schedule_id: string;
      question_id: string;
      round_number: number;
      question_index: number;
    }> = [];
    let cursor = 0;
    for (let round = 1; round <= numRounds; round += 1) {
      for (let questionIndex = 1; questionIndex <= QUESTIONS_PER_ROUND; questionIndex += 1) {
        sessionRows.push({
          schedule_id: scheduleId,
          question_id: newQuestionSlugs[cursor]!,
          round_number: round,
          question_index: questionIndex,
        });
        cursor += 1;
      }
    }
    const { error: insertQuestionsError } = await admin
      .from("trivia_session_questions")
      .insert(sessionRows);

    if (insertQuestionsError) {
      throw new Error(insertQuestionsError.message || "Failed to seed new session questions.");
    }
  }

  // Update the schedule row. No fallback for a database without the recurrence
  // columns: production has them (checked 2026-11-10), and a missing column now
  // fails like any other update (R7).
  const updateResult = await admin
    .from("trivia_schedules")
    .update({
      title,
      start_time: startTimeIso,
      timezone,
      recurring_type: recurringType,
      recurring_days: recurringDays,
      num_rounds: numRounds,
      venue_id: venueId,
      intermission_ad_delay_seconds: intermissionAdDelaySeconds,
      lobby_ad_enabled: lobbyAdEnabled,
    })
    .eq("id", scheduleId)
    .select("id, title, start_time, timezone, recurring_type, recurring_days, num_rounds, venue_id, intermission_ad_delay_seconds, lobby_ad_enabled, created_at, updated_at")
    .single();

  if (updateResult.error || !updateResult.data) {
    throw new Error(updateResult.error?.message || "Failed to update Live Showdown schedule.");
  }
  await wakeAutopostRules(scheduleId);

  if (!settlement) {
    await broadcastLiveTrivia(venueId, "schedule_updated", { scheduleId });
    return { ...mapScheduleRow(updateResult.data as TriviaScheduleRow), rewardCascade: emptyCascadeReport() };
  }

  // An edit that drops weekdays (Tue+Thu → Tue) retires the games on the days it
  // dropped, exactly like a partial delete. Growing the schedule is not a
  // cascade: a reward pinned to Tuesday does not silently start covering a newly
  // added Thursday game. A change to how the schedule RECURS retires the rewards
  // pinned to it outright — see rule 3 in lib/rewardGameSlotCascade.ts.
  const cascade = await cascadeScheduleChangeToRewards({
    scheduleId,
    venueId,
    ...cascadeInputs,
    ...settlement,
  });
  if (previousVenueId && previousVenueId !== venueId) {
    // The schedule left this venue entirely, so from its rewards' point of view
    // the game is gone: no surviving weekdays, and no recurrence to compare
    // against (null) — the weekday pruning alone retires them.
    const transferCascade = await cascadeScheduleChangeToRewards({
      scheduleId,
      venueId: previousVenueId,
      survivingWeekdays: [],
      survivingRecurrence: null,
      ...settlement,
    });
    cascade.pruned.push(...transferCascade.pruned);
    cascade.deactivated.push(...transferCascade.deactivated);
    cascade.retiredForRecurrenceChange.push(...transferCascade.retiredForRecurrenceChange);
    cascade.retiredNoGamesLeft.push(...transferCascade.retiredNoGamesLeft);
    cascade.errors.push(...transferCascade.errors);
    // The game is gone from there too.
    await broadcastLiveTrivia(previousVenueId, "schedule_updated", { scheduleId });
  }

  await broadcastLiveTrivia(venueId, "schedule_updated", { scheduleId });
  return { ...mapScheduleRow(updateResult.data as TriviaScheduleRow), rewardCascade: cascade };
}

export async function deleteAdminLiveShowdownSchedule(
  scheduleIdRaw: string,
): Promise<{ deleted: boolean; rewardCascade: GameSlotCascadeReport }> {
  const admin = getAdminClient();
  const scheduleId = String(scheduleIdRaw ?? "").trim();
  if (!scheduleId) {
    throw new Error("scheduleId is required.");
  }

  // Fetch venue_id before deleting so we can notify that venue's lobby and pay
  // its prizes first. A failed read stops here: without the venue nothing can be
  // settled, and the delete would take the game's answers with it.
  const { data: existingSchedule, error: fetchError } = await admin
    .from("trivia_schedules")
    .select("venue_id")
    .eq("id", scheduleId)
    .maybeSingle<{ venue_id: string }>();
  if (fetchError) throw new Error(fetchError.message || "Failed to fetch existing schedule.");
  const venueId = existingSchedule?.venue_id ?? null;

  // Phase R1: pay what's owed while the game and its answers still exist. Throws
  // (nothing deleted) when a payout can't be confirmed.
  const settlement = await settleBeforeScheduleChange(scheduleId, [{ venueId, change: cancelChange() }]);

  const { error: deleteSessionQuestionsError } = await admin
    .from("trivia_session_questions")
    .delete()
    .eq("schedule_id", scheduleId);

  if (deleteSessionQuestionsError) {
    throw new Error(deleteSessionQuestionsError.message || "Failed to delete Live Showdown session questions.");
  }

  const { error: deleteAnswersError } = await admin
    .from("live_showdown_answers")
    .delete()
    .eq("schedule_id", scheduleId);

  if (deleteAnswersError) {
    throw new Error(deleteAnswersError.message || "Failed to delete Live Showdown answers.");
  }

  const { data, error: deleteScheduleError } = await admin
    .from("trivia_schedules")
    .delete()
    .eq("id", scheduleId)
    .select("id");

  if (deleteScheduleError) {
    throw new Error(deleteScheduleError.message || "Failed to delete Live Showdown schedule.");
  }
  await wakeAutopostRules(scheduleId);

  // Rewards pinned to this game lose their slot. A reward that covered other
  // games survives with a smaller quota; one that covered only this game is
  // DEACTIVATED, never deleted — see lib/rewardGameSlotCascade.ts rule 2. The
  // schedule is gone, so there is no surviving recurrence to compare against.
  // A week the settle ranked for an early close is paid here, after the delete (R7).
  const cascade = await cascadeScheduleChangeToRewards({
    scheduleId,
    venueId,
    survivingWeekdays: [],
    survivingRecurrence: null,
    ...settlement,
  });

  if (venueId) await broadcastLiveTrivia(venueId, "schedule_updated", { scheduleId });

  return { deleted: Array.isArray(data) && data.length > 0, rewardCascade: cascade };
}

export async function forceAdvanceLiveShowdownToNextQuestion(scheduleIdRaw: string): Promise<{
  updatedStartTime: string;
}> {
  const admin = getAdminClient();
  const scheduleId = String(scheduleIdRaw ?? "").trim();
  if (!scheduleId) {
    throw new Error("scheduleId is required.");
  }

  const { data: scheduleRow, error: scheduleError } = await admin
    .from("trivia_schedules")
    .select("venue_id")
    .eq("id", scheduleId)
    .limit(1)
    .maybeSingle<{ venue_id: string | null }>();

  if (scheduleError) {
    throw new Error(scheduleError.message || "Failed to resolve schedule venue.");
  }

  const venueId = String(scheduleRow?.venue_id ?? "").trim();
  if (!venueId) {
    throw new Error("Selected schedule does not have a venue.");
  }

  const state = await getLiveShowdownState(Date.now(), venueId);
  if (!state.isGameActive) {
    throw new Error("No active Live Showdown game is running.");
  }
  if (state.scheduleId !== scheduleId) {
    throw new Error("The selected schedule is not currently active.");
  }

  const nextSlot = computeNextSlot({
    totalRounds: state.totalRounds,
    currentRound: state.currentRound,
    currentQuestionIndex: state.currentQuestionIndex,
    activePhase: state.activePhase,
  });

  if (!nextSlot) {
    throw new Error("No next question slot is available for this schedule.");
  }

  const elapsedToTargetMs =
    (nextSlot.round - 1) * ROUND_MS + (nextSlot.questionIndex - 1) * QUESTION_BLOCK_MS + 5_000;
  const newStartTimeIso = new Date(Date.now() - elapsedToTargetMs).toISOString();

  const { error } = await admin
    .from("trivia_schedules")
    .update({ start_time: newStartTimeIso })
    .eq("id", scheduleId);

  if (error) {
    throw new Error(error.message || "Failed to force advance Live Showdown phase.");
  }

  // The TV asks only when the screen is due to change: without this it would stay on the old question for up to 10 s.
  await broadcastLiveTrivia(venueId, "schedule_updated", { scheduleId });
  return { updatedStartTime: newStartTimeIso };
}

type AdminClient = ReturnType<typeof getAdminClient>;

// Returns the occurrence_date the admin tooling should read from and write to:
// the next upcoming game (earliest occurrence_date that is today or later), or the
// most recent past occurrence if none are upcoming, or null when a schedule only has
// NULL-occurrence template rows. All admin mutations must target this same occurrence
// so edits land on the rows the live game engine actually serves — the engine reads
// the dated occurrence rows for the running game and only falls back to NULL templates.
function pickAdminOccurrenceDate(occurrenceDates: Array<string | null>): string | null {
  const dates = Array.from(
    new Set(occurrenceDates.filter((d): d is string => typeof d === "string" && d.length > 0))
  ).sort();
  if (dates.length === 0) return null;
  const today = new Date().toISOString().slice(0, 10);
  return dates.find((d) => d >= today) ?? dates[dates.length - 1];
}

// Resolved in the database, one row per read: a busy schedule holds thousands of session rows
// (12,180 for one on 2026-12-11) and an unpaged read sees only the first 1,000, which picked a
// night from August (CR-B.1 F10). Same answer as pickAdminOccurrenceDate over every row.
async function resolveAdminOccurrenceDate(
  admin: AdminClient,
  scheduleId: string
): Promise<string | null> {
  const today = new Date().toISOString().slice(0, 10);
  const readOne = async (upcoming: boolean): Promise<string | null> => {
    const base = admin
      .from("trivia_session_questions")
      .select("occurrence_date")
      .eq("schedule_id", scheduleId);
    const { data, error } = await (upcoming
      ? base.gte("occurrence_date", today).order("occurrence_date", { ascending: true })
      : base.not("occurrence_date", "is", null).order("occurrence_date", { ascending: false })
    ).limit(1);
    if (error) {
      throw new Error(error.message || "Failed to resolve schedule occurrence.");
    }
    return pickAdminOccurrenceDate(
      ((data ?? []) as Array<{ occurrence_date: string | null }>).map((r) => r.occurrence_date)
    );
  };
  return (await readOne(true)) ?? (await readOne(false));
}

export async function getAdminLiveShowdownSessionQuestions(
  scheduleIdRaw: string
): Promise<AdminLiveShowdownScheduleQuestion[]> {
  const admin = getAdminClient();
  const scheduleId = String(scheduleIdRaw ?? "").trim();
  if (!scheduleId) {
    throw new Error("scheduleId is required.");
  }

  // A recurring schedule accumulates ONE full set of rows per occurrence (each game
  // night is seeded independently, plus optional NULL-occurrence template rows from
  // admin edits). Surface exactly the occurrence the operator is about to run, so every
  // round is 15 questions / 1 category; past occurrences are history and stay untouched.
  // The occurrence is resolved first and only its rows are read (≤ 24 rounds × 15), never
  // every row of the schedule, which passes PostgREST's 1,000-row cap (CR-B.1 F10).
  const chosenOccurrence = await resolveAdminOccurrenceDate(admin, scheduleId);
  const sessionQuery = admin
    .from("trivia_session_questions")
    .select("id, schedule_id, question_id, round_number, question_index, occurrence_date")
    .eq("schedule_id", scheduleId);
  const { data: sessionRows, error: sessionError } = await (chosenOccurrence === null
    ? sessionQuery.is("occurrence_date", null)
    : sessionQuery.eq("occurrence_date", chosenOccurrence))
    .order("round_number", { ascending: true })
    .order("question_index", { ascending: true });

  if (sessionError) {
    throw new Error(sessionError.message || "Failed to load session questions.");
  }

  const rows = (sessionRows ?? []) as Array<{
    id: string;
    schedule_id: string;
    question_id: string | null;
    round_number: number;
    question_index: number;
    occurrence_date: string | null;
  }>;

  if (rows.length === 0) return [];

  // Deduplicate question slugs and fetch their details
  const slugs = Array.from(
    new Set(rows.map((r) => String(r.question_id ?? "").trim()).filter(Boolean))
  );

  if (slugs.length === 0) return [];

  const { data: questionData, error: questionError } = await admin
    .from("trivia_questions")
    .select("slug, question, category, options, correct_answer, difficulty")
    .in("slug", slugs);

  if (questionError) {
    throw new Error(questionError.message || "Failed to load question details.");
  }

  const questionBySlug = new Map(
    ((questionData ?? []) as Array<{
      slug: string;
      question: string;
      category: string | null;
      options: unknown;
      correct_answer: number;
      difficulty: string | null;
    }>).map((row) => [
      row.slug,
      {
        question: row.question,
        category: row.category,
        options: Array.isArray(row.options) ? row.options.map((o) => String(o ?? "")) : [],
        correctAnswer: row.correct_answer,
        difficulty: row.difficulty,
      },
    ])
  );

  return rows.map((row) => {
    const slug = String(row.question_id ?? "").trim();
    const details = questionBySlug.get(slug);
    return {
      id: row.id,
      scheduleId: row.schedule_id,
      questionId: slug,
      roundNumber: row.round_number,
      questionIndex: row.question_index,
      question: details?.question ?? "(Question not found)",
      category: details?.category ?? null,
      options: details?.options ?? [],
      correctAnswer: details?.correctAnswer ?? 0,
      difficulty: details?.difficulty ?? null,
    };
  });
}

export async function updateAdminLiveShowdownSessionQuestions(
  scheduleIdRaw: string,
  updates: Array<{
    id: string;
    roundNumber: number;
    questionIndex: number;
    questionId: string;
  }>
): Promise<void> {
  const admin = getAdminClient();
  const scheduleId = String(scheduleIdRaw ?? "").trim();
  if (!scheduleId) {
    throw new Error("scheduleId is required.");
  }
  if (!Array.isArray(updates) || updates.length === 0) {
    throw new Error("At least one question update is required.");
  }

  const { error } = await admin
    .from("trivia_session_questions")
    .upsert(
      updates.map((u) => ({
        id: u.id,
        schedule_id: scheduleId,
        question_id: u.questionId,
        round_number: u.roundNumber,
        question_index: u.questionIndex,
      })),
      { onConflict: "id", ignoreDuplicates: false }
    );

  if (error) {
    throw new Error(error.message || "Failed to update session question ordering.");
  }
}

// ─── Single Question Replacement ────────────────────────────────────────────

/**
 * Replace a single question in a scheduled (non-occurrence) round with a
 * different question from the same category.  Used by the admin manage-view
 * "delete & replace" button so the round always stays full.
 *
 * The replaced question is soft-deleted in `trivia_questions` so it can never
 * appear in future rotation while historical joins and answer records stay intact.
 *
 * 1. Look up all question slugs already present in this schedule + round
 *    so we don't introduce a duplicate.
 * 2. Fetch eligible questions from `trivia_questions` that belong to the
 *    requested category.
 * 3. Exclude the slug being removed and any slug already used in this round.
 * 4. Check answer eligibility via `isLiveShowdownEligibleAnswer`.
 * 5. Pick a random candidate, UPDATE the session-question row's question_id.
 * 6. Mark the old question as deleted in `trivia_questions`.
 * 7. Return the full question details.
 */
export async function replaceSingleSessionQuestion(
  scheduleIdRaw: string,
  roundNumber: number,
  questionIndex: number,
  excludeSlug: string,
  category: string,
): Promise<AdminLiveShowdownScheduleQuestion> {
  const admin = getAdminClient();
  const scheduleId = String(scheduleIdRaw ?? "").trim();
  if (!scheduleId) throw new Error("scheduleId is required.");
  if (!Number.isInteger(roundNumber) || roundNumber < 1) {
    throw new Error("roundNumber must be a positive integer.");
  }
  if (!Number.isInteger(questionIndex) || questionIndex < 1) {
    throw new Error("questionIndex must be a positive integer.");
  }
  const safeExclude = String(excludeSlug ?? "").trim();
  if (!safeExclude) throw new Error("excludeSlug is required.");
  const targetCategory = String(category ?? "").trim();
  if (!targetCategory) throw new Error("category is required.");

  // Operate on the occurrence the live game serves, not on NULL templates it ignores.
  const occurrenceDate = await resolveAdminOccurrenceDate(admin, scheduleId);

  // 1. Slugs already used in this schedule + round (so we don't repeat).
  const usedQuery = admin
    .from("trivia_session_questions")
    .select("question_id")
    .eq("schedule_id", scheduleId)
    .eq("round_number", roundNumber);
  const { data: usedData, error: usedError } = await (occurrenceDate === null
    ? usedQuery.is("occurrence_date", null)
    : usedQuery.eq("occurrence_date", occurrenceDate));
  if (usedError) {
    throw new Error(usedError.message || "Failed to load round question usage.");
  }
  const usedSlugs = new Set(
    ((usedData ?? []) as Array<{ question_id: string | null }>)
      .map((r) => String(r.question_id ?? "").trim())
      .filter(Boolean),
  );
  usedSlugs.add(safeExclude);

  // 2. Fetch eligible questions from the same category.
  const data = await loadActiveLivePoolRows(admin, targetCategory);

  type EligibleRow = AdminPoolQuestionRow & { slug: string };

  const catCandidates = data
    .filter((row) => {
      const slug = String(row.slug ?? "").trim();
      if (!slug) return false;
      if (usedSlugs.has(slug)) return false;
      if (normalizeCategory(row.category) !== targetCategory) return false;
      if (isBlockedLiveShowdownCategory(row.category)) return false;
      return isLiveShowdownEligibleAnswer(getCorrectAnswer(row));
    })
    .map((row) => ({ ...row, slug: String(row.slug ?? "").trim() }) as EligibleRow);

  if (catCandidates.length === 0) {
    throw new Error(
      `No eligible replacement question available in category "${targetCategory}" for this round. ` +
      `All questions in this category may already be in use or ineligible.`
    );
  }

  // 3. Pick a random candidate.
  const picked = catCandidates[Math.floor(Math.random() * catCandidates.length)];

  // Sanity-check the replacement slug before sending to the DB.
  const replacementSlug = String(picked.slug ?? "").trim();
  if (!replacementSlug) {
    throw new Error("Replacement question has an empty slug – cannot update session row.");
  }

  // 4. Update the session-question row in place (preserves id / round / index).
  const replaceUpdate = admin
    .from("trivia_session_questions")
    .update({ question_id: replacementSlug })
    .eq("schedule_id", scheduleId)
    .eq("round_number", roundNumber)
    .eq("question_index", questionIndex);
  const { error: updateError } = await (occurrenceDate === null
    ? replaceUpdate.is("occurrence_date", null)
    : replaceUpdate.eq("occurrence_date", occurrenceDate));

  if (updateError) {
    throw new Error(updateError.message || "Failed to replace session question.");
  }

  // 5. Soft-delete the old question so it cannot be selected again.
  const { error: deleteError } = await admin
    .from("trivia_questions")
    .update({ status: "deleted" })
    .eq("slug", safeExclude);

  if (deleteError) {
    throw new Error(deleteError.message || "Failed to mark the replaced question as deleted.");
  }

  // Also remove from local JSON so re-imports don't resurrect it.
  removeLiveTriviaQuestionFromJson(safeExclude);

  return {
    id: "",
    scheduleId,
    questionId: picked.slug,
    roundNumber,
    questionIndex,
    question: picked.question,
    category: picked.category,
    options: coerceOptions(picked.options),
    correctAnswer: picked.correct_answer,
    difficulty: picked.difficulty,
  };
}

// Swaps a single session slot for a different question from the same category
// WITHOUT soft-deleting the old question. Use this when you want to rotate a
// question out of a schedule while keeping it available for future sessions.
export async function swapSessionQuestion(
  scheduleIdRaw: string,
  roundNumber: number,
  questionIndex: number,
  excludeSlug: string,
  category: string,
): Promise<AdminLiveShowdownScheduleQuestion> {
  const admin = getAdminClient();
  const scheduleId = String(scheduleIdRaw ?? "").trim();
  if (!scheduleId) throw new Error("scheduleId is required.");
  if (!Number.isInteger(roundNumber) || roundNumber < 1) {
    throw new Error("roundNumber must be a positive integer.");
  }
  if (!Number.isInteger(questionIndex) || questionIndex < 1) {
    throw new Error("questionIndex must be a positive integer.");
  }
  const safeExclude = String(excludeSlug ?? "").trim();
  if (!safeExclude) throw new Error("excludeSlug is required.");
  const targetCategory = String(category ?? "").trim();
  if (!targetCategory) throw new Error("category is required.");

  // Operate on the occurrence the live game serves, not on NULL templates it ignores.
  const occurrenceDate = await resolveAdminOccurrenceDate(admin, scheduleId);

  const usedQuery = admin
    .from("trivia_session_questions")
    .select("question_id")
    .eq("schedule_id", scheduleId)
    .eq("round_number", roundNumber);
  const { data: usedData, error: usedError } = await (occurrenceDate === null
    ? usedQuery.is("occurrence_date", null)
    : usedQuery.eq("occurrence_date", occurrenceDate));
  if (usedError) {
    throw new Error(usedError.message || "Failed to load round question usage.");
  }
  const usedSlugs = new Set(
    ((usedData ?? []) as Array<{ question_id: string | null }>)
      .map((r) => String(r.question_id ?? "").trim())
      .filter(Boolean),
  );
  usedSlugs.add(safeExclude);

  const data = await loadActiveLivePoolRows(admin, targetCategory);

  type EligibleRow = AdminPoolQuestionRow & { slug: string };

  const catCandidates = data
    .filter((row) => {
      const slug = String(row.slug ?? "").trim();
      if (!slug) return false;
      if (usedSlugs.has(slug)) return false;
      if (normalizeCategory(row.category) !== targetCategory) return false;
      if (isBlockedLiveShowdownCategory(row.category)) return false;
      return isLiveShowdownEligibleAnswer(getCorrectAnswer(row));
    })
    .map((row) => ({ ...row, slug: String(row.slug ?? "").trim() }) as EligibleRow);

  if (catCandidates.length === 0) {
    throw new Error(
      `No eligible swap question available in category "${targetCategory}" for this round. ` +
      `All questions in this category may already be in use or ineligible.`
    );
  }

  const picked = catCandidates[Math.floor(Math.random() * catCandidates.length)];
  const replacementSlug = String(picked.slug ?? "").trim();
  if (!replacementSlug) {
    throw new Error("Replacement question has an empty slug – cannot update session row.");
  }

  const swapUpdate = admin
    .from("trivia_session_questions")
    .update({ question_id: replacementSlug })
    .eq("schedule_id", scheduleId)
    .eq("round_number", roundNumber)
    .eq("question_index", questionIndex);
  const { error: updateError } = await (occurrenceDate === null
    ? swapUpdate.is("occurrence_date", null)
    : swapUpdate.eq("occurrence_date", occurrenceDate));

  if (updateError) {
    throw new Error(updateError.message || "Failed to swap session question.");
  }

  return {
    id: "",
    scheduleId,
    questionId: picked.slug,
    roundNumber,
    questionIndex,
    question: picked.question,
    category: picked.category,
    options: coerceOptions(picked.options),
    correctAnswer: picked.correct_answer,
    difficulty: picked.difficulty,
  };
}

// ─── Round Category Replacement ──────────────────────────────────────────────

type CategoryCount = {
  category: string;
  count: number;
};

// Current Events holds a few hundred rows at most (12-month life); the cap only bounds the read.
const GATED_CATEGORY_READ_LIMIT = 1000;

export async function getLiveShowdownRoundCategories(): Promise<CategoryCount[]> {
  const admin = getAdminClient();

  // 1. Fetch all active live_showdown questions from the DB.
  // We deliberately do NOT filter by isLiveShowdownEligibleAnswer here so that
  // every category present in the pool appears in the dropdown. The
  // replaceRoundQuestionsWithCategory function will validate eligibility at
  // replacement time and fail with a clear error if too few questions are usable.
  // Only live_showdown pool — replacement functions never draw from anytime_blitz,
  // so showing anytime_blitz-only categories in the dropdown produces a confusing
  // "no eligible replacement" error when selected.
  // Paged (CR-B.1): an unpaged read returned 1,000 of 3,922 rows, so counts were short.
  const data = await loadActiveLivePoolRows(admin, null);

  const byCategory = new Map<string, number>();
  for (const row of data) {
    if (!String(row.slug ?? "").trim()) continue;
    if (isBlockedLiveShowdownCategory(row.category)) continue;
    const cat = normalizeCategory(row.category);
    if (liveCategoryMinimum(cat) > 0) continue; // counted below
    byCategory.set(cat, (byCategory.get(cat) ?? 0) + 1);
  }

  // A gated category (Current Events, D11) is counted the way the round builder counts it: only answers the builder
  // can seed (≤ 2 words or a number), from its own bounded read, because the read above stops at PostgREST's row cap
  // (1,000 of ~3,450 active rows on 2026-11-16) and could miss gated rows (Phase 4c.3, review #8).
  for (const gated of GATED_LIVE_CATEGORIES) {
    const { data: gatedRows, error: gatedError } = await admin
      .from("trivia_questions")
      .select("slug, category, options, correct_answer")
      .eq("question_pool", "live_showdown")
      .eq("status", "active")
      .ilike("category", gated) // case-insensitive, like liveCategoryMinimum; the name has no % or _
      .range(0, GATED_CATEGORY_READ_LIMIT - 1);
    if (gatedError) {
      throw new Error(gatedError.message || "Failed to load categories.");
    }
    const usable = ((gatedRows ?? []) as Pick<LiveShowdownQuestionRow, "slug" | "options" | "correct_answer">[])
      .filter((row) => String(row.slug ?? "").trim() && isLiveTriviaSeedAnswerAllowed(getLiveTriviaCorrectAnswer(row)))
      .length;
    if (usable > 0) byCategory.set(gated, usable);
  }

  // 2. Also read file-based categories (e.g. us-states.v1.json) that may not
  //    exist in the database yet.  Only add a category if it isn't already
  //    present from the DB – the DB count is authoritative for existing ones.
  //    A stale bundle only adds or omits a name here; picking a round reads the
  //    database alone (replaceRoundQuestionsWithCategory), so it can't change data.
  try {
    const filesDir = join(process.cwd(), "data", "live-trivia", "categories");
    const files = readdirSync(filesDir)
      .filter((f) => f.endsWith(".json"))
      .sort();
    for (const file of files) {
      const raw = JSON.parse(readFileSync(join(filesDir, file), "utf-8")) as {
        categoryName?: string;
        questions: Array<{ slug: string }>;
      };
      const categoryName = String(raw.categoryName || "").trim() ||
        file.replace(/\.v\d+\.json$/i, "").replace(/-/g, " ");
      if (!categoryName || isBlockedLiveShowdownCategory(categoryName)) continue;
      // A gated category (Current Events, D11) is listed only from the database count, once it's offered.
      if (liveCategoryMinimum(categoryName) > 0) continue;
      if (!byCategory.has(categoryName)) {
        byCategory.set(categoryName, Array.isArray(raw.questions) ? raw.questions.length : 0);
      }
    }
  } catch {
    // If the files directory can't be read, fall back to DB-only categories
  }

  return Array.from(byCategory.entries())
    .filter(([category, count]) => isLiveCategoryOffered(category, count))
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => a.category.localeCompare(b.category));
}

export async function replaceRoundQuestionsWithCategory(
  scheduleIdRaw: string,
  roundNumber: number,
  category: string
): Promise<AdminLiveShowdownScheduleQuestion[]> {
  const admin = getAdminClient();
  const scheduleId = String(scheduleIdRaw ?? "").trim();
  if (!scheduleId) throw new Error("scheduleId is required.");
  if (!Number.isInteger(roundNumber) || roundNumber < 1) {
    throw new Error("roundNumber must be a positive integer.");
  }
  const targetCategory = String(category ?? "").trim();
  if (!targetCategory) throw new Error("category is required.");

  // Replace the round in the occurrence the live game serves (NULL template only when
  // the schedule has no seeded occurrences). Past occurrences are left untouched.
  const occurrenceDate = await resolveAdminOccurrenceDate(admin, scheduleId);

  // The database is the only source (CR-B.1 F1): the bundled Live JSON can lag a Publish, which
  // no longer triggers a build, so it is never read here, never upserted and never used to
  // mark rows deleted. Live pool only, one category, paged (F9).
  type EligibleRow = AdminPoolQuestionRow & { slug: string };
  const catRows = (await loadActiveLivePoolRows(admin, targetCategory))
    .map((row) => ({ ...row, slug: String(row.slug ?? "").trim() }) as EligibleRow)
    .filter(
      (row) =>
        row.slug.length > 0 &&
        normalizeCategory(row.category) === targetCategory &&
        !isBlockedLiveShowdownCategory(row.category) &&
        isLiveShowdownEligibleAnswer(getCorrectAnswer(row))
    );

  if (catRows.length < QUESTIONS_PER_ROUND) {
    throw new Error(
      `Category "${targetCategory}" only has ${catRows.length} eligible questions; ${QUESTIONS_PER_ROUND} are required to fill a round.`
    );
  }

  // Questions this venue hasn't seen come first; seen ones (oldest first) fill only what's
  // left, as the seeder does (F11). The picks are recorded as seen, like seeded questions.
  const { data: scheduleRow, error: scheduleError } = await admin
    .from("trivia_schedules")
    .select("venue_id")
    .eq("id", scheduleId)
    .maybeSingle<{ venue_id: string | null }>();
  if (scheduleError) {
    throw new Error(scheduleError.message || "Failed to load schedule.");
  }
  const venueId = String(scheduleRow?.venue_id ?? "").trim();
  const seenAtBySlug = venueId ? await loadVenueSeenQuestions(admin, venueId) : new Map<string, string>();
  const unseen = shuffleInPlace(catRows.filter((row) => !seenAtBySlug.has(row.slug)));
  const seenOldestFirst = catRows
    .filter((row) => seenAtBySlug.has(row.slug))
    .sort((a, b) => (seenAtBySlug.get(a.slug) ?? "").localeCompare(seenAtBySlug.get(b.slug) ?? ""));
  const picked = [...unseen, ...seenOldestFirst].slice(0, QUESTIONS_PER_ROUND);

  // Clear the existing round rows for the served occurrence.
  const roundDelete = admin
    .from("trivia_session_questions")
    .delete()
    .eq("schedule_id", scheduleId)
    .eq("round_number", roundNumber);
  const { error: deleteError } = await (occurrenceDate === null
    ? roundDelete.is("occurrence_date", null)
    : roundDelete.eq("occurrence_date", occurrenceDate));

  if (deleteError) {
    throw new Error(deleteError.message || "Failed to delete existing round questions.");
  }

  // Insert new questions into the same occurrence.
  const inserts = picked.map((row, idx) => ({
    schedule_id: scheduleId,
    question_id: row.slug,
    round_number: roundNumber,
    question_index: idx + 1,
    occurrence_date: occurrenceDate,
  }));

  const { error: insertError } = await admin
    .from("trivia_session_questions")
    .insert(inserts);

  if (insertError) {
    throw new Error(insertError.message || "Failed to insert new round questions.");
  }

  if (venueId) {
    const { error: seenError } = await admin
      .from("venue_seen_questions")
      .upsert(
        picked.map((row) => ({ venue_id: venueId, question_id: row.slug })),
        { onConflict: "venue_id,question_id", ignoreDuplicates: true }
      );
    if (seenError) {
      throw new Error(seenError.message || "Failed to record the new round in venue seen questions.");
    }
  }

  // Build and return the inserted questions with full details
  return picked.map((row, idx) => ({
    id: "", // id won't be available since we didn't select after insert
    scheduleId,
    questionId: row.slug,
    roundNumber,
    questionIndex: idx + 1,
    question: row.question,
    category: row.category,
    options: coerceOptions(row.options),
    correctAnswer: row.correct_answer,
    difficulty: row.difficulty,
  }));
}
