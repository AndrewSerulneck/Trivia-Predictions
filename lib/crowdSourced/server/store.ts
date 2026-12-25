import "server-only";

import { isMissingFunction, type RpcErrorLike } from "@/lib/supabaseRpcErrors";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { JudgeMemory } from "@/lib/crowdSourced/judge";
import type { Blocked } from "@/lib/crowdSourced/live";
import type { SuggestionLog } from "@/lib/crowdSourced/suggestions";
import type { TeamNames } from "@/lib/crowdSourced/teamName";
import type { Board, GameState, Phase, TeamId, Verdict } from "@/lib/crowdSourced/types";

// The only database access for Crowd Sourced games (docs/crowd-sourced-plan.md §7). Every call is one function in
// 20261130132017_crowd_sourced_games.sql or 20261130145805_crowd_sourced_verdicts.sql; nothing here decides anything.

/** The database can't answer (down, or the migration isn't applied). Every route turns it into a 503. */
export class StoreUnavailable extends Error {}

/** Requests one seat may make a minute, counted on the write that marks it present. A busy player makes about 30. */
export const SEAT_RATE = { max: 120, seconds: 60 } as const;

export const rpc = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
  if (!supabaseAdmin) throw new StoreUnavailable("supabase is not configured");
  const { data, error } = (await supabaseAdmin.rpc(name, args)) as { data: T; error: RpcErrorLike | null };
  if (error) {
    console.error(`[CrowdSourced] ${isMissingFunction(error, name) ? "migration-missing" : "rpc-failed"}`, {
      name, code: error.code, message: error.message,
    });
    throw new StoreUnavailable(name);
  }
  return data;
};

export interface LoadedGame {
  nowMs: number;
  hidden: boolean;
  limited: boolean;
  seatId: string | null;
  seatVenueId: string | null;
  code: string;
  channelKey: string;
  teamChannelKeys: Record<TeamId, string>;
  /** Null once the game has been emptied, a day after it ended. */
  state: GameState | null;
  suggestions: SuggestionLog | null;
  suggestionsRev: number;
  seats: { seatId: string; name: string; live: boolean; lastSeenMs: number }[];
  /** The bar's TV may show it (Phase 15). */
  showOnTv: boolean;
  /** Whom this player hid (Phase 12.1). Null when the server reads for itself. */
  blocked: Blocked | null;
}

export type Load = { found: false } | { found: true; member: false; hidden: boolean } | { found: true; member: true; game: LoadedGame };

type StoredState = Omit<GameState, "boards" | "closingBoards">;
type Content = Pick<GameState, "boards" | "closingBoards">;

interface LoadRow {
  now_ms: number; hidden: boolean; member: boolean; limited: boolean; seat_id: string | null; seat_venue_id: string | null;
  code: string; channel_key: string; team_channel_keys: Record<TeamId, string>; state: StoredState | null;
  content: Content | null; suggestions: SuggestionLog | null; suggestions_rev: number;
  seats: { seat_id: string; name: string; live: boolean; last_seen_ms: number }[];
  /** Missing before 20261205130000_crowd_sourced_tv.sql: read as on, its default. */
  show_on_tv?: boolean;
  /** Missing before 20261222164952_crowd_sourced_report_block.sql. */
  blocked?: Blocked | null;
}

/** The boards never change after Start, so they're stored once, apart from what every commit rewrites. */
export const split = (state: GameState): { stored: StoredState; content: Content } => {
  const { boards, closingBoards, ...stored } = state;
  return { stored, content: { boards, closingBoards } };
};

export const rate = { p_rate_max: SEAT_RATE.max, p_rate_seconds: SEAT_RATE.seconds };

/** With a user, also marks them present. Without, reads for the server itself. */
export const loadGame = async (gameId: string, userId: string | null): Promise<Load> => {
  const row = await rpc<LoadRow | null>("crowd_sourced_load", { p_game_id: gameId, p_user_id: userId, ...rate });
  if (!row) return { found: false };
  if (!row.member) return { found: true, member: false, hidden: row.hidden };
  return {
    found: true,
    member: true,
    game: {
      nowMs: row.now_ms,
      hidden: row.hidden,
      limited: row.limited,
      seatId: row.seat_id,
      seatVenueId: row.seat_venue_id,
      code: row.code,
      channelKey: row.channel_key,
      teamChannelKeys: row.team_channel_keys,
      state: row.state
        ? { ...row.state, boards: row.content?.boards ?? [], closingBoards: row.content?.closingBoards ?? [] }
        : null,
      suggestions: row.suggestions,
      suggestionsRev: row.suggestions_rev,
      seats: row.seats.map((s) => ({ seatId: s.seat_id, name: s.name, live: s.live, lastSeenMs: s.last_seen_ms })),
      showOnTv: row.show_on_tv ?? true,
      blocked: row.blocked ?? null,
    },
  };
};

