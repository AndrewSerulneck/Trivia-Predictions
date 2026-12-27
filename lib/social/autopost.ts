import "server-only";
import { sendReconnectEmail } from "@/lib/email/sendReconnectEmail";
import { marketingUrl } from "@/lib/domainSplit";
import { listVenueGameSchedules, supportedOwnerScheduleGameTypes } from "@/lib/ownerSchedule";
import { SOCIAL_POST_COPY } from "@/lib/promo/promoCopy";
import type { PostStyleId } from "@/lib/promo/posts/postTypes";
import { renderPromoJpeg } from "@/lib/promo/server/renderPromoJpeg";
import { loadPostMaterial, localDate, nextStyle, pictureFor, postWords, type PostAbout, type PostMaterial, type PostWords } from "@/lib/social/autopostContent";
import { changeRule, listActiveRules, listDueRules, ruleStillHeld, type AutopostPauseReason, type AutopostRule } from "@/lib/social/autopostRules";
import { autopostTimeZone, dueSlot, nextGameStart, nextSlots, slotsBetween, type AutopostFormat, type AutopostSlot, type SlotPlace } from "@/lib/social/autopostSlots";
import { isSocialAutopostEnabled, isSocialPostNowLive } from "@/lib/social/flags";
import { claimReconnectEmail, loadConnection, type SocialConnection } from "@/lib/social/socialConnections";
import {
  cancelUnsentPost,
  listOccurrencePosts,
  listOpenRulePosts,
  listVenuePostsSince,
  occurrencePostCanTryAgain,
  occurrencePostIsOpen,
  pollSocialPost,
  publishSocialPost,
  recordSkippedPosts,
  startAutomaticPost,
  type AutopostSkipReason,
  type OccurrencePost,
} from "@/lib/social/socialPosts";
import { SOCIAL_DAILY_POST_CAP, socialCaptionProblem } from "@/lib/social/socialPublishRules";
import { providerSupportsFormat, type SocialPostView, type SocialProvider } from "@/lib/social/socialTypes";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { loadBillingForVenue, unbilledVenueStates } from "@/lib/venueBilling";
import { isBillingCancelled, type VisibilityBillingRow } from "@/lib/venueVisibility";
import type { OwnerSchedule } from "@/types";

// The automatic posting job (docs/instagram-growth-plan.md Phase C3), run every hour by /api/cron/social-autopost.
//
// For each rule that is due: claim it, read the bar, its games, prizes and accounts as they are now, draw the picture, make the
// post's row, and hand it to the same publish step "Post now" uses (lib/social/socialPosts.ts). It never calls Meta itself.
//
// NEVER TWICE. The rule's claim (autopostRules.ts) keeps two runs apart; the unique index on the posts keeps one post per game,
// account and format whatever happens; the publish step sends each post at most once. Only a clear refusal from Meta is tried
// again, once, an hour later.
// NEVER LATE. A post goes out within three hours of its time and before its game, or not at all (publish_before).
// ONE FEED POST A DAY for a bar (I10). When several of its rules want the same day, it is one "What's on" post.
//
// COST: nothing due = one indexed read. A post = about 15 small reads, 8 writes, one stored picture (deleted after) and 2 to 5
// Meta calls. Bounded by RULES_PER_RUN.

const LOG = "[SocialAutopost]";
export const RULES_PER_RUN = 25;
const VENUES_AT_ONCE = 4;
/** Longer than the route may run (90 s), so a rule is never held by two runs. */
const RULE_LEASE_MS = 15 * 60_000;
/** Under an hour, so the next run sees it. */
const NEXT_RUN_MS = 45 * 60_000;
/** The next run starts about this much later: only then is trying again worth it. */
const RUN_EVERY_MS = 61 * 60_000;
/** No new post is started this long into a run: a slow answer from Meta must fit in what is left. */
const START_WITHIN_MS = 40_000;
/** Meta usually has a picture ready at once. Otherwise ask again a few times before leaving it to the next run. */
const READY_CHECKS = 3;
const READY_CHECK_MS = 5_000;
const DAY_MS = 86_400_000;

const PROVIDERS: readonly SocialProvider[] = ["instagram", "facebook"];

export type AutopostReport = { due: number; posted: number; skipped: number; waiting: number; paused: number; ended: number; failed: number };

type Clock = { mayStart: () => boolean; pause: (ms: number) => Promise<void> };

