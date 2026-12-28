import "server-only";
import { listVenueGameSchedules } from "@/lib/ownerSchedule";
import { postOptions } from "@/lib/promo/posts/postOptions";
import { whatsOn } from "@/lib/promo/posts/whatsOn";
import { SOCIAL_POST_COPY } from "@/lib/promo/promoCopy";
import { promoTimeLabel } from "@/lib/promo/promoSubjects";
import { promoTemplateFor, type PromoGameId } from "@/lib/promo/promoTemplates";
import { drawableWords } from "@/lib/promo/server/drawableWords";
import {
  choiceFromRules,
  choiceProblem,
  fitChoice,
  rulesFor,
  starterChoice,
  subjectKeyOf,
  type AdvertiseAccounts,
  type AdvertiseChoice,
  type AdvertiseChoices,
  type AdvertisePauseReason,
  type AdvertisePost,
  type AdvertiseState,
  type AdvertiseSubject,
} from "@/lib/social/advertiseChoices";
import {
  aboutOf,
  loadPostMaterial,
  localDate,
  nextStyle,
  pictureFor,
  postWords,
  readAutopostVenue,
  wholeDayKey,
  type AutopostVenue,
  type PostMaterial,
  type PostWords,
} from "@/lib/social/autopostContent";
import { connectionProblem, deleteRules, listVenueRules, pauseVenueRules, saveRule, stoppedBy, type AutopostRule, type RuleSave } from "@/lib/social/autopostRules";
import { autopostTimeZone, dueSlot, nextSlots, type AutopostFormat, type AutopostSlot, type SlotPlace } from "@/lib/social/autopostSlots";
import { isSubscribed } from "@/lib/social/autopostSubscription";
import { isSocialAutopostEnabled } from "@/lib/social/flags";
import { connectionView, facebookConnectionView, loadConnection, type SocialConnection } from "@/lib/social/socialConnections";
import {
  cancelUnsentPost,
  listOccurrencePosts,
  maybeOnTheAccount,
  listOpenRulePosts,
  listRecentSocialPosts,
  listVenuePostsSince,
  occurrencePostCanTryAgain,
  recordSkippedPosts,
  skipNextTry,
  type OccurrencePost,
} from "@/lib/social/socialPosts";
import { providerSupportsFormat, type SocialProvider } from "@/lib/social/socialTypes";
import type { OwnerSchedule } from "@/types";

// "We'll advertise your games" (docs/instagram-growth-plan.md Phase C4): what the bar's screen reads and changes. The rules are the
// hourly job's (lib/social/autopost.ts), and "next posts" are worked out the way the job will: the same times, words, prizes, style
// and photo. The partner's browser draws each picture from those facts with the job's own drawing code, so showing them costs the
// server nothing to draw.
//
// Cost: only while the sheet is open. One read of the bar is about 13 small reads; a change adds its writes. Nothing polls.

const UPCOMING = 3;
/** Enough to find the post being skipped, even if the list moved since it was shown. */
const SKIP_SEARCH = 12;
const DAY_MS = 86_400_000;
const PROVIDERS: readonly SocialProvider[] = ["instagram", "facebook"];

export class AdvertiseError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Bar = {
  venue: AutopostVenue;
  /** False = the job posts nothing for this bar. */
  subscribed: boolean;
  instagram: SocialConnection<"instagram"> | null;
  facebook: SocialConnection<"facebook"> | null;
  schedules: OwnerSchedule[];
  rules: AutopostRule[];
  material: PostMaterial;
  subjects: AdvertiseSubject[];
};

