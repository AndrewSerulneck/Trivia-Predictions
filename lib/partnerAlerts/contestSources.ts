import "server-only";

import { bracketPrizePlaces } from "@/lib/bracketPrizeAwards";
import { BRACKET_PRIZE_DEFINITION_ID, bracketPrizeCycleStart, bracketPrizeKey } from "@/lib/bracketPrizes";
import { BRACKET_KINDS, type BracketGender } from "@/lib/brackets/tree";
import { canScheduleCrowdSourced } from "@/lib/crowdSourced/flags";
import { nightTeamLabel } from "@/lib/crowdSourced/nights/names";
import { listNightsEndedSince } from "@/lib/crowdSourced/server/nightResults";
import { CROWD_SOURCED_PRIZE_DEFINITION_ID } from "@/lib/crowdSourcedPrizes";
import { findEndedOccurrences } from "@/lib/liveShowdownEngine";
import { loadLiveTriviaWeekTotals } from "@/lib/liveTriviaWeekTotals";
import { rankScorers } from "@/lib/ownerHistoryDisplay";
import { bracketGameTitle, bracketResultsGameKey } from "@/lib/results/adapters/bracket";
import { liveTriviaGameKey } from "@/lib/results/adapters/liveTrivia";
import type { ResultsCompetitionId } from "@/lib/results/competitions";
import { LIVE_TRIVIA_REWARD_DEFINITION_ID } from "@/lib/rewardDefinitions";
import { isBracketsEnabled, isBracketsRehearsalEnabled, isSeasonalAdminMenuOpen, isSquaresEnabled, isSquaresRehearsalEnabled } from "@/lib/seasonalGames";
import { SQUARES_PRIZE_DEFINITION_ID } from "@/lib/squaresPrizes";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// The games that just finished, for the "contest won" alerts (lib/partnerAlerts/contestSweep.ts). A contest is a game on the
// Partner Dashboard's Game Results (P5): one source here per lib/results/competitions.ts entry, named with the same game
// key and won by the same people that page shows. A game whose page is off has no source running, and reads nothing.
//
// A NEW CONTEST: add its source to CONTEST_SOURCES (the Record type asks for it).

export type ContestWinners = {
  userIds: string[];
  /** A game night is won by teams: what the alert says instead of usernames. */
  teamNames?: string[];
};

export type FinishedContest = {
  competitionId: ResultsCompetitionId;
  venueId: string;
  /** As on Game Results. */
  gameKey: string;
  /** Said instead of the competition's label, where its games are told apart by title (`usesGameTitle`). */
  gameTitle?: string;
  endedMs: number;
  /** Its prizes may not all be awarded yet, so whether P14 applies isn't known. */
  prizesPending: boolean;
  /** Which prizes are this game's own (P14): this definition, with a cycle in [fromMs, toMs]. */
  prize: { definitionId: string; winCondition: "game_winner" | "ranked_places"; fromMs: number; toMs: number };
  /** Its prizes always go to its winner, so one prize settles P14 without reading the scores. */
  prizeGoesToWinner?: boolean;
  winners: () => Promise<ContestWinners>;
};

export type ContestSourceContext = {
  nowMs: number;
  /** Only games that ended (or settled) after this. */
  sinceMs: number;
  /** The Live Trivia prize sweep of this same run finished without an error. */
  liveTriviaPrizesSettled: boolean;
  /** The venues that have a partner. */
  partnerVenueIds: () => Promise<ReadonlySet<string>>;
};

const PAGE = 1000;

const client = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

const iso = (ms: number): string => new Date(ms).toISOString();

/** Everyone on the top score; nobody when nobody scored. */
const topScorers = (totals: ReadonlyArray<{ userId: string; points: number }>): string[] =>
  rankScorers(totals.map((row) => ({ ...row, reachedAt: null }))).flatMap(({ rank, row }) => (rank === 1 ? [row.userId] : []));

