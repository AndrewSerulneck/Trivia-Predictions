import type { RenderPostInput } from "@/lib/promo/posts/postPictures";
import { POST_STYLE_IDS, type PostStyleId } from "@/lib/promo/posts/postTypes";
import type { PromoGameId } from "@/lib/promo/promoTemplates";
import { STARTER_RULES, type AutopostCadence, type AutopostFormat, type AutopostPlan, type AutopostSubject, type AutopostTiming } from "@/lib/social/autopostSlots";
import type { FacebookConnectionView, InstagramConnectionView, SocialPostView, SocialProvider } from "@/lib/social/socialTypes";

// What a bar chooses on "We'll advertise your games" (docs/instagram-growth-plan.md Phase C4), and how a choice becomes rules for
// the hourly job (lib/social/autopost.ts). One choice per thing advertised: a scheduled game, a game that is always open, or the
// "What's on" list. Safe for the browser; pure.

/** "schedule:<id>", "game:<id>" or "whats_on". */
export type AdvertiseSubject = { key: string; label: string; kind: AutopostSubject; game: PromoGameId | null; weekly: boolean };

export type AdvertiseSlot = { on: boolean; timing: AutopostTiming; hour: number };

export type AdvertiseChoice = {
  frequency: AutopostCadence;
  /** 0 = Sunday. The day of a weekly post that no game gives a day. */
  weekday: number;
  post: AdvertiseSlot;
  story: AdvertiseSlot;
  instagram: boolean;
  facebook: boolean;
  showPrize: boolean;
  style: PostStyleId | "mix";
};

/** By subject key. A subject with no entry is not advertised. */
export type AdvertiseChoices = Record<string, AdvertiseChoice>;

export type AdvertiseAccounts = Partial<Record<SocialProvider, string>>;

export type AdvertisePost = {
  id: string;
  /** "Wed, Jan 6 · 5 PM", or "Within the hour". */
  when: string;
  title: string;
  format: AutopostFormat;
  providers: SocialProvider[];
  /** What the picture is drawn from: the same facts the job will use. */
  picture: RenderPostInput;
};

export type AdvertisePauseReason = "partner" | "reconnect" | "not_connected" | "account_changed";

export type AdvertiseState = {
  ok: true;
  /** Our own switch (SOCIAL_AUTOPOST_ENABLED). Off = nothing goes out whatever the bar chose. */
  posting: boolean;
  /** False = the bar has no subscription, or is hidden: nothing goes out. */
  subscribed: boolean;
  instagram: InstagramConnectionView;
  facebook: FacebookConnectionView;
  status: "off" | "on" | "paused";
  /** Why some of it is paused; null when none is. */
  pauseReason: AdvertisePauseReason | null;
  subjects: AdvertiseSubject[];
  /** Saved, or what we start with (status "off"). */
  choices: AdvertiseChoices;
  upcoming: AdvertisePost[];
  recent: SocialPostView[];
};

export type AdvertiseBody = { venueId: string } & (
  | { action: "preview"; choices: AdvertiseChoices }
  | { action: "save"; choices: AdvertiseChoices; turnOn: boolean; accounts: AdvertiseAccounts }
  | { action: "pause" }
  | { action: "skip"; postId: string }
);

const MONDAY = 1;

/** The first choice for a subject (I16): filled in, so a bar can turn it on without deciding anything. */
export const starterChoice = (kind: AutopostSubject): AdvertiseChoice => {
  const [post, story] = STARTER_RULES;
  const scheduled = kind === "schedule";
  return {
    frequency: scheduled ? post.cadence : "weekly",
    weekday: MONDAY,
    post: { on: true, timing: post.timing ?? "day_before", hour: post.postHour },
    // A game that is always open has no game day to put a Story on.
    story: { on: scheduled, timing: story.timing ?? "game_day", hour: story.postHour },
    instagram: true,
    facebook: true,
    showPrize: true,
    style: "mix",
  };
};

export const frequenciesFor = (kind: AutopostSubject): AutopostCadence[] =>
  kind === "schedule" ? ["every_game", "weekly", "monthly", "daily_story"] : ["weekly", "monthly", "daily_story"];

/** The choice as it can be done: what this kind of subject allows, and what the choice's own parts allow together. */
export const fitChoice = (kind: AutopostSubject, choice: AdvertiseChoice): AdvertiseChoice => {
  const frequency = frequenciesFor(kind).includes(choice.frequency) ? choice.frequency : "weekly";
  const daily = frequency === "daily_story";
  return {
    ...choice,
    frequency,
    post: { ...choice.post, on: daily ? false : choice.post.on },
    // A Facebook Page takes no Stories from us.
    story: { ...choice.story, on: choice.instagram && (daily || choice.story.on) },
  };
};