const subjectsOf = (material: PostMaterial, rules: AutopostRule[], nowMs: number): AdvertiseSubject[] => {
  const { schedules, campaigns } = material;
  const subjects: AdvertiseSubject[] = postOptions({ schedules, prizes: campaigns, nowMs }).map(({ key, label, game, scheduleId }) => ({
    key,
    label,
    game,
    kind: scheduleId ? "schedule" : "game",
    weekly: schedules.find(({ id }) => id === scheduleId)?.recurringType === "weekly",
  }));
  const has = (key: string) => subjects.some((subject) => subject.key === key);
  const standing = (game: PromoGameId): AdvertiseSubject => ({ key: `game:${game}`, label: promoTemplateFor(game).name, game, kind: "game", weekly: false });
  // One the bar has on stays on its list when it is out of season, so it can be seen and turned off. A scheduled game that is over
  // or deleted isn't: the job ends its rules.
  for (const rule of rules) if (rule.subject === "game" && rule.game && !has(`game:${rule.game}`)) subjects.push(standing(rule.game));
  if (rules.some(({ subject }) => subject === "whats_on") || whatsOn({ schedules, prizes: campaigns, nowMs, range: "week" })) {
    subjects.push({ key: "whats_on", label: "What's on", game: null, kind: "whats_on", weekly: false });
  }
  return subjects;
};

const readBar = async (venueId: string): Promise<Bar> => {
  const nowMs = Date.now();
  const venue = await readAutopostVenue(venueId);
  if (!venue) throw new AdvertiseError(404, "Not found.");
  const [subscribed, instagram, facebook, schedules, rules] = await Promise.all([
    isSubscribed(venueId),
    loadConnection(venueId, "instagram"),
    loadConnection(venueId, "facebook"),
    listVenueGameSchedules(venueId, new Date(nowMs)),
    listVenueRules(venueId),
  ]);
  const material = await loadPostMaterial(venue, schedules);
  return { venue, subscribed: subscribed && !venue.hidden, instagram, facebook, schedules, rules, material, subjects: subjectsOf(material, rules, nowMs) };
};

/** The accounts we can post to now. */
const connectedOf = (bar: Bar): Partial<Record<SocialProvider, SocialConnection>> => {
  const connected: Partial<Record<SocialProvider, SocialConnection>> = {};
  for (const provider of PROVIDERS) {
    const connection = bar[provider];
    if (connection?.status === "active" && connection.accountId) connected[provider] = connection;
  }
  return connected;
};

const onConnected = (bar: Bar, subject: AdvertiseSubject, choice: AdvertiseChoice): AdvertiseChoice => {
  const connected = connectedOf(bar);
  return fitChoice(subject.kind, { ...choice, instagram: choice.instagram && Boolean(connected.instagram), facebook: choice.facebook && Boolean(connected.facebook) });
};

const rulesOfSubjects = (bar: Bar): Map<string, AutopostRule[]> => {
  const bySubject = new Map<string, AutopostRule[]>();
  for (const rule of bar.rules) {
    const key = subjectKeyOf(rule);
    if (bar.subjects.some((subject) => subject.key === key)) bySubject.set(key, [...(bySubject.get(key) ?? []), rule]);
  }
  return bySubject;
};

const choicesOf = (bar: Bar): AdvertiseChoices => {
  const saved = [...rulesOfSubjects(bar)];
  if (saved.length > 0) return Object.fromEntries(saved.map(([key, rules]) => [key, choiceFromRules(rules)]));
  if (bar.rules.length > 0) return {};
  // Nothing on yet: every weekly game, filled in (I16).
  return Object.fromEntries(
    bar.subjects.filter(({ weekly }) => weekly).map((subject) => [subject.key, onConnected(bar, subject, starterChoice(subject.kind))]),
  );
};

/** The rules these choices would make, to show their posts before anything is saved. */
const draftRules = (bar: Bar, choices: AdvertiseChoices): AutopostRule[] => {
  const saved = rulesOfSubjects(bar);
  return bar.subjects.flatMap((subject) => {
    const choice = choices[subject.key];
    if (!choice) return [];
    return rulesFor(subject, onConnected(bar, subject, choice)).map((spec): AutopostRule => {
      const current = saved.get(subject.key)?.find(({ formats }) => formats[0] === spec.formats[0]);
      return {
        ...spec,
        id: current?.id ?? `draft:${subject.key}:${spec.formats[0]}`,
        venueId: bar.venue.id,
        accountIds: [],
        status: "active",
        pauseReason: null,
        nextRunAt: "",
        lastStyle: current?.lastStyle ?? null,
        lastPhoto: current?.lastPhoto ?? null,
        createdByOwnerId: null,
      };
    });
  });
};