type Venue = { id: string; name: string; timeZone: string; hidden: boolean };

/** One bar, read once per run. */
type VenueRun = {
  venue: Venue;
  /** Why this bar gets no posts at all right now. */
  problem: AutopostSkipReason | null;
  connections: Record<SocialProvider, SocialConnection | null>;
  schedules: OwnerSchedule[];
  rules: AutopostRule[];
  /** Made in the last day and a half, and in this run. */
  recent: OccurrencePost[];
  material: () => Promise<PostMaterial>;
};

type Target = { provider: SocialProvider; format: AutopostFormat };

const db = () => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  return supabaseAdmin;
};

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : "unknown");

// ── Reading the bar ──────────────────────────────────────────────────────────────────────

const readVenue = async (venueId: string): Promise<Venue | null> => {
  const { data, error } = await db().from("venues").select("id, name, timezone, hidden").eq("id", venueId).maybeSingle();
  if (error) throw new Error(`Failed to read the venue: ${error.message}`);
  const row = data as { id: string; name: string; timezone: string | null; hidden: boolean | null } | null;
  return row && { id: row.id, name: row.name, timeZone: row.timezone?.trim() || "America/New_York", hidden: row.hidden === true };
};

const ownerOf = async (venueId: string): Promise<string | null> => {
  const { data, error } = await db().from("venue_owner_venues").select("owner_id").eq("venue_id", venueId).limit(1);
  if (error) throw new Error(`Failed to read the venue's partner: ${error.message}`);
  return ((data ?? []) as { owner_id: string }[])[0]?.owner_id ?? null;
};

/** A bill that isn't cancelled covers the bar, or it is one we gave its partner free. */
const isSubscribed = async (venueId: string): Promise<boolean> => {
  const billing = await loadBillingForVenue<VisibilityBillingRow & { id: string; venue_id: string; status: string }>(venueId, "stripe_subscription_id, billing_method");
  if (!billing.ok) throw new Error(billing.error);
  if (billing.row && !isBillingCancelled(billing.row)) return true;
  const ownerId = await ownerOf(venueId);
  if (!ownerId) return false;
  const states = await unbilledVenueStates([venueId], new Map([[venueId, ownerId]]));
  if (!states.ok) throw new Error(states.error);
  return states.byVenue.get(venueId)?.kind === "comped";
};

const readConnections = async (venueId: string): Promise<VenueRun["connections"]> => {
  const [instagram, facebook] = await Promise.all([loadConnection(venueId, "instagram"), loadConnection(venueId, "facebook")]);
  return { instagram, facebook };
};

const readVenueRun = async (venueId: string): Promise<VenueRun> => {
  const nowMs = Date.now();
  const venue = await readVenue(venueId);
  if (!venue) throw new Error("The venue is gone.");
  const [subscribed, connections, schedules, rules, recent] = await Promise.all([
    isSubscribed(venueId),
    readConnections(venueId),
    listVenueGameSchedules(venueId, new Date(nowMs)),
    listActiveRules(venueId),
    listVenuePostsSince(venueId, nowMs - 1.5 * DAY_MS),
  ]);
  let material: Promise<PostMaterial> | null = null;
  return {
    venue,
    problem: venue.hidden ? "hidden" : subscribed ? null : "not_subscribed",
    connections,
    schedules,
    rules,
    recent,
    material: () => (material ??= loadPostMaterial(venue, schedules)),
  };
};

const placeOf = (rule: AutopostRule, { schedules, venue }: VenueRun): SlotPlace => ({
  schedule: rule.subject === "schedule" ? (schedules.find(({ id }) => id === rule.scheduleId) ?? null) : null,
  timeZone: venue.timeZone,
});

// ── The accounts ─────────────────────────────────────────────────────────────────────────

/** Null = we can post to it. */
const connectionProblem = (rule: AutopostRule, connection: SocialConnection | null): Exclude<AutopostPauseReason, "partner"> | null => {
  if (!connection || connection.status === "choose_account") return "not_connected";
  if (connection.status === "reconnect_needed") return "reconnect";
  return connection.accountId && rule.accountIds.includes(connection.accountId) ? null : "account_changed";
};

