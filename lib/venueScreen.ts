import "server-only";

import { peekCatchphrase, serverNowMs as catchphraseServerNowMs } from "@/lib/catchphrase";
import { toPublicState as toCatchphrasePublicState } from "@/lib/catchphrasePublic";
import { isCatchphraseEnabled } from "@/lib/catchphraseShared";
import { driveVenueCategoryBlitz, getRoundResults, peekCategoryBlitz } from "@/lib/categoryBlitz";
import { nextRoundStartAtMs } from "@/lib/categoryBlitzShared";
import { resolveCategoryBlitzRoomId } from "@/lib/categoryBlitzRoom";
import { readCrowdSourcedTv, type CrowdSourcedTvRead } from "@/lib/crowdSourced/server/tv";
import type { CrowdSourcedTv } from "@/lib/crowdSourced/tv";
import { getLiveShowdownState, type LiveShowdownState } from "@/lib/liveShowdownEngine";
import { LIVE_TRIVIA_QUESTIONS_PER_ROUND } from "@/lib/liveTriviaShared";
import { toQuestionMedia, type QuestionMedia } from "@/lib/questionMedia";
import type { SquaresTvPayload } from "@/lib/squaresTv";
import { getSquaresTvPayload } from "@/lib/squaresTvRead";
import type { BracketTvPayload } from "@/lib/bracketsTv";
import { getBracketTvPayload } from "@/lib/bracketsTvRead";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { EMPTY_CAROUSEL, getVenueScreenCarousel, type VenueScreenCarouselData } from "@/lib/venueScreenCarousel";
import {
  getVenueScreenPollIntervalMs,
  LIVE_TRIVIA_PREGAME_LEAD_MS,
  LIVE_TRIVIA_PREGAME_PRIORITY_MS,
  VENUE_SCREEN_CATEGORY_BLITZ_ENABLED,
  VENUE_SCREEN_RESERVED_GAMES_ENABLED,
} from "@/lib/venueScreenTiming";
import { getVenueById } from "@/lib/venues";
import type { CatchphrasePublicState, CategoryBlitzRound, CategoryBlitzSession, Venue } from "@/types";

export type ScreenLeaderboardEntry = {
  rank: number;
  username: string;
  points: number;
};

export type VenueScreenSponsorSlot = {
  title: string;
  imageUrl: string;
  linkUrl?: string | null;
};

export type VenueScreenVenue = {
  id: string;
  name: string;
  displayName?: string | null;
  screenBrandImageUrl?: string | null;
  screenBrandPrimary?: string | null;
  screenBrandSecondary?: string | null;
  /** The partner switched the TV's game sounds on (crowd-sourced TV plan D10). Present only when true. */
  screenSound?: true;
};