// ── The next posts ───────────────────────────────────────────────────────────────────────

type Planned = { rule: AutopostRule; place: SlotPlace; slot: AutopostSlot; format: AutopostFormat };

type Upcoming = AdvertisePost & {
  /** Every account it could go to in time, one that is broken now too. */
  wanted: SocialProvider[];
  /** Every name the job could post this under, and the rule each belongs to. */
  names: { key: string; rule: AutopostRule }[];
};

const plannedOf = (bar: Bar, rules: AutopostRule[], nowMs: number, count: number): Planned[] =>
  rules.flatMap((rule) => {
    const schedule = rule.subject === "schedule" ? (bar.schedules.find(({ id }) => id === rule.scheduleId) ?? null) : null;
    if (rule.subject === "schedule" && !schedule) return [];
    const place: SlotPlace = { schedule, timeZone: bar.venue.timeZone };
    // One that is due and hasn't gone out yet comes first: turning on now would still send it.
    const due = dueSlot(rule, place, nowMs);
    const slots = [...(due ? [due] : []), ...nextSlots(rule, place, nowMs, count * 3)];
    return slots.flatMap((slot) => rule.formats.map((format) => ({ rule, place, slot, format })));
  });

/** One post each, soonest first. Feed posts of several rules on one day are one "What's on" post (I10). */
const groupsOf = (planned: Planned[]): Planned[][] => {
  const groups = new Map<string, Planned[]>();
  for (const one of [...planned].sort((a, b) => a.slot.runAtMs - b.slot.runAtMs)) {
    const id = one.format === "post" ? `post:${one.slot.runDate}` : `story:${one.slot.key}`;
    groups.set(id, [...(groups.get(id) ?? []), one]);
  }
  return [...groups.values()];
};

const whenOf = (slot: AutopostSlot, timeZone: string, nowMs: number): string => {
  if (slot.runAtMs <= nowMs) return "Within the hour";
  const at = new Date(slot.runAtMs);
  const date = at.toLocaleDateString("en-US", { timeZone, weekday: "short", month: "short", day: "numeric" });
  return `${date} · ${promoTimeLabel(at.toISOString(), timeZone)}`;
};

type CanPost = (rule: AutopostRule, provider: SocialProvider) => boolean;

/** The job's own test of the bar's accounts, for rules that are saved. Rules not saved yet have no accounts to compare. */
const canPostOf = (bar: Bar): CanPost => (rule, provider) => connectionProblem(rule, bar[provider]) === null;
const anyAccount: CanPost = () => true;