/** One email per break (I21), to whoever connected it. */
const emailAboutBreak = async (venue: Venue, connection: SocialConnection): Promise<void> => {
  const broken = await claimReconnectEmail(connection.id);
  if (!broken) return;
  const ownerId = broken.ownerId ?? (await ownerOf(venue.id));
  const { data, error } = ownerId ? await db().from("venue_owners").select("email").eq("id", ownerId).maybeSingle() : { data: null, error: null };
  const toEmail = (data as { email: string | null } | null)?.email;
  const sent = toEmail
    ? await sendReconnectEmail({
        toEmail,
        network: SOCIAL_POST_COPY.providers[connection.provider],
        venueName: venue.name,
        reconnectUrl: marketingUrl(`/owner/dashboard?sheet=social&socialVenue=${encodeURIComponent(venue.id)}`),
      })
    : false;
  if (!sent) console.error(`${LOG} reconnect-email-failed`, { venueId: venue.id, provider: connection.provider, error: error?.message ?? null });
};

// ── One rule ─────────────────────────────────────────────────────────────────────────────

type RuleOutcome = "posted" | "skipped" | "waiting" | "paused" | "ended" | "idle";

const wholeDayKey = (runDate: string): string => `whats_on:day:${runDate}`;

/** Do other rules of this bar want a feed post on the same day? */
const sharesTheDay = (rule: AutopostRule, slot: AutopostSlot, run: VenueRun): boolean =>
  run.rules.some(
    (other) =>
      other.id !== rule.id &&
      other.formats.includes("post") &&
      slotsBetween(other, placeOf(other, run), slot.runAtMs - DAY_MS, slot.runAtMs + DAY_MS).some(({ runDate }) => runDate === slot.runDate),
  );

const aboutOf = (rule: AutopostRule, slot: AutopostSlot, schedule: OwnerSchedule | null): PostAbout | null => {
  if (rule.subject === "whats_on") return { kind: "whats_on", range: rule.cadence === "monthly" ? "month" : "week" };
  if (rule.subject === "game") return rule.game && { kind: "game", game: rule.game };
  return schedule && slot.gameStartMs !== null ? { kind: "schedule", schedule, gameStartMs: slot.gameStartMs } : null;
};

type Plan = { key: string; words: PostWords | null };

const NOT_ON_THE_ACCOUNT = new Set(["cancelled", "skipped"]);
const maybeOnTheAccount = ({ status, error }: OccurrencePost): boolean => !NOT_ON_THE_ACCOUNT.has(status) && (status !== "failed" || error === "unconfirmed");

class RuleRun {
  slot: AutopostSlot | null = null;

  constructor(
    /** Held by this run: its nextRunAt is our lease. */
    private rule: AutopostRule,
    private readonly run: VenueRun,
    private readonly clock: Clock,
  ) {}

  private get place(): SlotPlace {
    return placeOf(this.rule, this.run);
  }

  private targets(formats: readonly AutopostFormat[] = this.rule.formats): Target[] {
    return formats.flatMap((format) => PROVIDERS.filter((provider) => this.rule.providers.includes(provider) && providerSupportsFormat(provider, format)).map((provider) => ({ provider, format })));
  }

  private skip(targets: Target[], key: string, reason: AutopostSkipReason): Promise<void> {
    const { id, venueId, scheduleId, game } = this.rule;
    return recordSkippedPosts(targets.map((target) => ({ ...target, venueId, ruleId: id, occurrenceKey: key, templateId: game ?? "whats_on", scheduleId, reason })));
  }

  /** Look at the rule again at its next post. A game with none left ends it, but only once the game is over: it may still be moved. */
  private async moveOn(outcome: RuleOutcome): Promise<RuleOutcome> {
    const nowMs = Date.now();
    const { schedule } = this.place;
    const next = nextSlots(this.rule, this.place, Math.max(nowMs, this.slot?.runAtMs ?? 0))[0]?.runAtMs ?? (schedule ? nextGameStart(schedule, nowMs) : this.rule.subject === "schedule" ? null : nowMs + DAY_MS);
    if (next === null) {
      await changeRule(this.rule, { status: "ended", next_run_at: null });
      return outcome === "idle" ? "ended" : outcome;
    }
    await changeRule(this.rule, { next_run_at: new Date(next).toISOString() });
    return outcome;
  }

  private async lookAgainSoon(): Promise<RuleOutcome> {
    await changeRule(this.rule, { next_run_at: new Date(Date.now() + NEXT_RUN_MS).toISOString() });
    return "waiting";
  }

  private nextRunIsInTime(): boolean {
    return this.slot !== null && Date.now() + RUN_EVERY_MS < this.slot.deadlineMs;
  }

