import "server-only";

import { CONTEST_SOURCES, type ContestWinners, type FinishedContest } from "@/lib/partnerAlerts/contestSources";
import { chunkIds } from "@/lib/postgrestIds";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// "Contest won" alerts for the Partner Dashboard's bell (docs/partner-dashboard-cleanup-plan.md Phase 7). Runs LAST in the
// resolve-live-trivia-winners cron, every five minutes, after the prizes: an alert never delays or fails one. Prize alerts
// are not written here; the database writes them with the prize itself (20261226030418_partner_alerts.sql).
//
// SAFE TO REPEAT: an alert is unique on its game and venue. A run that fails is caught up by the next, for LOOKBACK_MS.
//
// ONE WIN, ONE ALERT (P14): a game whose winner also won that game's own prize has the prize alert, and gets none here.
// While its prizes may still be on their way it waits, for PRIZE_WAIT_MS at most.
//
// Only venues with a partner; a game nobody scored in has no winner and no alert.
//
// COST: a run with no game finished in the last six hours is ONE read, the schedules (plus one small read each for game
// nights, and for a seasonal game in its season, when they are switched on). With one: the partners' venues and those
// venues' recent alerts, then one totals call per game not written yet.

const HOUR_MS = 60 * 60 * 1000;
const LOOKBACK_MS = 6 * HOUR_MS;
const PRIZE_WAIT_MS = HOUR_MS;
/** How far back a finished game's own alerts can be: a Squares prize is won during the game, and a voided score re-ends it. */
const RECENT_ALERTS_MS = 48 * HOUR_MS;

export type ContestSweepReport = { games: number; written: number; corrected: number; errors: Array<{ scope: string; message: string }> };

type RecentAlertRow = {
  id: string;
  kind: "contest_won" | "prize_won";
  venue_id: string;
  dedupe_key: string;
  details: { winner_ids?: Array<string | null> };
  win: {
    cycle_start: string;
    winner_user_id: string | null;
    campaign: { reward_definition_id: string | null; win_condition: string | null } | null;
  } | null;
};

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : "failed");

const client = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

export const contestDedupeKey = (contest: Pick<FinishedContest, "competitionId" | "gameKey" | "venueId">): string =>
  `contest_won:${contest.competitionId}:${contest.gameKey}:${contest.venueId}`;

const readPartnerVenueIds = async (): Promise<ReadonlySet<string>> => {
  const { data, error } = await client().from("venue_owner_venues").select("venue_id").returns<Array<{ venue_id: string }>>();
  if (error) throw new Error(error.message || "Failed to load partner venues.");
  return new Set((data ?? []).map((row) => row.venue_id));
};

const readRecentAlerts = async (venueIds: string[], nowMs: number): Promise<RecentAlertRow[]> => {
  const pages = await Promise.all(
    chunkIds(venueIds).map((chunk) =>
      client()
        .from("partner_alerts")
        .select(
          "id, kind, venue_id, dedupe_key, details, win:challenge_cycle_winners(cycle_start, winner_user_id, campaign:challenge_campaigns(reward_definition_id, win_condition))",
        )
        .in("venue_id", chunk)
        .in("kind", ["contest_won", "prize_won"])
        .gte("created_at", new Date(nowMs - RECENT_ALERTS_MS).toISOString())
        .order("created_at", { ascending: false })
        .returns<RecentAlertRow[]>(),
    ),
  );
  return pages.flatMap(({ data, error }) => {
    if (error) throw new Error(error.message || "Failed to load recent alerts.");
    return data ?? [];
  });
};

/** Who won this game's own prizes. */
const prizeWinners = (contest: FinishedContest, alerts: readonly RecentAlertRow[]): Set<string> =>
  new Set(
    alerts.flatMap(({ kind, venue_id, win }) => {
      if (kind !== "prize_won" || venue_id !== contest.venueId || !win?.winner_user_id) return [];
      const { definitionId, winCondition, fromMs, toMs } = contest.prize;
      const cycleMs = Date.parse(win.cycle_start);
      return win.campaign?.reward_definition_id === definitionId && win.campaign.win_condition === winCondition && cycleMs >= fromMs && cycleMs <= toMs
        ? [win.winner_user_id]
        : [];
    }),
  );

