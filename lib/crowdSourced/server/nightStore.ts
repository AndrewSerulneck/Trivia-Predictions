import "server-only";

import type { NightSchedule } from "@/lib/crowdSourced/nights/calendar";
import type { NightResult, NightState } from "@/lib/crowdSourced/nights/shapes";
import { rate, rpc, split } from "@/lib/crowdSourced/server/store";
import type { Board, GameState, TeamId } from "@/lib/crowdSourced/types";
import type { CategoryBlitzRecurringType } from "@/types";

// The only database access for game nights. Every call is one function in 20261201150000_crowd_sourced_nights.sql;
// nothing here decides anything.

export interface StoredNight {
  id: string;
  scheduleId: string;
  date: string;
  venueId: string;
  channelKey: string;
  state: NightState;
  ended: boolean;
  /** The caller's, if they ever sat down. */
  memberId: string | null;
  /** As it is now. Null: cancelled. */
  schedule: NightSchedule | null;
  members: { memberId: string; name: string; live: boolean; seenAt: number; busy: boolean }[];
  games: { id: string; ended: boolean; summary: Record<string, unknown> | null; seenAt: number }[];
}

interface ScheduleRow {
  id: string; title: string; start_ms: number; timezone: string; recurring_type: CategoryBlitzRecurringType;
  recurring_days: string[]; window_minutes: number;
}

interface NightRow {
  id: string; schedule_id: string; occurrence_date: string; venue_id: string; channel_key: string; state: NightState;
  ended: boolean; member_id: string | null; schedule: ScheduleRow | null;
  members: { member_id: string; name: string; live: boolean; last_seen_ms: number; busy: boolean }[];
  games: { id: string; ended: boolean; summary: Record<string, unknown> | null; last_seen_ms: number }[];
}

const toSchedule = (row: ScheduleRow): NightSchedule => ({
  id: row.id, title: row.title, startMs: row.start_ms, timezone: row.timezone, recurringType: row.recurring_type,
  recurringDays: row.recurring_days, windowMinutes: row.window_minutes,
});

const toNight = (row: NightRow): StoredNight => ({
  id: row.id,
  scheduleId: row.schedule_id,
  date: row.occurrence_date,
  venueId: row.venue_id,
  channelKey: row.channel_key,
  state: row.state,
  ended: row.ended,
  memberId: row.member_id,
  schedule: row.schedule && toSchedule(row.schedule),
  members: row.members.map((m) => ({ memberId: m.member_id, name: m.name, live: m.live, seenAt: m.last_seen_ms, busy: m.busy })),
  games: row.games.map((g) => ({ id: g.id, ended: g.ended, summary: g.summary, seenAt: g.last_seen_ms })),
});

export interface NightsHere {
  nowMs: number;
  venueId: string;
  hidden: boolean;
  schedules: NightSchedule[];
  nights: StoredNight[];
  done: { scheduleId: string; date: string }[];
}

export const readNightsHere = async (userId: string): Promise<NightsHere | null> => {
  const row = await rpc<{
    now_ms: number; venue_id: string; hidden: boolean; schedules: ScheduleRow[]; nights: NightRow[];
    done: { schedule_id: string; occurrence_date: string }[];
  } | null>("crowd_sourced_night_here", { p_user_id: userId });
  return row && {
    nowMs: row.now_ms,
    venueId: row.venue_id,
    hidden: row.hidden,
    schedules: row.schedules.map(toSchedule),
    nights: row.nights.map(toNight),
    done: row.done.map((d) => ({ scheduleId: d.schedule_id, date: d.occurrence_date })),
  };
};

export interface LoadedNight {
  nowMs: number;
  limited: boolean;
  hidden: boolean;
  night: StoredNight;
}

/** With a user, also marks them present. Without, reads for the server itself. */
export const loadNight = async (nightId: string, userId: string | null): Promise<LoadedNight | null> => {
  const row = await rpc<{ now_ms: number; limited: boolean; hidden: boolean; night: NightRow } | null>(
    "crowd_sourced_night_load", { p_night_id: nightId, p_user_id: userId, ...rate },
  );
  return row && { nowMs: row.now_ms, limited: row.limited, hidden: row.hidden, night: toNight(row.night) };
};

/** Null: the schedule is gone. */
export const openNightRow = (input: {
  nightId: string; scheduleId: string; date: string; startsAt: number; endsAt: number; channelKey: string; state: NightState;
}): Promise<string | null> =>
  rpc<string | null>("crowd_sourced_night_open", {
    p_night_id: input.nightId, p_schedule_id: input.scheduleId, p_occurrence_date: input.date, p_starts_ms: input.startsAt,
    p_ends_ms: input.endsAt, p_channel_key: input.channelKey, p_state: input.state,
  });

export type NightCommitOutcome =
  | "committed" | "conflict" | "not_found" | "over" | "full" | "user_not_found" | "wrong_venue" | "already_seated"
  | "in_another_game" | "code_taken" | "stale_member";

export interface NewNightGame {
  id: string;
  round: number;
  code: string;
  channelKey: string;
  teamChannelKeys: Record<TeamId, string>;
  state: GameState;
  phaseKey: string;
  boardIds: string[];
  teams: [string, string];
  extraFor: string | null;
}

export const commitNight = (input: {
  nightId: string; expectedVersion: number; state: NightState; result: NightResult | null;
  member: { op: "sit" | "leave"; member_id: string; user_id: string } | null; games: NewNightGame[];
}): Promise<NightCommitOutcome> =>
  rpc<NightCommitOutcome>("crowd_sourced_night_commit", {
    p_night_id: input.nightId, p_expected_version: input.expectedVersion, p_state: input.state, p_result: input.result,
    p_member: input.member,
    p_games: input.games.map((g) => {
      const { stored, content } = split(g.state);
      return {
        id: g.id, round: g.round, code: g.code, channel_key: g.channelKey, team_channel_keys: g.teamChannelKeys, state: stored,
        content, phase_key: g.phaseKey, board_ids: g.boardIds, regulars_team: g.teams[0], walk_ins_team: g.teams[1], extra_for: g.extraFor,
      };
    }),
  });

/** `lastSeen`: one per table, in the order given. `shown`: what this night has already played. */
export const readNightBoards = async (
  nightId: string, tables: string[][], days: number,
): Promise<{ boards: Board[]; lastSeen: Record<string, number>[]; shown: string[] }> => {
  const row = await rpc<{ boards: Board[]; last_seen: Record<string, number>[]; shown: string[] }>("crowd_sourced_night_boards", {
    p_night_id: nightId, p_tables: tables, p_days: days,
  });
  return { boards: row.boards, lastSeen: row.last_seen, shown: row.shown };
};

export const readDueNights = (overdueMinutes: number, limit: number): Promise<string[]> =>
  rpc<string[]>("crowd_sourced_nights_due", { p_overdue_minutes: overdueMinutes, p_limit: limit });

export const claimReminders = (evenings: { scheduleId: string; date: string }[]): Promise<string[]> =>
  rpc<string[]>("crowd_sourced_claim_reminders", {
    p_ids: evenings.map((e) => e.scheduleId), p_dates: evenings.map((e) => e.date),
  });