  /** Something broke. Try again next hour while there is time, then leave this post out. */
  async afterError(): Promise<void> {
    if (!this.slot || this.nextRunIsInTime()) {
      await this.lookAgainSoon();
      return;
    }
    await this.skip(this.targets(), this.slot.key, "error");
    await this.moveOn("skipped");
  }

  async go(): Promise<RuleOutcome> {
    const { rule, run } = this;
    // Its game type is switched off: not the same as deleted.
    if (rule.subject === "schedule" && rule.game === "crowd_sourced" && !supportedOwnerScheduleGameTypes().includes("crowd_sourced")) {
      await changeRule(rule, { next_run_at: new Date(Date.now() + DAY_MS).toISOString() });
      return "idle";
    }
    const { schedule } = this.place;
    this.slot = rule.subject === "schedule" && !schedule ? null : dueSlot(rule, this.place, Date.now());

    const stillOpen = await this.settleEarlierPosts();
    const { slot } = this;
    if (!slot) return stillOpen ? this.lookAgainSoon() : this.moveOn("idle");
    if (run.problem) {
      await this.skip(this.targets(), slot.key, run.problem);
      return this.moveOn("skipped");
    }
    if (await this.pausedByConnections(true)) return "paused";

    let posted = false;
    let waiting = stillOpen;
    for (const format of rule.formats) {
      const result = await this.postFormat(slot, format);
      if (result === "moved") return "idle";
      posted ||= result === "posted";
      waiting ||= result === "waiting";
    }
    // A token Meta refused just now.
    if (await this.pausedByConnections(false)) return "paused";
    if (waiting) return this.lookAgainSoon();
    return this.moveOn(posted ? "posted" : "skipped");
  }

  /** Posts an earlier run left unfinished: move them on, or drop the ones for a game that has gone or moved. */
  private async settleEarlierPosts(): Promise<boolean> {
    const current = this.slot && [this.slot.key, wholeDayKey(this.slot.runDate)];
    let open = false;
    for (const post of await listOpenRulePosts(this.rule.id)) {
      if (!current?.includes(post.occurrenceKey ?? "") && (await cancelUnsentPost(post))) continue;
      const view = await pollSocialPost({ venueId: this.rule.venueId, postId: post.id });
      this.remember({ ...post, status: view?.status ?? post.status, error: view?.error ?? post.error });
      open ||= view !== null && occurrencePostIsOpen(view);
    }
    return open;
  }

  private remember(post: OccurrencePost): void {
    const { recent } = this.run;
    const at = recent.findIndex(({ id }) => id === post.id);
    if (at >= 0) recent[at] = post;
    else recent.push(post);
  }

  /** Emails about a broken account, and pauses the rule when it has none left to post to. */
  private async pausedByConnections(beforePosting: boolean): Promise<boolean> {
    const { rule, run, slot } = this;
    if (!beforePosting) {
      if (!run.recent.some(({ error, createdAt }) => error === "reconnect" && Date.parse(createdAt) > Date.now() - DAY_MS)) return false;
      run.connections = await readConnections(rule.venueId);
    }
    const problems = rule.providers.map((provider) => ({ provider, problem: connectionProblem(rule, run.connections[provider]) }));
    for (const { provider, problem } of problems) {
      const connection = run.connections[provider];
      if (problem === "reconnect" && connection) await emailAboutBreak(run.venue, connection);
      if (problem && slot && beforePosting) await this.skip(this.targets().filter((target) => target.provider === provider), slot.key, problem);
    }
    const reasons = problems.map(({ problem }) => problem);
    if (reasons.some((reason) => reason === null)) return false;
    const reason = (["reconnect", "account_changed", "not_connected"] as const).find((one) => reasons.includes(one))!;
    await changeRule(rule, { status: "paused", pause_reason: reason });
    return true;
  }

  /** What a feed post says today, and the name it goes by. Several rules on one day share one "What's on". */
  private async feedPlan(slot: AutopostSlot): Promise<Plan> {
    const { rule, run } = this;
    const about = aboutOf(rule, slot, this.place.schedule);
    const material = await run.material();
    if (rule.subject !== "whats_on" && sharesTheDay(rule, slot, run)) {
      const words = await postWords(material, { kind: "whats_on", range: "week" }, false, Date.now());
      if (words) return { key: wholeDayKey(slot.runDate), words };
    }
    return { key: slot.key, words: about && (await postWords(material, about, rule.showPrize, Date.now())) };
  }

