import "server-only";

import { canScheduleCrowdSourced } from "@/lib/crowdSourced/flags";
import { nightTeamLabel } from "@/lib/crowdSourced/nights/names";
import { firstNightDate, getPlayedNight, listPlayedNights, type PlayedNight } from "@/lib/crowdSourced/server/nightResults";
import { ResultsNotFoundError } from "@/lib/results/errors";
import { loadUsernames } from "@/lib/results/playerNames";
import type { ResultsAdapter, ResultsGameRow } from "@/lib/results/types";

// Crowd Sourced game nights on the Results page (docs/crowd-sourced-plan.md Phase 14). gameKey = the night's id. A night
// is listed once it is over; its card names the winning team (the name it chose, D144, else its list name), and its standings list each player with
// their team's place and total. No breakdown: what anyone answered is never shown to a partner.
//
// INERT while game nights are off: nothing is read, and a game's address is a 404.
//
// COST, on demand: a page is one read (+ one index probe for the first date); a game is one read and one usernames read.

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** More nights than a bar has in a day, so the last date on a page is whole. */
const NIGHTS_PER_DAY = 24;

const players = (night: PlayedNight) => night.members.filter((member) => member.games > 0);
const standingOf = (night: PlayedNight, team: string) => night.result.standings.find((standing) => standing.team === team) ?? null;

const gameRow = (night: PlayedNight): ResultsGameRow => ({
  competitionId: "crowd_sourced",
  gameKey: night.id,
  date: night.date,
  startsAt: night.startsAt,
  title: night.title,
  playerCount: players(night).length,
  inProgress: false,
  winners: night.result.winners.map((team) => nightTeamLabel(night.teamNames.find(({ id }) => id === team) ?? { name: -1 })),
  topScore: standingOf(night, night.result.winners[0] ?? "")?.total ?? 0,
});

const listGames: ResultsAdapter["listGames"] = async ({ venueId, before, limit, withFirstGameDate }) => {
  if (!canScheduleCrowdSourced()) return { games: [], exhausted: true, ...(withFirstGameDate ? { firstGameDate: null } : {}) };
  const asked = limit + NIGHTS_PER_DAY;
  const [nights, firstGameDate] = await Promise.all([
    listPlayedNights(venueId, before, asked),
    withFirstGameDate ? firstNightDate(venueId) : Promise.resolve(null),
  ]);
  const last = nights[limit - 1]?.date ?? null;
  const page = last === null ? nights : nights.filter((night, index) => index < limit || night.date === last);
  return {
    games: page.map(gameRow),
    exhausted: page.length === nights.length && nights.length < asked,
    ...(withFirstGameDate ? { firstGameDate } : {}),
  };
};

const getStandings: ResultsAdapter["getStandings"] = async ({ venueId, gameKey }) => {
  const night = canScheduleCrowdSourced() && UUID_PATTERN.test(gameKey) ? await getPlayedNight(venueId, gameKey) : null;
  if (!night) throw new ResultsNotFoundError("That game wasn't found.");
  const names = await loadUsernames(players(night).map((member) => member.userId));
  const rows = players(night)
    .map((member) => ({ standing: standingOf(night, member.team), username: names.get(member.userId) ?? null }))
    .flatMap(({ standing, username }) => (standing && standing.total > 0 ? [{ place: standing.place, score: standing.total, username }] : []))
    .sort((a, b) => a.place - b.place || (a.username ?? "~").localeCompare(b.username ?? "~"));
  return {
    game: gameRow(night),
    // Competition rank, by team: everyone on the first team is 1st.
    standings: rows.map((row) => ({
      rank: rows.findIndex((other) => other.place === row.place) + 1, username: row.username, score: row.score, entry: null,
    })),
  };
};

export const gameNightResultsAdapter: ResultsAdapter = { id: "crowd_sourced", listGames, getStandings };
