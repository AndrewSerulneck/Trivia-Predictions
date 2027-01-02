import "server-only";

// Data for the venue TV's idle carousel (docs/fire-tv-app-plan.md D20, Phase 9 step 5): the Pick 'Em board and
// ticker, the All-Time Leaderboard and Prizes. Slide 1 (Next Live Trivia) rides on the engine state already, and
// slide 5 (Get the app) needs no data. Bounded reads only, run in parallel, once per idle state request (and that
// response is shared-cached 15 s per venue, so TVs at one venue share them):
//   1. tv_sports_games: the shared copy of today's games and the open NFL week's (≤ 300 rows, indexed on starts_at)
//   2. pickem_picks at this venue for those games, with usernames (indexed on venue_id, starts_at)
//   3. users: the venue's top 10 by all-time points
//   4. challenge_campaigns: the venue's active prizes (≤ 12 rows)
//   5. lib/tvPickEmReads.ts: NFL weeks, the bar's pick settings, Pick 'Em prizes and spreads, kept 60 s or more
// A player's name is attached to a pick only by rankTvSportsGames, only once the game has started.
// A failed read is unknown, never zero: that part comes back null and its slide is skipped. A slide that was read and had
// nothing is also null, and only then named in `nothingFound`, so a TV on that channel can say so.

import { pickEmFeedGameKey } from "@/lib/pickem";
import type { ChallengeCampaign } from "@/types";
import { hasPointsTarget, isCampaignWindowOpen, resolveRewardPrize } from "@/lib/challengeCampaigns";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getVenueTimezone } from "@/lib/timezone";
import { nflWeekOfKickoff, openNflWeekEndMs, tvPickGameOf, tvPickStates } from "@/lib/tvPickEmPickable";
import { getNFLWeekDisplayLabel } from "@/lib/nflPickEm";
import { openTvPrizes, tvPrizeCandidates, tvPrizeForBoard, tvPrizeHeadlineOf, tvPrizePicksSpan } from "@/lib/tvPickEmPrize";
import {
  collegeGamesWithoutLine,
  readTvNflWeeks,
  readTvPickEmPrizes,
  readTvPickEmSettings,
  readTvPrizePicks,
  readTvSpreads,
} from "@/lib/tvPickEmReads";
import {
  localPartsOf,
  rankTvPickEmLeaders,
  rankTvSportsGames,
  TV_PICKEM_BOARD_SIZE,
  type TvSportsGameInput,
  type TvVenuePickCount,
} from "@/lib/tvSportsRelevance";
import { isTvSportsCopyCurrent, readTvSportsGames, scheduleTvSportsRefresh } from "@/lib/tvSportsSnapshot";
import type { TvNothingFound } from "@/lib/tvEmptyChannel";
import { BRACKET_PRIZE_DEFINITION_ID } from "@/lib/bracketPrizes";
import { SQUARES_PRIZE_DEFINITION_ID } from "@/lib/squaresPrizes";
import { VENUE_SCREEN_RESERVED_GAMES_ENABLED } from "@/lib/venueScreenTiming";
import {
  EMPTY_CAROUSEL,
  type TvAllTimeEntry,
  type TvPickEmData,
  type TvPrize,
  type VenueScreenCarouselData,
} from "@/lib/venueScreenCarouselShared";

export { EMPTY_CAROUSEL, type VenueScreenCarouselData };

/** The slides, and which had nothing (docs/tv-live-game-polish-plan.md G8). Never sent: getVenueScreenState takes it off. */
export type VenueScreenCarouselRead = VenueScreenCarouselData & { nothingFound?: TvNothingFound };

/**
 * On since Phase 11 (2026-11-23), when the carousel screens shipped. Turning it off again makes an idle state request
 * do none of the reads above and never refresh the sports copy: the slides then skip themselves and the TV shows the
 * "Get the app" screen. Debug modes and Try demo use fixtures and work either way.
 */
export const TV_CAROUSEL_DATA_ENABLED = true;

const ALL_TIME_MIN_PLAYERS = 3;
const ALL_TIME_SIZE = 10;
const PRIZES_SHOWN = 3;
const PRIZES_READ = 12;
const HOUR_MS = 60 * 60 * 1000;

const QUARTER_HOUR_MS = 15 * 60 * 1000;