export interface Touch {
  nowMs: number;
  hidden: boolean;
  seatId: string | null;
  limited: boolean;
  version: number;
  phase: Phase;
  phaseKey: string;
  deadlineMs: number | null;
  ended: boolean;
}

export const touchGame = async (gameId: string, userId: string): Promise<Touch | null> => {
  const row = await rpc<{
    now_ms: number; hidden: boolean; seat_id: string | null; limited: boolean; version: number; phase: Phase;
    phase_key: string; deadline_ms: number | null; ended: boolean;
  } | null>("crowd_sourced_touch", { p_game_id: gameId, p_user_id: userId, ...rate });
  return row && {
    nowMs: row.now_ms, hidden: row.hidden, seatId: row.seat_id, limited: row.limited, version: row.version,
    phase: row.phase, phaseKey: row.phase_key, deadlineMs: row.deadline_ms, ended: row.ended,
  };
};

export interface Lobbies {
  nowMs: number;
  venueId: string;
  hidden: boolean;
  mine: { id: string; code: string; phase: Phase } | null;
  /** `seats` is missing before 20261220224803_crowd_sourced_lobbies_names.sql. */
  lobbies: {
    code: string; host: string | null; regulars: number; walk_ins: number;
    seats?: { name: string; team: TeamId; away: boolean }[];
    /** Missing before 20261221031020_crowd_sourced_lobbies_team_names.sql; null for a game from before names. */
    names?: Partial<TeamNames> | null;
  }[];
  /** Games nobody is in any more, for the caller to close through the engine. */
  stale: string[];
}

export const readLobbies = async (userId: string, idle: { lobbyMs: number; awayMs: number }): Promise<Lobbies | null> => {
  const row = await rpc<(Omit<Lobbies, "nowMs" | "venueId"> & { now_ms: number; venue_id: string }) | null>(
    "crowd_sourced_lobbies",
    { p_user_id: userId, p_lobby_idle_ms: idle.lobbyMs, p_away_ms: idle.awayMs },
  );
  return row && { nowMs: row.now_ms, venueId: row.venue_id, hidden: row.hidden, mine: row.mine, lobbies: row.lobbies, stale: row.stale };
};

export const findGame = async (
  userId: string,
  code: string,
): Promise<{ venueId: string; hidden: boolean; gameId: string | null } | null> => {
  const row = await rpc<{ venue_id: string; hidden: boolean; game_id: string | null } | null>("crowd_sourced_find", {
    p_user_id: userId, p_code: code,
  });
  return row && { venueId: row.venue_id, hidden: row.hidden, gameId: row.game_id };
};

export const readStartData = async (gameId: string, days: number): Promise<{ boards: Board[]; lastSeen: Record<string, number> }> => {
  const row = await rpc<{ boards: Board[]; last_seen: Record<string, number> }>("crowd_sourced_start_data", {
    p_game_id: gameId, p_days: days,
  });
  return { boards: row.boards, lastSeen: row.last_seen };
};

export type CreateOutcome = "created" | "user_not_found" | "code_taken" | "in_another_game";

export const createGameRow = async (input: {
  gameId: string; userId: string; seatId: string; team: TeamId; code: string; channelKey: string;
  teamChannelKeys: Record<TeamId, string>; state: GameState; phaseKey: string;
}): Promise<CreateOutcome> =>
  rpc<CreateOutcome>("crowd_sourced_create", {
    p_game_id: input.gameId, p_user_id: input.userId, p_seat_id: input.seatId, p_team: input.team, p_code: input.code,
    p_channel_key: input.channelKey, p_team_channel_keys: input.teamChannelKeys, p_state: split(input.state).stored,
    p_phase_key: input.phaseKey,
  });

export type CommitOutcome =
  | "committed" | "conflict" | "not_found" | "over" | "full" | "started" | "user_not_found" | "wrong_venue" | "in_another_game"
  | "already_seated";

export type SeatChange = { op: "join" | "leave"; seat_id: string; user_id: string };

export const commitGame = async (input: {
  gameId: string; expectedVersion: number; state: GameState; phaseKey: string; boardIds: string[];
  /** Only on the commit that starts the game. */
  withContent: boolean; summary: Record<string, unknown> | null; seat: SeatChange | null;
}): Promise<CommitOutcome> => {
  const { stored, content } = split(input.state);
  return rpc<CommitOutcome>("crowd_sourced_commit", {
    p_game_id: input.gameId, p_expected_version: input.expectedVersion, p_state: stored, p_phase_key: input.phaseKey,
    p_deadline_ms: input.state.deadlineAt, p_content: input.withContent ? content : null, p_board_ids: input.boardIds,
    p_summary: input.summary, p_seat: input.seat,
  });
};