  private async postFormat(slot: AutopostSlot, format: AutopostFormat): Promise<"posted" | "skipped" | "waiting" | "moved" | "done"> {
    const { rule, run } = this;
    const targets = this.targets([format]).filter(({ provider }) => connectionProblem(rule, run.connections[provider]) === null);
    if (targets.length === 0) return "skipped";

    const existing = (await listOccurrencePosts(rule.venueId, [slot.key, wholeDayKey(slot.runDate)])).filter((post) => post.format === format);
    // Today's post may already be the bar's "What's on".
    const usedKey = existing.find((post) => post.occurrenceKey === wholeDayKey(slot.runDate) && post.status !== "skipped")?.occurrenceKey ?? null;
    const rowFor = (key: string, provider: SocialProvider) => existing.find((post) => post.occurrenceKey === key && post.provider === provider) ?? null;
    const isDone = (key: string, provider: SocialProvider): boolean => {
      const row = rowFor(key, provider);
      return row !== null && !occurrencePostCanTryAgain(row);
    };
    const settled = targets.filter(({ provider }) => isDone(slot.key, provider) || (usedKey !== null && isDone(usedKey, provider)));
    const left = targets.filter((target) => !settled.includes(target));
    if (left.length === 0) return "done";

    const plan: Plan =
      format === "post"
        ? await this.feedPlan(slot)
        : { key: slot.key, words: await this.ownWords(slot) };
    const { key, words } = plan;
    if (format === "post") {
      const today = run.recent.some(
        (post) => post.format !== "story" && post.occurrenceKey !== key && maybeOnTheAccount(post) && localDate(Date.parse(post.createdAt), autopostTimeZone(this.place)) === slot.runDate,
      );
      if (today) {
        await this.skip(left, slot.key, "daily_cap");
        return "skipped";
      }
    }
    if (!words) {
      await this.skip(left, slot.key, "nothing_to_show");
      return "skipped";
    }

    const material = await run.material();
    const style = nextStyle(rule.style, rule.lastStyle, material.brand);
    const drawn = await renderPromoJpeg(pictureFor(material, words.subject, format, style, rule.lastPhoto));
    // The bar's own logo or photo wouldn't load: worth an hour's wait, not worth missing the post.
    if (drawn.missing && this.nextRunIsInTime()) return "waiting";

    let posted = false;
    let waiting = false;
    for (const { provider } of left) {
      const connection = run.connections[provider];
      if (!connection) continue;
      const lastDay = run.recent.filter((post) => !NOT_ON_THE_ACCOUNT.has(post.status) && Date.parse(post.createdAt) > Date.now() - DAY_MS);
      if (lastDay.length >= SOCIAL_DAILY_POST_CAP) {
        await this.skip([{ provider, format }], slot.key, "post_limit");
        continue;
      }
      if (format === "post" && socialCaptionProblem(words.caption, provider)) throw new Error("The caption can't be posted.");
      if (!this.clock.mayStart()) {
        waiting = true;
        continue;
      }
      // A pause, an edit, or the game moving since we started: stop here.
      if (!(await ruleStillHeld(rule))) return "moved";
      const again = rowFor(key, provider);
      const postId = await startAutomaticPost(
        {
          venueId: rule.venueId,
          ownerId: rule.createdByOwnerId,
          ruleId: rule.id,
          occurrenceKey: key,
          connection,
          format,
          templateId: words.templateId,
          scheduleId: words.scheduleId,
          prizeIds: words.prizeIds,
          caption: words.caption,
          publishBeforeMs: slot.deadlineMs,
        },
        drawn.jpeg,
        again && occurrencePostCanTryAgain(again) ? again : null,
      );
      if (!postId) {
        // It exists already: the next look sees how it went.
        waiting = true;
        continue;
      }
      const attempts = (again?.attempts ?? 0) + 1;
      const row: OccurrencePost = { id: postId, occurrenceKey: key, provider, format, status: "uploading", error: null, attempts, createdAt: new Date().toISOString() };
      this.remember(row);
      const view = await this.publish(postId);
      const result: OccurrencePost = { ...row, status: view?.status ?? "publishing", error: view?.error ?? null };
      this.remember(result);
      console.info(`${LOG} post`, { venueId: rule.venueId, ruleId: rule.id, postId, provider, format, status: result.status, error: result.error });
      posted ||= result.status === "published";
      waiting ||= occurrencePostIsOpen(result) || (occurrencePostCanTryAgain(result) && this.nextRunIsInTime());
    }
    if (posted) await this.rememberLook(style, drawn.photo?.id ?? null);
    return waiting ? "waiting" : posted ? "posted" : "skipped";
  }