/**
 * The venue's local midnight at the start and end of today, as epoch ms. DST-safe: probes in 15-minute steps, so
 * half- and quarter-hour zones (India, Nepal, Newfoundland) get their real midnight (CR1.4, F21). Exported for tests.
 */
export const localDayBounds = (nowMs: number, timeZone: string): { startMs: number; endMs: number } => {
  const today = localPartsOf(nowMs, timeZone).dayKey;
  let startMs = nowMs - (nowMs % QUARTER_HOUR_MS);
  while (localPartsOf(startMs - QUARTER_HOUR_MS, timeZone).dayKey === today) startMs -= QUARTER_HOUR_MS;
  let endMs = startMs + QUARTER_HOUR_MS;
  while (localPartsOf(endMs, timeZone).dayKey === today) endMs += QUARTER_HOUR_MS;
  return { startMs, endMs };
};

type PickRow = {
  user_id: string;
  sport_key: string;
  game_id: string;
  selected_side: "home" | "away";
  status: string;
  starts_at: string;
  users: { username: string | null } | Array<{ username: string | null }> | null;
};

/** The database answers at most this many rows at once, whatever `limit` says. */
const PICKS_PAGE = 1000;
const PICKS_MAX_PAGES = 5;

/** This bar's picks, oldest first. Null when a read fails or there are more than we read: never a count that's short. */
async function readVenuePicks(venueId: string, fromMs: number, toMs: number): Promise<PickRow[] | null> {
  if (!supabaseAdmin) return null;
  const rows: PickRow[] = [];
  for (let page = 0; page < PICKS_MAX_PAGES; page += 1) {
    const { data, error } = await supabaseAdmin
      .from("pickem_picks")
      .select("user_id, sport_key, game_id, selected_side, status, starts_at, users(username)")
      .eq("venue_id", venueId)
      .gte("starts_at", new Date(fromMs).toISOString())
      .lt("starts_at", new Date(toMs).toISOString())
      .neq("status", "canceled")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(page * PICKS_PAGE, (page + 1) * PICKS_PAGE - 1)
      .returns<PickRow[]>();
    if (error || !data) return null;
    rows.push(...data);
    if (data.length < PICKS_PAGE) return rows;
  }
  return null;
}

/** The top players by points, however few; null when the read fails. */
async function readAllTimeLeaderboard(venueId: string): Promise<TvAllTimeEntry[] | null> {
  if (!supabaseAdmin) return null;
  // The same users.points the players' all-time leaderboard reads (getLeaderboardForVenue), without its fallback rows.
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("username, points")
    .eq("venue_id", venueId)
    .gt("points", 0)
    .order("points", { ascending: false })
    .order("username", { ascending: true })
    .limit(ALL_TIME_SIZE)
    .returns<Array<{ username: string | null; points: number | null }>>();
  if (error || !data) return null;
  return data.map((row, index) => ({
    rank: index + 1,
    username: String(row.username ?? "").trim() || "Player",
    points: Math.max(0, Math.floor(Number(row.points ?? 0))),
  }));
}

type PrizeRow = {
  id: string;
  name: string | null;
  reward_definition_id: string | null;
  venue_ids: string[] | null;
  prize_type: string | null;
  prize_kind: string | null;
  prize_menu_item: string | null;
  prize_menu_item_name: string | null;
  prize_discount_kind: string | null;
  prize_discount_value: number | null;
  prize_gift_certificate_amount: number | null;
  points_required_to_win: number | null;
  challenge_mode: string | null;
  win_condition: string | null;
  schedule_type: string | null;
  recurring_type: string | null;
  start_date: string | null;
  start_time: string | null;
  end_date: string | null;
  end_time: string | null;
};

type ScheduleColumns =
  | "challenge_mode" | "win_condition" | "schedule_type" | "recurring_type"
  | "start_date" | "start_time" | "end_date" | "end_time";

/** The prize's headline, as its gift card says it ("Free Appetizer", "$25 Gift Card"); null without a prize. */
export const tvPrizeHeadline = (row: Omit<PrizeRow, ScheduleColumns>): string | null => {
  const resolved = resolveRewardPrize(row as Parameters<typeof resolveRewardPrize>[0]);
  return tvPrizeHeadlineOf({ ...resolved, prizeGiftCertificateAmount: row.prize_gift_certificate_amount ?? undefined });
};