export type VenueScreenState =
  | {
      ok: true;
      mode: "live-trivia";
      venue: VenueScreenVenue;
      liveTrivia: {
        phase: "question" | "reveal" | "intermission" | "final";
        // Stable identity for THIS occurrence of a Live Trivia game
        // (`${scheduleId}:${occurrenceDate}`), constant across polls of the same
        // game but distinct between two different games. The TV keys the
        // final-standings celebration on it so a repeat champion in a
        // back-to-back game still replays the reveal instead of being deduped by
        // a bare roundNumber/champion collision.
        gameId: string;
        roundNumber: number | null;
        totalRounds: number;
        category: string | null;
        question: string | null;
        // The question's picture/video. Only on "question" and "reveal"; null on
        // "intermission" and "final" (docs/live-trivia-display-media-and-standings-plan.md).
        media: QuestionMedia | null;
        // 1-based question number within the round (null when unknown), and the
        // round's length, so the reveal can say what comes next.
        questionIndex: number | null;
        questionsPerRound: number;
        // Present ONLY when phase === "reveal" (answers locked server-side);
        // null on every other phase. See selectVenueScreenState for the gate.
        correctAnswer: string | null;
        secondsRemaining: number;
        // ISO timestamp the reveal hold ends (next question). Non-null only on
        // phase === "reveal", so the TV can interpolate a real hold countdown.
        revealEndsAt: string | null;
        leaderboard: ScreenLeaderboardEntry[] | null;
      };
      categoryBlitz: null;
      idle: null;
      updatedAt: number;
    }
  | {
      // The hour before a scheduled Live Trivia game (LIVE_TRIVIA_PREGAME_LEAD_MS, D13). A live game beats it;
      // its last 15 minutes also beat a Category Blitz round in play (D14, once R2 turns Category Blitz back on).
      ok: true;
      mode: "live-trivia-pregame";
      venue: VenueScreenVenue;
      liveTrivia: null;
      categoryBlitz: null;
      idle: null;
      pregame: VenueScreenPregame;
      updatedAt: number;
    }
  | {
      // Crowd Sourced (docs/crowd-sourced-plan.md Phase 15): a game night, or one pick-up game, public view only.
      ok: true;
      mode: "crowd-sourced";
      venue: VenueScreenVenue;
      liveTrivia: null;
      categoryBlitz: null;
      idle: null;
      crowdSourced: CrowdSourcedTv;
      updatedAt: number;
    }
  | {
      ok: true;
      mode: "category-blitz";
      venue: VenueScreenVenue;
      liveTrivia: null;
      categoryBlitz: {
        phase: "round" | "intermission" | "results";
        roundId: string | null;
        letter: string | null;
        categories: string[];
        secondsRemaining: number;
        leaderboard: ScreenLeaderboardEntry[] | null;
      };
      idle: null;
      updatedAt: number;
    }
  | {
      // Catchphrase (docs/catchphrase-plan.md Phase 4.1, D9): a match in play at this venue (a puzzle, its answer card
      // or the standings). Built only by lib/catchphrasePublic.ts, as the TV (no viewer) sees it; the TV only peeks.
      ok: true;
      mode: "catchphrase";
      venue: VenueScreenVenue;
      liveTrivia: null;
      categoryBlitz: null;
      idle: null;
      catchphrase: CatchphrasePublicState;
      updatedAt: number;
    }
  | {
      // Super Bowl Squares (Phase 5): replaces the idle attract screen only — a live game still wins.
      ok: true;
      mode: "squares";
      venue: VenueScreenVenue;
      liveTrivia: null;
      categoryBlitz: null;
      idle: null;
      squares: SquaresTvPayload;
      updatedAt: number;
    }
  | {
      // March Madness (Phase 9b): replaces the idle attract screen only — a live game still wins.
      ok: true;
      mode: "bracket";
      venue: VenueScreenVenue;
      liveTrivia: null;
      categoryBlitz: null;
      idle: null;
      bracket: BracketTvPayload;
      updatedAt: number;
    }
  | {
      ok: true;
      mode: "idle";
      venue: VenueScreenVenue;
      liveTrivia: null;
      categoryBlitz: null;
      idle: {
        nextLiveTrivia: {
          startsAt: string;
          title: string;
          firstRoundCategory?: string | null;
          recurringDays?: string[];
        } | null;
        // No Category Blitz here: the display shows Category Blitz only while
        // someone is playing a round (Andrew, 2026-11-14), never as "Next up".
        sponsorSlots: VenueScreenSponsorSlot[];
      } & VenueScreenCarouselData;
      updatedAt: number;
    };

export type VenueScreenPregame = {
  /** `${scheduleId}:${occurrenceDate}`, the same identity the live mode carries. */
  gameId: string;
  title: string;
  /** ISO start of this occurrence. */
  startsAt: string;
  /** Round 1's category when the host has set it; otherwise null (show nothing). */
  firstRoundCategory: string | null;
};

export type VenueScreenCategoryBlitzInput = {
  // Null unless a session is in play (continuous: awake; scheduled: running).
  session: CategoryBlitzSession | null;
  round: CategoryBlitzRound | null;
  leaderboard: ScreenLeaderboardEntry[] | null;
  // When the NEXT round of the current active session starts (ISO). Drives the
  // results/intermission "next letter in" countdown. Null when no active round
  // to count down from.
  nextRoundStartsAt: string | null;
};

export type VenueScreenSelectionInput = {
  venue: VenueScreenVenue;
  liveTrivia: LiveShowdownState;
  categoryBlitz: VenueScreenCategoryBlitzInput;
  idle?: {
    sponsorSlots?: VenueScreenSponsorSlot[];
    /** Carousel slides 2–4 (Pick 'Em, All-Time Leaderboard, Prizes); absent = nothing to show. */
    carousel?: VenueScreenCarouselData;
  };
  /** Category Blitz on displays (D44); defaults to VENUE_SCREEN_CATEGORY_BLITZ_ENABLED (tests set it). */
  categoryBlitzEnabled?: boolean;
  /** Squares and Bracket (D21); defaults to VENUE_SCREEN_RESERVED_GAMES_ENABLED (tests set it to check R2b's precedence). */
  reservedGamesEnabled?: boolean;
  /**
   * A Crowd Sourced game night or pick-up game somebody is playing here, or else a lobby forming (getCrowdSourcedTv;
   * a lobby ranks lower, D8 of docs/crowd-sourced-tv-display-plan.md).
   */
  crowdSourced?: CrowdSourcedTv | null;
  /** The room as the TV sees it; null when Catchphrase is off or wasn't read. Shown only while `live`. */
  catchphrase?: CatchphrasePublicState | null;
  /** Present only when Squares should replace the idle screen (see getSquaresTvPayload). */
  squares?: SquaresTvPayload | null;
  /** Present only when March Madness should replace the idle screen (see getBracketTvPayload). */
  bracket?: BracketTvPayload | null;
  updatedAt: number;
};

