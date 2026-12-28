import "server-only";
import type { PostStyleId } from "@/lib/promo/posts/postTypes";
import type { RuleSpec } from "@/lib/social/advertiseChoices";
import type { AutopostFormat, AutopostPlan } from "@/lib/social/autopostSlots";
import { isSocialAutopostEnabled } from "@/lib/social/flags";
import type { SocialConnection } from "@/lib/social/socialConnections";
import type { SocialProvider } from "@/lib/social/socialTypes";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// social_autopost_rules (docs/instagram-growth-plan.md Phase C3): what a bar asked us to post. The one reader and writer.
//
// `next_run_at` is both "look at this next" and the job's claim. A run moves it to its own lease before doing anything, and
// writes nothing unless it still reads as that lease. So a pause, an edit or a second run always wins, and every edit of a rule
// must set next_run_at to now.

const TABLE = "social_autopost_rules";
const COLUMNS =
  "id, venue_id, subject, schedule_id, game, cadence, timing, post_hour, post_weekday, formats, providers, show_prize, style, account_ids, status, pause_reason, next_run_at, last_style, last_photo, created_by_owner_id";

export type AutopostPauseReason = "partner" | "reconnect" | "not_connected" | "account_changed";

export type AutopostRule = AutopostPlan & {
  id: string;
  venueId: string;
  formats: AutopostFormat[];
  providers: SocialProvider[];
  showPrize: boolean;
  style: PostStyleId | "mix";
  /** The accounts the bar turned this on for. */
  accountIds: string[];
  status: "active" | "paused" | "ended";
  pauseReason: AutopostPauseReason | null;
  nextRunAt: string;
  lastStyle: PostStyleId | null;
  lastPhoto: string | null;
  createdByOwnerId: string | null;
};

type Row = {
  id: string;
  venue_id: string;
  subject: AutopostRule["subject"];
  schedule_id: string | null;
  game: AutopostRule["game"];
  cadence: AutopostRule["cadence"];
  timing: AutopostRule["timing"];
  post_hour: number;
  post_weekday: number | null;
  formats: AutopostFormat[];
  providers: SocialProvider[];
  show_prize: boolean;
  style: AutopostRule["style"];
  account_ids: string[];
  status: AutopostRule["status"];
  pause_reason: AutopostPauseReason | null;
  next_run_at: string;
  last_style: PostStyleId | null;
  last_photo: string | null;
  created_by_owner_id: string | null;
};

// ── The accounts (one test, for the job and the bar's screen) ────────────────────────────

export type ConnectionProblem = Exclude<AutopostPauseReason, "partner">;

/** Null = we can post to it. */
export const connectionProblem = (rule: AutopostRule, connection: SocialConnection | null): ConnectionProblem | null => {
  if (!connection || connection.status === "choose_account") return "not_connected";
  if (connection.status === "reconnect_needed") return "reconnect";
  return connection.accountId && rule.accountIds.includes(connection.accountId) ? null : "account_changed";
};

/** Why a rule with these answers stops. Null = it has an account left to post to. */
export const stoppedBy = (problems: readonly (ConnectionProblem | null)[]): ConnectionProblem | null =>
  problems.includes(null) ? null : ((["reconnect", "account_changed", "not_connected"] as const).find((one) => problems.includes(one)) ?? null);

const db = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

const toRule = (row: Row): AutopostRule => ({
  id: row.id,
  venueId: row.venue_id,
  subject: row.subject,
  scheduleId: row.schedule_id,
  game: row.game,
  cadence: row.cadence,
  timing: row.timing,
  postHour: row.post_hour,
  postWeekday: row.post_weekday,
  formats: row.formats,
  providers: row.providers,
  showPrize: row.show_prize,
  style: row.style,
  accountIds: row.account_ids,
  status: row.status,
  pauseReason: row.pause_reason,
  nextRunAt: row.next_run_at,
  lastStyle: row.last_style,
  lastPhoto: row.last_photo,
  createdByOwnerId: row.created_by_owner_id,
});

