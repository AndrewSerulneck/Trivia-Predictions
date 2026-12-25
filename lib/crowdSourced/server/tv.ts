import "server-only";

import { createHash } from "node:crypto";
import { broadcastPrivate } from "@/lib/liveGameBroadcast";
import { areNightsOpenAt, isCrowdSourcedOpenAt, isCrowdSourcedPrizesEnabled, isCrowdSourcedReachable } from "@/lib/crowdSourced/flags";
import { TV_EVENT, tvChannel, type People } from "@/lib/crowdSourced/live";
import { nightView } from "@/lib/crowdSourced/nights/show";
import { nightTeamLabel } from "@/lib/crowdSourced/nights/names";
import { CROWD_SOURCED_TV as TV } from "@/lib/crowdSourced/rules";
import type { NightState } from "@/lib/crowdSourced/nights/shapes";
import { readTv, readTvPick, type TvGameRow, type TvPickRow, type TvRow } from "@/lib/crowdSourced/server/store";
import { teamLabel } from "@/lib/crowdSourced/teamName";
import type { CrowdSourcedTv, CrowdSourcedTvGame, CrowdSourcedTvNight } from "@/lib/crowdSourced/tv";
import { TEAM_IDS, type GameState } from "@/lib/crowdSourced/types";
import { tvView } from "@/lib/crowdSourced/view";
import { NO_GROUP_GAMES, type TvGroupGames } from "@/lib/tvGroupGames";

// The bar's TV (docs/crowd-sourced-plan.md Phase 15). One read (`readTv`), and only when somebody anywhere can play.
// The TV only looks: nothing here moves a game or a night on, or marks anybody present. The service tells it each change
// of a game it may show on that game's TV channel (`tellTv`, TV display plan D3).

/** A night as the room sees it: names and totals, no ids. */
const nightForTv = (row: NonNullable<TvRow<NightState>["night"]>, nowMs: number): CrowdSourcedTvNight => {
  const people = row.members.map((m) => ({ memberId: m.member_id, name: m.name, seenAt: m.last_seen_ms }));
  const view = nightView(row.id, row.state, people, nowMs);
  const nameOf = (team: string): string => nightTeamLabel(row.state.teams.find((t) => t.id === team) ?? { name: -1 });
  return {
    kind: "night",
    nightId: view.id,
    phase: view.phase,
    startsAt: view.startsAt,
    deadlineAt: view.deadlineAt,
    round: view.round,
    teams: [...view.teams]
      .sort((a, b) => a.place - b.place || b.total - a.total)
      .map((t) => ({
        name: t.name,
        place: t.place,
        total: t.total,
        games: t.games,
        owed: t.owed,
        players: t.members.map((m) => m.name),
        against: t.against,
      })),
    result: view.result ? { reason: view.result.reason, winners: view.result.winners.map(nameOf) } : null,
    serverNowMs: nowMs,
  };
};

const tvInput = () => ({ awayMs: TV.seenWithinMs, finalMs: TV.finalMs, nights: isCrowdSourcedPrizesEnabled() });

/** The one read's answer: what the TV shows, and whether the game can be played at this bar at all. */
export interface CrowdSourcedTvRead {
  tv: CrowdSourcedTv | null;
  /** Players here can start a game: the idle carousel's "Play Crowd Sourced" slide (TV display plan D11). */
  openHere: boolean;
  /** The games people are playing here, for the Crowd Sourced channel only (docs/tv-channels-plan.md C6). */
  groupGames?: TvGroupGames;
}

/**
 * The private channel a TV listens on for one game (TV display plan D3). Worked out from the game's id, which the TV's
 * read already shows anyone, so the name gives nothing away; never from the game's own channel keys, which are secret.
 * The shape must match the policy in 20261214011219_crowd_sourced_tv_channel.sql: 24 letters, digits, `-` or `_`.
 */
export const tvChannelOf = (gameId: string): string =>
  tvChannel(createHash("sha256").update(`crowd-sourced:tv:${gameId}`).digest("base64url").slice(0, 24));

/** The game as the TV sees it. The one builder for both the TV's read and its channel, so they can't differ (D6). */
const tvGame = (gameId: string, state: GameState, people: People, code: string | null, nowMs: number): CrowdSourcedTvGame => ({
  kind: "game",
  gameId,
  channel: tvChannelOf(gameId),
  // A lobby's code is on the TV for its QR (D1); a started game's never is.
  joinCode: state.phase === "lobby" ? code : null,
  view: tvView(state),
  people,
  serverNowMs: nowMs,
});