const upcomingPosts = async (bar: Bar, rules: AutopostRule[], count: number, nowMs: number, canPost: CanPost): Promise<Upcoming[]> => {
  if (!bar.subscribed) return [];
  const groups = groupsOf(plannedOf(bar, rules, nowMs, count));
  if (groups.length === 0) return [];
  const keys = [...new Set(groups.flatMap((group) => group.flatMap(({ slot }) => [slot.key, wholeDayKey(slot.runDate)])))];
  const [rows, recent] = await Promise.all([
    listOccurrencePosts(bar.venue.id, keys),
    listVenuePostsSince(bar.venue.id, nowMs - 1.5 * DAY_MS),
  ]);
  const { material } = bar;
  // Looks and photos take turns, from the last one each rule used.
  const looks = new Map(rules.map((rule) => [rule.id, { style: rule.lastStyle, photo: rule.lastPhoto }]));
  const posts: Upcoming[] = [];

  for (const group of groups) {
    if (posts.length >= count) break;
    const takes = (one: Planned, provider: SocialProvider) => one.rule.providers.includes(provider) && canPost(one.rule, provider);
    // The rule that will make it: the first with an account to post to.
    const lead = group.find((one) => PROVIDERS.some((provider) => takes(one, provider)));
    if (!lead) continue;
    const { rule, place, slot, format } = lead;
    const shared = format === "post" && new Set(group.map((one) => one.rule.id)).size > 1;
    const names = [...(shared ? [{ key: wholeDayKey(slot.runDate), rule }] : []), ...group.map((one) => ({ key: one.slot.key, rule: one.rule }))];
    const mine = new Set([...names.map(({ key }) => key), wholeDayKey(slot.runDate)]);
    const done = (provider: SocialProvider) =>
      rows.some(
        (row) =>
          row.provider === provider &&
          row.format === format &&
          mine.has(row.occurrenceKey ?? "") &&
          !occurrencePostCanTryAgain(row) &&
          // A day another post was skipped under doesn't settle this one.
          (names.some(({ key }) => key === row.occurrenceKey) || row.status !== "skipped"),
      );
    const wanted = PROVIDERS.filter((provider) => providerSupportsFormat(provider, format) && group.some((one) => one.rule.providers.includes(provider)));
    const providers = wanted.filter((provider) => group.some((one) => takes(one, provider)) && !done(provider));
    if (providers.length === 0) continue;
    const timeZone = autopostTimeZone(place);
    const usedToday = (post: OccurrencePost) =>
      post.format !== "story" && !mine.has(post.occurrenceKey ?? "") && maybeOnTheAccount(post) && localDate(Date.parse(post.createdAt), timeZone) === slot.runDate;
    if (format === "post" && recent.some(usedToday)) continue;

    let words: PostWords | null = shared ? await postWords(material, { kind: "whats_on", range: "week" }, false, slot.runAtMs) : null;
    if (!words) {
      const about = aboutOf(rule, slot, place.schedule);
      words = about && (await postWords(material, about, rule.showPrize, slot.runAtMs));
    }
    if (!words) continue;

    const look = looks.get(rule.id) ?? { style: null, photo: null };
    const style = nextStyle(rule.style, look.style, material.brand);
    const picture = pictureFor(material, words.subject, format, style, look.photo);
    looks.set(rule.id, { style, photo: picture.photos[0]?.id ?? null });
    posts.push({
      id: `${format}:${names[0].key}`,
      when: whenOf(slot, timeZone, nowMs),
      title: words.templateId === "whats_on" ? "What's on" : promoTemplateFor(words.templateId as PromoGameId).name,
      format,
      providers,
      // The server's words, so a name our typefaces can't write looks here as it will when posted.
      picture: { ...picture, ...drawableWords({ subject: picture.subject, bar: picture.bar }) },
      wanted,
      names,
    });
  }
  return posts;
};

const shown = (posts: Upcoming[]): AdvertisePost[] => posts.map(({ id, when, title, format, providers, picture }) => ({ id, when, title, format, providers, picture }));

// ── What the screen asks for ─────────────────────────────────────────────────────────────

const PAUSES: readonly AdvertisePauseReason[] = ["reconnect", "account_changed", "not_connected", "partner"];

