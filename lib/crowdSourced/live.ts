// Live-sync names and numbers shared by the server and the phones (docs/crowd-sourced-plan.md §7). No hidden answers here.
import type { Award } from "@/lib/crowdSourced/points";
import type { TeamNames } from "@/lib/crowdSourced/teamName";
import type { RejectReason, TeamId } from "@/lib/crowdSourced/types";
import type { PublicView, SeatView } from "@/lib/crowdSourced/view";

/** Must match the policy in 20261130132019_crowd_sourced_realtime.sql. Join both with `{ config: { private: true } }`. */
export const gameChannel = (key: string): string => `crowd-sourced:game:${key}`;
export const teamChannel = (key: string): string => `crowd-sourced:team:${key}`;
/**
 * A bar's TV listens to the game it shows here (TV display plan D3): `key` is worked out from the game's id on the server.
 * Must match the policy in 20261214011219_crowd_sourced_tv_channel.sql. Join with `{ config: { private: true } }`.
 */
export const tvChannel = (key: string): string => `crowd-sourced:tv:${key}`;

/** Join codes. No vowels, so a code can't spell much. */
export const CODE_LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
export const CODE_LENGTH = 4;

export const cleanCode = (raw: string): string | null => {
  const code = raw.trim().toUpperCase();
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_LETTERS.includes(c)) ? code : null;
};

export const GAME_EVENT = "state";
export const TEAM_EVENT = "suggestion";
/** On a TV channel: the game as the TV's own read returns it, or `{ kind: "off", gameId }` when it left the TV. */
export const TV_EVENT = "tv";

/** A phone that has sent nothing for this long sends `advance` with no phaseKey, so it isn't taken for gone (45 s). */
export const HEARTBEAT_MS = 20_000;

/** Phones ask to advance in seat order, this far apart, so one request usually does it. */
export const ADVANCE_STAGGER_MS = 400;

/** Who is in which seat. Never an id that means anything outside this game. */
export type People = Record<string, { name: string }>;

/** What a game channel carries after every change. Ignore one whose `view.version` isn't higher than the last. */
export interface GameBroadcast {
  view: PublicView;
  people: People;
  serverNowMs: number;
}

export interface SuggestionBroadcast {
  turnKey: string;
  suggestion: { id: string; seatId: string; text: string };
}

/** Whom a player hid (Phase 12.1): their seats in this game, and whether there is anybody at all. */
export interface Blocked {
  any: boolean;
  seats: string[];
}

/** Every successful answer about one game. */
export interface GamePayload extends GameBroadcast {
  ok: true;
  gameId: string;
  code: string;
  me: SeatView | null;
  /** The game's channel, and once the game has started this player's team's. Teams can change until then. */
  channels: { game: string; team: string | null };
  /** The bar's TV may show this game (Phase 15). Only the host changes it, in the lobby. */
  showOnTv: boolean;
  /** Missing when this answer doesn't know: keep the last one. */
  blocked?: Blocked;
  /** False when the request changed nothing; `reason` says why. */
  changed: boolean;
  reason?: RejectReason | "blocked";
  /** This player's venue points, on a read of a finished game. Null: nothing owed. Missing: not known yet, ask again. */
  award?: Award | null;
}

/** `advance` when there was nothing to do. A higher `version` than the phone has means it missed a message: resync. */
export interface TickPayload {
  ok: true;
  changed: false;
  version: number;
  phaseKey: string;
  serverNowMs: number;
}

export interface LobbiesPayload {
  ok: true;
  lobbies: {
    code: string;
    host: string | null;
    regulars: number;
    walkIns: number;
    /** Who sits where, in the order they sat down (D133). Names only. Missing from a server without the read. */
    seats?: { name: string; team: TeamId; away: boolean }[];
    /** What each side calls itself (D144). Missing, or null for a side: the game's own name. */
    names?: TeamNames;
  }[];
  mine: { gameId: string; code: string; phase: string } | null;
  serverNowMs: number;
}

export const isTeamId = (value: unknown): value is TeamId => value === "regulars" || value === "walk_ins";