/** A game or lobby as the TV read returns it. `code` only for a lobby. */
export interface TvGameRow {
  id: string;
  state: StoredState;
  content: Content | null;
  code: string | null;
  seats: { seat_id: string; name: string }[];
}

/**
 * What a bar's TV may show (Phase 15): its game night, or its oldest pick-up game with somebody still at it; and while no
 * game is in play, its oldest open lobby (TV display plan Phase 3, D8).
 */
export interface TvRow<Night> {
  now_ms: number;
  hidden: boolean;
  /** `Night` is the night's state: games don't know the shape of nights. */
  night: { id: string; state: Night; members: { member_id: string; name: string; last_seen_ms: number }[] } | null;
  game: TvGameRow | null;
  /** Missing before 20261214011217_crowd_sourced_tv_lobby.sql. */
  lobby?: TvGameRow | null;
}

/** Marks nobody present and writes nothing. Null: no such venue. */
export const readTv = <Night>(
  venueId: string,
  input: { awayMs: number; finalMs: number; nights: boolean },
): Promise<TvRow<Night> | null> =>
  rpc<TvRow<Night> | null>("crowd_sourced_tv", {
    p_venue_id: venueId, p_away_ms: input.awayMs, p_final_ms: input.finalMs, p_nights: input.nights,
  });

/** `readTv` for the Crowd Sourced channel (docs/tv-channels-plan.md Phase 5): the games here, and the one a TV picked. */
export interface TvPickRow<Night> extends TvRow<Night> {
  /** Oldest first, at most 8; empty during a game night. `seats` are the players still in it. */
  games: { id: string; phase: string; team_names: Partial<TeamNames> | null; seats: { team: TeamId; name: string }[] }[];
  /** `game` / `lobby` are the picked group's, not the first to start. */
  picked: boolean;
}

/** Marks nobody present and writes nothing. Null: no such venue. */
export const readTvPick = <Night>(
  venueId: string,
  input: { awayMs: number; finalMs: number; nights: boolean; gameId: string | null; pickAwayMs: number },
): Promise<TvPickRow<Night> | null> =>
  rpc<TvPickRow<Night> | null>("crowd_sourced_tv_pick", {
    p_venue_id: venueId, p_away_ms: input.awayMs, p_final_ms: input.finalMs, p_nights: input.nights,
    p_game_id: input.gameId, p_pick_away_ms: input.pickAwayMs,
  });

/** False: the game is over or gone. The caller checks that the user is the host. */
export const setShowOnTv = (gameId: string, show: boolean): Promise<boolean> =>
  rpc<boolean>("crowd_sourced_set_tv", { p_game_id: gameId, p_show: show });

export const saveSuggestions = (gameId: string, expectedRev: number, log: SuggestionLog): Promise<boolean> =>
  rpc<boolean>("crowd_sourced_save_suggestions", { p_game_id: gameId, p_expected_rev: expectedRev, p_log: log });

// What the judge remembers and may spend (lib/crowdSourced/judge.ts).

export const judgeMemory: JudgeMemory = {
  find: async (boardId, boardHash, textHashes) => {
    const rows = await rpc<Record<string, { kind: Verdict["kind"]; answer_id: string | null }>>(
      "crowd_sourced_verdicts_find",
      { p_board_id: boardId, p_board_hash: boardHash, p_text_hashes: textHashes },
    );
    return Object.fromEntries(
      Object.entries(rows).map(([hash, row]): [string, Verdict] => [
        hash,
        row.kind === "match" ? { kind: "match", answerId: row.answer_id ?? "" } : { kind: row.kind },
      ]),
    );
  },
  claim: (micros, capMicros) =>
    rpc<string | null>("crowd_sourced_ai_claim", { p_micros: micros, p_cap_micros: capMicros }),
  settle: async ({ day, holdMicros, usage, model, verdict }) => {
    await rpc<null>("crowd_sourced_ai_settle", {
      p_day: day,
      p_hold_micros: holdMicros,
      p_usage: usage && { micros: usage.micros, input_tokens: usage.inputTokens, output_tokens: usage.outputTokens },
      p_model: model,
      p_verdict: verdict && {
        board_id: verdict.boardId,
        board_hash: verdict.boardHash,
        text_hash: verdict.textHash,
        answer_text: verdict.text,
        kind: verdict.verdict.kind,
        answer_id: verdict.verdict.kind === "match" ? verdict.verdict.answerId : null,
      },
    });
  },
};