type VenueScreenBrandingRow = {
  screen_enabled: boolean | null;
  screen_brand_image_url: string | null;
  screen_brand_primary: string | null;
  screen_brand_secondary: string | null;
  screen_sponsor_rotation_enabled: boolean | null;
  screen_sound_enabled: boolean | null;
};

export type VenueScreenSponsorRow = {
  title: string | null;
  image_url: string | null;
  link_url: string | null;
  display_order: number | null;
  starts_at: string | null;
  ends_at: string | null;
};

type CategoryBlitzRoundRow = {
  id: string;
  session_id: string;
  venue_id: string;
  letter: string;
  category_set_index: number;
  categories: string[];
  started_at: string;
  ends_at: string;
  status: string;
  created_at: string;
  scored_at: string | null;
  mode: string;
};

function optionalTrim(value: unknown): string | null {
  const trimmed = String(value ?? "").trim();
  return trimmed || null;
}

function normalizeBrandColor(value: unknown): string | null {
  const trimmed = optionalTrim(value);
  if (!trimmed) return null;
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(trimmed) ? trimmed : null;
}

function isMissingScreenSchemaError(errorMessage: string | undefined): boolean {
  const normalized = String(errorMessage ?? "").toLowerCase();
  return (
    normalized.includes("could not find the table") ||
    (normalized.includes("relation") && normalized.includes("does not exist")) ||
    (normalized.includes("column") && normalized.includes("does not exist")) ||
    normalized.includes("schema cache")
  );
}

function toScreenVenue(
  venue: Venue,
  branding: Partial<Pick<VenueScreenVenue, "screenBrandImageUrl" | "screenBrandPrimary" | "screenBrandSecondary" | "screenSound">> = {},
): VenueScreenVenue {
  const rowLikeVenue = venue as Venue & {
    screenBrandImageUrl?: string | null;
    screenBrandPrimary?: string | null;
    screenBrandSecondary?: string | null;
  };

  return {
    id: venue.id,
    name: venue.name,
    displayName: venue.displayName ?? null,
    screenBrandImageUrl: optionalTrim(branding.screenBrandImageUrl ?? rowLikeVenue.screenBrandImageUrl),
    screenBrandPrimary: normalizeBrandColor(branding.screenBrandPrimary ?? rowLikeVenue.screenBrandPrimary),
    screenBrandSecondary: normalizeBrandColor(branding.screenBrandSecondary ?? rowLikeVenue.screenBrandSecondary),
    ...(branding.screenSound ? { screenSound: true as const } : {}),
  };
}

function toLeaderboard(entries: Array<{ rank?: number; username?: string | null; totalPoints?: number; points?: number }>): ScreenLeaderboardEntry[] {
  return entries
    .map((entry, index) => ({
      rank: Number.isFinite(Number(entry.rank)) ? Math.max(1, Math.floor(Number(entry.rank))) : index + 1,
      username: String(entry.username ?? "").trim() || "Unknown",
      points: Math.max(0, Math.floor(Number(entry.points ?? entry.totalPoints ?? 0))),
    }))
    .slice(0, 10);
}

function secondsUntil(iso: string | null | undefined, nowMs: number): number {
  const targetMs = Date.parse(String(iso ?? ""));
  if (!Number.isFinite(targetMs)) return 0;
  return Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
}

function mapCategoryBlitzRound(row: CategoryBlitzRoundRow): CategoryBlitzRound {
  return {
    id: row.id,
    sessionId: row.session_id,
    venueId: row.venue_id,
    letter: row.letter,
    categorySetIndex: row.category_set_index,
    categories: Array.isArray(row.categories) ? row.categories : [],
    startedAt: row.started_at,
    endsAt: row.ends_at,
    status: row.status as CategoryBlitzRound["status"],
    createdAt: row.created_at,
    scoredAt: row.scored_at,
    mode: (row.mode === "reverse" ? "reverse" : "standard"),
  };
}

