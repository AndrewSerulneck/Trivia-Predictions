import "server-only";

import type { NightResult } from "@/lib/crowdSourced/nights/shapes";
import { rpc } from "@/lib/crowdSourced/server/store";
import type { PrizeMember } from "@/lib/crowdSourcedPrizes";

// What the Prize sweep (lib/nightPrizeAwards.ts) reads and stamps. Every call is one function in
// 20261201170000_crowd_sourced_night_prizes.sql; nothing here decides anything or pays anybody.

export interface FinishedNight {
  id: string;
  scheduleId: string;
  /** The schedule's own date, from the start. */
  date: string;
  venueId: string;
  startsAt: number;
  result: NightResult;
  /** How many different people answered in any of its games (CR2.2), deleted accounts included. */
  players: number;
  members: PrizeMember[];
}

interface Row {
  id: string; schedule_id: string; occurrence_date: string; venue_id: string; starts_ms: number; result: NightResult; players?: number;
  members: { user_id: string; team_id: string; answered?: number; live: boolean; joined_ms: number }[];
}

/**
 * Finished nights not yet checked for Prizes, oldest first: one bar's, or everybody's. A database without CR2.2's
 * function (20261202140000) is an error, so the nights stay unchecked: read as nobody answering, they would be lost.
 */
export const readUnpaidNights = async (venueId: string | null, limit: number): Promise<FinishedNight[]> =>
  (await rpc<Row[]>("crowd_sourced_nights_unpaid", { p_venue_id: venueId, p_limit: limit })).map((row) => {
    if (typeof row.players !== "number" || row.members.some((m) => typeof m.answered !== "number")) {
      throw new Error("crowd_sourced_nights_unpaid is out of date: apply 20261202140000_crowd_sourced_night_prize_answers.sql");
    }
    return {
      id: row.id,
      scheduleId: row.schedule_id,
      date: row.occurrence_date,
      venueId: row.venue_id,
      startsAt: row.starts_ms,
      result: row.result,
      players: row.players,
      members: row.members.map((m) => ({ userId: m.user_id, team: m.team_id, answered: m.answered ?? 0, live: m.live, joinedAtMs: m.joined_ms })),
    };
  });

export const markNightsChecked = (nightIds: string[]): Promise<number> =>
  rpc<number>("crowd_sourced_nights_prize_checked", { p_night_ids: nightIds });

export const isNightUnderWay = (scheduleId: string): Promise<boolean> =>
  rpc<boolean>("crowd_sourced_night_under_way", { p_schedule_id: scheduleId });