/** The rules that are due, longest waiting first. The hourly job's one read when nothing is. */
export const listDueRules = async (nowMs: number, limit: number): Promise<AutopostRule[]> => {
  const { data, error } = await db()
    .from(TABLE)
    .select(COLUMNS)
    .eq("status", "active")
    .lte("next_run_at", new Date(nowMs).toISOString())
    .order("next_run_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(`Failed to read the due rules: ${error.message}`);
  return ((data ?? []) as Row[]).map(toRule);
};

export const listActiveRules = async (venueId: string): Promise<AutopostRule[]> => {
  const { data, error } = await db().from(TABLE).select(COLUMNS).eq("venue_id", venueId).eq("status", "active").limit(100);
  if (error) throw new Error(`Failed to read the venue's rules: ${error.message}`);
  return ((data ?? []) as Row[]).map(toRule);
};

type RuleChange = {
  next_run_at?: string | null;
  status?: "paused" | "ended";
  pause_reason?: AutopostPauseReason;
  last_style?: PostStyleId;
  last_photo?: string | null;
};

/** Write only if the rule is active and nobody has moved it since `rule` was read. Null = somebody has. */
export const changeRule = async (rule: AutopostRule, change: RuleChange): Promise<AutopostRule | null> => {
  const { data, error } = await db()
    .from(TABLE)
    .update({ ...change, updated_at: new Date().toISOString() })
    .eq("id", rule.id)
    .eq("status", "active")
    .eq("next_run_at", rule.nextRunAt)
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(`Failed to save the rule: ${error.message}`);
  return data ? toRule(data as Row) : null;
};

/** Asked just before posting: still on, and still ours. */
export const ruleStillHeld = async (rule: AutopostRule): Promise<boolean> => {
  const { data, error } = await db().from(TABLE).select("id").eq("id", rule.id).eq("status", "active").eq("next_run_at", rule.nextRunAt).maybeSingle();
  if (error) throw new Error(`Failed to check the rule: ${error.message}`);
  return data !== null;
};

/**
 * A game was edited or deleted: the next run works its posts out again (a deleted game ends its rule). Call it after the change
 * is saved, wherever a game is changed. Never throws: the posting checks read the game again anyway.
 */
export const wakeAutopostRules = async (scheduleId: string): Promise<void> => {
  if (!isSocialAutopostEnabled()) return;
  try {
    const now = new Date().toISOString();
    const { error } = await db().from(TABLE).update({ next_run_at: now, updated_at: now }).eq("schedule_id", scheduleId).eq("status", "active");
    if (error) throw new Error(error.message);
  } catch (error) {
    console.error("[SocialAutopost] wake-failed", { scheduleId, error: error instanceof Error ? error.message : "unknown" });
  }
};

/**
 * The bar connected this account again: carry on with the posts that stopped because the connection broke. Never for another
 * account, a disconnect or a pause of their own: those they turn on again themselves.
 */
export const resumeAutopostRules = async (venueId: string, accountId: string): Promise<void> => {
  const now = new Date().toISOString();
  const { error } = await db()
    .from(TABLE)
    .update({ status: "active", pause_reason: null, next_run_at: now, updated_at: now })
    .eq("venue_id", venueId)
    .eq("status", "paused")
    .eq("pause_reason", "reconnect")
    .contains("account_ids", [accountId]);
  if (error) throw new Error(`Failed to resume the rules: ${error.message}`);
};

// ── The bar's own choices (Phase C4). Every write here sets next_run_at to now, so a job holding a rule loses it. ──────────

/** What the bar has on, paused or not. A rule whose game is over ("ended") is gone to it. */
export const listVenueRules = async (venueId: string): Promise<AutopostRule[]> => {
  const { data, error } = await db().from(TABLE).select(COLUMNS).eq("venue_id", venueId).in("status", ["active", "paused"]).limit(100);
  if (error) throw new Error(`Failed to read the venue's rules: ${error.message}`);
  return ((data ?? []) as Row[]).map(toRule);
};

export type RuleSave = RuleSpec & {
  accountIds: string[];
  /** Null = on. */
  pauseReason: AutopostPauseReason | null;
};

const columnsOf = (rule: RuleSave, now: string) => ({
  subject: rule.subject,
  schedule_id: rule.scheduleId,
  game: rule.game,
  cadence: rule.cadence,
  timing: rule.timing,
  post_hour: rule.postHour,
  post_weekday: rule.postWeekday,
  formats: rule.formats,
  providers: rule.providers,
  show_prize: rule.showPrize,
  style: rule.style,
  account_ids: rule.accountIds,
  status: rule.pauseReason ? "paused" : "active",
  pause_reason: rule.pauseReason,
  next_run_at: now,
  updated_at: now,
});

/** Change the rule with this id, or add one. Changing keeps what it remembers of the last look and photo. */
export const saveRule = async (venueId: string, ownerId: string, rule: RuleSave, id: string | null): Promise<void> => {
  const values = { ...columnsOf(rule, new Date().toISOString()), created_by_owner_id: ownerId };
  const { error } = id
    ? await db().from(TABLE).update(values).eq("id", id).eq("venue_id", venueId)
    : await db().from(TABLE).insert({ venue_id: venueId, ...values });
  if (error) throw new Error(`Failed to save the rule: ${error.message}`);
};

export const deleteRules = async (venueId: string, ids: string[]): Promise<void> => {
  if (ids.length === 0) return;
  const { error } = await db().from(TABLE).delete().eq("venue_id", venueId).in("id", ids);
  if (error) throw new Error(`Failed to remove the rules: ${error.message}`);
};

/** "Pause all". The bar's own pause: connecting again never undoes it. */
export const pauseVenueRules = async (venueId: string): Promise<void> => {
  const now = new Date().toISOString();
  const { error } = await db()
    .from(TABLE)
    .update({ status: "paused", pause_reason: "partner", next_run_at: now, updated_at: now })
    .eq("venue_id", venueId)
    .in("status", ["active", "paused"]);
  if (error) throw new Error(`Failed to pause the rules: ${error.message}`);
};