export function mapVenueScreenSponsorRows(
  rows: VenueScreenSponsorRow[],
  nowMs: number,
): VenueScreenSponsorSlot[] {
  return rows
    .filter((row) => {
      const imageUrl = optionalTrim(row.image_url);
      const title = optionalTrim(row.title);
      if (!imageUrl || !title) return false;

      const startsAtMs = row.starts_at ? Date.parse(row.starts_at) : Number.NaN;
      const endsAtMs = row.ends_at ? Date.parse(row.ends_at) : Number.NaN;
      const hasStarted = !row.starts_at || !Number.isFinite(startsAtMs) || startsAtMs <= nowMs;
      const hasNotEnded = !row.ends_at || !Number.isFinite(endsAtMs) || endsAtMs >= nowMs;
      return hasStarted && hasNotEnded;
    })
    .sort((a, b) => {
      const orderA = Number.isFinite(Number(a.display_order)) ? Number(a.display_order) : 0;
      const orderB = Number.isFinite(Number(b.display_order)) ? Number(b.display_order) : 0;
      return orderA - orderB;
    })
    .map((row) => ({
      title: optionalTrim(row.title) ?? "Sponsor",
      imageUrl: optionalTrim(row.image_url) ?? "",
      linkUrl: optionalTrim(row.link_url),
    }))
    .slice(0, 6);
}

async function getVenueScreenBranding(
  venueId: string,
): Promise<{
  screenEnabled: boolean;
  screenSponsorRotationEnabled: boolean;
  branding: Partial<Pick<VenueScreenVenue, "screenBrandImageUrl" | "screenBrandPrimary" | "screenBrandSecondary" | "screenSound">>;
}> {
  if (!supabaseAdmin) {
    return { screenEnabled: true, screenSponsorRotationEnabled: false, branding: {} };
  }

  const { data, error } = await supabaseAdmin
    .from("venues")
    .select("screen_enabled, screen_brand_image_url, screen_brand_primary, screen_brand_secondary, screen_sponsor_rotation_enabled, screen_sound_enabled")
    .eq("id", venueId)
    .maybeSingle<VenueScreenBrandingRow>();

  if (error || !data) {
    if (isMissingScreenSchemaError(error?.message)) {
      return { screenEnabled: true, screenSponsorRotationEnabled: false, branding: {} };
    }
    return { screenEnabled: true, screenSponsorRotationEnabled: false, branding: {} };
  }

  return {
    screenEnabled: data.screen_enabled !== false,
    screenSponsorRotationEnabled: data.screen_sponsor_rotation_enabled === true,
    branding: {
      screenBrandImageUrl: optionalTrim(data.screen_brand_image_url),
      screenBrandPrimary: normalizeBrandColor(data.screen_brand_primary),
      screenBrandSecondary: normalizeBrandColor(data.screen_brand_secondary),
      ...(data.screen_sound_enabled === true ? { screenSound: true as const } : {}),
    },
  };
}

export async function getActiveVenueScreenSponsors(
  venueId: string,
  nowMs: number = Date.now(),
): Promise<VenueScreenSponsorSlot[]> {
  if (!supabaseAdmin) return [];

  const { data, error } = await supabaseAdmin
    .from("venue_screen_sponsors")
    .select("title, image_url, link_url, display_order, starts_at, ends_at")
    .eq("venue_id", venueId)
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(12);

  if (error) {
    if (isMissingScreenSchemaError(error.message)) return [];
    return [];
  }

  return mapVenueScreenSponsorRows((data ?? []) as VenueScreenSponsorRow[], nowMs);
}

async function getLatestCategoryBlitzRound(sessionId: string): Promise<CategoryBlitzRound | null> {
  if (!supabaseAdmin) return null;

  const { data, error } = await supabaseAdmin
    .from("category_blitz_rounds")
    .select("id, session_id, venue_id, letter, category_set_index, categories, started_at, ends_at, status, created_at, scored_at, mode")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<CategoryBlitzRoundRow>();

  if (error) {
    throw new Error(error.message || "Failed to load Category Blitz round.");
  }

  return data ? mapCategoryBlitzRound(data) : null;
}