const gameFrom = (row: TvGameRow, nowMs: number): CrowdSourcedTvGame | null => {
  if (!row.state || (!row.content && row.state.phase !== "lobby")) return null;
  // A lobby has no boards yet.
  const state: GameState = { ...row.state, boards: row.content?.boards ?? [], closingBoards: row.content?.closingBoards ?? [] };
  const people: People = Object.fromEntries(row.seats.map((s) => [s.seat_id, { name: s.name }]));
  return tvGame(row.id, state, people, row.code, nowMs);
};

const tvFrom = (row: TvRow<NightState>): CrowdSourcedTv | null => {
  // A night that was called off, or that nobody came to, has nothing to show.
  if (row.night) {
    const ended = row.night.state.result;
    return areNightsOpenAt(row) && (!ended || ended.reason === "played") ? nightForTv(row.night, row.now_ms) : null;
  }
  // A game in play, or a finished one's result, before any lobby (D8). The read looks for a lobby only when no game is
  // in play, so a rematch lobby is here while a result shows: the TV follows it once the winner has had the screen (D14).
  const game = row.game ? gameFrom(row.game, row.now_ms) : null;
  const lobby = row.lobby ? gameFrom(row.lobby, row.now_ms) : null;
  const celebrated = game?.view.phase === "complete" && row.now_ms - game.view.phaseStartedAt >= TV.celebrateMs;
  return (celebrated ? lobby : null) ?? game ?? lobby;
};

const groupGamesFrom = (row: TvPickRow<NightState>, tv: CrowdSourcedTv | null): TvGroupGames => {
  const shownId = tv?.kind === "game" ? tv.gameId : null;
  return {
    games: row.games.map((game) => ({
      id: game.id,
      teams: TEAM_IDS.map((team) => ({
        name: teamLabel(game.team_names, team),
        players: game.seats.filter((seat) => seat.team === team).map((seat) => seat.name),
      })),
      status: game.phase === "lobby" ? "lobby" : "playing",
    })),
    shownId,
    // The game on screen, not the rematch waiting behind its result: a TV that asked for that would cut the winner short.
    pickedId: row.picked ? shownId : null,
  };
};

/**
 * What this bar's TV shows of Crowd Sourced, and whether it is open here. Without either switch nothing is read. A hidden
 * venue sees it only on rehearsal, like its phones; a night only with the prize switch (D76).
 */
export const readCrowdSourcedTv = async (venueId: string): Promise<CrowdSourcedTvRead> => {
  if (!isCrowdSourcedReachable()) return { tv: null, openHere: false };
  const row = await readTv<NightState>(venueId, tvInput());
  if (!row || !isCrowdSourcedOpenAt(row)) return { tv: null, openHere: false };
  return { tv: tvFrom(row), openHere: true };
};

/**
 * The same for a TV set to the Crowd Sourced channel, with every game here it may show and the one somebody picked for it
 * (docs/tv-channels-plan.md Phase 5). The pick is only asked for: the answer's `pickedId` says whether it still counts.
 */
export const readCrowdSourcedChannel = async (venueId: string, gameId: string | null): Promise<CrowdSourcedTvRead> => {
  const closed: CrowdSourcedTvRead = { tv: null, openHere: false, groupGames: NO_GROUP_GAMES };
  if (!isCrowdSourcedReachable()) return closed;
  const row = await readTvPick<NightState>(venueId, { ...tvInput(), gameId, pickAwayMs: TV.pickedSeenWithinMs });
  if (!row || !isCrowdSourcedOpenAt(row)) return closed;
  const tv = tvFrom(row);
  return { tv, openHere: true, groupGames: groupGamesFrom(row, tv) };
};

/** What this bar's TV shows of Crowd Sourced, or null. */
export const getCrowdSourcedTv = async (venueId: string): Promise<CrowdSourcedTv | null> => (await readCrowdSourcedTv(venueId)).tv;

/**
 * After a change to a game that is on TV: the TV that shows it hears it at once (D3). Exactly what its own read would
 * return. Awaited by the caller, never throws: a TV that misses one catches up on its next poll. A game night's own
 * games are sent too and nobody listens: telling them apart would cost a read per change.
 */
export const tellTv = (
  gameId: string,
  game: { showOnTv: boolean; code: string; nowMs: number; seats: { seatId: string; name: string }[] },
  state: GameState,
): Promise<boolean> => {
  if (!game.showOnTv) return Promise.resolve(false);
  const people: People = Object.fromEntries(game.seats.map((s) => [s.seatId, { name: s.name }]));
  return broadcastPrivate(tvChannelOf(gameId), TV_EVENT, { ...tvGame(gameId, state, people, game.code, game.nowMs) });
};

/** The host took the game off the TV: a TV showing it looks again at once instead of on its next poll. */
export const tellTvOff = (gameId: string): Promise<boolean> =>
  broadcastPrivate(tvChannelOf(gameId), TV_EVENT, { kind: "off", gameId });
