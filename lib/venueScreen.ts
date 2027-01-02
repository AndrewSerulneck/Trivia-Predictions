import "server-only";

import { peekSnatchphrase, serverNowMs as snatchphraseServerNowMs } from "@/lib/snatchphrase";
import { toPublicState as toSnatchphrasePublicState } from "@/lib/snatchphrasePublic";
import { isSnatchphraseEnabled } from "@/lib/snatchphraseShared";
import { driveVenueCategoryBlitz, getRoundResults, peekCategoryBlitz } from "@/lib/categoryBlitz";
import { nextRoundStartAtMs } from "@/lib/categoryBlitzShared";
import { resolveCategoryBlitzRoomId } from "@/lib/categoryBlitzRoom";
import { readCrowdSourcedChannel, readCrowdSourcedTv, type CrowdSourcedTvRead } from "@/lib/crowdSourced/server/tv";
import { nightInPlay, type CrowdSourcedTv } from "@/lib/crowdSourced/tv";
import { getLiveShowdownState, type LiveShowdownState } from "@/lib/liveShowdownEngine";
import { LIVE_TRIVIA_QUESTIONS_PER_ROUND } from "@/lib/liveTriviaShared";
import { toQuestionMedia, type QuestionMedia } from "@/lib/questionMedia";
import type { SquaresTvPayload } from "@/lib/squaresTv";
import { getSquaresTvPayload } from "@/lib/squaresTvRead";
import type { BracketTvPayload } from "@/lib/bracketsTv";
import { getBracketTvPayload } from "@/lib/bracketsTvRead";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { carouselSlidesOf, type TvCarouselSlideId } from "@/lib/tvCarousel";
import { isTvGroupGameView, type TvGroupGames, type TvGroupGameView } from "@/lib/tvGroupGames";
import { tvEmptySlideChannel, type TvEmptyChannel, type TvNothingFound } from "@/lib/tvEmptyChannel";
import { DEFAULT_TV_VIEW, type TvView, type TvWaitingGame } from "@/lib/tvView";
import {
  EMPTY_CAROUSEL,
  getVenueScreenCarousel,
  type VenueScreenCarouselData,
  type VenueScreenCarouselRead,
} from "@/lib/venueScreenCarousel";
import {
  getVenueScreenPollIntervalMs,
  LIVE_TRIVIA_PREGAME_LEAD_MS,
  LIVE_TRIVIA_PREGAME_PRIORITY_MS,
  VENUE_SCREEN_CATEGORY_BLITZ_ENABLED,
  VENUE_SCREEN_RESERVED_GAMES_ENABLED,
} from "@/lib/venueScreenTiming";
import { getVenueById } from "@/lib/venues";
import type { SnatchphrasePublicState, CategoryBlitzRound, CategoryBlitzSession, Venue } from "@/types";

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

