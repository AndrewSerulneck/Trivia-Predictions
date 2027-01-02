import "server-only";

import fs from "node:fs";
import path from "node:path";
import { applyChallengeCampaignPoints } from "@/lib/challengeCampaigns";
import {
  closestGuessNumber,
  computeClosestGuessWinners,
  describeClosestGuess,
} from "@/lib/liveShowdownClosestGuess";
import {
  buildBandTargets,
  buildQuestionProfile,
  createEmptyBandCounts,
  getSourceBand,
  getSourcePercentile,
  normalizeDiversityText,
  RECENT_TOPIC_WINDOW,
  scoreCandidate,
  violatesHardSpacing,
  violatesSlugFamilySpacing,
  violatesTemplateSpacing,
  type LiveTriviaQuestionProfile,
  type LiveTriviaSourceBand,
} from "@/lib/liveTriviaSeeding";
import type { LiveClosestGuess } from "@/lib/liveTriviaShared";
import { getLiveTriviaCorrectAnswer, isLiveCategoryOffered, isLiveTriviaSeedAnswerAllowed } from "@/lib/liveTriviaCategoryGate";
import { questionPicture, type QuestionPicture } from "@/lib/questionPictures";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const QUESTIONS_PER_ROUND = 15;
const ANSWERING_MS = 60_000;
const REST_WARNING_MS = 15_000;
const QUESTION_BLOCK_MS = ANSWERING_MS + REST_WARNING_MS; // 75 sec
const QUESTION_WINDOW_MS = QUESTIONS_PER_ROUND * QUESTION_BLOCK_MS; // 18 min 45 sec
const MID_GAME_BREAK_MS = 525_000; // 8 min 45 sec
/** A guess sent in the last second is still being saved when the answer shows. Nobody is paid, or told who was closest, before this. */
const CLOSEST_GUESS_HOLD_MS = 2_000;
const ROUND_MS = QUESTION_WINDOW_MS + MID_GAME_BREAK_MS; // 27 min 30 sec
const BLOCKED_LIVE_SHOWDOWN_CATEGORIES = new Set(["fantasy epics"]);
const RECENT_CATEGORY_COOLDOWN_OCCURRENCES = 3;
const RECENT_CATEGORY_SLOT_LOOKBACK_LIMIT = 360;
const LIVE_TRIVIA_POOL_PAGE_SIZE = 1000;
const FINAL_STANDINGS_PAGE_SIZE = 1000;
const POINTS_WRITE_ATTEMPTS = 8;

export type LiveShowdownPhase = "answering" | "rest_warning" | "mid_game_break";

export type TriviaScheduleRow = {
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
};

type TriviaSessionQuestionRow = {
  id: string;
  schedule_id: string;
  question_id: string;
  round_number: number;
  question_index: number;
};

type TriviaQuestionRow = {
  id: string;
  slug: string | null;
  question: string;
  options: unknown;
  correct_answer: number;
  category: string | null;
  difficulty: string | null;
  question_pool: "anytime_blitz" | "live_showdown";
  image_url: string | null;
};

export type LiveTriviaSeedQuestion = {
  slug: string | null;
  question?: string | null;
  category: string | null;
  subcategory?: string | null;
  options: unknown;
  correct_answer: number;
  question_pool: "anytime_blitz" | "live_showdown";
  source_order?: number | null;
  source_file?: string | null;
};

export type LiveTriviaSeedSlot = {
  slug: string;
  category: string;
  roundNumber: number;
  questionIndex: number;
  wasSeen: boolean;
};

export type LiveShowdownQuestionPublic = {
  id: string;
  /** The question's slug, for Report. Only once the answer is on screen. */
  questionId?: string;
  question: string;
  category: string | null;
  difficulty: string | null;
  roundNumber: number;
  questionIndex: number;
  isClosestGuess: boolean;
} & QuestionPicture;

type LiveShowdownQuestionInternal = LiveShowdownQuestionPublic & {
  questionId: string;
  /** Every accepted answer. Never sent to a phone. */
  options: string[];
  correctAnswer: string | null;
  correctNumericAnswer: number | null;
};

type LiveShowdownViewerResult = {
  userId: string;
  scheduleId: string;
  roundNumber: number;
  questionIndex: number;
  submittedAnswer: string;
  isCorrect: boolean;
  pointsAwarded: number;
  /** Who was closest isn't settled yet. */
  pendingClosestGuess: boolean;
  /** Only on a closest-guess question somebody won. Someone who didn't answer has it too, with an empty `submittedAnswer`. */
  closestGuess?: LiveClosestGuess;
};

type LiveShowdownLeaderboardEntry = {
  rank: number;
  userId: string;
  username: string;
  roundPoints: Record<number, number>; // { 1: 80, 2: 90 }
  totalPoints: number;
  pointsThisRound: number; // delta from the round that just completed
};

type LiveShowdownViewerRoundSummary = {
  roundNumber: number;
  category: string | null;
  correctCount: number;
  totalAnswered: number;
  points: number;
};

type LiveShowdownActiveState = {
  isGameActive: true;
  scheduleId: string;
  scheduleTitle: string;
  scheduleTimezone: string;
  scheduleStartTime: string;
  occurrenceDate: string; // 'YYYY-MM-DD'
  intermissionAdDelaySeconds: number;
  lobbyAdEnabled: boolean;
  venueName: string | null;
  totalRounds: number;
  currentRound: number;
  currentQuestionIndex: number | null;
  activePhase: LiveShowdownPhase;
  secondsRemaining: number;
  /** The same, to the millisecond: the venue display asks again right when the phase ends. */
  phaseEndsInMs: number;
  activeQuestion: LiveShowdownQuestionPublic | null;
  revealedAnswer: string | null;
  viewerResult: LiveShowdownViewerResult | null;
  isFinalResultsWindow: boolean;
  currentRoundCategory: string | null;
  upcomingRoundNumber: number | null;
  upcomingRoundCategory: string | null;
  leaderboard: LiveShowdownLeaderboardEntry[] | null;
  viewerRank: number | null;
  viewerRoundByRound: LiveShowdownViewerRoundSummary[] | null; // only populated post-game (isFinalResultsWindow)
};

type LiveShowdownInactiveState = {
  isGameActive: false;
  activePhase: "mid_game_break";
  secondsRemaining: number;
  totalRounds: 0;
  currentRound: null;
  currentQuestionIndex: null;
  activeQuestion: null;
  revealedAnswer: null;
  viewerResult: null;
  nextSchedule: {
    id: string;
    title: string;
    timezone: string;
    startTime: string;
    occurrenceDate: string; // 'YYYY-MM-DD' of this occurrence (venue display pre-game identity)
    numRounds: number;
    intermissionAdDelaySeconds: number;
    lobbyAdEnabled: boolean;
    firstRoundCategory: string | null;
    recurringType: "none" | "daily" | "weekly" | "monthly" | "yearly";
    recurringDays: string[];
  } | null;
};

type LiveShowdownAnswerRow = {
  id: string;
  user_id: string;
  submitted_answer: string;
  normalized_answer: string;
  is_correct: boolean;
  points_awarded: number;
};

export type LiveShowdownState = LiveShowdownActiveState | LiveShowdownInactiveState;

function clampRounds(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(24, Math.floor(value)));
}

function clampIntermissionDelaySeconds(value: number | null | undefined): number {
  if (!Number.isFinite(Number(value))) return 10;
  return Math.max(0, Math.min(300, Math.floor(Number(value))));
}

function toSafeServerTimestamp(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return Date.now();
  }
  return Math.floor(value);
}

function toSafeVenueId(value: string): string {
  return String(value ?? "").trim();
}

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const WEEKDAY_BY_SHORT: Record<string, (typeof WEEKDAY_KEYS)[number]> = {
  sun: "sun",
  mon: "mon",
  tue: "tue",
  wed: "wed",
  thu: "thu",
  fri: "fri",
  sat: "sat",
};

function normalizeRecurringType(value: string | null | undefined): "none" | "daily" | "weekly" | "monthly" | "yearly" {
  return value === "daily" || value === "weekly" || value === "monthly" || value === "yearly" ? value : "none";
}

function normalizeRecurringDays(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const normalized = value
    .map((entry) => String(entry ?? "").trim().toLowerCase())
    .filter((entry): entry is (typeof WEEKDAY_KEYS)[number] =>
      WEEKDAY_KEYS.includes(entry as (typeof WEEKDAY_KEYS)[number])
    );
  return Array.from(new Set(normalized));
}

function isMissingRecurringColumnsError(message: string | undefined): boolean {
  const normalized = String(message ?? "").toLowerCase();
  const mentionsRecurringColumn =
    normalized.includes("recurring_type") || normalized.includes("recurring_days");
  return mentionsRecurringColumn && (normalized.includes("does not exist") || normalized.includes("schema cache"));
}

let cachedLiveTriviaSourceMetadata: Map<string, { sourceFile: string; sourceOrder: number; subcategory: string | null }> | null = null;

function getTimeZoneParts(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: (typeof WEEKDAY_KEYS)[number];
} {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const weekday = WEEKDAY_BY_SHORT[String(values.weekday ?? "").slice(0, 3).toLowerCase()] ?? "sun";
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
    weekday,
  };
}

function formatZonedDate(ms: number, timeZone: string): string {
  const parts = getTimeZoneParts(new Date(ms), timeZone);
  const yyyy = String(parts.year).padStart(4, "0");
  const mm = String(parts.month).padStart(2, "0");
  const dd = String(parts.day).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// djb2 string hash → unsigned 32-bit. Used to seed the per-venue shuffle so the
// same (venue, date) always produces the same question order (idempotent re-runs)
// while different venues get different orders for the same date. Also reused by
// the admin in-game replacement path for deterministic slot-based picks.
export function djb2(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) | 0;
  }
  return hash >>> 0;
}

// Deterministic Fisher-Yates shuffle driven by a mulberry32 PRNG seeded from djb2.
function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const result = items.slice();
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

// Seeded weighted shuffle (Efraimidis–Spirakis): an item's chance of coming first is
// proportional to its weight. Every item stays in the result; weight ≤ 0 counts as 1.
function seededWeightedShuffle<T>(items: readonly T[], weightOf: (item: T) => number, seed: number): T[] {
  const order = seededShuffle(items, seed);
  let state = (seed ^ 0x85ebca6b) >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return order
    .map((item) => {
      const weight = Math.max(1, weightOf(item));
      const u = Math.max(next(), Number.EPSILON);
      return { item, key: Math.log(u) / weight };
    })
    .sort((a, b) => b.key - a.key)
    .map((entry) => entry.item);
}

function normalizeLiveTriviaCategory(value: string | null | undefined): string {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/(?:^|\s)\S/g, (c) => c.toUpperCase());
  return normalized || "General";
}

function isBlockedLiveTriviaCategory(value: string | null | undefined): boolean {
  return BLOCKED_LIVE_SHOWDOWN_CATEGORIES.has(normalizeLiveTriviaCategory(value).toLowerCase());
}

type NormalizedLiveTriviaSeedQuestion = LiveTriviaSeedQuestion & {
  slug: string;
  category: string;
  question: string;
  sourceOrder: number;
  sourcePercentile: number;
  sourceBand: LiveTriviaSourceBand;
};

function buildSeedKey(parts: readonly string[]): number {
  return djb2(parts.join(":"));
}

function getFiniteSourceOrder(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : null;
}

function getLiveTriviaSourceFile(value: unknown): string {
  return String(value ?? "").trim();
}