async function getCategoryBlitzInput(venueId: string, now: Date): Promise<VenueScreenCategoryBlitzInput> {
  // Show the same game the venue's players are in: with pooling on, every
  // venue's TV mirrors the shared room (matching phones in the room), so the
  // board, timer, and leaderboard all agree. With pooling off this is the
  // venue's own id — unchanged. The mapping is confined to the gameplay reads
  // below; the surrounding screen still keys on the real venue elsewhere.
  const roomId = resolveCategoryBlitzRoomId(venueId);

  // Continuous mode takes precedence and runs its own session/rounds with no
  // schedule windows. The TV only PEEKS: it never creates a session or starts a
  // round, so a TV left on all night doesn't keep the game running ("sleep when
  // idle", docs/category-blitz-how-to-play-plan.md Phase 5). Players opening the
  // game wake it; the TV picks the live round up on its next poll. A peek that
  // finds continuous mode off (null config) falls through to the scheduled path.
  const peek = await peekCategoryBlitz(roomId, now).catch(() => null);
  const continuousConfig = peek?.continuousConfig ?? null;
  if (peek && continuousConfig && (!peek.session || !peek.awake)) {
    return { session: null, round: null, leaderboard: null, nextRoundStartsAt: null };
  }
  if (peek?.session && continuousConfig && peek.session.status !== "complete") {
    const continuousSession = peek.session;
    const continuousRound = peek.latestRound;
    const continuousResults =
      continuousRound && (continuousRound.status === "complete" || continuousSession.status === "scoring")
        ? await getRoundResults(continuousRound.id).catch(() => null)
        : null;
    // Continuous sessions pace on the venue's own config; the shared anchor
    // computes when the next round begins so the results/intermission countdown
    // is real instead of a hardcoded 0.
    const continuousTiming = {
      roundDurationSeconds: continuousConfig.roundDurationSeconds,
      intermissionSeconds: continuousConfig.intermissionSeconds,
    };
    return {
      session: continuousSession,
      round: continuousRound,
      leaderboard: continuousResults ? toLeaderboard(continuousResults.totals) : null,
      nextRoundStartsAt: continuousRound
        ? new Date(
            nextRoundStartAtMs(continuousRound, continuousSession.testMode, continuousTiming),
          ).toISOString()
        : null,
    };
  }

  // Scheduled engine (a venue explicitly opted out of continuous mode). Unchanged
  // behaviour; the schedule list is no longer read because the idle screen no
  // longer previews the next Category Blitz window.
  const session = await driveVenueCategoryBlitz(roomId, now).catch(() => null);

  if (!session || session.status === "complete") {
    return { session: null, round: null, leaderboard: null, nextRoundStartsAt: null };
  }

  const round = await getLatestCategoryBlitzRound(session.id).catch(() => null);
  const results = round && (round.status === "complete" || session.status === "scoring")
    ? await getRoundResults(round.id).catch(() => null)
    : null;

  return {
    session,
    round,
    leaderboard: results ? toLeaderboard(results.totals) : null,
    // Scheduled sessions use the shared pacing constants (null continuous timing).
    nextRoundStartsAt: round
      ? new Date(nextRoundStartAtMs(round, session.testMode, null)).toISOString()
      : null,
  };
}

/**
 * The Live Trivia pre-game window: from LIVE_TRIVIA_PREGAME_LEAD_MS before the next
 * occurrence's start until it starts. Null while a game is active (live, intermission
 * or final standings) or when nothing is scheduled inside the window.
 * No extra read: `nextSchedule` is already on the engine state.
 */
export function getLiveTriviaPregame(liveTrivia: LiveShowdownState, nowMs: number): VenueScreenPregame | null {
  if (liveTrivia.isGameActive) return null;
  const next = liveTrivia.nextSchedule;
  if (!next) return null;
  const startMs = Date.parse(next.startTime);
  if (!Number.isFinite(startMs)) return null;
  if (nowMs < startMs - LIVE_TRIVIA_PREGAME_LEAD_MS || nowMs >= startMs) return null;
  return {
    gameId: `${next.id}:${next.occurrenceDate}`,
    title: next.title,
    startsAt: new Date(startMs).toISOString(),
    firstRoundCategory: optionalTrim(next.firstRoundCategory),
  };
}

/**
 * Whether a game below the pre-game's last stretch (Crowd Sourced, Catchphrase) could take the screen: not during a
 * Live Trivia game or the pre-game's last 15 minutes, which poll every second or two and never pay for those reads.
 */
export const catchphraseCouldShow = (liveTrivia: LiveShowdownState, nowMs: number): boolean => {
  if (liveTrivia.isGameActive) return false;
  const pregame = getLiveTriviaPregame(liveTrivia, nowMs);
  return !pregame || Date.parse(pregame.startsAt) - nowMs > LIVE_TRIVIA_PREGAME_PRIORITY_MS;
};