export type VenueScreenState = (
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
        // Until the phase ends, to the millisecond (29.412): the TV asks again right then.
        secondsRemaining: number;
        // ISO timestamp the reveal hold ends (next question). Non-null only on
        // phase === "reveal". Kept for TVs still running an older page; this one counts from secondsRemaining.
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
        // Until the round ends, or the next one starts, to the millisecond. 0 = due, or not known.
        secondsRemaining: number;
        leaderboard: ScreenLeaderboardEntry[] | null;
      };
      idle: null;
      updatedAt: number;
    }
  | {
      // Snatchphrase (docs/snatchphrase-plan.md Phase 4.1, D9): a match in play at this venue (a puzzle, its answer card
      // or the standings). Built only by lib/snatchphrasePublic.ts, as the TV (no viewer) sees it; the TV only peeks.
      ok: true;
      mode: "snatchphrase";
      venue: VenueScreenVenue;
      liveTrivia: null;
      categoryBlitz: null;
      idle: null;
      snatchphrase: SnatchphrasePublicState;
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
        /**
         * Set only when the TV picked this slide's screen (`view`, D1): the TV holds this one slide instead of
         * rotating. Absent on Auto.
         */
        heldSlide?: TvCarouselSlideId;
        /** Set only when the TV's channel has nothing on: it says so instead of the carousel. Absent on Auto. */
        emptyChannel?: TvEmptyChannel;
      } & VenueScreenCarouselData;
      updatedAt: number;
    }
  | {
      // A TV set to Category Blitz or Snatchphrase while nothing is in play (D18): the game's name and how to start it.
      ok: true;
      mode: "waiting";
      venue: VenueScreenVenue;
      liveTrivia: null;
      categoryBlitz: null;
      idle: null;
      waiting: { game: TvWaitingGame };
      updatedAt: number;
    }
) & {
  /** On a group game's channel only: the groups' games there, whatever the screen shows (docs/tv-channels-plan.md C6). */
  groupGames?: TvGroupGames;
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
  /** The screen this TV picked (D1); absent = Auto, today's rotation. */
  view?: TvView;
  liveTrivia: LiveShowdownState;
  categoryBlitz: VenueScreenCategoryBlitzInput;
  idle?: {
    sponsorSlots?: VenueScreenSponsorSlot[];
    /** Carousel slides 2–4 (Pick 'Em, All-Time Leaderboard, Prizes); absent = nothing to show. */
    carousel?: VenueScreenCarouselData;
    /** Which of those slides were read and had nothing; a slide that is neither here nor there is unknown. */
    nothingFound?: TvNothingFound;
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
  /** Each group game's list, read only for its own channel. TypeScript asks a new team game for one. */
  groupGames?: Record<TvGroupGameView, TvGroupGames | null>;
  /** Snatchphrase's switch; defaults to isSnatchphraseEnabled() (tests set it). Off: a Snatchphrase TV says it isn't available. */
  snatchphraseEnabled?: boolean;
  /** The room as the TV sees it; null when Snatchphrase is off or wasn't read. Shown only while `live`. */
  snatchphrase?: SnatchphrasePublicState | null;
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
  return Math.max(0, (targetMs - nowMs) / 1000);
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
 * Whether a game below the pre-game's last stretch (Crowd Sourced, Snatchphrase) could take the screen: not during a
 * Live Trivia game or the pre-game's last 15 minutes, which ask often and never pay for those reads.
 */
export const snatchphraseCouldShow = (liveTrivia: LiveShowdownState, nowMs: number): boolean => {
  if (liveTrivia.isGameActive) return false;
  const pregame = getLiveTriviaPregame(liveTrivia, nowMs);
  return !pregame || Date.parse(pregame.startsAt) - nowMs > LIVE_TRIVIA_PREGAME_PRIORITY_MS;
};

/**
 * The venue's Snatchphrase room as the TV sees it (no viewer), or null when nothing is in play. Look-only: the TV
 * never drives a room (D1, the sleep rule), so a TV left on doesn't keep a match going. A room is the venue (D13).
 */
const getSnatchphraseScreenInput = async (venueId: string): Promise<SnatchphrasePublicState | null> => {
  const read = await peekSnatchphrase(venueId, null);
  const state = toSnatchphrasePublicState(read.snapshot, {
    roomId: venueId,
    viewerUserId: null,
    serverNowMs: snatchphraseServerNowMs(read),
  });
  return state.live ? state : null;
};

// Display precedence (one place only). Auto (a TV that never picked a screen, D3): a Crowd Sourced game night in play
// (docs/crowd-sourced-plan.md D140: it keeps the TV from a game scheduled after it) > Live Trivia active, incl. final
// standings > pre-game's last 15 minutes > Crowd Sourced (a game night, then the oldest pick-up game, its result
// included; docs/crowd-sourced-plan.md D121) > Category Blitz (only while someone is playing) > Snatchphrase (only while a
// match is in play) > Crowd Sourced lobby forming
// (docs/crowd-sourced-tv-display-plan.md D8) > pre-game 60 → 15 minutes > Squares > March Madness > idle (docs/fire-tv-app-plan.md D13/D14;
// docs/snatchphrase-plan.md D9). With Squares and March Madness still off (D21, D44; today) that is: Live Trivia >
// pre-game's last 15 minutes > Crowd Sourced > Category Blitz > Snatchphrase > Crowd Sourced lobby > pre-game hour > idle.
//
// A TV set to a channel (`view`, docs/tv-channels-plan.md C1, C2; docs/tv-remote-control-plan.md D1, D11, D18) shows only
// that channel: no other game takes it over. Live Trivia: the game and its final standings > the pre-game hour > the
// "Next Live Trivia" slide. Crowd Sourced: whatever is on there (a game night, a game, its result, a lobby) > the "Play
// Crowd Sourced" slide. Pick 'Em, Leaderboard and Prizes hold their carousel slide; Category Blitz and Snatchphrase show
// their game while it's in play and a waiting screen otherwise. A channel with nothing on says so and stays itself, and so
// does a game that is switched off here (`emptyChannel`, docs/tv-live-game-polish-plan.md G6). Only a channel we couldn't
// read falls back to Auto: unknown is never "nothing" (G8).
export function selectVenueScreenState(input: VenueScreenSelectionInput): VenueScreenState {
  const view = input.view ?? DEFAULT_TV_VIEW;
  const state = selectScreen(input, false);
  // Beside the screen, never part of choosing it: the TV's list and Left / Right (docs/tv-channels-plan.md C5, C6).
  const groupGames = isTvGroupGameView(view) ? input.groupGames?.[view] : null;
  return groupGames ? { ...state, groupGames } : state;
}

/**
 * Whether this TV's screen will need the idle payload (carousel data, sponsors) before those reads happen: the picked
 * screen is assumed to have something to show, so its slide data gets read. A channel already known to have nothing on
 * draws no slide and needs none. The same rules as selectVenueScreenState, so precedence stays in one place.
 */
export const venueScreenWillBeIdle = (input: VenueScreenSelectionInput): boolean => {
  const state = selectScreen(input, true);
  return state.mode === "idle" && !state.idle.emptyChannel;
}

/** Category Blitz as the TV sees it: switched off (D44), it is never in play. */
const categoryBlitzInPlay = (input: VenueScreenSelectionInput): VenueScreenCategoryBlitzInput => {
  const categoryBlitzEnabled = input.categoryBlitzEnabled ?? VENUE_SCREEN_CATEGORY_BLITZ_ENABLED;
  return categoryBlitzEnabled
    ? input.categoryBlitz
    : { session: null, round: null, leaderboard: null, nextRoundStartsAt: null };
};

const snatchphraseInPlay = (input: VenueScreenSelectionInput): SnatchphrasePublicState | null =>
  input.snatchphrase?.live ? input.snatchphrase : null;

/** A scheduled Live Trivia game still ahead (the carousel's "Next Live Trivia" rule, TvCarousel). */
const nextLiveTriviaAhead = (liveTrivia: LiveShowdownState, nowMs: number) => {
  if (liveTrivia.isGameActive || !liveTrivia.nextSchedule) return null;
  const startMs = Date.parse(liveTrivia.nextSchedule.startTime);
  return Number.isFinite(startMs) && startMs > nowMs ? { schedule: liveTrivia.nextSchedule, startMs } : null;
};

/** The carousel slide each picked screen holds. */
const HELD_SLIDE: Partial<Record<TvView, TvCarouselSlideId>> = {
  "live-trivia": "next",
  pickem: "pick-em",
  leaderboard: "all-time",
  prizes: "prizes",
  "crowd-sourced": "crowd-sourced",
};

const selectScreen = (input: VenueScreenSelectionInput, assumeHeldSlides: boolean): VenueScreenState => {
  const view = input.view ?? DEFAULT_TV_VIEW;
  if (view === "auto") return selectAutoScreen(input);
  const { venue, liveTrivia, updatedAt } = input;

  if (view === "live-trivia") {
    if (liveTrivia.isGameActive) return liveTriviaScreen(venue, liveTrivia, updatedAt);
    const pregame = getLiveTriviaPregame(liveTrivia, updatedAt);
    if (pregame) return pregameScreen(venue, pregame, updatedAt);
    if (!liveTrivia.nextSchedule) return emptyScreen(input, { view });
  }

  // Here a lobby or a night shows whatever else is on: somebody set this TV to Crowd Sourced.
  if (view === "crowd-sourced" && input.crowdSourced) return crowdSourcedScreen(venue, input.crowdSourced, updatedAt);
  // Not open at this bar. Known for sure: this channel's failed read fails the whole request (getVenueScreenState).
  if (view === "crowd-sourced" && !input.idle?.carousel?.crowdSourced) return emptyScreen(input, { view });

  if (view === "category-blitz" || view === "snatchphrase") {
    const enabled =
      view === "category-blitz"
        ? (input.categoryBlitzEnabled ?? VENUE_SCREEN_CATEGORY_BLITZ_ENABLED)
        : (input.snatchphraseEnabled ?? isSnatchphraseEnabled());
    if (!enabled) return emptyScreen(input, { view });
    const categoryBlitz = categoryBlitzInPlay(input);
    const snatchphrase = snatchphraseInPlay(input);
    if (view === "category-blitz" && categoryBlitz.session) return categoryBlitzScreen(venue, categoryBlitz, updatedAt);
    if (view === "snatchphrase" && snatchphrase) return snatchphraseScreen(venue, snatchphrase, updatedAt);
    // D18: never Auto while the game is on but nobody is playing.
    return {
      ok: true,
      mode: "waiting",
      venue,
      liveTrivia: null,
      categoryBlitz: null,
      idle: null,
      waiting: { game: view },
      updatedAt,
    };
  }

  const held = HELD_SLIDE[view];
  if (!held) return selectAutoScreen(input);
  // "Next Live Trivia" and "Play Crowd Sourced" need no slide data to know; the other slides' is assumed present only
  // by the probe.
  const nextAhead = nextLiveTriviaAhead(liveTrivia, updatedAt) !== null;
  const known = held === "next" || held === "crowd-sourced";
  const hasSomething =
    (assumeHeldSlides && !known) || carouselSlidesOf(input.idle?.carousel ?? EMPTY_CAROUSEL, nextAhead).includes(held);
  if (hasSomething) return idleScreen(input, held);
  const empty = tvEmptySlideChannel(view, input.idle?.nothingFound);
  return empty ? emptyScreen(input, empty) : selectAutoScreen(input);
}

/** A channel with nothing on (G6): the idle payload, which an older page still draws, plus the channel that says so. */
const emptyScreen = (input: VenueScreenSelectionInput, emptyChannel: TvEmptyChannel): VenueScreenState => {
  const state = idleScreen(input);
  return state.mode === "idle" ? { ...state, idle: { ...state.idle, emptyChannel } } : state;
};

/** Live Trivia in play, through its final standings: the same screen on Auto and on its own channel. */
const liveTriviaScreen = (
  venue: VenueScreenVenue,
  liveTrivia: Extract<LiveShowdownState, { isGameActive: true }>,
  updatedAt: number,
): VenueScreenState => {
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

  const secondsRemaining = liveTrivia.phaseEndsInMs / 1000;
  const picture = phase === "question" || phase === "reveal" ? liveTrivia.activeQuestion : null;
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
      media: toQuestionMedia(picture?.imageUrl, picture?.imageCredit, picture?.imageFit),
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
};

const crowdSourcedScreen = (
  venue: VenueScreenVenue,
  crowdSourced: CrowdSourcedTv,
  updatedAt: number,
): VenueScreenState => ({
  ok: true,
  mode: "crowd-sourced",
  venue,
  liveTrivia: null,
  categoryBlitz: null,
  idle: null,
  crowdSourced,
  updatedAt,
});

const pregameScreen = (venue: VenueScreenVenue, pregame: VenueScreenPregame, updatedAt: number): VenueScreenState => ({
  ok: true,
  mode: "live-trivia-pregame",
  venue,
  liveTrivia: null,
  categoryBlitz: null,
  idle: null,
  pregame,
  updatedAt,
});

const categoryBlitzScreen = (
  venue: VenueScreenVenue,
  categoryBlitz: VenueScreenCategoryBlitzInput,
  updatedAt: number,
): VenueScreenState => {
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
};

const snatchphraseScreen = (
  venue: VenueScreenVenue,
  snatchphrase: SnatchphrasePublicState,
  updatedAt: number,
): VenueScreenState => ({
  ok: true,
  mode: "snatchphrase",
  venue,
  liveTrivia: null,
  categoryBlitz: null,
  idle: null,
  snatchphrase,
  updatedAt,
});

const idleScreen = (input: VenueScreenSelectionInput, heldSlide?: TvCarouselSlideId): VenueScreenState => {
  const { venue, liveTrivia, updatedAt } = input;
  // A TV set to another channel holds its slide through a game (docs/tv-channels-plan.md C2): nothing is next then.
  const next = liveTrivia.isGameActive ? null : liveTrivia.nextSchedule;
  return {
    ok: true,
    mode: "idle",
    venue,
    liveTrivia: null,
    categoryBlitz: null,
    idle: {
      nextLiveTrivia: next
        ? {
            startsAt: next.startTime,
            title: next.title,
            firstRoundCategory: next.firstRoundCategory ?? null,
            recurringDays: next.recurringDays,
          }
        : null,
      sponsorSlots: input.idle?.sponsorSlots ?? [],
      ...(input.idle?.carousel ?? EMPTY_CAROUSEL),
      ...(heldSlide ? { heldSlide } : {}),
    },
    updatedAt,
  };
};

/** Auto: today's rotation, unchanged (pinned byte for byte by tests/fixtures/venue-screen/auto-golden.json). */
const selectAutoScreen = (input: VenueScreenSelectionInput): VenueScreenState => {
  const { venue, liveTrivia, updatedAt } = input;
  const reservedGamesEnabled = input.reservedGamesEnabled ?? VENUE_SCREEN_RESERVED_GAMES_ENABLED;
  const categoryBlitz = categoryBlitzInPlay(input);
  const snatchphrase = snatchphraseInPlay(input);
  const crowdSourcedState = (crowdSourced: CrowdSourcedTv) => crowdSourcedScreen(venue, crowdSourced, updatedAt);

  // A game night in play keeps the TV, even from a game scheduled after it (docs/crowd-sourced-plan.md D140). Read under
  // Live Trivia only for an Auto TV already showing it (getVenueScreenState's `nightOnScreen`).
  const night = nightInPlay(input.crowdSourced);
  if (night) return crowdSourcedState(night);

  if (liveTrivia.isGameActive) {
    return liveTriviaScreen(venue, liveTrivia, updatedAt);
  }

  const pregame = getLiveTriviaPregame(liveTrivia, updatedAt);
  // The last 15 minutes beat everything but a live game.
  if (pregame && Date.parse(pregame.startsAt) - updatedAt <= LIVE_TRIVIA_PREGAME_PRIORITY_MS) {
    return pregameScreen(venue, pregame, updatedAt);
  }
  const crowdLobby =
    input.crowdSourced?.kind === "game" && input.crowdSourced.view.phase === "lobby" ? input.crowdSourced : null;
  const crowdGame = crowdLobby ? null : (input.crowdSourced ?? null);
  // A Crowd Sourced game people are playing keeps the screen from here down, the pre-game hour included (D121).
  if (crowdGame) return crowdSourcedState(crowdGame);
  // 60 → 15 minutes out: a Category Blitz round or Snatchphrase match people are already playing keeps the screen
  // (D14; Snatchphrase D9), and so does a Crowd Sourced lobby (D8).
  if (pregame && !categoryBlitz.session && !snatchphrase && !crowdLobby) {
    return pregameScreen(venue, pregame, updatedAt);
  }

  if (categoryBlitz.session) return categoryBlitzScreen(venue, categoryBlitz, updatedAt);

  if (snatchphrase) return snatchphraseScreen(venue, snatchphrase, updatedAt);

  // A lobby never takes the screen from a game in play (D8).
  if (crowdLobby) return crowdSourcedState(crowdLobby);

  if (pregame) return pregameScreen(venue, pregame, updatedAt);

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

  return idleScreen(input);
}

/** As long as an idle answer is shared (the state route's `s-maxage`). */
const LIVE_TRIVIA_CAROUSEL_SHARED_MS = 15_000;
const liveTriviaCarousels = new Map<string, { atMs: number; read: Promise<VenueScreenCarouselRead> }>();

/**
 * The slide data while Live Trivia has Auto's screen. A channel whose slide couldn't be read falls back to Auto, so that
 * TV polls at Live Trivia's pace, uncached: without sharing the read, each poll would repeat all four.
 */
const carouselDuringLiveTrivia = (venueId: string, nowMs: number): Promise<VenueScreenCarouselRead> => {
  const kept = liveTriviaCarousels.get(venueId);
  if (kept && Math.abs(nowMs - kept.atMs) < LIVE_TRIVIA_CAROUSEL_SHARED_MS) return kept.read;
  const read = getVenueScreenCarousel(venueId, nowMs);
  liveTriviaCarousels.set(venueId, { atMs: nowMs, read });
  // A failed read is asked again, never kept.
  read.catch(() => liveTriviaCarousels.delete(venueId));
  return read;
};

export async function getVenueScreenState(
  venueId: string,
  nowMs: number = Date.now(),
  view: TvView = DEFAULT_TV_VIEW,
  /** An Auto TV is showing a Crowd Sourced game night in play (its poll's `keep=night`), which keeps it (D140). */
  nightOnScreen = false,
  /** The game picked for this TV; used only on a group game's channel (docs/tv-channels-plan.md C14). */
  pickedGameId: string | null = null,
): Promise<VenueScreenState | null> {
  const safeVenueId = String(venueId ?? "").trim();
  if (!safeVenueId) return null;

  const venue = await getVenueById(safeVenueId);
  if (!venue) return null;

  const now = new Date(nowMs);
  const reservedGamesEnabled = VENUE_SCREEN_RESERVED_GAMES_ENABLED;
  const categoryBlitzEnabled = VENUE_SCREEN_CATEGORY_BLITZ_ENABLED;
  const snatchphraseEnabled = isSnatchphraseEnabled();
  const noCategoryBlitz: VenueScreenCategoryBlitzInput = {
    session: null,
    round: null,
    leaderboard: null,
    nextRoundStartsAt: null,
  };
  const liveTriviaRead = getLiveShowdownState(nowMs, safeVenueId, "");
  // Snatchphrase is peeked only when its switch is on and it could win the screen (not during a Live Trivia game or
  // the pre-game's last 15 minutes), so a 1 s Live Trivia poll never pays for it. A TV set to Snatchphrase always reads
  // it: Live Trivia never takes that TV (docs/tv-channels-plan.md C2). It never fails the screen.
  const snatchphraseRead: Promise<SnatchphrasePublicState | null> = snatchphraseEnabled
    ? liveTriviaRead
        .then((liveTrivia) =>
          view === "snatchphrase" || snatchphraseCouldShow(liveTrivia, nowMs) ? getSnatchphraseScreenInput(safeVenueId) : null,
        )
        .catch(() => null)
    : Promise.resolve(null);
  // Crowd Sourced is read only when it could win (D121): the same gate as Snatchphrase. Zero I/O while it's switched off
  // everywhere (readCrowdSourcedTv). A failed read never costs an Auto TV its screen. The same read says whether the game is open
  // here, for the idle carousel's "Play Crowd Sourced" slide (TV display plan D11), so that slide costs no request.
  // Under Live Trivia it is read only for a TV set to Crowd Sourced, and for an Auto TV already showing a game night in
  // play (D140; docs/tv-channels-plan.md C13): no other TV pays for it, and those poll at their own pace, not Live Trivia's.
  const notRead: CrowdSourcedTvRead = { tv: null, openHere: false };
  const crowdSourcedRead: Promise<CrowdSourcedTvRead> = liveTriviaRead
    .then((liveTrivia) =>
      view === "crowd-sourced"
        ? readCrowdSourcedChannel(safeVenueId, pickedGameId)
        : (view === "auto" && nightOnScreen) || snatchphraseCouldShow(liveTrivia, nowMs)
          ? readCrowdSourcedTv(safeVenueId)
          : notRead,
    )
    .catch((error: unknown) => {
      // A TV set to Crowd Sourced keeps the screen it has and asks again: "Not available here." in the middle of a game
      // would be wrong.
      if (view === "crowd-sourced") throw error;
      return notRead;
    });
  const [screenConfig, liveTrivia, categoryBlitz, snatchphrase, { tv: crowdSourced, openHere: crowdSourcedHere, groupGames }] = await Promise.all([
    getVenueScreenBranding(safeVenueId),
    liveTriviaRead,
    // Switched off, displays never even peek at Category Blitz (D44).
    categoryBlitzEnabled ? getCategoryBlitzInput(safeVenueId, now) : Promise.resolve(noCategoryBlitz),
    snatchphraseRead,
    crowdSourcedRead,
  ]);

  if (!screenConfig.screenEnabled) {
    return null;
  }

  const selection: VenueScreenSelectionInput = {
    venue: toScreenVenue(venue, screenConfig.branding),
    view,
    liveTrivia,
    categoryBlitz,
    snatchphrase,
    crowdSourced,
    groupGames: { "crowd-sourced": groupGames ?? null },
    // Known before the slide data, so a Crowd Sourced TV where the game isn't open never reads that data for nothing.
    idle: { carousel: crowdSourcedHere ? { ...EMPTY_CAROUSEL, crowdSourced: true } : EMPTY_CAROUSEL },
    categoryBlitzEnabled,
    reservedGamesEnabled,
    snatchphraseEnabled,
    updatedAt: nowMs,
  };
  // Squares, March Madness and the carousel replace only the idle screen, so they are read only when nothing
  // else is on (Squares and March Madness are zero I/O outside their seasons, and off at launch: D21). Auto: idle
  // only when no game is on. A TV that picked Pick 'Em, Leaderboard or Prizes reads them always, Live Trivia or not
  // (docs/tv-channels-plan.md C2), the same reads an Auto TV makes when idle.
  const wouldBeIdle = venueScreenWillBeIdle(selection);
  const [sponsorSlots, squares, bracket, carousel]: [
    VenueScreenSponsorSlot[], SquaresTvPayload | null, BracketTvPayload | null, VenueScreenCarouselRead,
  ] = await Promise.all([
    screenConfig.screenSponsorRotationEnabled
      ? getActiveVenueScreenSponsors(safeVenueId, nowMs)
      : Promise.resolve<VenueScreenSponsorSlot[]>([]),
    wouldBeIdle && reservedGamesEnabled ? getSquaresTvPayload(safeVenueId, nowMs) : Promise.resolve(null),
    wouldBeIdle && reservedGamesEnabled ? getBracketTvPayload(safeVenueId, nowMs) : Promise.resolve(null),
    !wouldBeIdle
      ? Promise.resolve(EMPTY_CAROUSEL)
      : snatchphraseCouldShow(liveTrivia, nowMs)
        ? getVenueScreenCarousel(safeVenueId, nowMs)
        : carouselDuringLiveTrivia(safeVenueId, nowMs),
  ]);
  // What was found empty only helps choose the screen; it never goes to a TV.
  const { nothingFound, ...slides } = carousel;
  return selectVenueScreenState({
    ...selection,
    idle: { sponsorSlots, carousel: crowdSourcedHere ? { ...slides, crowdSourced: true } : slides, nothingFound },
    squares,
    bracket,
  });
}

export { getVenueScreenPollIntervalMs, VENUE_SCREEN_CATEGORY_BLITZ_ENABLED, VENUE_SCREEN_RESERVED_GAMES_ENABLED };
