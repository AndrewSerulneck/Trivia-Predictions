import "server-only";

import { resolveRewardPrize, type RewardPrizeSourceRow } from "@/lib/challengeCampaigns";
import { listOwnerVenues } from "@/lib/ownerVenueList";
import type { PartnerAlert, PartnerAlertKind, PartnerAlertsPage } from "@/lib/partnerAlerts/types";
import { getResultsCompetition } from "@/lib/results/competitions";
import { describeRewardPrize } from "@/lib/rewardDefinitions";
import type { OwnerAuthContext } from "@/lib/requireOwnerAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// What a signed-in partner reads of their alerts, at all their venues (docs/partner-dashboard-cleanup-plan.md Phase 7).
// Every call takes requireOwnerAuth's context, never a venue from the request.
//
// COST: the dashboard adds one count (partner_alerts_unread, at most 100 index entries). Opening the bell is one page read,
// plus the venues' names when there is more than one venue. No polling (P17).

export const PARTNER_ALERTS_PAGE_SIZE = 50;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A timestamptz as PostgREST writes it. Passed through as text: a JS Date would drop the microseconds. */
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

export const isAlertTimestamp = (value: unknown): value is string =>
  typeof value === "string" && TIMESTAMP.test(value) && Number.isFinite(Date.parse(value));

type AlertCursor = { at: string; id: string };

const encodeCursor = ({ at, id }: AlertCursor): string => Buffer.from(`${at} ${id}`).toString("base64url");

/** The alert a cursor points at, or null for anything this file didn't write. */
export const parseAlertCursor = (value: string): AlertCursor | null => {
  const [at, id, extra] = Buffer.from(value, "base64url").toString("utf8").split(" ");
  return extra === undefined && isAlertTimestamp(at) && UUID.test(id ?? "") ? { at, id } : null;
};

type AlertRow = {
  id: string;
  venue_id: string;
  kind: PartnerAlertKind;
  created_at: string;
  is_new: boolean;
  details: { competition_id?: string; game_title?: string; team_names?: string[]; ends_on?: string; by_check?: boolean } | null;
  usernames: Array<string | null> | null;
  reward_name: string | null;
  prize: (RewardPrizeSourceRow & { prize_gift_certificate_amount?: number | string | null }) | null;
};

const client = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

/** What was won, not the reward's own name, which is often generic ("Live Trivia Challenge"). */
const prizeText = (row: AlertRow): string | null => {
  if (row.kind !== "prize_won" && row.kind !== "prize_redeemed") return null;
  const described = row.prize
    ? describeRewardPrize({
        ...resolveRewardPrize(row.prize),
        prizeGiftCertificateAmount: Number(row.prize.prize_gift_certificate_amount) || null,
      })
    : "";
  return described || row.reward_name || "a prize";
};

const toAlert = (row: AlertRow, venueNames: ReadonlyMap<string, string>): PartnerAlert => ({
  id: row.id,
  kind: row.kind,
  createdAt: row.created_at,
  isNew: row.is_new,
  venueName: venueNames.get(row.venue_id) ?? null,
  winners: row.details?.team_names ?? (row.usernames ?? []).map((name) => name ?? "Deleted player"),
  game:
    row.kind === "contest_won"
      ? row.details?.game_title ?? getResultsCompetition(row.details?.competition_id ?? "")?.label ?? null
      : null,
  prize: prizeText(row),
  endsOn: row.details?.ends_on ?? null,
  byCheck: row.details?.by_check === true,
});

/** One page of the partner's alerts, newest first. */
export const listPartnerAlerts = async (auth: OwnerAuthContext, before: AlertCursor | null): Promise<PartnerAlertsPage> => {
  const [page, venues] = await Promise.all([
    client()
      .rpc("partner_alerts_page", {
        p_owner_id: auth.ownerId,
        p_venue_ids: auth.venueIds,
        p_before_at: before?.at ?? null,
        p_before_id: before?.id ?? null,
        // One extra says whether there is another page.
        p_limit: PARTNER_ALERTS_PAGE_SIZE + 1,
      }),
    auth.venueIds.length > 1 ? listOwnerVenues(auth.venueIds) : Promise.resolve([]),
  ]);
  if (page.error) throw new Error(page.error.message || "Failed to load alerts.");
  const rows = (page.data ?? []) as AlertRow[];
  const shown = rows.slice(0, PARTNER_ALERTS_PAGE_SIZE);
  const last = shown[shown.length - 1];
  const venueNames = new Map(venues.map((venue) => [venue.id, venue.name]));
  return {
    alerts: shown.map((row) => toAlert(row, venueNames)),
    nextBefore: rows.length > shown.length && last ? encodeCursor({ at: last.created_at, id: last.id }) : null,
  };
};

/** The bell's number, up to 100. */
export const countUnreadPartnerAlerts = async (auth: OwnerAuthContext): Promise<number> => {
  const { data, error } = await client().rpc("partner_alerts_unread", { p_owner_id: auth.ownerId, p_venue_ids: auth.venueIds });
  if (error) throw new Error(error.message || "Failed to count alerts.");
  return Number(data) || 0;
};

/** Everything up to `seenAt`, the newest alert the partner was shown, is seen. */
export const markPartnerAlertsSeen = async (auth: OwnerAuthContext, seenAt: string): Promise<void> => {
  const { error } = await client().rpc("partner_alerts_mark_seen", { p_owner_id: auth.ownerId, p_seen_at: seenAt });
  if (error) throw new Error(error.message || "Failed to mark alerts seen.");
};