/**
 * The venue's Catchphrase room as the TV sees it (no viewer), or null when nothing is in play. Look-only: the TV
 * never drives a room (D1, the sleep rule), so a TV left on doesn't keep a match going. A room is the venue (D13).
 */
const getCatchphraseScreenInput = async (venueId: string): Promise<CatchphrasePublicState | null> => {
  const read = await peekCatchphrase(venueId, null);
  const state = toCatchphrasePublicState(read.snapshot, {
    roomId: venueId,
    viewerUserId: null,
    serverNowMs: catchphraseServerNowMs(read),
  });
  return state.live ? state : null;
};

// Display precedence (one place only): Live Trivia active, incl. final standings >
// pre-game's last 15 minutes > Crowd Sourced (a game night, then the oldest pick-up game, its result included) >
// Category Blitz (only while someone is playing) > Catchphrase (only while a match is in play) >
// pre-game 60 → 15 minutes > Squares > March Madness > idle
// (docs/fire-tv-app-plan.md D13/D14; docs/crowd-sourced-plan.md D121; docs/catchphrase-plan.md D9;
// docs/crowd-sourced-tv-display-plan.md Phase 0).
// A Crowd Sourced lobby forming ranks lower: below any game in play, above the pre-game's 60 → 15 minutes
// (docs/crowd-sourced-tv-display-plan.md D8).
// With Squares and March Madness still off (D21; today) that is: Live Trivia > pre-game's last 15 minutes >
// Crowd Sourced > Category Blitz > Catchphrase > Crowd Sourced lobby > pre-game hour > idle.
export function selectVenueScreenState(input: VenueScreenSelectionInput): VenueScreenState {
  const { venue, liveTrivia, updatedAt } = input;
  const reservedGamesEnabled = input.reservedGamesEnabled ?? VENUE_SCREEN_RESERVED_GAMES_ENABLED;
  const categoryBlitzEnabled = input.categoryBlitzEnabled ?? VENUE_SCREEN_CATEGORY_BLITZ_ENABLED;
  const categoryBlitz: VenueScreenCategoryBlitzInput = categoryBlitzEnabled
    ? input.categoryBlitz
    : { session: null, round: null, leaderboard: null, nextRoundStartsAt: null };
  const catchphrase = input.catchphrase?.live ? input.catchphrase : null;

  if (liveTrivia.isGameActive) {
    const leaderboard = liveTrivia.leaderboard ? toLeaderboard(liveTrivia.leaderboard) : null;
    // The engine's "answering" and "rest_warning" sub-phases both describe an
    // in-flight question; we split them so the TV can play the answer-reveal
    // beat during rest_warning (answers already locked) vs. the open question.
    const phase = liveTrivia.isFinalResultsWindow
      ? "final"
      : liveTrivia.activePhase === "mid_game_break"
      ? "intermission"
      : liveTrivia.activePhase === "rest_warning"
      ? "reveal"
      : "question";

    const secondsRemaining = Math.max(0, Math.floor(Number(liveTrivia.secondsRemaining ?? 0)));
    // Security gate: only surface the correct answer during the reveal beat.
    // The engine already withholds `revealedAnswer` until answers lock
    // (it's null while activePhase === "answering"), but we gate a SECOND time
    // on phase === "reveal" so the answer never rides along on a "question",
    // "intermission", or "final" payload — a devtools-open venue TV must not be
    // able to read the answer before the room's answers are in.
    const correctAnswer = phase === "reveal" ? (liveTrivia.revealedAnswer ?? null) : null;
    const revealEndsAt =
      phase === "reveal" ? new Date(updatedAt + secondsRemaining * 1000).toISOString() : null;

    return {
      ok: true,
      mode: "live-trivia",
      venue: {
        ...venue,
        name: liveTrivia.venueName ?? venue.name,
      },
      liveTrivia: {
        phase,
        // isGameActive narrows liveTrivia to the active state here, so
        // scheduleId/occurrenceDate are both present.
        gameId: `${liveTrivia.scheduleId}:${liveTrivia.occurrenceDate}`,
        roundNumber: liveTrivia.currentRound,
        totalRounds: liveTrivia.totalRounds,
        category: liveTrivia.activeQuestion?.category ?? liveTrivia.currentRoundCategory ?? null,
        question: liveTrivia.activeQuestion?.question ?? null,
        media: phase === "question" || phase === "reveal" ? toQuestionMedia(liveTrivia.activeQuestion?.imageUrl) : null,
        questionIndex: liveTrivia.currentQuestionIndex,
        questionsPerRound: LIVE_TRIVIA_QUESTIONS_PER_ROUND,
        correctAnswer,
        secondsRemaining,
        revealEndsAt,
        leaderboard,
      },
      categoryBlitz: null,
      idle: null,
      updatedAt,
    };
  }

  const pregame = getLiveTriviaPregame(liveTrivia, updatedAt);
  const pregameState = (value: VenueScreenPregame): VenueScreenState => ({
    ok: true,
    mode: "live-trivia-pregame",
    venue,
    liveTrivia: null,
    categoryBlitz: null,
    idle: null,
    pregame: value,
    updatedAt,
  });
  // The last 15 minutes beat everything but a live game.
  if (pregame && Date.parse(pregame.startsAt) - updatedAt <= LIVE_TRIVIA_PREGAME_PRIORITY_MS) {
    return pregameState(pregame);
  }
  const crowdSourcedState = (crowdSourced: CrowdSourcedTv): VenueScreenState => ({
    ok: true,
    mode: "crowd-sourced",
    venue,
    liveTrivia: null,
    categoryBlitz: null,
    idle: null,
    crowdSourced,
    updatedAt,
  });
  const crowdLobby =
    input.crowdSourced?.kind === "game" && input.crowdSourced.view.phase === "lobby" ? input.crowdSourced : null;
  const crowdGame = crowdLobby ? null : (input.crowdSourced ?? null);
  // A Crowd Sourced game people are playing keeps the screen from here down, the pre-game hour included (D121).
  if (crowdGame) return crowdSourcedState(crowdGame);
  // 60 → 15 minutes out: a Category Blitz round or Catchphrase match people are already playing keeps the screen
  // (D14; Catchphrase D9), and so does a Crowd Sourced lobby (D8).
  if (pregame && !categoryBlitz.session && !catchphrase && !crowdLobby) {
    return pregameState(pregame);
  }

  if (categoryBlitz.session) {
    const round = categoryBlitz.round;
    const roundIsActive = round?.status === "active" && secondsUntil(round.endsAt, updatedAt) > 0;
    const phase = roundIsActive ? "round" : round?.status === "complete" ? "results" : "intermission";

    return {
      ok: true,
      mode: "category-blitz",
      venue,
      liveTrivia: null,
      categoryBlitz: {
        phase,
        roundId: round?.id ?? null,
        letter: round?.letter ?? null,
        categories: round?.categories ?? [],
        // During a round, count down to its end; during results/intermission,
        // count down to when the NEXT round starts (previously hardcoded 0, so
        // the "next letter in" display was stuck at 0s).
        secondsRemaining: roundIsActive
          ? secondsUntil(round?.endsAt, updatedAt)
          : secondsUntil(categoryBlitz.nextRoundStartsAt, updatedAt),
        leaderboard: categoryBlitz.leaderboard,
      },
      idle: null,
      updatedAt,
    };
  }

  if (catchphrase) {
    return {
      ok: true,
      mode: "catchphrase",
      venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: null,
      catchphrase,
      updatedAt,
    };
  }

  // A lobby never takes the screen from a game in play (D8).
  if (crowdLobby) return crowdSourcedState(crowdLobby);

  if (pregame) return pregameState(pregame);

  if (reservedGamesEnabled && input.squares) {
    return {
      ok: true,
      mode: "squares",
      venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: null,
      squares: input.squares,
      updatedAt,
    };
  }

  if (reservedGamesEnabled && input.bracket) {
    return {
      ok: true,
      mode: "bracket",
      venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: null,
      bracket: input.bracket,
      updatedAt,
    };
  }

  return {
    ok: true,
    mode: "idle",
    venue,
    liveTrivia: null,
    categoryBlitz: null,
    idle: {
      nextLiveTrivia: liveTrivia.nextSchedule
        ? {
            startsAt: liveTrivia.nextSchedule.startTime,
            title: liveTrivia.nextSchedule.title,
            firstRoundCategory: liveTrivia.nextSchedule.firstRoundCategory ?? null,
            recurringDays: liveTrivia.nextSchedule.recurringDays,
          }
        : null,
      sponsorSlots: input.idle?.sponsorSlots ?? [],
      ...(input.idle?.carousel ?? EMPTY_CAROUSEL),
    },
    updatedAt,
  };
}