function readLiveTriviaSourceMetadata(): Map<string, { sourceFile: string; sourceOrder: number; subcategory: string | null }> {
  if (cachedLiveTriviaSourceMetadata) return cachedLiveTriviaSourceMetadata;

  const metadata = new Map<string, { sourceFile: string; sourceOrder: number; subcategory: string | null }>();
  const directory = path.join(process.cwd(), "data", "live-trivia", "categories");
  try {
    if (!fs.existsSync(directory)) {
      cachedLiveTriviaSourceMetadata = metadata;
      return metadata;
    }

    const files = fs.readdirSync(directory).filter((file) => file.endsWith(".json")).sort((a, b) => a.localeCompare(b));
    for (const file of files) {
      const filePath = path.join(directory, file);
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      const questions = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && Array.isArray((parsed as { questions?: unknown }).questions)
          ? (parsed as { questions: unknown[] }).questions
          : [];

      questions.forEach((item, index) => {
        if (!item || typeof item !== "object") return;
        const slug = String((item as { slug?: unknown }).slug ?? "").trim();
        if (!slug) return;
        const subcategoryRaw = (item as { subcategory?: unknown }).subcategory;
        const subcategory = subcategoryRaw != null ? String(subcategoryRaw).trim() || null : null;
        metadata.set(slug, { sourceFile: file, sourceOrder: index, subcategory });
      });
    }
    cachedLiveTriviaSourceMetadata = metadata;
  } catch (error) {
    console.warn(
      `[live-trivia][source-metadata] Unable to load canonical JSON source metadata: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }

  return cachedLiveTriviaSourceMetadata ?? metadata;
}

function mergeLiveTriviaSourceMetadata(rows: readonly LiveTriviaSeedQuestion[]): LiveTriviaSeedQuestion[] {
  const metadata = readLiveTriviaSourceMetadata();
  if (metadata.size === 0) return rows.slice();

  return rows.map((row) => {
    const slug = String(row.slug ?? "").trim();
    const fallback = metadata.get(slug);
    if (!fallback) return row;

    return {
      ...row,
      source_order: getFiniteSourceOrder(row.source_order) ?? fallback.sourceOrder,
      source_file: getLiveTriviaSourceFile(row.source_file) || fallback.sourceFile,
      subcategory: String(row.subcategory ?? "").trim() || fallback.subcategory,
    };
  });
}

export async function loadActiveLiveTriviaSeedQuestionPool(
  admin: NonNullable<typeof supabaseAdmin>
): Promise<LiveTriviaSeedQuestion[]> {
  const rows: LiveTriviaSeedQuestion[] = [];

  for (let from = 0; ; from += LIVE_TRIVIA_POOL_PAGE_SIZE) {
    const { data, error } = await admin
      .from("trivia_questions")
      .select("slug, question, category, subcategory, options, correct_answer, question_pool, source_order, source_file")
      .eq("status", "active")
      .eq("question_pool", "live_showdown")
      .not("slug", "is", null)
      .order("slug", { ascending: true })
      .range(from, from + LIVE_TRIVIA_POOL_PAGE_SIZE - 1);

    if (error) {
      throw new Error(error.message || "Failed to load active Live Trivia question pool.");
    }

    const batch = (data ?? []) as LiveTriviaSeedQuestion[];
    rows.push(...batch);
    if (batch.length < LIVE_TRIVIA_POOL_PAGE_SIZE) break;
  }

  return mergeLiveTriviaSourceMetadata(rows);
}

type LiveTriviaCandidatePick = {
  row: NormalizedLiveTriviaSeedQuestion;
  wasSeen: boolean;
  profile: LiveTriviaQuestionProfile;
};

function isBelowBandTarget(profile: LiveTriviaQuestionProfile, bandCounts: Record<LiveTriviaSourceBand, number>, targetBandCounts: Record<LiveTriviaSourceBand, number>): boolean {
  return bandCounts[profile.sourceBand] < targetBandCounts[profile.sourceBand];
}

function pickLowestPenaltyCandidate(
  candidates: readonly LiveTriviaCandidatePick[],
  state: {
    recentProfiles: readonly LiveTriviaQuestionProfile[];
    bandCounts: Record<LiveTriviaSourceBand, number>;
    targetBandCounts: Record<LiveTriviaSourceBand, number>;
  }
): LiveTriviaCandidatePick | null {
  let best: LiveTriviaCandidatePick | null = null;
  let bestPenalty = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const penalty = scoreCandidate(candidate.profile, state, candidate.wasSeen);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      best = candidate;
    }
  }

  return best;
}

function countTopicTokenOverlap(left: Set<string>, right: Set<string>, ignoredTokens: ReadonlySet<string> = new Set()): number {
  let overlap = 0;
  for (const token of left) {
    if (ignoredTokens.has(token)) continue;
    if (right.has(token)) overlap += 1;
  }
  return overlap;
}

function getCategoryTokens(...categories: readonly string[]): Set<string> {
  return new Set(
    categories.flatMap((category) => normalizeDiversityText(category).split(" ").filter(Boolean))
  );
}

function hasRecentTopicOverlap(
  profile: LiveTriviaQuestionProfile,
  recentProfiles: readonly LiveTriviaQuestionProfile[]
): boolean {
  return recentProfiles.slice(-RECENT_TOPIC_WINDOW).some((recent) => {
    const ignoredTokens = getCategoryTokens(profile.category, recent.category);
    return recent.cluster === profile.cluster || countTopicTokenOverlap(recent.topicTokens, profile.topicTokens, ignoredTokens) > 0;
  });
}

function pickBalancedRoundQuestions(params: {
  rows: readonly NormalizedLiveTriviaSeedQuestion[];
  seenSlugs: ReadonlySet<string>;
  usedInOccurrence: Set<string>;
  recentProfiles: LiveTriviaQuestionProfile[];
  scheduleSeed: number;
  count: number;
}): LiveTriviaCandidatePick[] {
  const candidates = seededShuffle(params.rows, params.scheduleSeed)
    .map((row) => ({ row, wasSeen: params.seenSlugs.has(row.slug), profile: buildQuestionProfile(row) }))
    .filter((candidate) => !params.usedInOccurrence.has(candidate.row.slug));
  const picked: LiveTriviaCandidatePick[] = [];
  const bandCounts = createEmptyBandCounts();
  const targetBandCounts = buildBandTargets(params.count);

  while (picked.length < params.count && candidates.length > 0) {
    const state = { recentProfiles: params.recentProfiles, bandCounts, targetBandCounts };
    const hardSpacing = candidates.filter((candidate) => !violatesHardSpacing(candidate.profile, params.recentProfiles));
    const hardSpacingWithoutTopicOverlap = hardSpacing.filter(
      (candidate) => !hasRecentTopicOverlap(candidate.profile, params.recentProfiles)
    );
    const templateRelaxed = candidates.filter(
      (candidate) =>
        !violatesSlugFamilySpacing(candidate.profile, params.recentProfiles) &&
        violatesTemplateSpacing(candidate.profile, params.recentProfiles)
    );
    const slugRelaxed = candidates.filter((candidate) => violatesSlugFamilySpacing(candidate.profile, params.recentProfiles));
    // Phase 3 — strict per-category exhaustion: every UNSEEN candidate must be
    // preferred over any SEEN candidate, regardless of how far spacing has to be
    // relaxed. Spacing/topic/band quality only breaks ties *within* the unseen set
    // (and within the seen set). This guarantees a question never repeats at a venue
    // until that category's entire unseen pool is consumed.
    const orderedBySpacing = [
      hardSpacingWithoutTopicOverlap.filter((candidate) => isBelowBandTarget(candidate.profile, bandCounts, targetBandCounts)),
      hardSpacingWithoutTopicOverlap,
      hardSpacing.filter((candidate) => isBelowBandTarget(candidate.profile, bandCounts, targetBandCounts)),
      hardSpacing,
      templateRelaxed,
      slugRelaxed,
      candidates,
    ];
    const unseenOf = (tier: LiveTriviaCandidatePick[]) => tier.filter((candidate) => !candidate.wasSeen);
    const seenOf = (tier: LiveTriviaCandidatePick[]) => tier.filter((candidate) => candidate.wasSeen);
    const tiers = [
      ...orderedBySpacing.map(unseenOf),
      ...orderedBySpacing.map(seenOf),
    ];
    const activeTier = tiers.find((tier) => tier.length > 0) ?? [];
    const selected = pickLowestPenaltyCandidate(activeTier, state);
    if (!selected) break;
    const bestIndex = candidates.indexOf(selected);
    const [candidate] = candidates.splice(bestIndex, 1);
    if (!candidate) break;
    params.usedInOccurrence.add(candidate.row.slug);
    params.recentProfiles.push(candidate.profile);
    bandCounts[candidate.profile.sourceBand] += 1;
    picked.push(candidate);
  }

  return picked;
}

function applySourceMetadata(
  row: Omit<NormalizedLiveTriviaSeedQuestion, "sourceOrder" | "sourcePercentile" | "sourceBand">,
  index: number,
  total: number,
  explicitSourceTotal?: number
): NormalizedLiveTriviaSeedQuestion {
  const explicitSourceOrder = getFiniteSourceOrder(row.source_order);
  const sourceOrder = explicitSourceOrder ?? index;
  const sourceTotal = explicitSourceOrder === null ? total : Math.max(total, explicitSourceTotal ?? total);
  const sourcePercentile = getSourcePercentile(sourceOrder, sourceTotal);
  return {
    ...row,
    sourceOrder,
    sourcePercentile,
    sourceBand: getSourceBand(sourcePercentile),
  };
}

export function buildLiveTriviaOccurrenceSeedSlots(params: {
  questions: readonly LiveTriviaSeedQuestion[];
  seenSlugs: ReadonlySet<string>;
  recentCategories?: ReadonlyArray<string>;
  scheduleId: string;
  occurrenceDate: string;
  venueId: string;
  numRounds: number;
  questionsPerRound?: number;
}): { slots: LiveTriviaSeedSlot[]; usedSeen: boolean; repeatedQuestions: boolean; usedRecentCategory: boolean; usedOverflow: boolean } {
  const safeVenueId = toSafeVenueId(params.venueId);
  const rounds = clampRounds(params.numRounds);
  const questionsPerRound = Math.max(1, Math.min(100, Math.floor(Number(params.questionsPerRound ?? QUESTIONS_PER_ROUND))));
  const totalSlots = rounds * questionsPerRound;
  const byCategory = new Map<string, NormalizedLiveTriviaSeedQuestion[]>();
  // recentCategories is ordered most-recently-used first; normalize in place so
  // the ordering is preserved for the cooldown cap.
  const recentCategoryNormalized = (params.recentCategories ?? [])
    .map((category) => normalizeLiveTriviaCategory(category))
    .filter(Boolean);
  const recentCategorySet = new Set(recentCategoryNormalized);

  for (const row of params.questions) {
    const slug = String(row.slug ?? "").trim();
    if (!slug) continue;
    if (row.question_pool !== "live_showdown") continue;
    if (isBlockedLiveTriviaCategory(row.category)) continue;
    if (!isLiveTriviaSeedAnswerAllowed(getLiveTriviaCorrectAnswer(row))) continue;

    const category = normalizeLiveTriviaCategory(row.category);
    const question = String(row.question ?? "").trim();
    const list = byCategory.get(category) ?? [];
    list.push({ ...row, slug, category, question, sourceOrder: list.length, sourcePercentile: 0, sourceBand: "middle" });
    byCategory.set(category, list);
  }

  for (const [category, list] of byCategory.entries()) {
    const sorted = list.slice().sort((a, b) => {
      const leftOrder = getFiniteSourceOrder(a.source_order);
      const rightOrder = getFiniteSourceOrder(b.source_order);
      if (leftOrder !== null && rightOrder !== null) {
        const fileCompare = getLiveTriviaSourceFile(a.source_file).localeCompare(getLiveTriviaSourceFile(b.source_file));
        if (fileCompare !== 0) return fileCompare;
        if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      }
      if (leftOrder !== null) return -1;
      if (rightOrder !== null) return 1;
      return a.slug.localeCompare(b.slug);
    });
    const explicitSourceOrders = sorted.map((row) => getFiniteSourceOrder(row.source_order)).filter((value): value is number => value !== null);
    const explicitSourceTotal = explicitSourceOrders.length > 0 ? Math.max(...explicitSourceOrders) + 1 : sorted.length;
    byCategory.set(
      category,
      sorted.map((row, index) => applySourceMetadata(row, index, sorted.length, explicitSourceTotal))
    );
  }

  // D11 (Phase 4c): a gated category (Current Events) is offered only once it can fill rounds.
  for (const [category, list] of Array.from(byCategory.entries())) {
    if (!isLiveCategoryOffered(category, list.length)) byCategory.delete(category);
  }

  const categoryInventory = Array.from(byCategory.entries()).map(([category, list]) => {
    const unseenCount = list.filter((row) => !params.seenSlugs.has(row.slug)).length;
    return {
      category,
      totalCount: list.length,
      unseenCount,
      unseenRoundCapacity: Math.floor(unseenCount / questionsPerRound),
    };
  });
  const categoryInventoryByCategory = new Map(categoryInventory.map((entry) => [entry.category, entry]));
  const categoryTier = (entry: { totalCount: number; unseenCount: number; unseenRoundCapacity: number }) => {
    if (entry.unseenCount >= questionsPerRound) return 0;
    if (entry.totalCount >= questionsPerRound && entry.unseenCount > 0) return 1;
    if (entry.totalCount >= questionsPerRound) return 2;
    return 3;
  };
  const baseCategories = categoryInventory
    .filter((entry) => entry.totalCount > 0)
    .sort((a, b) => {
      const tierCompare = categoryTier(a) - categoryTier(b);
      if (tierCompare !== 0) return tierCompare;
      if (a.unseenCount !== b.unseenCount) return b.unseenCount - a.unseenCount;
      return a.category.localeCompare(b.category);
    })
    .map((entry) => entry.category);

  // Keep rounds category-pure while preferring categories that can fill whole
  // rounds with unseen questions. Category diversity is secondary to freshness:
  // if one category has enough unseen inventory for multiple full rounds, it may
  // repeat before another category that would require seen questions.
  const categoriesByFreshnessTier = [
    categoryInventory.filter((entry) => categoryTier(entry) === 0),
    categoryInventory.filter((entry) => categoryTier(entry) === 1),
    categoryInventory.filter((entry) => categoryTier(entry) === 2),
    categoryInventory.filter((entry) => categoryTier(entry) === 3),
  ].map((entries) =>
    entries
      .sort((a, b) => {
        if (a.unseenCount !== b.unseenCount) return b.unseenCount - a.unseenCount;
        return a.category.localeCompare(b.category);
      })
      .map((entry) => entry.category)
  );

  // Build cooledCategories in recency order (most-recently-used first) by walking
  // the recency-ordered input array and keeping only categories present in baseCategories.
  const baseCategorySet = new Set(baseCategories);
  const seenInCooled = new Set<string>();
  const cooledCategories = recentCategoryNormalized.filter((c) => {
    if (!baseCategorySet.has(c) || seenInCooled.has(c)) return false;
    seenInCooled.add(c);
    return true;
  });
  // Cap: never put more categories in cooldown than what leaves at least `rounds`
  // fresh categories. With 8 categories and 5 rounds, at most 3 can be cooled.
  // Without this cap, RECENT_CATEGORY_COOLDOWN_OCCURRENCES × rounds-per-night
  // can exceed the total category count and make freshCategories always empty.
  // The cap keeps the most-recently-used categories cooled and releases the
  // stalest ones back to fresh priority (front of array = most recent = stays cooled).
  const maxCooledCount = Math.max(0, baseCategories.length - rounds);
  const effectiveCooledCategories = cooledCategories.slice(0, maxCooledCount);
  const effectiveCooledCategorySet = new Set(effectiveCooledCategories);
  const releasedCooledCategorySet = new Set(cooledCategories.slice(maxCooledCount));
  const eligibleCategories = baseCategories;

  if (eligibleCategories.length === 0) {
    return { slots: [], usedSeen: false, repeatedQuestions: false, usedRecentCategory: false, usedOverflow: false };
  }

  const unseenWeight = (category: string): number => categoryInventoryByCategory.get(category)?.unseenCount ?? 0;
  const selectedCategories: string[] = [];
  const selectedFreshCapacityByCategory = new Map<string, number>();
  let cycleIndex = 0;
  while (selectedCategories.length < rounds) {
    const freshSeed = buildSeedKey([
      "live-trivia",
      "categories",
      "fresh",
      safeVenueId,
      params.occurrenceDate,
      params.scheduleId,
      String(cycleIndex),
    ]);
    const cooledSeed = buildSeedKey([
      "live-trivia",
      "categories",
      "cooled",
      safeVenueId,
      params.occurrenceDate,
      params.scheduleId,
      String(cycleIndex),
    ]);
    const fullUnseenCategories = categoriesByFreshnessTier[0] ?? [];
    const cycle = (() => {
      const effectiveFreshCategories = fullUnseenCategories.filter(
        (category) =>
          (!recentCategorySet.has(category) || releasedCooledCategorySet.has(category)) &&
          (selectedFreshCapacityByCategory.get(category) ?? 0) <
            (categoryInventoryByCategory.get(category)?.unseenRoundCapacity ?? 0)
      );
      const tierCooledCategories = fullUnseenCategories.filter(
        (category) =>
          effectiveCooledCategorySet.has(category) &&
          (selectedFreshCapacityByCategory.get(category) ?? 0) <
            (categoryInventoryByCategory.get(category)?.unseenRoundCapacity ?? 0)
      );
      // Phase 6 (admin-simplification): a category with more unseen questions comes up
      // more often, so a thin one lasts longer; none is ever dropped.
      return [
        ...seededWeightedShuffle(effectiveFreshCategories, unseenWeight, freshSeed),
        ...seededWeightedShuffle(tierCooledCategories, unseenWeight, cooledSeed),
      ];
    })();
    let addedThisCycle = 0;
    for (const category of cycle) {
      if (selectedCategories.length >= rounds) break;
      selectedCategories.push(category);
      selectedFreshCapacityByCategory.set(category, (selectedFreshCapacityByCategory.get(category) ?? 0) + 1);
      addedThisCycle += 1;
    }
    if (addedThisCycle === 0) break;
    cycleIndex += 1;
  }

  const selectedSet = new Set(selectedCategories);
  cycleIndex = 0;
  while (selectedCategories.length < rounds) {
    const freshSeed = buildSeedKey([
      "live-trivia",
      "categories",
      "fallback-fresh",
      safeVenueId,
      params.occurrenceDate,
      params.scheduleId,
      String(cycleIndex),
    ]);
    const cooledSeed = buildSeedKey([
      "live-trivia",
      "categories",
      "fallback-cooled",
      safeVenueId,
      params.occurrenceDate,
      params.scheduleId,
      String(cycleIndex),
    ]);
    const cycle = categoriesByFreshnessTier.slice(1).flatMap((tierCategories) => {
      const effectiveFreshCategories = tierCategories.filter(
        (category) => !recentCategorySet.has(category) || releasedCooledCategorySet.has(category)
      );
      const tierCooledCategories = tierCategories.filter((category) => effectiveCooledCategorySet.has(category));
      return [
        ...seededWeightedShuffle(effectiveFreshCategories, unseenWeight, freshSeed),
        ...seededWeightedShuffle(tierCooledCategories, unseenWeight, cooledSeed),
      ];
    });
    let addedThisCycle = 0;
    for (const category of cycle) {
      if (selectedCategories.length >= rounds) break;
      // Once every full-unseen round has been allocated, preserve category
      // diversity for fallback rounds where some seen/repeated questions are
      // unavoidable.
      if (selectedSet.has(category) && selectedSet.size < eligibleCategories.length) continue;
      selectedCategories.push(category);
      selectedSet.add(category);
      addedThisCycle += 1;
    }
    if (addedThisCycle === 0) break;
    cycleIndex += 1;
  }

  const slots: LiveTriviaSeedSlot[] = [];
  const usedInOccurrence = new Set<string>();
  const recentProfiles: LiveTriviaQuestionProfile[] = [];
  let usedSeen = false;
  let repeatedQuestions = false;
  let usedRecentCategory = false;
  let usedOverflow = false;

  for (let roundIndex = 0; roundIndex < rounds; roundIndex += 1) {
    const category = selectedCategories[roundIndex] ?? eligibleCategories[0]!;
    if (recentCategorySet.has(category)) usedRecentCategory = true;
    const categoryRows = byCategory.get(category) ?? [];
    const roundQuestionSeed = buildSeedKey([
      "live-trivia",
      "questions",
      safeVenueId,
      params.occurrenceDate,
      params.scheduleId,
      category,
      String(roundIndex + 1),
    ]);

    const picked = pickBalancedRoundQuestions({
      rows: categoryRows,
      seenSlugs: params.seenSlugs,
      usedInOccurrence,
      recentProfiles,
      count: questionsPerRound,
      scheduleSeed: roundQuestionSeed,
    });
    if (picked.some((candidate) => candidate.wasSeen)) usedSeen = true;

    if (picked.length < questionsPerRound) {
      // Last resort: repeat from the primary category (seen questions allowed).
      // Live Trivia rounds are category-pure, so shortages must not be filled by
      // pulling questions from another category.
      const repeatPool = seededShuffle(categoryRows, roundQuestionSeed ^ 0x9e3779b9);
      let repeatIndex = 0;
      while (picked.length < questionsPerRound && repeatPool.length > 0) {
        const repeatRow = repeatPool[repeatIndex % repeatPool.length]!;
        const repeatSlug = repeatRow.slug;
        const profile = buildQuestionProfile(repeatRow);
        const wasSeen = params.seenSlugs.has(repeatSlug);
        picked.push({ row: repeatRow, wasSeen, profile });
        recentProfiles.push(profile);
        if (wasSeen) usedSeen = true;
        repeatedQuestions = true;
        repeatIndex += 1;
      }
    }

    for (let questionIndex = 0; questionIndex < picked.length; questionIndex += 1) {
      const candidate = picked[questionIndex]!;
      slots.push({
        slug: candidate.row.slug,
        category: candidate.profile.category,
        roundNumber: roundIndex + 1,
        questionIndex: questionIndex + 1,
        wasSeen: candidate.wasSeen,
      });
    }

    if (slots.length >= totalSlots) break;
  }

  return { slots: slots.slice(0, totalSlots), usedSeen, repeatedQuestions, usedRecentCategory, usedOverflow };
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = getTimeZoneParts(date, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - date.getTime();
}

function zonedDateTimeToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string
): number {
  const localUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  let guessMs = localUtcMs;
  for (let i = 0; i < 3; i += 1) {
    const offset = getTimeZoneOffsetMs(new Date(guessMs), timeZone);
    guessMs = localUtcMs - offset;
  }
  return guessMs;
}

function isUuidLike(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function coerceOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => String(entry ?? "").trim());
}

function mapQuestionInternal(
  row: TriviaQuestionRow,
  sessionRow: TriviaSessionQuestionRow
): LiveShowdownQuestionInternal {
  const options = coerceOptions(row.options);
  const answerIndex = Number.isInteger(row.correct_answer) ? row.correct_answer : -1;
  const correctAnswer =
    answerIndex >= 0 && answerIndex < options.length
      ? String(options[answerIndex] ?? "").trim() || null
      : null;
  const questionId = String(row.slug ?? row.id);
  const correctNumericAnswer = correctAnswer ? closestGuessNumber(questionId, correctAnswer) : null;

  return {
    id: row.id,
    questionId,
    question: row.question,
    category: row.category ?? null,
    difficulty: row.difficulty ?? null,
    roundNumber: sessionRow.round_number,
    questionIndex: sessionRow.question_index,
    isClosestGuess: correctNumericAnswer !== null,
    ...questionPicture(row.image_url),
    options,
    correctAnswer,
    correctNumericAnswer,
  };
}

/** What a phone is given: only what its screen uses (tests/lib.live-trivia-public-question.test.ts). */
function toPublicQuestion(
  question: LiveShowdownQuestionInternal | null,
  isRevealed: boolean
): LiveShowdownQuestionPublic | null {
  if (!question) return null;
  return {
    id: question.id,
    ...(isRevealed ? { questionId: question.questionId } : {}),
    question: question.question,
    category: question.category,
    difficulty: question.difficulty,
    roundNumber: question.roundNumber,
    questionIndex: question.questionIndex,
    isClosestGuess: question.isClosestGuess,
    imageUrl: question.imageUrl,
    ...(question.imageFit ? { imageCredit: question.imageCredit, imageFit: question.imageFit } : {}),
  };
}

const SCHEDULE_COLUMNS =
  "id, title, start_time, timezone, recurring_type, recurring_days, num_rounds, venue_id, intermission_ad_delay_seconds, lobby_ad_enabled";
const SCHEDULE_COLUMNS_LEGACY =
  "id, title, start_time, timezone, num_rounds, venue_id, intermission_ad_delay_seconds, lobby_ad_enabled";

// Loads schedule rows, transparently falling back to the pre-recurring-columns
// schema. Pass a venueId to scope to a single venue, an array to scope to a few
// venues (the weekly ranked-reward resolver: one read for every ranked reward's
// venue), or omit it to load all venues (used by the per-occurrence seeder cron).
async function loadScheduleRows(venueScope?: string | readonly string[]): Promise<TriviaScheduleRow[]> {
  const admin = supabaseAdmin;
  if (!admin) return [];

  // A blank single venue id keeps its old meaning ("all venues"); an empty ARRAY means none.
  const venueIds =
    typeof venueScope === "string" ? (venueScope ? [venueScope] : null) : venueScope ? [...venueScope] : null;
  if (venueIds !== null && venueIds.length === 0) return [];
  const limit = venueIds ? 200 * venueIds.length : 2000;
  const buildQuery = (columns: string) => {
    let query = admin.from("trivia_schedules").select(columns);
    if (venueIds?.length === 1) query = query.eq("venue_id", venueIds[0]);
    else if (venueIds) query = query.in("venue_id", venueIds);
    return query.order("start_time", { ascending: false }).limit(limit);
  };

  const withRecurring = await buildQuery(SCHEDULE_COLUMNS);

  if (withRecurring.error && isMissingRecurringColumnsError(withRecurring.error.message)) {
    const legacy = await buildQuery(SCHEDULE_COLUMNS_LEGACY);
    if (legacy.error) {
      throw new Error(legacy.error.message || "Failed to load Live Showdown schedules.");
    }
    return ((legacy.data ?? []) as unknown as Array<Omit<TriviaScheduleRow, "recurring_type" | "recurring_days">>).map((row) => ({
      ...row,
      recurring_type: "none",
      recurring_days: null,
    }));
  }

  if (withRecurring.error) {
    throw new Error(withRecurring.error.message || "Failed to load Live Showdown schedules.");
  }

  return (withRecurring.data ?? []) as unknown as TriviaScheduleRow[];
}

/**
 * Every Live Trivia schedule at these venues, in one read. For the weekly
 * ranked-places resolver (lib/liveTriviaRankedRewards.ts), which enumerates each
 * reward's week with enumerateScheduleOccurrences — the same source of truth as
 * the seeder, the live-state resolver and the game-winner sweep. Throws on a read
 * error; an empty venue list returns [] without a query.
 */
export async function loadLiveTriviaSchedulesForVenues(venueIds: readonly string[]): Promise<TriviaScheduleRow[]> {
  const ids = [...new Set(venueIds.map((id) => toSafeVenueId(id)).filter(Boolean))];
  return loadScheduleRows(ids);
}

// A single concrete occurrence of a schedule: when it starts, when it ends, and
// the calendar date (in the schedule's timezone) used to key its seeded questions.
export type ScheduleOccurrence = {
  startMs: number;
  endMs: number;
  occurrenceDate: string; // YYYY-MM-DD in the schedule's timezone
};

// SINGLE SOURCE OF TRUTH for occurrence enumeration. Every code path that needs to
// know when a schedule's games happen — the seeding cron, the live-state resolver,
// and the grader (via the live-state resolver) — derives occurrences from this one
// function, so they can never disagree on a game's start/end window or its
// occurrence date. Returns all candidate occurrences within a window around nowMs,
// sorted ascending by start time, honoring recurring_type / recurring_days in the
// schedule's timezone. One-time / monthly / yearly schedules yield their single
// fixed start. Returns [] when start_time is unparseable.
export function enumerateScheduleOccurrences(row: TriviaScheduleRow, nowMs: number): ScheduleOccurrence[] {
  const baseStartMs = Date.parse(String(row.start_time ?? ""));
  if (!Number.isFinite(baseStartMs)) return [];

  const recurringType = normalizeRecurringType(row.recurring_type);
  const rowTimezone = String(row.timezone ?? "America/New_York").trim() || "America/New_York";
  const rounds = clampRounds(Number(row.num_rounds));
  const dayMs = 24 * 60 * 60 * 1000;

  const toOccurrence = (startMs: number): ScheduleOccurrence => ({
    startMs,
    endMs: startMs + rounds * ROUND_MS,
    occurrenceDate: formatZonedDate(startMs, rowTimezone),
  });

  // none / monthly / yearly are treated as a single fixed start at baseStartMs.
  if (recurringType !== "daily" && recurringType !== "weekly") {
    return [toOccurrence(baseStartMs)];
  }

  const baseStartParts = getTimeZoneParts(new Date(baseStartMs), rowTimezone);
  const recurringDays = normalizeRecurringDays(row.recurring_days);
  const effectiveDays =
    recurringType === "daily"
      ? WEEKDAY_KEYS
      : recurringDays.length > 0
      ? recurringDays
      : [baseStartParts.weekday];

  const occurrences: ScheduleOccurrence[] = [];
  for (let offset = -7; offset <= 14; offset += 1) {
    const dayProbe = getTimeZoneParts(new Date(nowMs + offset * dayMs), rowTimezone);
    if (!effectiveDays.includes(dayProbe.weekday)) continue;
    const occurrenceMs = zonedDateTimeToUtcMs(
      dayProbe.year,
      dayProbe.month,
      dayProbe.day,
      baseStartParts.hour,
      baseStartParts.minute,
      baseStartParts.second,
      rowTimezone
    );
    if (occurrenceMs < baseStartMs) continue;
    occurrences.push(toOccurrence(occurrenceMs));
  }
  occurrences.sort((a, b) => a.startMs - b.startMs);
  return occurrences;
}

/**
 * The games around now or, for a weekly or daily game whose first night is further ahead than
 * enumerateScheduleOccurrences looks, the games around that night. Only for what's next (the state, Remind me and Add to
 * calendar): that window stays as it is, because prizes, results and seeding rely on it.
 */
const currentOrFirstOccurrences = (row: TriviaScheduleRow, nowMs: number): ScheduleOccurrence[] => {
  const occurrences = enumerateScheduleOccurrences(row, nowMs);
  const firstStartMs = Date.parse(String(row.start_time ?? ""));
  return occurrences.length === 0 && firstStartMs > nowMs ? enumerateScheduleOccurrences(row, firstStartMs) : occurrences;
};

async function findRelevantSchedules(nowIso: string, venueIdRaw: string): Promise<{
  active: (TriviaScheduleRow & { occurrenceDate: string }) | null;
  upcoming: (TriviaScheduleRow & { occurrenceDate: string }) | null;
}> {
  const venueId = toSafeVenueId(venueIdRaw);
  if (!venueId) {
    return { active: null, upcoming: null };
  }

  const rows = await loadScheduleRows(venueId);

  const nowMs = Date.parse(nowIso);
  let activeCandidate: { row: TriviaScheduleRow; occurrence: ScheduleOccurrence } | null = null;
  let upcomingCandidate: { row: TriviaScheduleRow; occurrence: ScheduleOccurrence } | null = null;

  for (const row of rows) {
    for (const occurrence of currentOrFirstOccurrences(row, nowMs)) {
      if (nowMs >= occurrence.startMs && nowMs < occurrence.endMs) {
        // Most-recently-started active occurrence wins.
        if (!activeCandidate || occurrence.startMs > activeCandidate.occurrence.startMs) {
          activeCandidate = { row, occurrence };
        }
      } else if (occurrence.startMs > nowMs) {
        // Soonest upcoming occurrence wins.
        if (!upcomingCandidate || occurrence.startMs < upcomingCandidate.occurrence.startMs) {
          upcomingCandidate = { row, occurrence };
        }
      }
    }
  }

  const active = activeCandidate
    ? {
        ...activeCandidate.row,
        start_time: new Date(activeCandidate.occurrence.startMs).toISOString(),
        occurrenceDate: activeCandidate.occurrence.occurrenceDate,
      }
    : null;
  const upcoming = upcomingCandidate
    ? {
        ...upcomingCandidate.row,
        start_time: new Date(upcomingCandidate.occurrence.startMs).toISOString(),
        occurrenceDate: upcomingCandidate.occurrence.occurrenceDate,
      }
    : null;
  return { active, upcoming };
}

async function loadSessionQuestion(
  scheduleId: string,
  roundNumber: number,
  questionIndex: number,
  occurrenceDate: string
): Promise<LiveShowdownQuestionInternal | null> {
  const admin = supabaseAdmin;
  if (!admin) {
    return null;
  }

  const { data: sessionRowData, error: sessionRowError } = await admin
    .from("trivia_session_questions")
    .select("id, schedule_id, question_id, round_number, question_index")
    .eq("schedule_id", scheduleId)
    .eq("occurrence_date", occurrenceDate)
    .eq("round_number", roundNumber)
    .eq("question_index", questionIndex)
    .limit(1)
    .maybeSingle();

  if (sessionRowError) {
    throw new Error(sessionRowError.message || "Failed to load session question mapping.");
  }

  let sessionRow = (sessionRowData as TriviaSessionQuestionRow | null) ?? null;

  // If no occurrence-specific row found, fall back to template rows (occurrence_date IS NULL).
  // These are inserted by admin round-replace/reorder operations, which write without an occurrence_date.
  if (!sessionRow) {
    const { data: templateData, error: templateError } = await admin
      .from("trivia_session_questions")
      .select("id, schedule_id, question_id, round_number, question_index")
      .eq("schedule_id", scheduleId)
      .is("occurrence_date", null)
      .eq("round_number", roundNumber)
      .eq("question_index", questionIndex)
      .limit(1)
      .maybeSingle();

    if (templateError) {
      throw new Error(templateError.message || "Failed to load template session question mapping.");
    }
    sessionRow = (templateData as TriviaSessionQuestionRow | null) ?? null;
  }

  if (!sessionRow) {
    return null;
  }

  const questionId = String(sessionRow.question_id ?? "").trim();
  if (!questionId) {
    return null;
  }

  const bySlug = await admin
    .from("trivia_questions")
    .select("id, slug, question, options, correct_answer, category, difficulty, question_pool, image_url")
    .eq("slug", questionId)
    .limit(1)
    .maybeSingle();

  if (bySlug.error) {
    throw new Error(bySlug.error.message || "Failed to load Live Showdown question by slug.");
  }

  let questionRow = (bySlug.data as TriviaQuestionRow | null) ?? null;

  if (!questionRow && isUuidLike(questionId)) {
    const byId = await admin
      .from("trivia_questions")
      .select("id, slug, question, options, correct_answer, category, difficulty, question_pool, image_url")
      .eq("id", questionId)
      .limit(1)
      .maybeSingle();

    if (byId.error) {
      throw new Error(byId.error.message || "Failed to load Live Showdown question by id.");
    }
    questionRow = (byId.data as TriviaQuestionRow | null) ?? null;
  }

  if (!questionRow) {
    return null;
  }

  return mapQuestionInternal(questionRow, sessionRow);
}

async function loadRoundCategory(
  scheduleId: string,
  roundNumber: number,
  occurrenceDate: string
): Promise<string | null> {
  const firstQuestion = await loadSessionQuestion(scheduleId, roundNumber, 1, occurrenceDate);
  const category = String(firstQuestion?.category ?? "").trim();
  return category || null;
}

export type LivePlayerTotal = { userId: string; row: { points: number; venue_id: string | null } | null };

/** A player's points and venue: what `payLiveTriviaPoints` needs. Read it before saving anything that says they were paid. */
export const loadLivePlayerTotal = async (userId: string): Promise<LivePlayerTotal> => {
  if (!supabaseAdmin) return { userId, row: null };
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("points, venue_id")
    .eq("id", userId)
    .limit(1)
    .maybeSingle<{ points: number; venue_id: string | null }>();

  if (error) {
    throw new Error(error.message || "Failed to load user points.");
  }
  return { userId, row: data };
};

const addLiveTriviaPoints = async ({ userId, row }: LivePlayerTotal, basePoints: number): Promise<number> => {
  if (!supabaseAdmin || basePoints <= 0) {
    return 0;
  }

  let pointsAwarded = basePoints;
  const venueId = String(row?.venue_id ?? "").trim();
  if (venueId) {
    const campaignResult = await applyChallengeCampaignPoints({
      userId,
      venueId,
      gameType: "live-trivia",
      basePoints,
    }).catch(() => null);

    if (campaignResult) {
      pointsAwarded = Math.max(0, Number(campaignResult.finalPoints ?? basePoints));
    }
  }

  // Another server, or another game, may be paying this player now: write only over the total that was read, or read it again.
  let current = row;
  for (let attempt = 0; current && attempt < POINTS_WRITE_ATTEMPTS; attempt += 1) {
    const { data: written, error: updateError } = await supabaseAdmin
      .from("users")
      .update({ points: Math.max(0, Number(current.points ?? 0) + pointsAwarded) })
      .eq("id", userId)
      .eq("points", current.points)
      .select("id");

    if (updateError) {
      throw new Error(updateError.message || "Failed to update user points.");
    }
    if (written && written.length > 0) {
      return pointsAwarded;
    }
    current = (await loadLivePlayerTotal(userId)).row;
  }
  if (current) {
    throw new Error(`Failed to update points for user ${userId}: the total kept changing.`);
  }

  // The account is gone.
  return pointsAwarded;
};

/**
 * Adds the points for one answer, and any prize progress. The one way Live Trivia pays. A payment that fails here may still have
 * arrived, and the prize progress is already counted, so it is never tried again: the log says which answer to look at.
 */
export const payLiveTriviaPoints = async (player: LivePlayerTotal, basePoints: number, answer: string): Promise<number> => {
  try {
    return await addLiveTriviaPoints(player, basePoints);
  } catch (error) {
    console.error(`[live-trivia] points may be missing for answer ${answer}:`, error instanceof Error ? error.message : error);
    throw error;
  }
};

async function loadViewerResult(
  userIdRaw: string,
  scheduleId: string,
  roundNumber: number,
  questionIndex: number,
  occurrenceDate: string
): Promise<LiveShowdownViewerResult | null> {
  const admin = supabaseAdmin;
  if (!admin) return null;

  const userId = String(userIdRaw ?? "").trim();
  if (!userId) return null;

  const { data, error } = await admin
    .from("live_showdown_answers")
    .select("submitted_answer, is_correct, points_awarded")
    .eq("user_id", userId)
    .eq("schedule_id", scheduleId)
    .eq("occurrence_date", occurrenceDate)
    .eq("round_number", roundNumber)
    .eq("question_index", questionIndex)
    .limit(1)
    .maybeSingle<{ submitted_answer: string; is_correct: boolean; points_awarded: number }>();

  if (error) {
    throw new Error(error.message || "Failed to load viewer showdown result.");
  }

  if (!data) return null;

  return {
    userId,
    scheduleId,
    roundNumber,
    questionIndex,
    submittedAnswer: String(data.submitted_answer ?? "").trim(),
    isCorrect: Boolean(data.is_correct),
    pointsAwarded: Math.max(0, Number(data.points_awarded ?? 0)),
    pendingClosestGuess: false,
  };
}

/**
 * Pays whoever was closest, and says how this player did, from the same list of answers: a second read could fall in the middle
 * of another phone's settling. Every phone and the TV run this on every refresh, so any step may be overtaken by another's.
 */
async function settleClosestGuessQuestion(
  viewerUserIdRaw: string,
  scheduleId: string,
  question: LiveShowdownQuestionInternal,
  occurrenceDate: string,
  isHeld: boolean
): Promise<LiveShowdownViewerResult | null> {
  const admin = supabaseAdmin;
  if (!admin) return null;

  const { roundNumber, questionIndex, correctAnswer, correctNumericAnswer } = question;
  if (correctAnswer === null || correctNumericAnswer === null) {
    return null;
  }

  const { data, error } = await admin
    .from("live_showdown_answers")
    .select("id, user_id, submitted_answer, normalized_answer, is_correct, points_awarded")
    .eq("schedule_id", scheduleId)
    .eq("occurrence_date", occurrenceDate)
    .eq("round_number", roundNumber)
    .eq("question_index", questionIndex);

  if (error) {
    throw new Error(error.message || "Failed to load live showdown submissions.");
  }

  const answers = ((data ?? []) as LiveShowdownAnswerRow[]).map((row) => ({
    id: String(row.id),
    user_id: String(row.user_id),
    submitted_answer: String(row.submitted_answer ?? ""),
    normalized_answer: String(row.normalized_answer ?? ""),
    is_correct: Boolean(row.is_correct),
    points_awarded: Math.max(0, Number(row.points_awarded ?? 0)),
  }));

  if (answers.length === 0) {
    return null;
  }

  const viewerUserId = String(viewerUserIdRaw ?? "").trim();
  const own = viewerUserId ? answers.find((row) => row.user_id === viewerUserId) : undefined;

  // Before anything is paid: points can't be taken back when a closer guess is saved a moment later.
  if (isHeld) {
    return own
      ? {
          userId: viewerUserId,
          scheduleId,
          roundNumber,
          questionIndex,
          submittedAnswer: own.submitted_answer.trim(),
          isCorrect: false,
          pointsAwarded: 0,
          pendingClosestGuess: true,
        }
      : null;
  }

  const userIds = Array.from(new Set(answers.map((row) => row.user_id).filter(Boolean)));
  const { data: usersData } = await admin
    .from("users")
    .select("id, username")
    .in("id", userIds)
    .limit(userIds.length);

  const usernameById = new Map(
    ((usersData ?? []) as Array<{ id: string; username: string | null }>).map((row) => [
      String(row.id ?? "").trim(),
      String(row.username ?? "").trim() || null,
    ])
  );

  const winners = computeClosestGuessWinners(
    answers.map((row) => ({
      answerId: row.id,
      userId: row.user_id,
      username: usernameById.get(row.user_id) ?? null,
      submittedAnswer: row.submitted_answer,
      normalizedAnswer: row.normalized_answer,
      isCorrect: row.is_correct,
      pointsAwarded: row.points_awarded,
    })),
    correctNumericAnswer,
    [correctAnswer, ...question.options]
  );

  const winnerIds = new Set(winners.map((winner) => winner.answerId));
  const winnerRows = answers.filter((row) => winnerIds.has(row.id));

  const paidPoints = new Map(answers.filter((row) => row.points_awarded > 0).map((row) => [row.id, row.points_awarded]));
  const unscoredWinnerRows = winnerRows.filter((row) => row.points_awarded <= 0);

  for (const winnerRow of unscoredWinnerRows) {
    // Before the claim: if this fails, nothing says they were paid and the next refresh tries again.
    const player = await loadLivePlayerTotal(winnerRow.user_id);

    const { data: claimedRows, error: claimError } = await admin
      .from("live_showdown_answers")
      .update({ points_awarded: 10, is_correct: true })
      .eq("id", winnerRow.id)
      .eq("points_awarded", 0)
      .select("id")
      .limit(1);

    if (claimError) {
      throw new Error(claimError.message || "Failed to claim winner points for showdown answer.");
    }

    if (!claimedRows || claimedRows.length === 0) {
      continue;
    }

    const finalPointsAwarded = await payLiveTriviaPoints(player, 10, winnerRow.id);
    if (finalPointsAwarded !== 10) {
      const { error: finalPointsError } = await admin
        .from("live_showdown_answers")
        .update({ points_awarded: finalPointsAwarded })
        .eq("id", winnerRow.id);

      if (finalPointsError) {
        throw new Error(finalPointsError.message || "Failed to finalize showdown winner points.");
      }
    }
    paidPoints.set(winnerRow.id, finalPointsAwarded);
  }

  // Only the rows that are wrong, and never a winner's: another phone may be reading them now.
  const setFlags = async (rows: typeof answers, isCorrect: boolean) => {
    if (rows.length === 0) return;
    const { error: flagError } = await admin
      .from("live_showdown_answers")
      .update({ is_correct: isCorrect })
      .in("id", rows.map((row) => row.id));
    if (flagError) {
      throw new Error(flagError.message || "Failed to update showdown correctness flags.");
    }
  };
  await setFlags(answers.filter((row) => row.is_correct && !winnerIds.has(row.id)), false);
  // Claiming the points marked the others.
  await setFlags(winnerRows.filter((row) => row.points_awarded > 0 && !row.is_correct), true);

  if (!viewerUserId) return null;

  const won = own ? winnerIds.has(own.id) : false;
  // Won, but another phone's refresh is paying it: the points aren't known until the next one.
  const isPending = Boolean(own && won && !paidPoints.has(own.id));
  const closestGuess = isPending ? null : describeClosestGuess(winners, correctAnswer, own?.id ?? null);
  if (!own && !closestGuess) return null;
  return {
    userId: viewerUserId,
    scheduleId,
    roundNumber,
    questionIndex,
    submittedAnswer: (own?.submitted_answer ?? "").trim(),
    isCorrect: won && !isPending,
    pointsAwarded: own && !isPending ? paidPoints.get(own.id) ?? 0 : 0,
    pendingClosestGuess: isPending,
    ...(closestGuess ? { closestGuess } : {}),
  };
}

/** The questions of a round where the closest number wins, without the last one. An admin's replacement round has no occurrence date. */
async function loadRoundClosestGuessQuestions(
  scheduleId: string,
  roundNumber: number,
  occurrenceDate: string
): Promise<LiveShowdownQuestionInternal[]> {
  const admin = supabaseAdmin;
  if (!admin) return [];

  const loadSlots = async (isTemplate: boolean): Promise<TriviaSessionQuestionRow[]> => {
    const slots = admin
      .from("trivia_session_questions")
      .select("id, schedule_id, question_id, round_number, question_index")
      .eq("schedule_id", scheduleId)
      .eq("round_number", roundNumber);
    const { data, error } = await (isTemplate ? slots.is("occurrence_date", null) : slots.eq("occurrence_date", occurrenceDate));
    if (error) {
      throw new Error(error.message || "Failed to load the round's questions.");
    }
    return ((data ?? []) as TriviaSessionQuestionRow[]).filter((row) => row.question_index < QUESTIONS_PER_ROUND);
  };
  const slotByIndex = new Map((await loadSlots(false)).map((row) => [row.question_index, row]));
  if (slotByIndex.size < QUESTIONS_PER_ROUND - 1) {
    for (const row of await loadSlots(true)) {
      if (!slotByIndex.has(row.question_index)) slotByIndex.set(row.question_index, row);
    }
  }

  const loadQuestions = async (column: "slug" | "id", values: string[]): Promise<TriviaQuestionRow[]> => {
    if (values.length === 0) return [];
    const { data, error } = await admin
      .from("trivia_questions")
      .select("id, slug, question, options, correct_answer, category, difficulty, question_pool, image_url")
      .in(column, values);
    if (error) {
      throw new Error(error.message || "Failed to load the round's questions.");
    }
    return (data ?? []) as TriviaQuestionRow[];
  };
  const questionIds = [...new Set([...slotByIndex.values()].map((row) => String(row.question_id ?? "").trim()).filter(Boolean))];
  const questionById = new Map((await loadQuestions("slug", questionIds)).map((row) => [String(row.slug), row]));
  for (const row of await loadQuestions("id", questionIds.filter((id) => !questionById.has(id) && isUuidLike(id)))) {
    questionById.set(row.id, row);
  }

  return [...slotByIndex.values()].flatMap((slot) => {
    const row = questionById.get(String(slot.question_id ?? "").trim());
    const question = row ? mapQuestionInternal(row, slot) : null;
    return question?.isClosestGuess ? [question] : [];
  });
}

/**
 * A closest guess is paid by a refresh during its own answer. When every phone was locked and no TV was on, there wasn't one, so
 * the break looks at the round again. (The break settles the last question on every refresh.)
 */
async function settleMissedClosestGuesses(scheduleId: string, roundNumber: number, occurrenceDate: string): Promise<void> {
  const admin = supabaseAdmin;
  if (!admin) return;

  const questions = await loadRoundClosestGuessQuestions(scheduleId, roundNumber, occurrenceDate);
  if (questions.length === 0) return;

  const answers: Array<LiveShowdownAnswerRow & { question_index: number }> = [];
  for (let from = 0; ; from += FINAL_STANDINGS_PAGE_SIZE) {
    const { data, error } = await admin
      .from("live_showdown_answers")
      .select("id, user_id, submitted_answer, normalized_answer, is_correct, points_awarded, question_index")
      .eq("schedule_id", scheduleId)
      .eq("occurrence_date", occurrenceDate)
      .eq("round_number", roundNumber)
      .in("question_index", questions.map((question) => question.questionIndex))
      .order("id")
      .range(from, from + FINAL_STANDINGS_PAGE_SIZE - 1);
    if (error) {
      throw new Error(error.message || "Failed to load the round's guesses.");
    }
    const batch = (data ?? []) as typeof answers;
    answers.push(...batch);
    if (batch.length < FINAL_STANDINGS_PAGE_SIZE) break;
  }

  // One after another: one player can be owed several.
  for (const question of questions) {
    if (question.correctAnswer === null || question.correctNumericAnswer === null) continue;
    const guesses = answers.filter((row) => row.question_index === question.questionIndex);
    const winnerIds = new Set(
      computeClosestGuessWinners(
        guesses.map((row) => ({
          answerId: row.id,
          userId: row.user_id,
          username: null,
          submittedAnswer: row.submitted_answer,
          normalizedAnswer: row.normalized_answer,
          isCorrect: row.is_correct,
          pointsAwarded: row.points_awarded,
        })),
        question.correctNumericAnswer,
        [question.correctAnswer, ...question.options]
      ).map((winner) => winner.answerId)
    );
    // Somebody who isn't the closest has points: it was settled before a closer guess was saved. Paying that one too pays two.
    const wasSettled = guesses.some((row) => row.points_awarded > 0 && !winnerIds.has(row.id));
    const isOwed = guesses.some((row) => row.points_awarded <= 0 && winnerIds.has(row.id));
    if (wasSettled || !isOwed) continue;
    await settleClosestGuessQuestion("", scheduleId, question, occurrenceDate, false);
  }
}

/** Every phone refreshes each second of the break. One look per round on each server, and the refreshes that overlap wait for it. */
const missedClosestGuessLooks = new Map<string, Promise<void>>();

const settleMissedClosestGuessesOnce = (
  scheduleId: string,
  roundNumber: number,
  occurrenceDate: string,
  startMs: number
): Promise<void> => {
  const key = `${scheduleId}:${occurrenceDate}:${startMs}:${roundNumber}`;
  const running = missedClosestGuessLooks.get(key);
  if (running) return running;
  const look = settleMissedClosestGuesses(scheduleId, roundNumber, occurrenceDate).catch((error) => {
    // The break still shows, and the next refresh tries again.
    missedClosestGuessLooks.delete(key);
    console.error(
      "[getLiveShowdownState] missed closest guesses failed for",
      key,
      ":",
      error instanceof Error ? error.message : error
    );
  });
  missedClosestGuessLooks.set(key, look);
  return look;
};

export type LiveOccurrenceSeedTarget = {
  scheduleId: string;
  occurrenceDate: string; // YYYY-MM-DD in the schedule's timezone
  venueId: string;
  numRounds: number;
  startMs: number;
  endMs: number;
};

// Only seed occurrences that are happening now or starting within this horizon,
// so the daily cron seeds "today's" game without consuming the unseen-question
// pool for games far in the future.
const SEED_LOOKAHEAD_MS = 24 * 60 * 60 * 1000;

// Identifies every venue schedule whose occurrence is active now or starts within
// the next SEED_LOOKAHEAD_MS, returning the occurrence date in the schedule's
// timezone. Used by the per-occurrence seeder cron.
export async function findOccurrencesToSeed(
  nowMs: number,
  lookaheadMs = SEED_LOOKAHEAD_MS
): Promise<LiveOccurrenceSeedTarget[]> {
  const rows = await loadScheduleRows();
  const targets: LiveOccurrenceSeedTarget[] = [];

  for (const row of rows) {
    const venueId = toSafeVenueId(String(row.venue_id ?? ""));
    if (!venueId) continue;

    const rounds = clampRounds(Number(row.num_rounds));

    // Seed every occurrence that's active now or starting within the lookahead
    // window — not just the first match. A currently-active occurrence (e.g. a
    // prior night's session still inside its round window) must not block
    // seeding of the next upcoming occurrence; seedOccurrenceQuestions is
    // idempotent per (scheduleId, occurrenceDate), so seeding both is safe.
    const seenOccurrenceDates = new Set<string>();
    for (const occurrence of enumerateScheduleOccurrences(row, nowMs)) {
      const isActive = nowMs >= occurrence.startMs && nowMs < occurrence.endMs;
      const isUpcoming = occurrence.startMs > nowMs && occurrence.startMs - nowMs <= lookaheadMs;
      if (!isActive && !isUpcoming) continue;
      if (seenOccurrenceDates.has(occurrence.occurrenceDate)) continue;
      seenOccurrenceDates.add(occurrence.occurrenceDate);
      targets.push({
        scheduleId: row.id,
        occurrenceDate: occurrence.occurrenceDate,
        venueId,
        numRounds: rounds,
        startMs: occurrence.startMs,
        endMs: occurrence.endMs,
      });
    }
  }

  return targets;
}

/**
 * Every occurrence that has NOT started yet and starts within `aheadMs` — for the "Live Trivia starts
 * soon" push (lib/push/gameReminders.ts). Same source of truth as the seeder and the winner resolver
 * (enumerateScheduleOccurrences), plus the schedule's timezone so the push can say the local start time.
 */
export async function findStartingOccurrences(
  nowMs: number,
  aheadMs: number
): Promise<Array<LiveOccurrenceSeedTarget & { timezone: string }>> {
  const rows = await loadScheduleRows();
  const targets: Array<LiveOccurrenceSeedTarget & { timezone: string }> = [];

  for (const row of rows) {
    const venueId = toSafeVenueId(String(row.venue_id ?? ""));
    if (!venueId) continue;

    const rounds = clampRounds(Number(row.num_rounds));
    const timezone = String(row.timezone ?? "America/New_York").trim() || "America/New_York";
    const seenOccurrenceDates = new Set<string>();
    for (const occurrence of enumerateScheduleOccurrences(row, nowMs)) {
      if (occurrence.startMs <= nowMs || occurrence.startMs - nowMs > aheadMs) continue;
      if (seenOccurrenceDates.has(occurrence.occurrenceDate)) continue;
      seenOccurrenceDates.add(occurrence.occurrenceDate);
      targets.push({
        scheduleId: row.id,
        occurrenceDate: occurrence.occurrenceDate,
        venueId,
        numRounds: rounds,
        startMs: occurrence.startMs,
        endMs: occurrence.endMs,
        timezone,
      });
    }
  }

  return targets;
}

/**
 * "Remind me" (away-mode plan, Phase C3): the game a player tapped, if it is really on. Finds the venue's
 * schedule `scheduleId` and its occurrence starting at `startMs` (±1 minute, the start Venue Home showed),
 * still in the future. Null when the schedule is gone, belongs to another venue, or has no such game.
 * One schedule read (the venue's rows), the same games Venue Home's state shows.
 */
export const findUpcomingScheduleOccurrence = async (
  venueId: string,
  scheduleId: string,
  startMs: number,
  nowMs: number
): Promise<(ScheduleOccurrence & { scheduleId: string; venueId: string; timezone: string }) | null> => {
  const safeVenueId = toSafeVenueId(venueId);
  if (!safeVenueId || !scheduleId || !Number.isFinite(startMs) || startMs <= nowMs) return null;
  const rows = await loadScheduleRows(safeVenueId);
  const row = rows.find((candidate) => candidate.id === scheduleId);
  if (!row || toSafeVenueId(String(row.venue_id ?? "")) !== safeVenueId) return null;
  const occurrence = currentOrFirstOccurrences(row, nowMs).find(
    (candidate) => candidate.startMs > nowMs && Math.abs(candidate.startMs - startMs) < 60_000
  );
  if (!occurrence) return null;
  const timezone = String(row.timezone ?? "America/New_York").trim() || "America/New_York";
  return { ...occurrence, scheduleId: row.id, venueId: safeVenueId, timezone };
};

// How far back the winner-resolver sweep looks for games that have finished but
// not yet been resolved. Generous relative to the cron's cadence so a few missed
// runs (deploy, outage) still get picked up — resolution is idempotent, so
// re-examining an already-resolved occurrence costs a no-op.
const ENDED_OCCURRENCE_LOOKBACK_MS = 6 * 60 * 60 * 1000;

/**
 * Identifies every occurrence that has FINISHED within the lookback window —
 * the mirror of findOccurrencesToSeed, for the game-winner reward resolver
 * (lib/liveTriviaWinnerRewards.ts). Derives occurrences from
 * enumerateScheduleOccurrences so it can never disagree with the seeder or the
 * live-state resolver about when a game ran or which occurrence_date keys it.
 *
 * `venueIds` scopes the read to those venues (a partner's schedule change pays
 * its own venue before the change: lib/rewardGameSlotCascade.ts
 * settleVenueBeforeScheduleChange). Omitted, every venue is read (the cron).
 */
export async function findEndedOccurrences(
  nowMs: number,
  lookbackMs = ENDED_OCCURRENCE_LOOKBACK_MS,
  venueIds?: readonly string[]
): Promise<LiveOccurrenceSeedTarget[]> {
  const rows = venueIds ? await loadLiveTriviaSchedulesForVenues(venueIds) : await loadScheduleRows();
  return endedOccurrencesFromRows(rows, nowMs, lookbackMs);
}

/**
 * findEndedOccurrences over rows the caller already read (Phase R7: a schedule change's
 * settle reads its venue's schedules once and hands them to the sweep). Pure.
 */
export const endedOccurrencesFromRows = (
  rows: readonly TriviaScheduleRow[],
  nowMs: number,
  lookbackMs = ENDED_OCCURRENCE_LOOKBACK_MS
): LiveOccurrenceSeedTarget[] => {
  const targets: LiveOccurrenceSeedTarget[] = [];

  for (const row of rows) {
    const venueId = toSafeVenueId(String(row.venue_id ?? ""));
    if (!venueId) continue;

    const rounds = clampRounds(Number(row.num_rounds));
    const seenOccurrenceDates = new Set<string>();

    for (const occurrence of enumerateScheduleOccurrences(row, nowMs)) {
      // Ended, and recently enough that we still care.
      if (occurrence.endMs > nowMs) continue;
      if (nowMs - occurrence.endMs > lookbackMs) continue;
      if (seenOccurrenceDates.has(occurrence.occurrenceDate)) continue;
      seenOccurrenceDates.add(occurrence.occurrenceDate);
      targets.push({
        scheduleId: row.id,
        occurrenceDate: occurrence.occurrenceDate,
        venueId,
        numRounds: rounds,
        startMs: occurrence.startMs,
        endMs: occurrence.endMs,
      });
    }
  }

  return targets;
};

/** Every answer of one game. The database sends 1,000 rows at most, without an error, so they are read in pages. */
const loadGameAnswers = async (
  admin: NonNullable<typeof supabaseAdmin>,
  scheduleId: string,
  occurrenceDate: string
): Promise<LeaderboardAnswer[]> => {
  const answers: LeaderboardAnswer[] = [];
  for (let from = 0; ; from += FINAL_STANDINGS_PAGE_SIZE) {
    const { data, error } = await admin
      .from("live_showdown_answers")
      .select("user_id, round_number, points_awarded, is_correct")
      .eq("schedule_id", scheduleId)
      .eq("occurrence_date", occurrenceDate)
      // Pages of a list in no order can repeat one row and miss another.
      .order("id")
      .range(from, from + FINAL_STANDINGS_PAGE_SIZE - 1);
    if (error) {
      throw new Error(error.message || "Failed to load the game's answers.");
    }

    const batch = (data ?? []) as Array<{ user_id: string; round_number: number; points_awarded: number; is_correct: boolean }>;
    for (const row of batch) {
      const userId = String(row.user_id ?? "").trim();
      if (!userId) continue;
      answers.push({
        userId,
        roundNumber: Math.floor(Number(row.round_number)),
        points: Math.max(0, Number(row.points_awarded ?? 0)),
        isCorrect: Boolean(row.is_correct),
      });
    }
    if (batch.length < FINAL_STANDINGS_PAGE_SIZE) return answers;
  }
};

/**
 * Final standings for a finished occurrence: every player who scored, ordered by
 * total points descending. Unlike loadGameLeaderboard this is not viewer-scoped,
 * not truncated to a display limit, and is safe to call after the game window
 * closes — the winner resolver needs the complete field to detect ties for first.
 */
export async function loadOccurrenceFinalStandings(
  scheduleId: string,
  occurrenceDate: string
): Promise<Array<{ userId: string; totalPoints: number }>> {
  const admin = supabaseAdmin;
  if (!admin) return [];

  const totals = new Map<string, number>();
  for (const { userId, points } of await loadGameAnswers(admin, scheduleId, occurrenceDate)) {
    totals.set(userId, (totals.get(userId) ?? 0) + points);
  }

  return Array.from(totals.entries())
    .map(([userId, totalPoints]) => ({ userId, totalPoints }))
    .sort((a, b) => b.totalPoints - a.totalPoints);
}

async function loadRecentVenueLiveTriviaCategories(
  venueId: string,
  occurrenceDate: string
): Promise<string[]> {
  const admin = supabaseAdmin;
  const safeVenueId = toSafeVenueId(venueId);
  if (!admin || !safeVenueId) return [];

  try {
    const venueSchedules = await loadScheduleRows(safeVenueId);
    const scheduleIds = venueSchedules.map((row) => String(row.id ?? "").trim()).filter(Boolean);
    if (scheduleIds.length === 0) return [];

    const { data: slotData, error: slotError } = await admin
      .from("trivia_session_questions")
      .select("occurrence_date, question_id")
      .in("schedule_id", scheduleIds)
      .lt("occurrence_date", occurrenceDate)
      .order("occurrence_date", { ascending: false })
      .limit(RECENT_CATEGORY_SLOT_LOOKBACK_LIMIT);
    if (slotError) {
      console.warn(
        `[seedOccurrenceQuestions] skipped recent category cooldown for venue ${safeVenueId}: ` +
          `${slotError.message ?? "failed to load recent occurrence slots"}.`
      );
      return [];
    }

    const recentRows = ((slotData ?? []) as Array<{ occurrence_date: string | null; question_id: string | null }>)
      .map((row) => ({
        occurrenceDate: String(row.occurrence_date ?? "").trim(),
        questionId: String(row.question_id ?? "").trim(),
      }))
      .filter((row) => row.occurrenceDate && row.questionId);

    const recentDates: string[] = [];
    const recentDateSet = new Set<string>();
    for (const row of recentRows) {
      if (recentDateSet.has(row.occurrenceDate)) continue;
      recentDateSet.add(row.occurrenceDate);
      recentDates.push(row.occurrenceDate);
      if (recentDates.length >= RECENT_CATEGORY_COOLDOWN_OCCURRENCES) break;
    }

    if (recentDates.length === 0) return [];
    const recentQuestionIds = Array.from(
      new Set(
        recentRows
          .filter((row) => recentDateSet.has(row.occurrenceDate))
          .map((row) => row.questionId)
      )
    );
    if (recentQuestionIds.length === 0) return [];

    // Track the most recent occurrence date each question ID appeared in.
    // recentRows is ordered DESC by occurrence_date so first seen = most recent.
    const mostRecentDateByQuestionId = new Map<string, string>();
    for (const row of recentRows) {
      if (!mostRecentDateByQuestionId.has(row.questionId)) {
        mostRecentDateByQuestionId.set(row.questionId, row.occurrenceDate);
      }
    }

    const { data: questionData, error: questionError } = await admin
      .from("trivia_questions")
      .select("slug, category")
      .in("slug", recentQuestionIds)
      .eq("question_pool", "live_showdown")
      .limit(RECENT_CATEGORY_SLOT_LOOKBACK_LIMIT);
    if (questionError) {
      console.warn(
        `[seedOccurrenceQuestions] skipped recent category cooldown for venue ${safeVenueId}: ` +
          `${questionError.message ?? "failed to load recent categories"}.`
      );
      return [];
    }

    // For each category, find the most recent occurrence date any of its questions appeared in.
    const mostRecentDateByCategory = new Map<string, string>();
    for (const row of (questionData ?? []) as Array<{ slug: string | null; category: string | null }>) {
      const category = normalizeLiveTriviaCategory(row.category);
      if (!category) continue;
      const questionId = String(row.slug ?? "").trim();
      const occDate = mostRecentDateByQuestionId.get(questionId) ?? "";
      const existing = mostRecentDateByCategory.get(category) ?? "";
      if (!existing || occDate > existing) {
        mostRecentDateByCategory.set(category, occDate);
      }
    }

    // Return categories sorted most-recently-used first so the cooldown cap in
    // buildLiveTriviaOccurrenceSeedSlots releases the stalest categories first.
    return Array.from(mostRecentDateByCategory.keys()).sort((a, b) => {
      const dateA = mostRecentDateByCategory.get(a) ?? "";
      const dateB = mostRecentDateByCategory.get(b) ?? "";
      return dateB.localeCompare(dateA);
    });
  } catch (error) {
    console.warn(
      `[seedOccurrenceQuestions] skipped recent category cooldown for venue ${safeVenueId}: ` +
        `${error instanceof Error ? error.message : "unknown error"}.`
    );
    return [];
  }
}

const VENUE_SEEN_PAGE_SIZE = 1000;

// Every question a venue has been served, with when it first saw it. Paged: PostgREST
// returns at most 1,000 rows per read, and an unpaged read silently dropped the rest,
// so busy venues were served questions they had already seen (Phase 6, 2026-12-11).
export async function loadVenueSeenQuestions(
  admin: NonNullable<typeof supabaseAdmin>,
  venueId: string
): Promise<Map<string, string>> {
  const seenAtBySlug = new Map<string, string>();
  for (let from = 0; ; from += VENUE_SEEN_PAGE_SIZE) {
    const { data, error } = await admin
      .from("venue_seen_questions")
      .select("question_id, seen_at")
      .eq("venue_id", venueId)
      .order("question_id")
      .range(from, from + VENUE_SEEN_PAGE_SIZE - 1);
    if (error) {
      throw new Error(error.message || "Failed to load venue seen questions.");
    }
    const rows = (data ?? []) as Array<{ question_id: string | null; seen_at?: string | null }>;
    for (const r of rows) {
      const slug = String(r.question_id ?? "").trim();
      if (slug) seenAtBySlug.set(slug, String(r.seen_at ?? ""));
    }
    if (rows.length < VENUE_SEEN_PAGE_SIZE) break;
  }
  return seenAtBySlug;
}

// A reset that frees a question this venue first saw less than this long ago is a
// repeat inside the two-year target (D11); it is counted on the reset row.
const REPEAT_GUARD_DAYS = 730;

// How many full rounds' worth of recently-seen questions to carry forward (hold
// back) when a category's epoch resets, so a question never reappears back-to-back
// across the reset seam.
const CATEGORY_RESET_CARRY_FORWARD_ROUNDS = 2;

// Phase 3 — per-category epoch reset. For each category whose entire active pool
// has been seen at this venue, free the oldest-seen questions (making them eligible
// again) while keeping the most-recent `carryForward` as still-seen. Returns the set
// of freed slugs so the caller can drop them from the in-memory seen set. Best-effort:
// a failure to reset one category never blocks seeding.
async function resetExhaustedVenueCategories(
  admin: NonNullable<typeof supabaseAdmin>,
  venueId: string,
  pool: readonly LiveTriviaSeedQuestion[],
  seenAtBySlug: ReadonlyMap<string, string>
): Promise<Set<string>> {
  const slugsByCategory = new Map<string, string[]>();
  for (const row of pool) {
    const slug = String(row.slug ?? "").trim();
    if (!slug) continue;
    if (row.question_pool !== "live_showdown") continue;
    if (isBlockedLiveTriviaCategory(row.category)) continue;
    if (!isLiveTriviaSeedAnswerAllowed(getLiveTriviaCorrectAnswer(row))) continue;
    const category = normalizeLiveTriviaCategory(row.category);
    const list = slugsByCategory.get(category) ?? [];
    list.push(slug);
    slugsByCategory.set(category, list);
  }

  const freed = new Set<string>();
  const repeatGuardFromMs = Date.now() - REPEAT_GUARD_DAYS * 86_400_000;
  for (const [category, slugs] of slugsByCategory) {
    const seenInCategory = slugs.filter((slug) => seenAtBySlug.has(slug));
    // Only reset once a category is fully exhausted. A 1-question category can't be
    // meaningfully rotated, so leave it alone (its repeats are unavoidable).
    if (seenInCategory.length < slugs.length || slugs.length < 2) continue;

    const carryForward = Math.min(
      QUESTIONS_PER_ROUND * CATEGORY_RESET_CARRY_FORWARD_ROUNDS,
      Math.floor(slugs.length / 2)
    );
    // Free the oldest-seen questions; keep the most-recent `carryForward` as seen.
    const oldestFirst = seenInCategory
      .slice()
      .sort((a, b) => (seenAtBySlug.get(a) ?? "").localeCompare(seenAtBySlug.get(b) ?? ""));
    const toFree = oldestFirst.slice(0, Math.max(0, seenInCategory.length - carryForward));
    if (toFree.length === 0) continue;
    const freedWithin730d = toFree.filter((slug) => {
      const seenMs = Date.parse(seenAtBySlug.get(slug) ?? "");
      return Number.isFinite(seenMs) && seenMs >= repeatGuardFromMs;
    }).length;

    let deleteFailed = false;
    for (let start = 0; start < toFree.length; start += 100) {
      const batch = toFree.slice(start, start + 100);
      const { error: deleteError } = await admin
        .from("venue_seen_questions")
        .delete()
        .eq("venue_id", venueId)
        .in("question_id", batch);
      if (deleteError) {
        console.error(
          `[seedOccurrenceQuestions] Failed to reset category "${category}" for venue ${venueId}: ${deleteError.message}`
        );
        deleteFailed = true;
        break;
      }
      for (const slug of batch) freed.add(slug);
    }
    if (deleteFailed) continue;

    // Audit row, awaited so it is written before seeding returns (the runway's repeat count
    // reads it; CR-B.1 F8). It never blocks seeding: a failure is logged and seeding goes on.
    try {
      const { error: auditError } = await admin.from("venue_category_resets").insert({
        venue_id: venueId,
        category,
        category_total: slugs.length,
        freed_count: toFree.length,
        carried_forward_count: seenInCategory.length - toFree.length,
        freed_within_730d_count: freedWithin730d,
      });
      if (auditError) {
        console.error("[seedOccurrenceQuestions] Failed to record category reset:", auditError.message);
      }
    } catch (auditFailure) {
      console.error("[seedOccurrenceQuestions] Failed to record category reset:", auditFailure);
    }
  }
  return freed;
}

// Seeds trivia_session_questions for one occurrence. Idempotent: if rows already
// exist for (schedule_id, occurrence_date) it returns without re-seeding.
// Questions are selected category-first, deduplicated against venue_seen_questions
// when inventory allows, and shuffled with per-(venue, date, schedule) seeds.
export async function seedOccurrenceQuestions(
  scheduleId: string,
  occurrenceDate: string,
  venueId: string,
  numRounds: number
): Promise<{ seeded: number; skipped: number }> {
  const admin = supabaseAdmin;
  if (!admin) return { seeded: 0, skipped: 0 };

  const rounds = clampRounds(numRounds);
  const totalSlots = rounds * QUESTIONS_PER_ROUND;
  const safeVenueId = toSafeVenueId(venueId);

  // Idempotency guard — never re-seed an occurrence that already has rows.
  const { count: existingCount, error: existingError } = await admin
    .from("trivia_session_questions")
    .select("id", { count: "exact", head: true })
    .eq("schedule_id", scheduleId)
    .eq("occurrence_date", occurrenceDate);
  if (existingError) {
    throw new Error(existingError.message || "Failed to check existing occurrence questions.");
  }
  if ((existingCount ?? 0) > 0) {
    return { seeded: 0, skipped: totalSlots };
  }

  // Slugs already used at this venue, with recency for per-category epoch resets.
  const seenAtBySlug = await loadVenueSeenQuestions(admin, safeVenueId);

  // Active question pool in a deterministic base order, with source metadata
  // from DB columns or canonical JSON fallback.
  const poolData = await loadActiveLiveTriviaSeedQuestionPool(admin);

  // Phase 3 — recycle fully-exhausted categories (per-category epoch reset) before
  // seeding, holding back the most-recent questions to avoid back-to-back repeats.
  const freedSlugs = await resetExhaustedVenueCategories(admin, safeVenueId, poolData, seenAtBySlug);
  const seenSlugs = new Set(
    Array.from(seenAtBySlug.keys()).filter((slug) => !freedSlugs.has(slug))
  );

  const recentCategories = await loadRecentVenueLiveTriviaCategories(safeVenueId, occurrenceDate);
  const seedResult = buildLiveTriviaOccurrenceSeedSlots({
    questions: poolData,
    seenSlugs,
    recentCategories,
    scheduleId,
    occurrenceDate,
    venueId: safeVenueId,
    numRounds: rounds,
    questionsPerRound: QUESTIONS_PER_ROUND,
  });

  if (seedResult.slots.length === 0) {
    // No active questions at all — nothing we can seed.
    return { seeded: 0, skipped: totalSlots };
  }

  if (
    seedResult.usedSeen ||
    seedResult.repeatedQuestions ||
    seedResult.usedOverflow ||
    seedResult.slots.length < totalSlots
  ) {
    console.warn(
      `[seedOccurrenceQuestions] venue ${safeVenueId} question inventory pressure for ${occurrenceDate} ` +
        `(seeded=${seedResult.slots.length}, needed=${totalSlots}, usedSeen=${seedResult.usedSeen}, ` +
        `repeatedQuestions=${seedResult.repeatedQuestions}, usedOverflow=${seedResult.usedOverflow}, ` +
        `usedRecentCategory=${seedResult.usedRecentCategory}, recentCategoryCount=${recentCategories.length}).`
    );
    // Persist warning row — best-effort, never blocks seeding.
    void admin
      .from("venue_question_warnings")
      .insert({
        venue_id: safeVenueId,
        schedule_id: scheduleId,
        occurrence_date: occurrenceDate,
        used_seen: seedResult.usedSeen,
        repeated_questions: seedResult.repeatedQuestions,
        used_recent_category: seedResult.usedRecentCategory,
        used_overflow: seedResult.usedOverflow,
        seeded_count: seedResult.slots.length,
        needed_count: totalSlots,
      })
      .then(({ error }) => {
        if (error) {
          console.error("[seedOccurrenceQuestions] Failed to persist question warning:", error.message);
        }
      });
  }

  const sessionRows = seedResult.slots.map((slot) => ({
    schedule_id: scheduleId,
    occurrence_date: occurrenceDate,
    question_id: slot.slug,
    round_number: slot.roundNumber,
    question_index: slot.questionIndex,
  }));

  const { error: insertError } = await admin
    .from("trivia_session_questions")
    .upsert(sessionRows, {
      onConflict: "schedule_id,occurrence_date,round_number,question_index",
      ignoreDuplicates: true,
    });
  if (insertError) {
    throw new Error(insertError.message || "Failed to seed occurrence questions.");
  }

  const seenRows = Array.from(new Set(seedResult.slots.map((slot) => slot.slug))).map((slug) => ({
    venue_id: safeVenueId,
    question_id: slug,
  }));
  const { error: seenUpsertError } = await admin
    .from("venue_seen_questions")
    .upsert(seenRows, { onConflict: "venue_id,question_id", ignoreDuplicates: true });
  if (seenUpsertError) {
    throw new Error(seenUpsertError.message || "Failed to record venue seen questions.");
  }

  return { seeded: seedResult.slots.length, skipped: Math.max(0, totalSlots - seedResult.slots.length) };
}

export type LiveTriviaOccurrenceReseedReport = {
  scheduleId: string;
  occurrenceDate: string;
  venueId: string;
  checked: boolean;
  applied: boolean;
  reason: string;
  oldUsedSeen: boolean;
  newUsedSeen: boolean;
  oldQuestionIds: string[];
  newQuestionIds: string[];
  replacedCount: number;
  removedSeenCount: number;
};

type ExistingOccurrenceSeedRow = {
  question_id: string | null;
  round_number: number | null;
  question_index: number | null;
  created_at: string | null;
};

function emptyReseedReport(params: {
  scheduleId: string;
  occurrenceDate: string;
  venueId: string;
  reason: string;
}): LiveTriviaOccurrenceReseedReport {
  return {
    scheduleId: params.scheduleId,
    occurrenceDate: params.occurrenceDate,
    venueId: params.venueId,
    checked: false,
    applied: false,
    reason: params.reason,
    oldUsedSeen: false,
    newUsedSeen: false,
    oldQuestionIds: [],
    newQuestionIds: [],
    replacedCount: 0,
    removedSeenCount: 0,
  };
}

export async function reseedOccurrenceQuestionsForFreshness(params: {
  scheduleId: string;
  occurrenceDate: string;
  venueId: string;
  numRounds: number;
  apply?: boolean;
}): Promise<LiveTriviaOccurrenceReseedReport> {
  const admin = supabaseAdmin;
  const safeVenueId = toSafeVenueId(params.venueId);
  if (!admin) {
    return emptyReseedReport({ ...params, venueId: safeVenueId, reason: "Supabase admin client is not configured." });
  }

  const rounds = clampRounds(params.numRounds);

  const { count: answerCount, error: answerError } = await admin
    .from("live_showdown_answers")
    .select("id", { count: "exact", head: true })
    .eq("schedule_id", params.scheduleId)
    .eq("occurrence_date", params.occurrenceDate);
  if (answerError) {
    throw new Error(answerError.message || "Failed to check Live Trivia occurrence answers.");
  }
  if ((answerCount ?? 0) > 0) {
    return emptyReseedReport({ ...params, venueId: safeVenueId, reason: "Skipped: occurrence already has answers." });
  }

  const { data: existingData, error: existingError } = await admin
    .from("trivia_session_questions")
    .select("question_id, round_number, question_index, created_at")
    .eq("schedule_id", params.scheduleId)
    .eq("occurrence_date", params.occurrenceDate)
    .order("round_number", { ascending: true })
    .order("question_index", { ascending: true });
  if (existingError) {
    throw new Error(existingError.message || "Failed to load existing occurrence questions.");
  }

  const existingRows = ((existingData ?? []) as ExistingOccurrenceSeedRow[])
    .map((row) => ({
      questionId: String(row.question_id ?? "").trim(),
      roundNumber: Math.floor(Number(row.round_number)),
      questionIndex: Math.floor(Number(row.question_index)),
      createdAt: String(row.created_at ?? "").trim(),
    }))
    .filter((row) => row.questionId && Number.isFinite(row.roundNumber) && Number.isFinite(row.questionIndex));
  if (existingRows.length === 0) {
    return emptyReseedReport({ ...params, venueId: safeVenueId, reason: "Skipped: occurrence is not seeded." });
  }

  const oldQuestionIds = existingRows.map((row) => row.questionId);
  const existingSlugSet = new Set(oldQuestionIds);
  const existingCreatedAtBySlug = new Map<string, string>();
  for (const row of existingRows) {
    const existing = existingCreatedAtBySlug.get(row.questionId);
    if (!existing || row.createdAt < existing) {
      existingCreatedAtBySlug.set(row.questionId, row.createdAt);
    }
  }

  const seenAtBySlug = await loadVenueSeenQuestions(admin, safeVenueId);

  const adjustedSeenSlugs = new Set<string>();
  const oldSeenSlugs = new Set<string>();
  for (const [slug, seenAt] of seenAtBySlug) {
    const occurrenceCreatedAt = existingCreatedAtBySlug.get(slug) ?? "";
    const introducedByThisOccurrence =
      existingSlugSet.has(slug) && occurrenceCreatedAt && (!seenAt || seenAt >= occurrenceCreatedAt);
    if (existingSlugSet.has(slug) && !introducedByThisOccurrence) {
      oldSeenSlugs.add(slug);
    }
    if (!introducedByThisOccurrence) {
      adjustedSeenSlugs.add(slug);
    }
  }

  const poolData = await loadActiveLiveTriviaSeedQuestionPool(admin);
  const recentCategories = await loadRecentVenueLiveTriviaCategories(safeVenueId, params.occurrenceDate);
  const seedResult = buildLiveTriviaOccurrenceSeedSlots({
    questions: poolData,
    seenSlugs: adjustedSeenSlugs,
    recentCategories,
    scheduleId: params.scheduleId,
    occurrenceDate: params.occurrenceDate,
    venueId: safeVenueId,
    numRounds: rounds,
    questionsPerRound: QUESTIONS_PER_ROUND,
  });

  const newQuestionIds = seedResult.slots.map((slot) => slot.slug);
  const oldUsedSeen = oldQuestionIds.some((slug) => oldSeenSlugs.has(slug));
  const sameQuestionOrder =
    oldQuestionIds.length === newQuestionIds.length &&
    oldQuestionIds.every((slug, index) => slug === newQuestionIds[index]);

  const report: LiveTriviaOccurrenceReseedReport = {
    scheduleId: params.scheduleId,
    occurrenceDate: params.occurrenceDate,
    venueId: safeVenueId,
    checked: true,
    applied: false,
    reason: "No freshness repair needed.",
    oldUsedSeen,
    newUsedSeen: seedResult.usedSeen,
    oldQuestionIds,
    newQuestionIds,
    replacedCount: 0,
    removedSeenCount: 0,
  };

  if (!oldUsedSeen) {
    return report;
  }
  if (seedResult.usedSeen) {
    return { ...report, reason: "Skipped: replacement would still require seen questions." };
  }
  if (sameQuestionOrder) {
    return { ...report, reason: "Skipped: rebuilt occurrence matched existing slots." };
  }
  if (!params.apply) {
    return { ...report, reason: "Dry run: freshness repair available." };
  }

  const { error: deleteError } = await admin
    .from("trivia_session_questions")
    .delete()
    .eq("schedule_id", params.scheduleId)
    .eq("occurrence_date", params.occurrenceDate);
  if (deleteError) {
    throw new Error(deleteError.message || "Failed to delete existing occurrence questions.");
  }

  const sessionRows = seedResult.slots.map((slot) => ({
    schedule_id: params.scheduleId,
    occurrence_date: params.occurrenceDate,
    question_id: slot.slug,
    round_number: slot.roundNumber,
    question_index: slot.questionIndex,
  }));
  const { error: insertError } = await admin.from("trivia_session_questions").insert(sessionRows);
  if (insertError) {
    throw new Error(insertError.message || "Failed to insert replacement occurrence questions.");
  }

  const newQuestionSet = new Set(newQuestionIds);
  const currentOccurrenceOnlySeen = Array.from(existingSlugSet).filter((slug) => !adjustedSeenSlugs.has(slug));
  let removedSeenCount = 0;
  if (currentOccurrenceOnlySeen.length > 0) {
    const { data: venueSchedules, error: scheduleError } = await admin
      .from("trivia_schedules")
      .select("id")
      .eq("venue_id", safeVenueId);
    if (scheduleError) {
      throw new Error(scheduleError.message || "Failed to load venue schedules for seen cleanup.");
    }
    const venueScheduleIds = ((venueSchedules ?? []) as Array<{ id: string | null }>)
      .map((row) => String(row.id ?? "").trim())
      .filter(Boolean);

    const stillUsed = new Set<string>();
    if (venueScheduleIds.length > 0) {
      const { data: otherSlots, error: otherSlotError } = await admin
        .from("trivia_session_questions")
        .select("question_id")
        .in("schedule_id", venueScheduleIds)
        .in("question_id", currentOccurrenceOnlySeen);
      if (otherSlotError) {
        throw new Error(otherSlotError.message || "Failed to check replacement seen cleanup.");
      }
      for (const row of (otherSlots ?? []) as Array<{ question_id: string | null }>) {
        const slug = String(row.question_id ?? "").trim();
        if (slug) stillUsed.add(slug);
      }
    }

    const removeSeen = currentOccurrenceOnlySeen.filter((slug) => newQuestionSet.has(slug) || !stillUsed.has(slug));
    if (removeSeen.length > 0) {
      const { error: removeSeenError } = await admin
        .from("venue_seen_questions")
        .delete()
        .eq("venue_id", safeVenueId)
        .in("question_id", removeSeen);
      if (removeSeenError) {
        throw new Error(removeSeenError.message || "Failed to clean up replaced venue seen questions.");
      }
      removedSeenCount = removeSeen.filter((slug) => !newQuestionSet.has(slug)).length;
    }
  }

  const seenRows = Array.from(new Set(newQuestionIds)).map((slug) => ({
    venue_id: safeVenueId,
    question_id: slug,
  }));
  const { error: seenUpsertError } = await admin
    .from("venue_seen_questions")
    .upsert(seenRows, { onConflict: "venue_id,question_id", ignoreDuplicates: true });
  if (seenUpsertError) {
    throw new Error(seenUpsertError.message || "Failed to record replacement venue seen questions.");
  }

  return {
    ...report,
    applied: true,
    reason: "Applied freshness repair.",
    replacedCount: seedResult.slots.length,
    removedSeenCount,
  };
}

// Returns how many questions are seeded for a given occurrence and whether the
// count meets the expected total. Used by the pre-game verification cron so it
// can surface genuine under-fill even after the idempotency guard exits early.
export async function getOccurrenceReadiness(
  scheduleId: string,
  occurrenceDate: string,
  numRounds: number
): Promise<{ seededCount: number; expectedCount: number; ready: boolean }> {
  const admin = supabaseAdmin;
  const expectedCount = clampRounds(numRounds) * QUESTIONS_PER_ROUND;
  if (!admin) return { seededCount: 0, expectedCount, ready: false };

  const { count, error } = await admin
    .from("trivia_session_questions")
    .select("id", { count: "exact", head: true })
    .eq("schedule_id", scheduleId)
    .eq("occurrence_date", occurrenceDate);
  if (error) throw new Error(error.message || "Failed to check occurrence readiness.");

  const seededCount = count ?? 0;
  return { seededCount, expectedCount, ready: seededCount >= expectedCount };
}

// Number of leaderboard entries surfaced in state. Ranks are computed across the
// full participant set so the viewer's rank is accurate even when off the board.
const LEADERBOARD_DISPLAY_LIMIT = 10;

type LeaderboardAnswer = {
  userId: string;
  roundNumber: number;
  points: number;
  isCorrect: boolean;
};

// Resolves the category name for each round of an occurrence in one batch
// (question_index 1 of each round → trivia_questions.category).
async function loadRoundCategoriesForOccurrence(
  scheduleId: string,
  occurrenceDate: string
): Promise<Map<number, string | null>> {
  const result = new Map<number, string | null>();
  const admin = supabaseAdmin;
  if (!admin) return result;

  const { data: slotData, error: slotError } = await admin
    .from("trivia_session_questions")
    .select("round_number, question_id")
    .eq("schedule_id", scheduleId)
    .eq("occurrence_date", occurrenceDate)
    .eq("question_index", 1);
  if (slotError) {
    throw new Error(slotError.message || "Failed to load round categories.");
  }

  const slots = ((slotData ?? []) as Array<{ round_number: number; question_id: string | null }>)
    .map((row) => ({ round: Math.floor(Number(row.round_number)), slug: String(row.question_id ?? "").trim() }))
    .filter((row) => Number.isFinite(row.round) && row.slug);
  if (slots.length === 0) return result;

  const slugs = Array.from(new Set(slots.map((slot) => slot.slug)));
  const { data: questionData, error: questionError } = await admin
    .from("trivia_questions")
    .select("slug, category")
    .in("slug", slugs)
    .limit(slugs.length);
  if (questionError) {
    throw new Error(questionError.message || "Failed to load round category names.");
  }

  const categoryBySlug = new Map(
    ((questionData ?? []) as Array<{ slug: string | null; category: string | null }>).map((row) => [
      String(row.slug ?? "").trim(),
      String(row.category ?? "").trim() || null,
    ])
  );

  for (const slot of slots) {
    result.set(slot.round, categoryBySlug.get(slot.slug) ?? null);
  }
  return result;
}

// Builds the viewer's post-game round-by-round recap from their own answers.
async function buildViewerRoundByRound(
  scheduleId: string,
  occurrenceDate: string,
  viewerId: string,
  totalRounds: number,
  allAnswers: LeaderboardAnswer[]
): Promise<LiveShowdownViewerRoundSummary[]> {
  const byRound = new Map<number, { correctCount: number; totalAnswered: number; points: number }>();
  for (const row of allAnswers) {
    if (row.userId !== viewerId) continue;
    let stats = byRound.get(row.roundNumber);
    if (!stats) {
      stats = { correctCount: 0, totalAnswered: 0, points: 0 };
      byRound.set(row.roundNumber, stats);
    }
    stats.totalAnswered += 1;
    stats.points += row.points;
    if (row.isCorrect) stats.correctCount += 1;
  }

  const categoryByRound = await loadRoundCategoriesForOccurrence(scheduleId, occurrenceDate);

  const summaries: LiveShowdownViewerRoundSummary[] = [];
  for (let round = 1; round <= totalRounds; round += 1) {
    const stats = byRound.get(round) ?? { correctCount: 0, totalAnswered: 0, points: 0 };
    summaries.push({
      roundNumber: round,
      category: categoryByRound.get(round) ?? null,
      correctCount: stats.correctCount,
      totalAnswered: stats.totalAnswered,
      points: stats.points,
    });
  }
  return summaries;
}

// Computes the in-game leaderboard (this occurrence only — not lifetime venue
// points), the viewer's rank across the full field, and the viewer's post-game
// round-by-round recap. `currentRound` is the round that just completed (this is
// only ever invoked during mid_game_break).
async function loadGameLeaderboard(
  scheduleId: string,
  occurrenceDate: string,
  currentRound: number,
  viewerUserId: string,
  totalRounds: number,
  isFinalResultsWindow: boolean
): Promise<{
  leaderboard: LiveShowdownLeaderboardEntry[];
  viewerRank: number | null;
  viewerRoundByRound: LiveShowdownViewerRoundSummary[] | null;
}> {
  const admin = supabaseAdmin;
  if (!admin) {
    return { leaderboard: [], viewerRank: null, viewerRoundByRound: null };
  }

  const viewerId = String(viewerUserId ?? "").trim();

  const answers = (await loadGameAnswers(admin, scheduleId, occurrenceDate)).filter((row) => Number.isFinite(row.roundNumber));

  if (answers.length === 0) {
    return { leaderboard: [], viewerRank: null, viewerRoundByRound: null };
  }

  // Aggregate per user: per-round points and cumulative total.
  const perUser = new Map<string, { roundPoints: Record<number, number>; totalPoints: number }>();
  for (const row of answers) {
    let entry = perUser.get(row.userId);
    if (!entry) {
      entry = { roundPoints: {}, totalPoints: 0 };
      perUser.set(row.userId, entry);
    }
    entry.roundPoints[row.roundNumber] = (entry.roundPoints[row.roundNumber] ?? 0) + row.points;
    entry.totalPoints += row.points;
  }

  const userIds = Array.from(perUser.keys());
  const { data: usersData, error: usersError } = await admin
    .from("users")
    .select("id, username")
    .in("id", userIds)
    .limit(userIds.length);
  if (usersError) {
    throw new Error(usersError.message || "Failed to load leaderboard usernames.");
  }
  const usernameById = new Map(
    ((usersData ?? []) as Array<{ id: string; username: string | null }>).map((row) => [
      String(row.id ?? "").trim(),
      String(row.username ?? "").trim() || "Player",
    ])
  );

  // Sort descending by total; break ties by username for a stable order.
  const sorted = userIds
    .map((userId) => {
      const agg = perUser.get(userId);
      const roundPoints = agg?.roundPoints ?? {};
      const totalPoints = agg?.totalPoints ?? 0;
      return {
        userId,
        username: usernameById.get(userId) ?? "Player",
        roundPoints,
        totalPoints,
        pointsThisRound: roundPoints[currentRound] ?? 0,
      };
    })
    .sort((a, b) => b.totalPoints - a.totalPoints || a.username.localeCompare(b.username));

  // Competition ranking — equal totals share a rank (1, 2, 2, 4).
  const ranked: LiveShowdownLeaderboardEntry[] = [];
  let previousPoints: number | null = null;
  let previousRank = 0;
  sorted.forEach((entry, index) => {
    const rank = previousPoints !== null && entry.totalPoints === previousPoints ? previousRank : index + 1;
    previousPoints = entry.totalPoints;
    previousRank = rank;
    ranked.push({ rank, ...entry });
  });

  const viewerEntry = viewerId ? ranked.find((entry) => entry.userId === viewerId) : undefined;
  const viewerRank = viewerEntry ? viewerEntry.rank : null;

  const leaderboard = ranked.slice(0, LEADERBOARD_DISPLAY_LIMIT);

  const viewerRoundByRound =
    isFinalResultsWindow && viewerId
      ? await buildViewerRoundByRound(scheduleId, occurrenceDate, viewerId, totalRounds, answers)
      : null;

  return { leaderboard, viewerRank, viewerRoundByRound };
}

async function loadVenueName(venueId: string): Promise<string | null> {
  if (!supabaseAdmin || !venueId) return null;
  const { data } = await supabaseAdmin
    .from("venues")
    .select("name")
    .eq("id", venueId)
    .maybeSingle<{ name: string }>();
  return data?.name ?? null;
}

// In-process guard for lazy seeding. Keyed by "scheduleId:occurrenceDate".
// Prevents concurrent client polls from all racing through the idempotency
// COUNT check before the first insert commits and launching N parallel seeds.
const lazySeedInFlight = new Set<string>();

export async function getLiveShowdownState(
  serverTimestamp: number,
  venueId: string,
  viewerUserId = ""
): Promise<LiveShowdownState> {
  const nowMs = toSafeServerTimestamp(serverTimestamp);
  const nowIso = new Date(nowMs).toISOString();

  const { active, upcoming } = await findRelevantSchedules(nowIso, venueId);

  if (!active) {
    const nextStartMs = upcoming ? Date.parse(String(upcoming.start_time ?? "")) : Number.NaN;
    const secondsRemaining = Number.isFinite(nextStartMs)
      ? Math.max(0, Math.ceil((nextStartMs - nowMs) / 1000))
      : 0;

    const firstRoundCategory = upcoming
      ? await loadRoundCategory(upcoming.id, 1, upcoming.occurrenceDate).catch(() => null)
      : null;

    return {
      isGameActive: false,
      activePhase: "mid_game_break",
      secondsRemaining,
      totalRounds: 0,
      currentRound: null,
      currentQuestionIndex: null,
      activeQuestion: null,
      revealedAnswer: null,
      viewerResult: null,
      nextSchedule: upcoming
        ? {
            id: upcoming.id,
            title: upcoming.title,
            timezone: upcoming.timezone,
            startTime: upcoming.start_time,
            occurrenceDate: upcoming.occurrenceDate,
            numRounds: clampRounds(Number(upcoming.num_rounds)),
            intermissionAdDelaySeconds: clampIntermissionDelaySeconds(upcoming.intermission_ad_delay_seconds),
            lobbyAdEnabled: Boolean(upcoming.lobby_ad_enabled ?? true),
            firstRoundCategory,
            recurringType: normalizeRecurringType(upcoming.recurring_type),
            recurringDays: normalizeRecurringDays(upcoming.recurring_days),
          }
        : null,
    };
  }

  const startMs = Date.parse(String(active.start_time ?? ""));
  if (!Number.isFinite(startMs)) {
    throw new Error("Active schedule has an invalid start_time.");
  }

  const occurrenceDate = active.occurrenceDate;

  const totalRounds = clampRounds(Number(active.num_rounds));

  // Lazy seeding safety net: if the cron missed this occurrence, seed it now.
  // The in-process guard lets exactly one concurrent poll trigger the seed; the
  // rest skip silently and rely on the seeded rows being visible on their next
  // poll (or on a subsequent DB read within the same request via the state query).
  const lazySeedKey = `${active.id}:${occurrenceDate}`;
  if (!lazySeedInFlight.has(lazySeedKey)) {
    lazySeedInFlight.add(lazySeedKey);
    seedOccurrenceQuestions(active.id, occurrenceDate, String(venueId), totalRounds)
      .catch((err) => {
        console.error(
          "[getLiveShowdownState] lazy seed failed for",
          active.id,
          occurrenceDate,
          ":",
          err instanceof Error ? err.message : err
        );
      })
      .finally(() => {
        lazySeedInFlight.delete(lazySeedKey);
      });
  }
  const totalDurationMs = totalRounds * ROUND_MS;
  const clampedElapsedMs = Math.max(0, Math.min(nowMs - startMs, totalDurationMs - 1));

  const currentRound = Math.min(totalRounds, Math.floor(clampedElapsedMs / ROUND_MS) + 1);
  const roundElapsedMs = clampedElapsedMs - (currentRound - 1) * ROUND_MS;

  let activePhase: LiveShowdownPhase;
  let currentQuestionIndex: number | null = null;
  let phaseEndsInMs: number;
  let activeQuestion: LiveShowdownQuestionInternal | null = null;
  let revealedAnswer: string | null = null;
  let viewerResult: LiveShowdownViewerResult | null = null;

  if (roundElapsedMs < QUESTION_WINDOW_MS) {
    const questionIndex = Math.min(QUESTIONS_PER_ROUND, Math.floor(roundElapsedMs / QUESTION_BLOCK_MS) + 1);
    const elapsedInQuestionMs = roundElapsedMs - (questionIndex - 1) * QUESTION_BLOCK_MS;

    currentQuestionIndex = questionIndex;
    if (elapsedInQuestionMs < ANSWERING_MS) {
      activePhase = "answering";
      phaseEndsInMs = ANSWERING_MS - elapsedInQuestionMs;
    } else {
      activePhase = "rest_warning";
      phaseEndsInMs = QUESTION_BLOCK_MS - elapsedInQuestionMs;
    }

    activeQuestion = await loadSessionQuestion(active.id, currentRound, questionIndex, occurrenceDate);
    if (activePhase !== "answering") {
      revealedAnswer = activeQuestion?.correctAnswer ?? null;
      viewerResult = activeQuestion?.isClosestGuess
        ? await settleClosestGuessQuestion(
            viewerUserId,
            active.id,
            activeQuestion,
            occurrenceDate,
            elapsedInQuestionMs < ANSWERING_MS + CLOSEST_GUESS_HOLD_MS
          )
        : await loadViewerResult(viewerUserId, active.id, currentRound, questionIndex, occurrenceDate);
    }
  } else {
    activePhase = "mid_game_break";
    phaseEndsInMs = ROUND_MS - roundElapsedMs;

    const previousQuestion = await loadSessionQuestion(active.id, currentRound, QUESTIONS_PER_ROUND, occurrenceDate);
    revealedAnswer = previousQuestion?.correctAnswer ?? null;
    viewerResult = previousQuestion?.isClosestGuess
      ? await settleClosestGuessQuestion(viewerUserId, active.id, previousQuestion, occurrenceDate, false)
      : await loadViewerResult(viewerUserId, active.id, currentRound, QUESTIONS_PER_ROUND, occurrenceDate);
  }

  const isFinalResultsWindow =
    activePhase === "mid_game_break" &&
    currentRound === totalRounds;
  const currentRoundCategory =
    activeQuestion?.category ??
    (await loadRoundCategory(active.id, currentRound, occurrenceDate).catch(() => null));
  const upcomingRoundNumber = activePhase === "mid_game_break" && currentRound < totalRounds ? currentRound + 1 : null;
  const upcomingRoundCategory =
    upcomingRoundNumber !== null
      ? await loadRoundCategory(active.id, upcomingRoundNumber, occurrenceDate).catch(() => null)
      : null;

  // Leaderboard only matters during the break / final-results window.
  let leaderboard: LiveShowdownLeaderboardEntry[] | null = null;
  let viewerRank: number | null = null;
  let viewerRoundByRound: LiveShowdownViewerRoundSummary[] | null = null;
  if (activePhase === "mid_game_break") {
    await settleMissedClosestGuessesOnce(active.id, currentRound, occurrenceDate, startMs);
    const board = await loadGameLeaderboard(
      active.id,
      occurrenceDate,
      currentRound,
      viewerUserId,
      totalRounds,
      isFinalResultsWindow
    );
    leaderboard = board.leaderboard;
    viewerRank = board.viewerRank;
    viewerRoundByRound = board.viewerRoundByRound;
  }

  const venueName = await loadVenueName(venueId);

  return {
    isGameActive: true,
    scheduleId: active.id,
    scheduleTitle: active.title,
    scheduleTimezone: active.timezone,
    scheduleStartTime: active.start_time,
    occurrenceDate,
    intermissionAdDelaySeconds: clampIntermissionDelaySeconds(active.intermission_ad_delay_seconds),
    lobbyAdEnabled: Boolean(active.lobby_ad_enabled ?? true),
    venueName,
    totalRounds,
    currentRound,
    currentQuestionIndex,
    activePhase,
    secondsRemaining: Math.max(1, Math.ceil(phaseEndsInMs / 1000)),
    phaseEndsInMs,
    activeQuestion: toPublicQuestion(activeQuestion, activePhase !== "answering"),
    revealedAnswer,
    viewerResult,
    isFinalResultsWindow,
    currentRoundCategory,
    upcomingRoundNumber,
    upcomingRoundCategory,
    leaderboard,
    viewerRank,
    viewerRoundByRound,
  };
}

export const LIVE_SHOWDOWN_TIMING = {
  QUESTIONS_PER_ROUND,
  QUESTION_BLOCK_MS,
  ANSWERING_MS,
  REST_WARNING_MS,
  QUESTION_WINDOW_MS,
  MID_GAME_BREAK_MS,
  ROUND_MS,
} as const;