/** Live Trivia has no "game over" event: its games are the schedules' windows that have closed. One schedules read. */
const liveTrivia = async ({ nowMs, sinceMs, liveTriviaPrizesSettled }: ContestSourceContext): Promise<FinishedContest[]> =>
  (await findEndedOccurrences(nowMs, nowMs - sinceMs)).map((game) => ({
    competitionId: "live_trivia",
    venueId: game.venueId,
    gameKey: liveTriviaGameKey(game.scheduleId, game.occurrenceDate),
    endedMs: game.endMs,
    prizesPending: !liveTriviaPrizesSettled,
    // A game-winner prize's cycle is the game's own start. A weekly prize is a different win (P14).
    prize: { definitionId: LIVE_TRIVIA_REWARD_DEFINITION_ID, winCondition: "game_winner", fromMs: game.startMs, toMs: game.startMs },
    prizeGoesToWinner: true,
    winners: async () => ({
      userIds: topScorers(
        (await loadLiveTriviaWeekTotals([{ scheduleId: game.scheduleId, occurrenceDate: game.occurrenceDate }])).map((row) => ({
          userId: row.userId, points: row.totalPoints,
        })),
      ),
    }),
  }));

type SquaresEventRow = {
  id: string;
  kickoff_at: string;
  completed_at: string;
  boards: Array<{
    venue_id: string;
    results: Array<{ user_id: string | null; points: number; voided_at: string | null; prize_checked_at: string | null }>;
  }>;
};

/** Super Bowl Squares: every venue's board of an event just completed, won on the points its squares paid. */
const squares = async ({ nowMs, sinceMs }: ContestSourceContext): Promise<FinishedContest[]> => {
  if (!isSquaresEnabled() || !(isSeasonalAdminMenuOpen("squares", new Date(nowMs)) || isSquaresRehearsalEnabled())) return [];
  const { data, error } = await client()
    .from("squares_events")
    .select("id, kickoff_at, completed_at, boards:squares_boards(venue_id, results:squares_results(user_id, points, voided_at, prize_checked_at))")
    .gte("completed_at", iso(sinceMs))
    .returns<SquaresEventRow[]>();
  if (error) throw new Error(error.message || "Failed to load finished Squares games.");
  return (data ?? []).flatMap((event) =>
    event.boards.map((board): FinishedContest => {
      const won = board.results.flatMap((row) => (row.user_id && !row.voided_at ? [{ ...row, user_id: row.user_id }] : []));
      const points = new Map<string, number>();
      for (const row of won) points.set(row.user_id, (points.get(row.user_id) ?? 0) + (Number(row.points) || 0));
      // Each moment's prize is its own cycle, in the seconds after the kickoff minute (squaresPrizeCycleStart).
      const fromMs = Math.floor(Date.parse(event.kickoff_at) / 60_000) * 60_000;
      return {
        competitionId: "squares",
        venueId: board.venue_id,
        gameKey: event.id,
        endedMs: Date.parse(event.completed_at),
        prizesPending: won.some((row) => !row.prize_checked_at),
        prize: { definitionId: SQUARES_PRIZE_DEFINITION_ID, winCondition: "game_winner", fromMs, toMs: fromMs + 59_999 },
        winners: async () => ({ userIds: topScorers([...points].map(([userId, total]) => ({ userId, points: total }))) }),
      };
    }),
  );
};

type BracketRow = { id: string; gender: BracketGender; created_at: string; championship_total: number | null; season: number; purpose: "live" | "rehearsal"; prizes_settled_at: string };
type BracketEntryRow = { id: string; venue_id: string; user_id: string; score: number; tiebreaker: number | null; submitted_at: string };

/** One bracket's scoring entries at the venues that have a partner, a page at a time. */
const bracketEntries = async (tournamentId: string, kind: string, venueIds: string[]): Promise<BracketEntryRow[]> => {
  const rows: BracketEntryRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client()
      .from("bracket_entries")
      .select("id, venue_id, user_id, score, tiebreaker, submitted_at")
      .eq("tournament_id", tournamentId).eq("kind", kind).in("venue_id", venueIds).gt("score", 0)
      .order("venue_id").order("score", { ascending: false }).order("id")
      .range(from, from + PAGE - 1)
      .returns<BracketEntryRow[]>();
    if (error) throw new Error(error.message || "Failed to load bracket entries.");
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
};

