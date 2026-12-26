import "server-only";

import { listChallengeCampaignsByIds } from "@/lib/challengeCampaigns";
import { listScheduleTimezones } from "@/lib/liveShowdownAdmin";
import { loadUsernames } from "@/lib/results/playerNames";
import {
  addDays,
  placeRewards,
  type PlacementLedgerRow,
  type PlacementSettlementRow,
} from "@/lib/results/rewardPlacement";
import type { ResultsGameRow, ResultsRewardItem } from "@/lib/results/types";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// The prizes won at a game, for its Game Results screen (docs/partner-results-page-plan.md §5b): one
// venue's reward cycles, read by date window and placed by lib/results/rewardPlacement.ts.
//
// HOW A WINDOW IS READ. rewardPlacement.ts dates every item either within [cycle date − 1 day,
// cycle date + 7 days] or on its finalized/settled date. So every item dated in [lo, hi) is a row
// whose cycle_start is in [lo − 8 days, hi + 2 days) or whose finalized_at / settled_at is in
// [lo − 1 day, hi + 2 days) (the extra day covers any timezone). One ledger read and one settlements
// read fetch exactly those rows (an `or` of the two ranges), and placement then keeps only the items
// dated in [lo, hi). Only rows with venue_id = this venue are ever read, so a reward shared with
// another venue never shows that venue's winners.
//
// COST. The game screen asks for one day, so a read is small: ledger
// (idx_challenge_cycle_winners_venue) + settlements (idx_challenge_cycle_settlements_venue) + the
// campaigns by id + one usernames read, + one schedule-zones read only when a pinned game-winner
// reward is in the window.

/** A safety cap per window read; one day's window holds a handful of rows. */
const REWARD_ROWS_CAP = 1000;

type LedgerRow = {
  challenge_id: string;
  cycle_start: string;
  winner_user_id: string | null;
  points_earned: number | null;
  finalized_at: string | null;
  place: number | null;
};

type SettlementRow = {
  challenge_id: string;
  cycle_start: string;
  outcome: PlacementSettlementRow["outcome"];
  participant_count: number | null;
  min_players: number | null;
  settled_at: string | null;
};

const client = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

/** "cycle_start in [a, b) or <at> in [c, d)", for PostgREST's `or`. Dates only, so nothing to escape. */
const windowFilter = (lo: string, hi: string, atColumn: "finalized_at" | "settled_at"): string =>
  `and(cycle_start.gte.${addDays(lo, -8)},cycle_start.lt.${addDays(hi, 2)}),and(${atColumn}.gte.${addDays(lo, -1)},${atColumn}.lt.${addDays(hi, 2)})`;

export type VenueRewardSource = {
  /** Every reward item dated in [lo, hi), placed against `games` (that window's games). */
  read: (params: { lo: string; hi: string; games: ResultsGameRow[] }) => Promise<ResultsRewardItem[]>;
};

export const createVenueRewardSource = (params: {
  venueId: string;
  timeZone: string;
  currentYear: number;
}): VenueRewardSource => {
  const { venueId, timeZone, currentYear } = params;

  const read: VenueRewardSource["read"] = async ({ lo, hi, games }) => {
    const db = client();
    const [ledger, settlements] = await Promise.all([
      db
        .from("challenge_cycle_winners")
        .select("challenge_id, cycle_start, winner_user_id, points_earned, finalized_at, place")
        .eq("venue_id", venueId)
        .or(windowFilter(lo, hi, "finalized_at"))
        .order("cycle_start", { ascending: false })
        .limit(REWARD_ROWS_CAP)
        .returns<LedgerRow[]>(),
      db
        .from("challenge_cycle_settlements")
        .select("challenge_id, cycle_start, outcome, participant_count, min_players, settled_at")
        .eq("venue_id", venueId)
        .or(windowFilter(lo, hi, "settled_at"))
        .order("cycle_start", { ascending: false })
        .limit(REWARD_ROWS_CAP)
        .returns<SettlementRow[]>(),
    ]);
    if (ledger.error) throw new Error(ledger.error.message ?? "Failed to load the venue's prize winners.");
    if (settlements.error) throw new Error(settlements.error.message ?? "Failed to load the venue's prize weeks.");
    const ledgerRows = ledger.data ?? [];
    const settlementRows = settlements.data ?? [];
    if (ledgerRows.length >= REWARD_ROWS_CAP || settlementRows.length >= REWARD_ROWS_CAP) {
      console.error("[Results] reward-rows-capped", { venueId, lo, hi });
    }
    if (ledgerRows.length === 0 && settlementRows.length === 0) return [];

    const campaigns = await listChallengeCampaignsByIds([...ledgerRows, ...settlementRows].map((row) => row.challenge_id));
    const pinnedScheduleIds = campaigns
      .filter((campaign) => campaign.winCondition === "game_winner")
      .flatMap((campaign) => (campaign.gameWinnerSlots ?? []).map((slot) => slot.scheduleId));
    const [names, scheduleZones] = await Promise.all([
      loadUsernames(ledgerRows.map((row) => row.winner_user_id)),
      pinnedScheduleIds.length > 0
        ? listScheduleTimezones(pinnedScheduleIds).catch((error: unknown) => {
            console.error("[Results] schedule-timezone-read-failed", error instanceof Error ? error.message : error);
            return new Map<string, string>();
          })
        : Promise.resolve(new Map<string, string>()),
    ]);

    const placementLedger: PlacementLedgerRow[] = ledgerRows.map((row) => ({
      challengeId: row.challenge_id,
      cycleStart: row.cycle_start,
      finalizedAt: row.finalized_at,
      place: row.place,
      username: row.winner_user_id ? names.get(row.winner_user_id) ?? null : null,
      points: Number(row.points_earned) || 0,
    }));
    const placementSettlements: PlacementSettlementRow[] = settlementRows.map((row) => ({
      challengeId: row.challenge_id,
      cycleStart: row.cycle_start,
      outcome: row.outcome,
      participantCount: Number(row.participant_count) || 0,
      minPlayers: row.min_players ?? null,
      settledAt: row.settled_at,
    }));
    return placeRewards({
      ledger: placementLedger,
      settlements: placementSettlements,
      campaigns,
      venueTimeZone: timeZone,
      scheduleZones,
      games,
      currentYear,
    }).filter((item) => item.date >= lo && item.date < hi);
  };

  return { read };
};