export async function getVenueScreenState(
  venueId: string,
  nowMs: number = Date.now()
): Promise<VenueScreenState | null> {
  const safeVenueId = String(venueId ?? "").trim();
  if (!safeVenueId) return null;

  const venue = await getVenueById(safeVenueId);
  if (!venue) return null;

  const now = new Date(nowMs);
  const reservedGamesEnabled = VENUE_SCREEN_RESERVED_GAMES_ENABLED;
  const categoryBlitzEnabled = VENUE_SCREEN_CATEGORY_BLITZ_ENABLED;
  const noCategoryBlitz: VenueScreenCategoryBlitzInput = {
    session: null,
    round: null,
    leaderboard: null,
    nextRoundStartsAt: null,
  };
  const liveTriviaRead = getLiveShowdownState(nowMs, safeVenueId, "");
  // Catchphrase is peeked only when its switch is on and it could win the screen (not during a Live Trivia game or
  // the pre-game's last 15 minutes), so a 1 s Live Trivia poll never pays for it. It never fails the screen.
  const catchphraseRead: Promise<CatchphrasePublicState | null> = isCatchphraseEnabled()
    ? liveTriviaRead
        .then((liveTrivia) => (catchphraseCouldShow(liveTrivia, nowMs) ? getCatchphraseScreenInput(safeVenueId) : null))
        .catch(() => null)
    : Promise.resolve(null);
  // Crowd Sourced is read only when it could win (D121): the same gate as Catchphrase. Zero I/O while it's switched off
  // everywhere (readCrowdSourcedTv). A failed read never costs the screen. The same read says whether the game is open
  // here, for the idle carousel's "Play Crowd Sourced" slide (TV display plan D11), so that slide costs no request.
  const notRead: CrowdSourcedTvRead = { tv: null, openHere: false };
  const crowdSourcedRead: Promise<CrowdSourcedTvRead> = liveTriviaRead
    .then((liveTrivia) => (catchphraseCouldShow(liveTrivia, nowMs) ? readCrowdSourcedTv(safeVenueId) : notRead))
    .catch(() => notRead);
  const [screenConfig, liveTrivia, categoryBlitz, catchphrase, { tv: crowdSourced, openHere: crowdSourcedHere }] = await Promise.all([
    getVenueScreenBranding(safeVenueId),
    liveTriviaRead,
    // Switched off, displays never even peek at Category Blitz (D44).
    categoryBlitzEnabled ? getCategoryBlitzInput(safeVenueId, now) : Promise.resolve(noCategoryBlitz),
    catchphraseRead,
    crowdSourcedRead,
  ]);

  if (!screenConfig.screenEnabled) {
    return null;
  }

  // Squares, March Madness and the carousel replace only the idle screen, so they are read only when nothing
  // else is on (Squares and March Madness are zero I/O outside their seasons, and off at launch: D21).
  const wouldBeIdle =
    !liveTrivia.isGameActive &&
    !getLiveTriviaPregame(liveTrivia, nowMs) &&
    !categoryBlitz.session &&
    !catchphrase?.live &&
    !crowdSourced;
  const [sponsorSlots, squares, bracket, carouselRead] = await Promise.all([
    screenConfig.screenSponsorRotationEnabled
      ? getActiveVenueScreenSponsors(safeVenueId, nowMs)
      : Promise.resolve<VenueScreenSponsorSlot[]>([]),
    wouldBeIdle && reservedGamesEnabled ? getSquaresTvPayload(safeVenueId, nowMs) : Promise.resolve(null),
    wouldBeIdle && reservedGamesEnabled ? getBracketTvPayload(safeVenueId, nowMs) : Promise.resolve(null),
    wouldBeIdle ? getVenueScreenCarousel(safeVenueId, nowMs) : Promise.resolve(EMPTY_CAROUSEL),
  ]);
  const carousel: VenueScreenCarouselData = crowdSourcedHere ? { ...carouselRead, crowdSourced: true } : carouselRead;

  return selectVenueScreenState({
    venue: toScreenVenue(venue, screenConfig.branding),
    liveTrivia,
    categoryBlitz,
    idle: { sponsorSlots, carousel },
    crowdSourced,
    catchphrase,
    squares,
    bracket,
    categoryBlitzEnabled,
    reservedGamesEnabled,
    updatedAt: nowMs,
  });
}

export { getVenueScreenPollIntervalMs, VENUE_SCREEN_CATEGORY_BLITZ_ENABLED, VENUE_SCREEN_RESERVED_GAMES_ENABLED };