const RESERVED_PRIZE_DEFINITIONS = new Set([SQUARES_PRIZE_DEFINITION_ID, BRACKET_PRIZE_DEFINITION_ID]);

/**
 * The prizes to show, and `none` when the bar has no open prize at all. An open prize the TV leaves out (a game it
 * doesn't show, a prize it can't name, or one past the rows we read) isn't "none". Null when the read fails.
 */
export async function readPrizes(venueId: string): Promise<{ prizes: TvPrize[]; none: boolean } | null> {
  if (!supabaseAdmin) return null;
  // Read only: listChallengeCampaigns also finalizes closed cycles, which a TV poll must never do.
  const { data, error } = await supabaseAdmin
    .from("challenge_campaigns")
    .select(
      "id, name, reward_definition_id, venue_ids, prize_type, prize_kind, prize_menu_item, prize_menu_item_name, prize_discount_kind, prize_discount_value, prize_gift_certificate_amount, points_required_to_win, challenge_mode, win_condition, schedule_type, recurring_type, start_date, start_time, end_date, end_time",
    )
    .eq("is_active", true)
    .is("winner_user_id", null)
    .or(`venue_ids.ov.{${venueId}},venue_ids.eq.{}`)
    .order("display_order", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(PRIZES_READ)
    .returns<PrizeRow[]>();
  if (error || !data) return null;
  const prizes: TvPrize[] = [];
  let none = data.length < PRIZES_READ;
  const nowMs = Date.now();
  for (const row of data) {
    if (
      !isCampaignWindowOpen(
        {
          scheduleType: row.schedule_type as ChallengeCampaign["scheduleType"],
          recurringType: row.recurring_type as ChallengeCampaign["recurringType"],
          startDate: row.start_date ?? undefined,
          startTime: row.start_time ?? undefined,
          endDate: row.end_date ?? undefined,
          endTime: row.end_time ?? undefined,
        },
        nowMs,
      )
    ) {
      continue;
    }
    none = false;
    // A prize for a game the TV doesn't show yet (D21) isn't advertised on it either.
    if (!VENUE_SCREEN_RESERVED_GAMES_ENABLED && RESERVED_PRIZE_DEFINITIONS.has(String(row.reward_definition_id ?? ""))) continue;
    const prize = tvPrizeHeadline(row);
    if (!prize) continue;
    const points = hasPointsTarget(row.challenge_mode, row.win_condition)
      ? Math.floor(Number(row.points_required_to_win ?? 0))
      : 0;
    prizes.push({
      id: row.id,
      prize,
      name: String(row.name ?? "").trim() || prize,
      pointsRequired: points > 0 ? points : null,
    });
    if (prizes.length === PRIZES_SHOWN) break;
  }
  return { prizes, none };
}

/**
 * Venue pick counts per game (keyed like tv_sports_games), with who picked each side in the rows' order, and today's
 * picks for the top 5. The names stay on the server until kickoff (`startedBoardNames`). Pure; exported for tests.
 */
export const summarizeVenuePicks = (
  rows: readonly PickRow[],
  today: { startMs: number; endMs: number },
): { counts: Map<string, TvVenuePickCount>; todaysPicks: Array<{ userId: string; username: string | null; status: string }> } => {
  const counts = new Map<string, TvVenuePickCount & { homeNames: string[]; awayNames: string[] }>();
  const todaysPicks: Array<{ userId: string; username: string | null; status: string }> = [];
  for (const row of rows) {
    const user = Array.isArray(row.users) ? row.users[0] : row.users;
    const key = pickEmFeedGameKey(row.sport_key, row.game_id);
    if (key && (row.selected_side === "home" || row.selected_side === "away")) {
      const count = counts.get(key) ?? { home: 0, away: 0, homeNames: [], awayNames: [] };
      const name = user?.username?.trim();
      count[row.selected_side] += 1;
      if (name) (row.selected_side === "home" ? count.homeNames : count.awayNames).push(name);
      counts.set(key, count);
    }
    const startMs = Date.parse(row.starts_at);
    if (Number.isFinite(startMs) && startMs >= today.startMs && startMs < today.endMs) {
      todaysPicks.push({ userId: row.user_id, username: user?.username ?? null, status: row.status });
    }
  }
  return { counts, todaysPicks };
};

/**
 * Per game, the side whose picks the app graded "won" (so a spread is already counted). A game with nothing graded, or
 * with picks on both sides graded won, has none. Pure; exported for tests.
 */
export const gradedRightSides = (rows: readonly PickRow[]): Map<string, "home" | "away"> => {
  const sides = new Map<string, Set<"home" | "away">>();
  for (const row of rows) {
    if (row.status !== "won" && row.status !== "lost") continue;
    if (row.selected_side !== "home" && row.selected_side !== "away") continue;
    const key = pickEmFeedGameKey(row.sport_key, row.game_id);
    if (!key) continue;
    const other = row.selected_side === "home" ? "away" : "home";
    sides.set(key, (sides.get(key) ?? new Set()).add(row.status === "won" ? row.selected_side : other));
  }
  return new Map([...sides].flatMap(([key, found]) => (found.size === 1 ? [[key, [...found][0]] as const] : [])));
};

/** Everything the carousel needs for one venue, or EMPTY_CAROUSEL while the carousel is off. */
export async function getVenueScreenCarousel(venueId: string, nowMs: number): Promise<VenueScreenCarouselRead> {
  if (!TV_CAROUSEL_DATA_ENABLED) return EMPTY_CAROUSEL;

  const [timeZone, nflWeeks] = await Promise.all([getVenueTimezone(venueId), readTvNflWeeks(nowMs)]);
  const today = localDayBounds(nowMs, timeZone);
  // Live games may have started last night; finals stay an hour.
  const fromMs = Math.min(today.startMs, nowMs - 8 * HOUR_MS);
  // The open NFL week shows all week (docs/tv-pickem-channel-plan.md P9); every other game only on its day.
  const nflWeekEndMs = openNflWeekEndMs(nflWeeks, nowMs);
  const untilMs = Math.max(today.endMs, nflWeekEndMs ?? 0);
  const settingsRead = readTvPickEmSettings(venueId, nowMs);
  const [games, picks, players, prizeRead, settings, pickEmPrizes, spreads] = await Promise.all([
    readTvSportsGames(nowMs, today.endMs, untilMs),
    readVenuePicks(venueId, fromMs, untilMs),
    readAllTimeLeaderboard(venueId),
    readPrizes(venueId),
    settingsRead,
    readTvPickEmPrizes(venueId, nowMs),
    settingsRead.then((read) =>
      read ? readTvSpreads({ venueId, settings: read, fromMs, toMs: untilMs, nowMs }) : null,
    ),
  ]);
  // A TV is showing the carousel: keep the shared sports copy fresh (after this response; no-op when nothing is due).
  scheduleTvSportsRefresh(nowMs);

  const summary = picks ? summarizeVenuePicks(picks, today) : null;
  const pickEm = games
    ? await pickEmData({
        venueId,
        games,
        pickCounts: summary?.counts ?? null,
        rightSides: picks ? gradedRightSides(picks) : undefined,
        leaders: summary ? rankTvPickEmLeaders(summary.todaysPicks) : null,
        timeZone,
        todayEndMs: today.endMs,
        nowMs,
        nflWeeks,
        nflWeekEndMs,
        settings,
        pickEmPrizes,
        spreads,
      })
    : null;
  const noPicks = !pickEm && games !== null && (await nothingToPick(settings, nflWeeks, nowMs));
  const fewPlayers = players !== null && players.length < ALL_TIME_MIN_PLAYERS;
  return {
    pickEm,
    allTimeLeaderboard: fewPlayers ? null : players,
    prizes: prizeRead?.prizes ?? null,
    nothingFound: {
      ...(noPicks ? { pickEm: true as const } : {}),
      ...(fewPlayers ? { allTimeLeaderboard: players.length === 0 ? ("none" as const) : ("few-players" as const) } : {}),
      ...(prizeRead?.none ? { prizes: true as const } : {}),
    },
  };
}

/**
 * With no game on the board: is there really nothing to pick? Not when something behind the board is unknown, nor at a
 * bar with a pick window: its players may pick games on later days, which the board doesn't show (only the NFL's week).
 */
const nothingToPick = async (
  settings: Awaited<ReturnType<typeof readTvPickEmSettings>>,
  nflWeeks: Awaited<ReturnType<typeof readTvNflWeeks>>,
  nowMs: number,
): Promise<boolean> => {
  if (!settings || !nflWeeks) return false;
  if (Object.keys(settings.pickWindows ?? {}).some((sport) => sport !== "nfl")) return false;
  return isTvSportsCopyCurrent(nowMs);
};

/** "Week 17" for the title: the week of the board's first NFL game to pick, else its first. Null: none stored (playoffs). */
const nflWeekLabelOf = (
  board: ReturnType<typeof rankTvSportsGames>,
  games: readonly TvSportsGameInput[],
  weeks: Awaited<ReturnType<typeof readTvNflWeeks>>,
): string | null => {
  const nfl = board.filter((game) => game.league === "NFL");
  const lead = nfl.find((game) => game.pickable) ?? nfl[0];
  const input = lead ? games.find((game) => game.key === lead.key) : undefined;
  if (!input || input.isPostseason === true || !weeks) return null;
  const week = nflWeekOfKickoff(weeks, Date.parse(input.startsAt));
  return week ? getNFLWeekDisplayLabel(week) : null;
};

/** The Pick 'Em screen from what was read; null with no game to show. */
const pickEmData = async (params: {
  venueId: string;
  games: TvSportsGameInput[];
  pickCounts: ReadonlyMap<string, TvVenuePickCount> | null;
  rightSides: ReadonlyMap<string, "home" | "away"> | undefined;
  leaders: TvPickEmData["leaders"];
  timeZone: string;
  todayEndMs: number;
  nowMs: number;
  nflWeeks: Awaited<ReturnType<typeof readTvNflWeeks>>;
  nflWeekEndMs: number | null;
  settings: Awaited<ReturnType<typeof readTvPickEmSettings>>;
  pickEmPrizes: Awaited<ReturnType<typeof readTvPickEmPrizes>>;
  spreads: Awaited<ReturnType<typeof readTvSpreads>>;
}): Promise<TvPickEmData | null> => {
  const { games, timeZone, nowMs, nflWeeks, settings, spreads, pickEmPrizes } = params;
  const { states, opensAt } = tvPickStates(games, {
    nowMs,
    timeZone,
    todayEndMs: params.todayEndMs,
    nflWeeks,
    pickWindows: settings?.pickWindows ?? null,
    noLineKeys: collegeGamesWithoutLine(games, settings, spreads, timeZone),
  });
  const candidates = pickEmPrizes
    ? tvPrizeCandidates({
        ...pickEmPrizes,
        games,
        closedKeys: new Set([...states].flatMap(([key, state]) => (state.closed ? [key] : []))),
        nflWeeks,
        timeZone,
        todayEndMs: params.todayEndMs,
        nowMs,
      })
    : [];
  // Only near the end of a week or period, when the games left can't win a prize by themselves.
  const picksSpan = tvPrizePicksSpan(candidates);
  const prizePicks = picksSpan ? await readTvPrizePicks(params.venueId, picksSpan, nowMs) : null;
  const openPrizes = openTvPrizes(candidates, prizePicks);
  const ranked = rankTvSportsGames({
    games,
    pickCounts: params.pickCounts,
    timeZone,
    nowMs,
    upcomingNflUntilMs: params.nflWeekEndMs,
    pickStates: states,
    prizeGameKeys: new Set(openPrizes.flatMap((prize) => [...prize.gameKeys])),
    homeSpreads: spreads?.homeSpreads,
    rightSides: params.rightSides,
  });
  if (ranked.length === 0) return null;

  const prize = tvPrizeForBoard(openPrizes, ranked.slice(0, TV_PICKEM_BOARD_SIZE));
  const canPick = ranked.filter((game) => states.get(game.key)?.pickable);
  const toPick = canPick.find((game) => prize?.gameKeys.has(game.key)) ?? canPick[0];
  const sportKey = toPick ? games.find((game) => game.key === toPick.key)?.sportKey : undefined;
  return {
    games: ranked,
    nflWeek: nflWeekLabelOf(ranked.slice(0, TV_PICKEM_BOARD_SIZE), games, nflWeeks),
    leaders: params.leaders,
    prize: prize ? { headline: prize.headline, how: prize.how } : null,
    pickGame: sportKey ? tvPickGameOf(sportKey) : null,
    opensAt: toPick ? null : opensAt,
  };
};