  private async ownWords(slot: AutopostSlot): Promise<PostWords | null> {
    const about = aboutOf(this.rule, slot, this.place.schedule);
    return about && postWords(await this.run.material(), about, this.rule.showPrize, Date.now());
  }

  /** So the next post looks different. The rule may have been changed meanwhile: then it doesn't matter. */
  private async rememberLook(style: PostStyleId, photo: string | null): Promise<void> {
    const kept = await changeRule(this.rule, { last_style: style, last_photo: photo });
    if (kept) this.rule = { ...kept, lastStyle: this.rule.lastStyle, lastPhoto: this.rule.lastPhoto };
  }

  /** Null: we don't know how it went. The next run asks. */
  private async publish(postId: string): Promise<SocialPostView | null> {
    const input = { venueId: this.rule.venueId, postId };
    const outcome = await publishSocialPost(input);
    if (!outcome.ok) {
      console.warn(`${LOG} publish-not-finished`, { postId, code: outcome.code });
      return null;
    }
    let view = outcome.post;
    for (let check = 0; check < READY_CHECKS && view.status === "processing" && this.clock.mayStart(); check += 1) {
      await this.clock.pause(READY_CHECK_MS);
      view = (await pollSocialPost(input)) ?? view;
    }
    return view;
  }
}

// ── The run ──────────────────────────────────────────────────────────────────────────────

const COUNTED: Partial<Record<RuleOutcome, keyof AutopostReport>> = { posted: "posted", skipped: "skipped", waiting: "waiting", paused: "paused", ended: "ended" };

const runVenue = async (venueId: string, due: AutopostRule[], clock: Clock, report: AutopostReport): Promise<void> => {
  let reading: Promise<VenueRun> | null = null;
  for (const rule of due) {
    // Left as it is, a rule stays due and the next run takes it first.
    if (!clock.mayStart()) return;
    let held: AutopostRule | null = null;
    let work: RuleRun | null = null;
    try {
      held = await changeRule(rule, { next_run_at: new Date(Date.now() + RULE_LEASE_MS).toISOString() });
      if (!held) continue;
      if (!isSocialPostNowLive(venueId)) {
        await changeRule(held, { next_run_at: new Date(Date.now() + DAY_MS).toISOString() });
        continue;
      }
      const run = await (reading ??= readVenueRun(venueId));
      work = new RuleRun(held, run, clock);
      const counted = COUNTED[await work.go()];
      if (counted) report[counted] += 1;
    } catch (error) {
      report.failed += 1;
      reading = null;
      console.error(`${LOG} rule-failed`, { venueId, ruleId: rule.id, error: messageOf(error) });
      try {
        if (work) await work.afterError();
        else if (held) await changeRule(held, { next_run_at: new Date(Date.now() + NEXT_RUN_MS).toISOString() });
      } catch (failure) {
        // The lease runs out in time for the next run.
        console.error(`${LOG} rule-not-released`, { ruleId: rule.id, error: messageOf(failure) });
      }
    }
  }
};

const realPause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const runSocialAutopost = async ({ pause = realPause }: { pause?: Clock["pause"] } = {}): Promise<AutopostReport | "off"> => {
  if (!isSocialAutopostEnabled()) return "off";
  const startedMs = Date.now();
  const clock: Clock = { mayStart: () => Date.now() - startedMs < START_WITHIN_MS, pause };
  const due = await listDueRules(startedMs, RULES_PER_RUN);
  const report: AutopostReport = { due: due.length, posted: 0, skipped: 0, waiting: 0, paused: 0, ended: 0, failed: 0 };

  // A bar's rules run one after another: they share its one feed post a day.
  const byVenue = new Map<string, AutopostRule[]>();
  for (const rule of due) byVenue.set(rule.venueId, [...(byVenue.get(rule.venueId) ?? []), rule]);
  const venues = [...byVenue];
  const worker = async (): Promise<void> => {
    for (let next = venues.shift(); next; next = venues.shift()) await runVenue(next[0], next[1], clock, report);
  };
  await Promise.all(Array.from({ length: VENUES_AT_ONCE }, worker));
  return report;
};