const detailsOf = (contest: FinishedContest, winners: ContestWinners) => ({
  competition_id: contest.competitionId,
  game_key: contest.gameKey,
  ...(contest.gameTitle ? { game_title: contest.gameTitle } : {}),
  // A night's alert names its teams, so nobody's id is kept.
  winner_ids: winners.teamNames ? [] : winners.userIds,
  ...(winners.teamNames ? { team_names: winners.teamNames } : {}),
});

const sameWinners = (before: ReadonlyArray<string | null>, now: readonly string[]): boolean =>
  before.length === now.length && now.every((id) => before.includes(id));

/**
 * A re-graded Squares score can change who won: the alert follows it. It goes when nobody won any more, or when the winner
 * has this game's prize alert (P14). `paid`: prizeWinners of this game.
 */
const correct = async (alert: RecentAlertRow, contest: FinishedContest, paid: ReadonlySet<string>): Promise<boolean> => {
  const before = alert.details.winner_ids ?? [];
  // A winner deleted their account, and their squares went with it: whoever is on top now didn't win.
  if (before.includes(null)) return false;
  const winners = await contest.winners();
  const gone = winners.userIds.length === 0 || winners.userIds.some((id) => paid.has(id));
  if (!gone && sameWinners(before, winners.userIds)) return false;
  const alerts = client().from("partner_alerts");
  const { error } = gone
    ? await alerts.delete().eq("id", alert.id)
    : await alerts.update({ details: detailsOf(contest, winners) }).eq("id", alert.id);
  if (error) throw new Error(error.message || "Failed to correct an alert.");
  return true;
};

export const recordFinishedContests = async ({
  nowMs = Date.now(),
  liveTriviaPrizesSettled = true,
}: {
  nowMs?: number;
  /** False when this run's Live Trivia prize sweep failed or reported an error. */
  liveTriviaPrizesSettled?: boolean;
} = {}): Promise<ContestSweepReport> => {
  const report: ContestSweepReport = { games: 0, written: 0, corrected: 0, errors: [] };
  const fail = (scope: string, error: unknown) => report.errors.push({ scope, message: messageOf(error) });

  let venues: Promise<ReadonlySet<string>> | null = null;
  const partnerVenueIds = () => (venues ??= readPartnerVenueIds());
  const context = { nowMs, sinceMs: nowMs - LOOKBACK_MS, liveTriviaPrizesSettled, partnerVenueIds };
  const found = (
    await Promise.all(
      Object.entries(CONTEST_SOURCES).map(async ([id, source]) => {
        try {
          return await source(context);
        } catch (error) {
          fail(id, error);
          return [];
        }
      }),
    )
  ).flat();

  if (found.length > 0) {
    const partners = await partnerVenueIds();
    const contests = found.filter((contest) => partners.has(contest.venueId));
    report.games = contests.length;
    const alerts = contests.length > 0 ? await readRecentAlerts([...new Set(contests.map((contest) => contest.venueId))], nowMs) : [];
    const written = new Map(alerts.filter((alert) => alert.kind === "contest_won").map((alert) => [alert.dedupe_key, alert]));

    const rows: Array<{ venue_id: string; kind: "contest_won"; dedupe_key: string; details: ReturnType<typeof detailsOf> }> = [];
    for (const contest of contests) {
      const dedupeKey = contestDedupeKey(contest);
      try {
        const alert = written.get(dedupeKey);
        if (alert && contest.competitionId !== "squares") continue;
        if (contest.prizesPending && nowMs - contest.endedMs < PRIZE_WAIT_MS) continue;
        const paid = prizeWinners(contest, alerts);
        if (alert) {
          if (await correct(alert, contest, paid)) report.corrected += 1;
          continue;
        }
        if (contest.prizeGoesToWinner && paid.size > 0) continue;
        const winners = await contest.winners();
        if ((winners.teamNames ?? winners.userIds).length === 0 || winners.userIds.some((id) => paid.has(id))) continue;
        rows.push({ venue_id: contest.venueId, kind: "contest_won", dedupe_key: dedupeKey, details: detailsOf(contest, winners) });
      } catch (error) {
        fail(dedupeKey, error);
      }
    }
    if (rows.length > 0) {
      const { data, error } = await client()
        .from("partner_alerts")
        .upsert(rows, { onConflict: "dedupe_key", ignoreDuplicates: true })
        .select("id");
      if (error) fail("write", error.message ? new Error(error.message) : error);
      else report.written = (data ?? []).length;
    }
  }
  if (report.errors.length > 0) console.error("[PartnerAlerts] contest-sweep-errors", report.errors);
  return report;
};