const stateOf = async (bar: Bar): Promise<AdvertiseState> => {
  const nowMs = Date.now();
  const active = bar.rules.filter(({ status }) => status === "active");
  // As the job will find them at posting time, which may be days away.
  const stops = active.map((rule) => {
    const problems = rule.providers.map((provider) => connectionProblem(rule, bar[provider]));
    return { stopped: stoppedBy(problems), changed: problems.includes("account_changed") };
  });
  const status = bar.rules.length === 0 ? "off" : stops.some(({ stopped }) => !stopped) ? "on" : "paused";
  const reasons = [...bar.rules.map(({ pauseReason }) => pauseReason), ...stops.flatMap(({ stopped, changed }) => [stopped, changed ? "account_changed" : null])];
  const choices = choicesOf(bar);
  const connected = Object.keys(connectedOf(bar)).length > 0;
  const [upcoming, recent] = await Promise.all([
    status === "off" ? (connected ? upcomingPosts(bar, draftRules(bar, choices), 1, nowMs, anyAccount) : []) : upcomingPosts(bar, active, UPCOMING, nowMs, canPostOf(bar)),
    listRecentSocialPosts(bar.venue.id, { instagram: bar.instagram, facebook: bar.facebook }),
  ]);
  return {
    ok: true,
    posting: isSocialAutopostEnabled(),
    subscribed: bar.subscribed,
    instagram: connectionView(bar.instagram),
    facebook: facebookConnectionView(bar.facebook),
    status,
    pauseReason: PAUSES.find((reason) => reasons.includes(reason)) ?? null,
    subjects: bar.subjects,
    choices,
    upcoming: shown(upcoming),
    recent,
  };
};

export const readAdvertise = async (venueId: string): Promise<AdvertiseState> => stateOf(await readBar(venueId));

/** The first post these choices would make. Writes nothing. */
export const previewAdvertise = async (venueId: string, choices: AdvertiseChoices): Promise<AdvertisePost[]> => {
  const bar = await readBar(venueId);
  return shown(await upcomingPosts(bar, draftRules(bar, choices), 1, Date.now(), anyAccount));
};

/** A post we haven't sent yet, waiting at Meta, is dropped with its rule. */
const cancelOpenPosts = async (rules: AutopostRule[]): Promise<void> => {
  for (const rule of rules) {
    for (const post of await listOpenRulePosts(rule.id)) await cancelUnsentPost(post);
  }
};

export type SaveInput = {
  venueId: string;
  ownerId: string;
  choices: AdvertiseChoices;
  turnOn: boolean;
  /** The account names the button showed. */
  accounts: AdvertiseAccounts;
};