/** March Madness: every bracket of a tournament whose prizes were just settled. */
const bracket = async ({ nowMs, sinceMs, partnerVenueIds }: ContestSourceContext): Promise<FinishedContest[]> => {
  if (!isBracketsEnabled() || !(isSeasonalAdminMenuOpen("bracket", new Date(nowMs)) || isBracketsRehearsalEnabled())) return [];
  const { data, error } = await client()
    .from("bracket_tournaments")
    .select("id, gender, season, purpose, created_at, championship_total, prizes_settled_at")
    .gte("prizes_settled_at", iso(sinceMs))
    .returns<BracketRow[]>();
  if (error) throw new Error(error.message || "Failed to load finished brackets.");
  const contests: FinishedContest[] = [];
  for (const tournament of data ?? []) {
    // A tournament's alerts are written together: one means they all are.
    const { data: written, error: writtenError } = await client()
      .from("partner_alerts").select("id").like("dedupe_key", `contest_won:bracket:${tournament.id}:%`).limit(1);
    if (writtenError) throw new Error(writtenError.message || "Failed to load bracket alerts.");
    if ((written ?? []).length > 0) continue;
    const venueIds = [...(await partnerVenueIds())];
    if (venueIds.length === 0) return [];
    for (const kind of BRACKET_KINDS) {
      const byVenue = new Map<string, BracketEntryRow[]>();
      for (const entry of await bracketEntries(tournament.id, kind, venueIds)) {
        byVenue.set(entry.venue_id, [...(byVenue.get(entry.venue_id) ?? []), entry]);
      }
      const cycleMs = bracketPrizeCycleStart(tournament.created_at, bracketPrizeKey(tournament.gender, kind))?.getTime() ?? 0;
      for (const [venueId, entries] of byVenue) {
        contests.push({
          competitionId: "bracket",
          venueId,
          gameKey: bracketResultsGameKey(tournament.id, kind),
          gameTitle: bracketGameTitle(tournament, kind),
          endedMs: Date.parse(tournament.prizes_settled_at),
          prizesPending: false,
          prize: { definitionId: BRACKET_PRIZE_DEFINITION_ID, winCondition: "ranked_places", fromMs: cycleMs, toMs: cycleMs },
          winners: async () => ({ userIds: bracketPrizePlaces(entries, tournament.championship_total, 1, null).places.map((place) => place.userId) }),
        });
      }
    }
  }
  return contests;
};

/** Crowd Sourced game nights, won by a team. Table games are not contests (P5). */
const gameNights = async ({ sinceMs }: ContestSourceContext): Promise<FinishedContest[]> => {
  if (!canScheduleCrowdSourced()) return [];
  return (await listNightsEndedSince(iso(sinceMs))).map((night) => {
    const startMs = Date.parse(night.startsAt);
    const won = new Set(night.result.winners);
    return {
      competitionId: "crowd_sourced",
      venueId: night.venueId,
      gameKey: night.id,
      endedMs: Date.parse(night.endedAt),
      prizesPending: !night.prizesChecked,
      prize: { definitionId: CROWD_SOURCED_PRIZE_DEFINITION_ID, winCondition: "game_winner", fromMs: startMs, toMs: startMs },
      winners: async () => ({
        userIds: night.members.flatMap((member) => (won.has(member.team) ? [member.userId] : [])),
        teamNames: night.result.winners.map((team) => nightTeamLabel(night.teamNames.find(({ id }) => id === team) ?? { name: -1 })),
      }),
    };
  });
};

export const CONTEST_SOURCES: Record<ResultsCompetitionId, (context: ContestSourceContext) => Promise<FinishedContest[]>> = {
  live_trivia: liveTrivia,
  squares,
  bracket,
  crowd_sourced: gameNights,
};
