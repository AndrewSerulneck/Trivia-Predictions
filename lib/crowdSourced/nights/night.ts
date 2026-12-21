import { NIGHT_TEAM_NAMES, nightTeamLabel } from "@/lib/crowdSourced/nights/names";
import { pairRound, type PairingTeam } from "@/lib/crowdSourced/nights/pairing";
import type { NightGame, NightGameResult, NightMember, NightResult, NightState, NightTeam } from "@/lib/crowdSourced/nights/shapes";
import { owedGames, standings, targetNow, winnersOf } from "@/lib/crowdSourced/nights/standings";
import { seededRandom, seededShuffle } from "@/lib/crowdSourced/random";
import { CROWD_SOURCED_NIGHT as NIGHT, CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { sameTeamName, shapeTeamName } from "@/lib/crowdSourced/teamName";

/**
 * A whole game night, as one pure function (docs/crowd-sourced-plan.md §9): who sits with whom, when a round starts and
 * who plays it, and how the night ends. No I/O, clock or randomness (the seed is set when the night is opened). Nothing
 * runs by itself: every change is somebody's request, and the facts say what is true at that moment.
 */
export interface NightFacts {
  nowMs: number;
  /** This evening as the partner's calendar has it now. Null: it isn't on it any more. */
  window: { startsAt: number; endsAt: number } | null;
  /** The latest sign of each member, and whether they're in a game that isn't this night's. */
  members: Readonly<Record<string, { seenAt: number; busy: boolean }>>;
  /** The night's games that are over. */
  ended: Readonly<Record<string, NightGameResult>>;
  /** Ids for the games a round may need, unused ones. */
  gameIds: readonly string[];
}

/** `team`: one that exists, or null for a new one. */
export type NightEvent =
  | { type: "sit"; memberId: string; team: string | null }
  | { type: "leave"; memberId: string }
  /** Names the member's team (D144). `name` is already cleaned and checked by the server's word lists. */
  | { type: "name"; memberId: string; name: string }
  | { type: "tick" };

export type NightReject =
  | "already_played" | "bad_event" | "full" | "no_team" | "no_change" | "not_in_night" | "not_namer" | "over" | "started"
  | "taken" | "too_late";

export interface NightOutcome {
  state: NightState;
  /** Games that start with this change, for the server to make. */
  started: NightGame[];
  /** Set only when nothing changed. */
  reason?: NightReject;
}

export const openNight = (input: { seed: number; startsAt: number; endsAt: number; nowMs: number }): NightState => ({
  schema: 1,
  version: 1,
  seed: input.seed,
  phase: "waiting",
  startsAt: input.startsAt,
  endsAt: input.endsAt,
  phaseStartedAt: input.nowMs,
  deadlineAt: input.startsAt,
  readyAt: null,
  round: 0,
  missingSince: null,
  hold: null,
  teams: [],
  members: [],
  games: [],
  result: null,
});

const copy = (state: NightState): NightState => ({
  ...state,
  teams: state.teams.map((t) => ({ ...t })),
  members: state.members.map((m) => ({ ...m })),
  games: state.games.map((g) => ({ ...g })),
});

const factsOf = (facts: NightFacts, id: string): { seenAt: number; busy: boolean } | null =>
  Object.prototype.hasOwnProperty.call(facts.members, id) ? facts.members[id] : null;

const seenWithin = (facts: NightFacts, member: NightMember, ms: number): boolean => {
  const now = factsOf(facts, member.id);
  return !member.left && now !== null && !now.busy && facts.nowMs - now.seenAt <= ms;
};

/** Somebody on it has the page open. */
export const teamIsHere = (state: NightState, facts: NightFacts, team: string): boolean =>
  state.members.some((m) => m.team === team && seenWithin(facts, m, RULES.awayAfterMs));

/** A team owed a game whose phones have all just gone quiet: locked, or a trip to the bar. */
const nearlyHere = (state: NightState, facts: NightFacts): boolean =>
  state.teams.some((t) =>
    owedGames(state, t.id) > 0 &&
    !teamIsHere(state, facts, t.id) &&
    state.members.some((m) => m.team === t.id && seenWithin(facts, m, NIGHT.seatWithinMs)));

const teamOf = (state: NightState, id: string): NightTeam | undefined => state.teams.find((t) => t.id === id);

const sitting = (state: NightState, team: string): NightMember[] => state.members.filter((m) => m.team === team && !m.left);

const opponentsOf = (state: NightState, team: string): string[] =>
  state.games.filter((g) => g.teams.includes(team)).map((g) => (g.teams[0] === team ? g.teams[1] : g.teams[0]));

/** Teams a round could be made of, as the pairing needs them. */
const candidates = (state: NightState, facts: NightFacts): PairingTeam[] => {
  const totals = standings(state);
  return state.teams
    .filter((t) => teamIsHere(state, facts, t.id))
    .map((t) => ({
      id: t.id,
      owed: owedGames(state, t.id),
      byes: t.byes,
      satOut: t.outRound > 0 && t.outRound === state.round,
      total: totals.find((row) => row.team === t.id)?.total ?? 0,
      opponents: opponentsOf(state, t.id),
    }));
};

const canPlay = (teams: readonly PairingTeam[]): boolean => teams.length > 1 && teams.some((t) => t.owed > 0);

const finish = (state: NightState, facts: NightFacts, reason: NightResult["reason"]): void => {
  const rows = standings(state);
  state.phase = "over";
  state.phaseStartedAt = facts.nowMs;
  // The night is kept for the partner's Results; who typed its names isn't (privacy page: "within two days").
  for (const team of state.teams) team.namer = null;
  state.deadlineAt = null;
  state.readyAt = null;
  state.result = { reason: reason === "played" && !state.games.length ? "no_show" : reason, winners: winnersOf(rows), standings: rows, rounds: state.round };
};

// ---------------------------------------------------------------------------------------------------------------------
// Sitting down and leaving

/**
 * The fixed list in an order of this night's own, so the same names don't always go first. A name another team goes by,
 * from the list or chosen, isn't free; one a team has left for a name of its own is.
 */
const freeName = (state: NightState): number => {
  const order = seededShuffle(Array.from({ length: NIGHT.teamsMax }, (_, i) => i), seededRandom(state.seed));
  return order.find((name) => !state.teams.some((t) => sameTeamName(nightTeamLabel(t), NIGHT_TEAM_NAMES[name] ?? ""))) ?? 0;
};

/**
 * Who may name each team (D144, as D145 for a pick-up game). A named team keeps its namer, gone or not, so nobody else can
 * change it; one never named passes to whoever has been on it longest.
 */
const settleNamers = (state: NightState): void => {
  for (const team of state.teams) {
    const on = sitting(state, team.id);
    if ((team.chosen ?? null) !== null || on.some((m) => m.id === team.namer)) continue;
    team.namer = on[0]?.id ?? null;
  }
};

/** A team nobody is on any more, and that never played, was never there. */
const dropEmptyTeams = (state: NightState): void => {
  state.teams = state.teams.filter((t) => sitting(state, t.id).length > 0 || state.games.some((g) => g.teams.includes(t.id)));
  state.members = state.members.filter((m) => teamOf(state, m.team));
};

const sit = (state: NightState, event: Extract<NightEvent, { type: "sit" }>): NightReject | null => {
  const mine = state.members.find((m) => m.id === event.memberId);
  const staying = mine !== undefined && event.team === mine.team;
  // Teams stay together all night: nobody plays for two of them.
  if (mine?.played && !staying) return "already_played";
  if (staying && !mine.left) return "no_change";
  if (event.team === null) {
    if (targetNow(state) < 1) return "too_late";
    if (state.teams.length >= NIGHT.teamsMax) return "full";
    // A player alone on a team they made gets the same thing back.
    if (mine && !mine.left && sitting(state, mine.team).length === 1) return "no_change";
    const id = `t${1 + Math.max(0, ...state.teams.map((t) => Number(t.id.slice(1))))}`;
    state.teams.push({ id, name: freeName(state), chosen: null, namer: event.memberId, target: targetNow(state), byes: 0, outRound: 0 });
    place(state, event.memberId, id);
  } else {
    if (!teamOf(state, event.team)) return "no_team";
    if (sitting(state, event.team).length >= RULES.teamMax) return "full";
    place(state, event.memberId, event.team);
  }
  dropEmptyTeams(state);
  settleNamers(state);
  return null;
};

const place = (state: NightState, id: string, team: string): void => {
  const mine = state.members.find((m) => m.id === id);
  if (mine) Object.assign(mine, { team, left: false });
  else state.members.push({ id, team, left: false, played: false });
};

const leave = (state: NightState, memberId: string): NightReject | null => {
  const mine = state.members.find((m) => m.id === memberId);
  if (!mine || mine.left) return "not_in_night";
  mine.left = true;
  dropEmptyTeams(state);
  settleNamers(state);
  return null;
};

/** Until the team's first game starts, by the member who may (D144). Not another team's name, in any spelling. */
const nameTeam = (state: NightState, event: Extract<NightEvent, { type: "name" }>): NightReject | null => {
  const mine = state.members.find((m) => m.id === event.memberId && !m.left);
  const team = mine && teamOf(state, mine.team);
  if (!mine || !team) return "not_in_night";
  // A night stored before names has nobody named to do it yet.
  settleNamers(state);
  if (team.namer !== mine.id) return "not_namer";
  if (state.games.some((g) => g.teams.includes(team.id))) return "started";
  const text = event.name;
  if (typeof text !== "string" || !text || shapeTeamName(text) !== text || [...text].length > RULES.teamNameMaxChars) return "bad_event";
  if (state.teams.some((t) => t.id !== team.id && sameTeamName(text, nightTeamLabel(t)))) return "taken";
  if (team.chosen === text) return "no_change";
  team.chosen = text;
  return null;
};

// ---------------------------------------------------------------------------------------------------------------------
// Rounds

const startRound = (state: NightState, facts: NightFacts): NightGame[] => {
  const round = pairRound(candidates(state, facts), state.seed + state.round + 1);
  if (!round || round.pairs.length > facts.gameIds.length) return [];
  state.round += 1;
  const games = round.pairs.map(({ teams, extraFor }, i): NightGame => ({ id: facts.gameIds[i], round: state.round, teams, extraFor, result: null }));
  state.games.push(...games);
  for (const team of state.teams) if (round.sitsOut.includes(team.id)) Object.assign(team, { byes: team.byes + 1, outRound: state.round });
  for (const game of games) for (const member of seatedIn(state, facts, game)) member.played = true;
  state.phase = "playing";
  state.phaseStartedAt = facts.nowMs;
  state.deadlineAt = null;
  state.readyAt = null;
  state.hold = null;
  return games;
};

/** Who gets a seat in a game that is starting. A trip to the bar doesn't lose it; another game does. */
export const seatedIn = (state: NightState, facts: NightFacts, game: NightGame): NightMember[] =>
  state.members.filter((m) => game.teams.includes(m.team) && seenWithin(facts, m, NIGHT.seatWithinMs));

/** When the next round may start: at its time, and not before everyone has had a moment since there were two teams. */
const startTime = (state: NightState): number =>
  Math.max(state.phase === "waiting" ? state.startsAt : state.phaseStartedAt + NIGHT.breakMs, state.readyAt === null ? 0 : state.readyAt + NIGHT.settleMs);

/**
 * Since when a team has been missing, between rounds (F19). It counts only time somebody watched: a phone open on the night
 * asks every 20 s, so a gap longer than the wait plus "away" had nobody here, and the count starts again from now.
 */
const missingSince = (state: NightState, ready: boolean, nowMs: number): number | null => {
  // Always null when a round starts (it needs two teams), so each break begins with none.
  if (ready) return null;
  const since = state.missingSince ?? null;
  return since === null || nowMs > since + NIGHT.noShowMs + RULES.awayAfterMs ? nowMs : since;
};

/** Written only when it differs, so a night stored without the field isn't rewritten for nothing. */
const setMissing = (state: NightState, since: number | null): void => {
  if ((state.missingSince ?? null) !== since) state.missingSince = since;
};

/**
 * When the round that is due starts (F27): at its time, or, once a round, up to `holdMs` later for a team owed a game whose
 * phones have just gone quiet. It starts the moment that team is back. Once a round, so it is bounded without a clock.
 */
const holdFor = (state: NightState, facts: NightFacts, at: number): number => {
  const round = state.round + 1;
  const hold = state.hold ?? null;
  if (hold?.round === round) return nearlyHere(state, facts) ? Math.max(at, hold.until) : at;
  if (!nearlyHere(state, facts)) return at;
  state.hold = { round, until: at + NIGHT.holdMs };
  return state.hold.until;
};

/**
 * Everyone has gone (D138): nobody in the night heard from for `quietEndMs`. With no phone open, only the Prize sweep asks,
 * every few minutes and marking nobody, so `missingSince` never counts; this is what ends such a night.
 */
const everyoneGone = (state: NightState, facts: NightFacts): boolean =>
  !state.members.some((m) => seenWithin(facts, m, NIGHT.quietEndMs));

const betweenRounds = (state: NightState, facts: NightFacts): NightGame[] => {
  const teams = candidates(state, facts);
  const ready = canPlay(teams);
  // A night plays until it's done (D138): the calendar's end stops nothing. Only the wait for a second team is limited;
  // two teams that are here by then still get their round, which starts within the settle and the one hold.
  if (state.phase === "waiting" && !ready && facts.nowMs >= state.startsAt + NIGHT.firstRoundWithinMinutes * 60_000) {
    finish(state, facts, "played");
    return [];
  }
  if (state.phase === "break") {
    const owed = state.teams.filter((t) => owedGames(state, t.id) > 0);
    const since = missingSince(state, ready, facts.nowMs);
    setMissing(state, since);
    if (owed.length === 0 || (since !== null && facts.nowMs >= since + NIGHT.noShowMs) || everyoneGone(state, facts)) {
      finish(state, facts, "played");
      return [];
    }
  }
  if (ready !== (state.readyAt !== null)) state.readyAt = ready ? facts.nowMs : null;
  const at = startTime(state);
  const startAt = ready && facts.nowMs >= at ? holdFor(state, facts, at) : at;
  // Nothing to count down to once the time has passed and there is nobody to play.
  state.deadlineAt = ready || at > facts.nowMs ? startAt : null;
  return ready && facts.nowMs >= startAt ? startRound(state, facts) : [];
};

const endRound = (state: NightState, facts: NightFacts): void => {
  state.phase = "break";
  state.phaseStartedAt = facts.nowMs;
  state.readyAt = null;
};

const settleGames = (state: NightState, facts: NightFacts): void => {
  for (const game of state.games) {
    if (!game.result && Object.prototype.hasOwnProperty.call(facts.ended, game.id)) game.result = facts.ended[game.id];
  }
};

const followCalendar = (state: NightState, facts: NightFacts): void => {
  const { window } = facts;
  if (!window) {
    // A round being played is finished. After that, the partner's word counts.
    if (state.phase !== "playing") finish(state, facts, "cancelled");
    return;
  }
  // A night that has started keeps its start. The end is the calendar's block (D139), kept for the Prize sweep; it stops nothing.
  if (state.phase === "waiting") state.startsAt = window.startsAt;
  state.endsAt = window.endsAt;
};

export const reduceNight = (before: NightState, event: NightEvent, facts: NightFacts): NightOutcome => {
  const reject = (reason: NightReject): NightOutcome => ({ state: before, started: [], reason });
  if (before.phase === "over") return reject("over");
  const state = copy(before);
  settleGames(state, facts);
  if (state.phase === "playing" && state.games.every((g) => g.result)) endRound(state, facts);
  followCalendar(state, facts);

  if (state.phase !== "over") {
    const reason =
      event.type === "sit" ? sit(state, event) : event.type === "leave" ? leave(state, event.memberId) : event.type === "name" ? nameTeam(state, event) : null;
    if (reason) return reject(reason);
  } else if (event.type === "sit" || event.type === "name") {
    // The next tick writes it down.
    return reject("over");
  }
  const started = state.phase === "waiting" || state.phase === "break" ? betweenRounds(state, facts) : [];
  const outcome = settle(before, state);
  return outcome.reason ? outcome : { ...outcome, started };
};

/** Whether anything that is kept actually changed. */
const settle = (before: NightState, state: NightState): NightOutcome =>
  JSON.stringify(before) === JSON.stringify(state)
    ? { state: before, started: [], reason: "no_change" }
    : { state: { ...state, version: before.version + 1 }, started: [] };