export const choiceProblem = (choice: AdvertiseChoice): string | null => {
  if (!choice.instagram && !choice.facebook) return "Pick Instagram or Facebook.";
  if (choice.frequency === "daily_story" && !choice.instagram) return "Stories go to Instagram only.";
  if (!choice.post.on && !choice.story.on) return "Pick Post or Story.";
  return null;
};

const TIMINGS: readonly AutopostTiming[] = ["day_before", "game_day", "both"];
const FREQUENCIES: readonly AutopostCadence[] = ["every_game", "weekly", "monthly", "daily_story"];

const whole = (value: unknown, most: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= most;

const slotFrom = (value: unknown): AdvertiseSlot | null => {
  const slot = value as Partial<AdvertiseSlot> | null;
  return slot && typeof slot.on === "boolean" && TIMINGS.includes(slot.timing as AutopostTiming) && whole(slot.hour, 23)
    ? { on: slot.on, timing: slot.timing as AutopostTiming, hour: slot.hour }
    : null;
};

/** A choice from a request body, or null when anything about it is wrong. */
export const choiceFrom = (value: unknown): AdvertiseChoice | null => {
  const choice = value as Partial<AdvertiseChoice> | null;
  if (!choice || typeof choice !== "object") return null;
  const post = slotFrom(choice.post);
  const story = slotFrom(choice.story);
  const { frequency, weekday, instagram, facebook, showPrize, style } = choice;
  if (!post || !story || !FREQUENCIES.includes(frequency as AutopostCadence) || !whole(weekday, 6)) return null;
  if (typeof instagram !== "boolean" || typeof facebook !== "boolean" || typeof showPrize !== "boolean") return null;
  if (style !== "mix" && !POST_STYLE_IDS.includes(style as PostStyleId)) return null;
  return { frequency: frequency as AutopostCadence, weekday, post, story, instagram, facebook, showPrize, style: style as AdvertiseChoice["style"] };
};

export const scheduleIdOf = (key: string): string | null => (key.startsWith("schedule:") ? key.slice("schedule:".length) : null);

export const subjectKeyOf = (rule: Pick<AutopostPlan, "subject" | "scheduleId" | "game">): string =>
  rule.subject === "schedule" ? `schedule:${rule.scheduleId}` : rule.subject === "game" ? `game:${rule.game}` : "whats_on";

/** One rule of the job: a Post's or a Story's. */
export type RuleSpec = AutopostPlan & {
  formats: AutopostFormat[];
  providers: SocialProvider[];
  showPrize: boolean;
  style: PostStyleId | "mix";
};

/** The rules a choice asks for: one for the Post, one for the Story, since each has its own time. */
export const rulesFor = (subject: AdvertiseSubject, chosen: AdvertiseChoice): RuleSpec[] => {
  const choice = fitChoice(subject.kind, chosen);
  const scheduled = subject.kind === "schedule";
  const daily = choice.frequency === "daily_story";
  const providers: SocialProvider[] = [...(choice.instagram ? ["instagram" as const] : []), ...(choice.facebook ? ["facebook" as const] : [])];
  return (["post", "story"] as const).flatMap((format): RuleSpec[] => {
    const slot = choice[format];
    const takes = format === "story" ? providers.filter((provider) => provider === "instagram") : providers;
    if (!slot.on || takes.length === 0) return [];
    return [
      {
        subject: subject.kind,
        scheduleId: scheduleIdOf(subject.key),
        game: subject.game,
        cadence: choice.frequency,
        timing: scheduled && !daily ? slot.timing : null,
        postHour: slot.hour,
        postWeekday: !scheduled && choice.frequency === "weekly" ? choice.weekday : null,
        formats: [format],
        providers: takes,
        showPrize: choice.showPrize,
        style: choice.style,
      },
    ];
  });
};

/** The choice saved rules stand for. They are one subject's. */
export const choiceFromRules = (rules: readonly RuleSpec[]): AdvertiseChoice => {
  const kind = rules[0].subject;
  const start = starterChoice(kind);
  const slotOf = (format: AutopostFormat): AdvertiseSlot => {
    const rule = rules.find(({ formats }) => formats.includes(format));
    return rule ? { on: true, timing: rule.timing ?? start[format].timing, hour: rule.postHour } : { ...start[format], on: false };
  };
  const post = rules.find(({ formats }) => formats.includes("post")) ?? rules[0];
  const uses = (provider: SocialProvider) => rules.some(({ providers }) => providers.includes(provider));
  return {
    frequency: post.cadence,
    weekday: post.postWeekday ?? start.weekday,
    post: slotOf("post"),
    story: slotOf("story"),
    instagram: uses("instagram"),
    facebook: uses("facebook"),
    showPrize: post.showPrize,
    style: post.style,
  };
};
