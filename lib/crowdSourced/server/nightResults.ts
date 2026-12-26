import "server-only";

import type { NightResult, NightState } from "@/lib/crowdSourced/nights/shapes";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// A bar's finished game nights, for the Partner Dashboard's Results page (lib/results/adapters/gameNight.ts) and its
// "contest won" alerts (lib/partnerAlerts/contestSources.ts). Scores and teams only: what anybody answered is in none of these tables.

export interface PlayedNight {
  id: string;
  date: string;
  startsAt: string;
  title: string;
  result: NightResult;
  /** `chosen`: the name the team gave itself (D144); absent in a night from before. */
  teamNames: { id: string; name: number; chosen?: string | null }[];
  members: { userId: string; team: string; games: number }[];
}

interface Row {
  id: string; occurrence_date: string; starts_at: string; result: NightResult; teams: NightState["teams"] | null;
  schedule: { title: string } | null;
  members: { user_id: string; team_id: string; games: number }[] | null;
}

const COLUMNS =
  "id, occurrence_date, starts_at, result, teams:state->teams, schedule:crowd_sourced_schedules(title), members:crowd_sourced_night_members(user_id, team_id, games)";

const nights = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin.from("crowd_sourced_nights");
};

const toNight = (row: Row): PlayedNight => ({
  id: row.id,
  date: row.occurrence_date,
  startsAt: new Date(row.starts_at).toISOString(),
  title: row.schedule?.title.trim() || "Crowd Sourced",
  result: row.result,
  teamNames: (row.teams ?? []).map(({ id, name, chosen }) => ({ id, name, chosen: chosen ?? null })),
  members: (row.members ?? []).map((m) => ({ userId: m.user_id, team: m.team_id, games: m.games })),
});

/** Newest first. A cancelled night, or one nobody came to, was no game. */
export const listPlayedNights = async (venueId: string, before: string | null, limit: number): Promise<PlayedNight[]> => {
  const query = nights().select(COLUMNS).eq("venue_id", venueId).eq("phase", "over").eq("result->>reason", "played");
  const { data, error } = await (before ? query.lt("occurrence_date", before) : query)
    .order("occurrence_date", { ascending: false }).order("starts_at", { ascending: false }).limit(limit).returns<Row[]>();
  if (error) throw new Error(error.message || "Failed to load game nights.");
  return (data ?? []).map(toNight);
};

export const firstNightDate = async (venueId: string): Promise<string | null> => {
  const { data, error } = await nights().select("occurrence_date").eq("venue_id", venueId).eq("phase", "over").eq("result->>reason", "played")
    .order("occurrence_date", { ascending: true }).limit(1).returns<{ occurrence_date: string }[]>();
  if (error) throw new Error(error.message || "Failed to load game nights.");
  return data?.[0]?.occurrence_date ?? null;
};

export const getPlayedNight = async (venueId: string, nightId: string): Promise<PlayedNight | null> => {
  const { data, error } = await nights().select(COLUMNS).eq("venue_id", venueId).eq("id", nightId).eq("phase", "over")
    .eq("result->>reason", "played").maybeSingle<Row>();
  if (error) throw new Error(error.message || "Failed to load the game night.");
  return data ? toNight(data) : null;
};

export interface EndedNight extends PlayedNight {
  venueId: string;
  endedAt: string;
  /** Every Prize for it has been decided (lib/nightPrizeAwards.ts). */
  prizesChecked: boolean;
}

/** Every bar's nights that were played and ended at or after `since` (ISO). */
export const listNightsEndedSince = async (since: string): Promise<EndedNight[]> => {
  const { data, error } = await nights().select(`${COLUMNS}, venue_id, ended_at, prize_checked_at`).gte("ended_at", since)
    .eq("result->>reason", "played").returns<(Row & { venue_id: string; ended_at: string; prize_checked_at: string | null })[]>();
  if (error) throw new Error(error.message || "Failed to load game nights.");
  return (data ?? []).map((row) => ({ ...toNight(row), venueId: row.venue_id, endedAt: row.ended_at, prizesChecked: row.prize_checked_at !== null }));
};
