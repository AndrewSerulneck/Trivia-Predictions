import type { NightView } from "@/lib/crowdSourced/nights/live";
import { nightTeamLabel } from "@/lib/crowdSourced/nights/names";
import type { NightState } from "@/lib/crowdSourced/nights/shapes";
import { owedGames, standings, targetNow } from "@/lib/crowdSourced/nights/standings";
import { CROWD_SOURCED_NIGHT as NIGHT, CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

export interface NightPerson {
  memberId: string;
  name: string;
  seenAt: number;
}

/** The only builder of what phones see of a night. Copied out field by field: the seed must not leave the server. */
export const nightView = (id: string, state: NightState, people: readonly NightPerson[], nowMs: number): NightView => {
  const rows = state.result?.standings ?? standings(state);
  const nameOf = (team: string): string => nightTeamLabel(state.teams.find((t) => t.id === team) ?? { name: -1 });
  return {
    id,
    version: state.version,
    phase: state.phase,
    startsAt: state.startsAt,
    deadlineAt: state.deadlineAt,
    round: state.round,
    teams: state.teams.map((team) => {
      const row = rows.find((r) => r.team === team.id);
      const game = state.games.find((g) => !g.result && g.teams.includes(team.id));
      // Named only until its first game starts (D144).
      const nameable = state.phase !== "over" && !state.games.some((g) => g.teams.includes(team.id));
      return {
        id: team.id,
        name: nameOf(team.id),
        named: (team.chosen ?? null) !== null,
        namer: nameable ? team.namer ?? state.members.find((m) => m.team === team.id && !m.left)?.id ?? null : null,
        members: state.members
          .filter((m) => m.team === team.id && !m.left)
          .flatMap((m) => {
            const person = people.find((p) => p.memberId === m.id);
            // A deleted account leaves its place in the state, and nothing to show.
            return person ? [{ id: m.id, name: person.name, here: nowMs - person.seenAt <= RULES.awayAfterMs }] : [];
          }),
        place: row?.place ?? state.teams.length,
        total: row?.total ?? 0,
        games: row?.games ?? 0,
        owed: owedGames(state, team.id),
        gameId: game?.id ?? null,
        against: game ? nameOf(game.teams[0] === team.id ? game.teams[1] : game.teams[0]) : null,
        extra: game?.extraFor === team.id,
      };
    }),
    result: state.result ? { reason: state.result.reason, winners: [...state.result.winners] } : null,
    canAdd: state.phase !== "over" && state.teams.length < NIGHT.teamsMax && targetNow(state) > 0,
  };
};