/** Make the bar's rules match its choices. `turnOn` also starts whatever was paused. */
export const saveAdvertise = async ({ venueId, ownerId, choices, turnOn, accounts }: SaveInput): Promise<AdvertiseState> => {
  const bar = await readBar(venueId);
  const connected = connectedOf(bar);
  if (Object.keys(connected).length === 0) throw new AdvertiseError(409, "Connect Instagram first.");
  if (PROVIDERS.some((provider) => (connected[provider] ? (connected[provider].displayName ?? "") : undefined) !== accounts[provider])) {
    throw new AdvertiseError(409, "Your connected accounts changed. Check them, then try again.");
  }
  if (bar.rules.length === 0 && !turnOn) throw new AdvertiseError(409, "Posting is off. Turn it on first.");
  if (turnOn && Object.keys(choices).length === 0) throw new AdvertiseError(400, "Pick a game.");
  // An account that can't post for now is still the bar's: saving without it would drop it from the rules, and its Stories
  // with it. Turning everything off needs no account.
  for (const provider of PROVIDERS) {
    const connection = bar[provider];
    if (!connection || connected[provider] || Object.keys(choices).length === 0) continue;
    if (!bar.rules.some(({ providers }) => providers.includes(provider))) continue;
    const name = SOCIAL_POST_COPY.providers[provider];
    throw new AdvertiseError(409, connection.status === "choose_account" ? `Choose your ${name} account first.` : `Reconnect ${name} first.`);
  }

  const current = rulesOfSubjects(bar);
  const barPaused = bar.rules.length > 0 && bar.rules.every(({ status }) => status === "paused");
  // Only turning it on moves posting to another account: Save doesn't name the accounts.
  const accountsFor = (provider: SocialProvider): string[] => {
    const now = connected[provider]?.accountId;
    if (!now) return [];
    const changed = turnOn ? [] : bar.rules.filter((rule) => rule.providers.includes(provider) && connectionProblem(rule, bar[provider]) === "account_changed");
    return changed.length > 0 ? changed.flatMap(({ accountIds }) => accountIds) : [now];
  };
  const writes: { rule: RuleSave; id: string | null }[] = [];
  const unticked: { ruleId: string; providers: SocialProvider[] }[] = [];
  const gone: AutopostRule[] = [];
  // Everything is checked before anything is written.
  for (const key of Object.keys(choices)) {
    if (!bar.subjects.some((subject) => subject.key === key)) throw new AdvertiseError(409, "That game isn't scheduled any more.");
  }
  for (const subject of bar.subjects) {
    const existing = current.get(subject.key) ?? [];
    const choice = choices[subject.key];
    if (!choice) {
      gone.push(...existing);
      continue;
    }
    const fitted = onConnected(bar, subject, choice);
    const problem = choiceProblem(fitted);
    if (problem) throw new AdvertiseError(400, `${subject.label}: ${problem}`);
    const kept = new Set<string>();
    for (const spec of rulesFor(subject, fitted)) {
      const match = existing.find((rule) => !kept.has(rule.id) && rule.formats[0] === spec.formats[0]);
      if (match) kept.add(match.id);
      const pauseReason = turnOn ? null : match ? match.pauseReason : barPaused ? "partner" : null;
      const accountIds = [...new Set(spec.providers.flatMap(accountsFor))];
      const lost = match?.providers.filter((provider) => !spec.providers.includes(provider)) ?? [];
      if (match && lost.length > 0) unticked.push({ ruleId: match.id, providers: lost });
      writes.push({ rule: { ...spec, accountIds, pauseReason }, id: match?.id ?? null });
    }
    gone.push(...existing.filter((rule) => !kept.has(rule.id)));
  }

  await cancelOpenPosts(gone);
  await deleteRules(venueId, gone.map(({ id }) => id));
  for (const { rule, id } of writes) await saveRule(venueId, ownerId, rule, id);
  // Only an account it lost: a cancelled post is never made again, so a new look or time must not cost the bar today's. After the
  // save, so a run can't add one in between; before the read below, which moves waiting posts on.
  for (const { ruleId, providers } of unticked) {
    for (const post of await listOpenRulePosts(ruleId)) if (providers.includes(post.provider)) await cancelUnsentPost(post);
  }
  return readAdvertise(venueId);
};

export const pauseAdvertise = async (venueId: string): Promise<AdvertiseState> => {
  const rules = await listVenueRules(venueId);
  await pauseVenueRules(venueId);
  await cancelOpenPosts(rules);
  return readAdvertise(venueId);
};

/** Leave one of the next posts out. A "skipped" row under each of its names: the job never replaces a row. */
export const skipAdvertised = async (venueId: string, postId: string): Promise<AdvertiseState> => {
  const bar = await readBar(venueId);
  const active = bar.rules.filter(({ status }) => status === "active");
  const post = (await upcomingPosts(bar, active, SKIP_SEARCH, Date.now(), canPostOf(bar))).find(({ id }) => id === postId);
  if (!post) throw new AdvertiseError(409, "That post already went out or changed.");
  const { format, wanted, names } = post;
  await recordSkippedPosts(
    names.flatMap(({ key, rule }) =>
      wanted.map((provider) => ({
        venueId,
        ruleId: rule.id,
        occurrenceKey: key,
        provider,
        format: format as "post" | "story",
        templateId: rule.game ?? "whats_on",
        scheduleId: rule.scheduleId,
        reason: "partner" as const,
      })),
    ),
  );
  // One already made and waiting is dropped too, and one that was refused isn't tried again.
  for (const row of await listOccurrencePosts(venueId, names.map(({ key }) => key))) {
    if (row.format !== format) continue;
    await cancelUnsentPost(row);
    await skipNextTry(row);
  }
  return readAdvertise(venueId);
};
