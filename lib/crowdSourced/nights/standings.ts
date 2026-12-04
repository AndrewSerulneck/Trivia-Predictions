import { CROWD_SOURCED_NIGHT as NIGHT } from "@/lib/crowdSourced/rules";
import type { NightGame, NightStanding, NightState } from "@/lib/crowdSourced/nights/shapes";

const sideOf = (game: NightGame, team: string): 0 | 1 => (game.teams[0] === team ? 0 : 1);

/** The games that count for a team: the ones it was in that are over, less an extra one. */
export const countedGames = (state: Pick<NightState, "games">, team: string): NightGame[] =>
  state.games.filter((g) => g.teams.includes(team) && g.extraFor !== team && g.result !== null);

/**
 * A team whose opponents walked out didn't get to finish scoring, so it gets its average from the games it did play, if
 * that is more than it had. A team that walked out keeps what it had.
 */
const credited = (games: readonly NightGame[], team: string): number => {
  const points = (g: NightGame): number => g.result?.scores[sideOf(g, team)] ?? 0;
  const cutShort = (g: NightGame): boolean => g.result?.reason === "forfeit" && g.result.stayed === team;
  const whole = games.filter((g) => !cutShort(g));
  const average = whole.length ? Math.round(whole.reduce((sum, g) => sum + points(g), 0) / whole.length) : 0;
  return games.reduce((sum, g) => sum + (cutShort(g) ? Math.max(points(g), average) : points(g)), 0);
};

/** Every team that has played or still can, best first. Level on points and on Closing Time is level. */
export const standings = (state: Pick<NightState, "games" | "teams">): NightStanding[] => {
  const rows = state.teams
    .map(({ id, name }) => {
      const games = countedGames(state, id);
      return {
        team: id,
        name,
        total: credited(games, id),
        closing: games.reduce((sum, g) => sum + (g.result?.closing[sideOf(g, id)] ?? 0), 0),
        games: games.length,
        finished: games.filter((g) => g.result?.reason === "played").length,
        walkedOut: games.filter((g) => g.result?.reason === "forfeit" && g.result.stayed !== id).length,
      };
    })
    .sort((a, b) => b.total - a.total || b.closing - a.closing || a.name - b.name);
  return rows.map((row) => ({
    team: row.team,
    place: rows.findIndex((r) => r.total === row.total && r.closing === row.closing) + 1,
    total: row.total,
    closing: row.closing,
    games: row.games,
    finished: row.finished,
    walkedOut: row.walkedOut,
  }));
};

/** First place, among teams that played. More than one when they are level on everything. */
export const winnersOf = (rows: readonly NightStanding[]): string[] => rows.filter((r) => r.place === 1 && r.games > 0).map((r) => r.team);

/** Games a team still has to play. One being played now counts as played. */
export const owedGames = (state: Pick<NightState, "games" | "teams">, team: string): number => {
  const { target } = state.teams.find((t) => t.id === team) ?? { target: 0 };
  return Math.max(0, target - state.games.filter((g) => g.teams.includes(team) && g.extraFor !== team).length);
};

/** What a team that walks in now would get to play. */
export const targetNow = (state: Pick<NightState, "round">): number => Math.max(0, NIGHT.gamesPerTeam - state.round);
