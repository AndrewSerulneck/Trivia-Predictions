import "server-only";

import { areNightsOpenAt, isCrowdSourcedOpenAt, isCrowdSourcedPrizesEnabled, isCrowdSourcedReachable } from "@/lib/crowdSourced/flags";
import type { People } from "@/lib/crowdSourced/live";
import { nightView } from "@/lib/crowdSourced/nights/show";
import { nightTeamName } from "@/lib/crowdSourced/nights/names";
import { CROWD_SOURCED_TV as TV } from "@/lib/crowdSourced/rules";
import type { NightState } from "@/lib/crowdSourced/nights/shapes";
import { readTv, type TvRow } from "@/lib/crowdSourced/server/store";
import type { CrowdSourcedTv, CrowdSourcedTvNight } from "@/lib/crowdSourced/tv";
import type { GameState } from "@/lib/crowdSourced/types";
import { tvView } from "@/lib/crowdSourced/view";

// The bar's TV (docs/crowd-sourced-plan.md Phase 15). One read (`readTv`), and only when somebody anywhere can play.
// The TV only looks: nothing here moves a game or a night on, or marks anybody present.

/** A night as the room sees it: names and totals, no ids. */
const nightForTv = (row: NonNullable<TvRow<NightState>["night"]>, nowMs: number): CrowdSourcedTvNight => {
  const people = row.members.map((m) => ({ memberId: m.member_id, name: m.name, seenAt: m.last_seen_ms }));
  const view = nightView(row.id, row.state, people, nowMs);
  const nameOf = (team: string): string => nightTeamName(row.state.teams.find((t) => t.id === team)?.name ?? -1);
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

/** The one read's answer: what the TV shows, and whether the game can be played at this bar at all. */
export interface CrowdSourcedTvRead {
  tv: CrowdSourcedTv | null;
  /** Players here can start a game: the idle carousel's "Play Crowd Sourced" slide (TV display plan D11). */
  openHere: boolean;
}

const tvFrom = (row: TvRow<NightState>): CrowdSourcedTv | null => {
  // A night that was called off, or that nobody came to, has nothing to show.
  if (row.night) {
    const ended = row.night.state.result;
    return areNightsOpenAt(row) && (!ended || ended.reason === "played") ? nightForTv(row.night, row.now_ms) : null;
  }
  const game = row.game;
  if (!game?.state || !game.content) return null;
  const state: GameState = { ...game.state, boards: game.content.boards, closingBoards: game.content.closingBoards };
  const people: People = Object.fromEntries(game.seats.map((s) => [s.seat_id, { name: s.name }]));
  return { kind: "game", gameId: game.id, view: tvView(state), people, serverNowMs: row.now_ms };
};

/**
 * What this bar's TV shows of Crowd Sourced, and whether it is open here. Without either switch nothing is read. A hidden
 * venue sees it only on rehearsal, like its phones; a night only with the prize switch (D76).
 */
export const readCrowdSourcedTv = async (venueId: string): Promise<CrowdSourcedTvRead> => {
  if (!isCrowdSourcedReachable()) return { tv: null, openHere: false };
  const row = await readTv<NightState>(venueId, { awayMs: TV.seenWithinMs, finalMs: TV.finalMs, nights: isCrowdSourcedPrizesEnabled() });
  if (!row || !isCrowdSourcedOpenAt(row)) return { tv: null, openHere: false };
  return { tv: tvFrom(row), openHere: true };
};

/** What this bar's TV shows of Crowd Sourced, or null. */
export const getCrowdSourcedTv = async (venueId: string): Promise<CrowdSourcedTv | null> => (await readCrowdSourcedTv(venueId)).tv;
