import "server-only";
import { formatZonedDate, getTimeZoneParts } from "@/lib/categoryBlitzScheduleTime";
import { isCampaignWindowOpen, listChallengeCampaigns, listWonOutCampaignIds } from "@/lib/challengeCampaigns";
import { promoCaption, WHATS_ON_HASHTAGS } from "@/lib/promo/promoCaptions";
import { prizesForGame, type PromoPrize } from "@/lib/promo/promoPrizes";
import { scheduleWhen } from "@/lib/promo/promoSubjects";
import { promoGameForSchedule, promoTemplateFor, type PromoGameId, type PromoTemplate } from "@/lib/promo/promoTemplates";
import { firstPostStyle } from "@/lib/promo/posts/buildPost";
import { postOptions } from "@/lib/promo/posts/postOptions";
import { postPhotoChoices } from "@/lib/promo/posts/postPhotos";
import type { RenderPostInput } from "@/lib/promo/posts/postPictures";
import { POST_STYLE_IDS, type PostFormat, type PostStyleId, type PostSubject } from "@/lib/promo/posts/postTypes";
import { gameSubject } from "@/lib/promo/posts/postWords";
import { whatsOn, type WhatsOnRange } from "@/lib/promo/posts/whatsOn";
import type { VenueBrand } from "@/lib/venueBrand";
import { getVenueBrand } from "@/lib/venueBrandStore";
import type { AutopostRule } from "@/lib/social/autopostRules";
import type { AutopostSlot } from "@/lib/social/autopostSlots";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { VenueShareDetails } from "@/lib/venueShareDetails";
import { getVenueShareDetails } from "@/lib/venueShareDetailsStore";
import type { ChallengeCampaign, OwnerSchedule } from "@/types";

// What an automatic post says and shows (docs/instagram-growth-plan.md Phase C3): the same words, designs and defaults as the
// Share to social sheet, from facts read as it is posted. A prize that can no longer be won, or that the
// state doesn't let a bar advertise (lib/alcoholRules.ts), is left out.

export type AutopostVenue = { id: string; name: string; timeZone: string; hidden: boolean };

export const readAutopostVenue = async (venueId: string): Promise<AutopostVenue | null> => {
  if (!supabaseAdmin) throw new Error("Supabase admin client is not configured.");
  const { data, error } = await supabaseAdmin.from("venues").select("id, name, timezone, hidden").eq("id", venueId).maybeSingle();
  if (error) throw new Error(`Failed to read the venue: ${error.message}`);
  const row = data as { id: string; name: string; timezone: string | null; hidden: boolean | null } | null;
  return row && { id: row.id, name: row.name, timeZone: row.timezone?.trim() || "America/New_York", hidden: row.hidden === true };
};

/** Read once per bar and run, only when there is something to post. */
export type PostMaterial = {
  venueName: string;
  timeZone: string;
  schedules: OwnerSchedule[];
  brand: VenueBrand;
  details: VenueShareDetails;
  campaigns: ChallengeCampaign[];
};

export const loadPostMaterial = async (venue: { id: string; name: string; timeZone: string }, schedules: OwnerSchedule[]): Promise<PostMaterial> => {
  const [brand, details, campaigns] = await Promise.all([
    getVenueBrand(venue.id),
    getVenueShareDetails(venue.id),
    listChallengeCampaigns({ venueId: venue.id, withPickEmTerms: true }),
  ]);
  return { venueName: venue.name, timeZone: venue.timeZone, schedules, brand, details, campaigns };
};

export type PostAbout =
  | { kind: "schedule"; schedule: OwnerSchedule; gameStartMs: number }
  | { kind: "game"; game: PromoGameId }
  | { kind: "whats_on"; range: WhatsOnRange };

/** What a rule's post on this slot is about. */
export const aboutOf = (rule: AutopostRule, slot: AutopostSlot, schedule: OwnerSchedule | null): PostAbout | null => {
  if (rule.subject === "whats_on") return { kind: "whats_on", range: rule.cadence === "monthly" ? "month" : "week" };
  if (rule.subject === "game") return rule.game && { kind: "game", game: rule.game };
  return schedule && slot.gameStartMs !== null ? { kind: "schedule", schedule, gameStartMs: slot.gameStartMs } : null;
};

/** The name of the one "What's on" post several rules share on a day. */
export const wholeDayKey = (runDate: string): string => `whats_on:day:${runDate}`;

export type PostWords = {
  subject: PostSubject;
  templateId: string;
  scheduleId: string | null;
  prizeIds: string[];
  caption: string;
};

/** A prize tied to some of the game's nights only counts on those nights. */
const coversNight = (campaign: ChallengeCampaign, scheduleId: string, weekday: string): boolean => {
  const slots = campaign.gameWinnerSlots;
  return !slots?.length || slots.some((slot) => slot.scheduleId === scheduleId && slot.weekday === weekday);
};

const prizesToShow = async (material: PostMaterial, game: PromoGameId, scheduleId: string | null, at: Date, weekday: string | null): Promise<PromoPrize[]> => {
  const { state } = material.details;
  const open = material.campaigns
    .filter((campaign) => prizesForGame([campaign], game, scheduleId, state).length > 0)
    .filter((campaign) => isCampaignWindowOpen(campaign, at.getTime()))
    .filter((campaign) => !scheduleId || !weekday || coversNight(campaign, scheduleId, weekday));
  if (open.length === 0) return [];
  const wonOut = await listWonOutCampaignIds({ campaigns: open, venueTimezone: material.timeZone, at });
  return prizesForGame(open.filter(({ id }) => !wonOut.has(id)), game, scheduleId, state);
};

/** Null: there is nothing to say (the game is out of season, or fewer than two games are on). */
export const postWords = async (material: PostMaterial, about: PostAbout, showPrize: boolean, nowMs: number): Promise<PostWords | null> => {
  const { schedules, campaigns, venueName, details } = material;
  const captionOf = (subject: PostSubject, hashtags: readonly string[], prizes: PromoPrize[]) =>
    promoCaption({ subject, hashtags, venueName, address: details.address ?? null, prizes });

  if (about.kind === "whats_on") {
    const subject = whatsOn({ schedules, prizes: campaigns, nowMs, range: about.range });
    return subject && { subject, templateId: "whats_on", scheduleId: null, prizeIds: [], caption: captionOf(subject, WHATS_ON_HASHTAGS, []) };
  }

  const gamePost = async (template: PromoTemplate, when: Parameters<typeof gameSubject>[1], schedule: OwnerSchedule | null, atMs: number) => {
    const at = new Date(atMs);
    const scheduleId = schedule?.id ?? null;
    const weekday = schedule && getTimeZoneParts(at, schedule.timezone).weekday;
    const prizes = showPrize ? await prizesToShow(material, template.game, scheduleId, at, weekday) : [];
    const subject = gameSubject(template, when, prizes);
    return { subject, templateId: template.game, scheduleId, prizeIds: prizes.map(({ id }) => id), caption: captionOf(subject, template.hashtags, prizes) };
  };

  if (about.kind === "game") {
    const option = postOptions({ schedules, prizes: campaigns, nowMs }).find(({ key }) => key === `game:${about.game}`);
    return option ? gamePost(promoTemplateFor(option.game), option.when, null, nowMs) : null;
  }
  const game = promoGameForSchedule(about.schedule.gameType);
  return game ? gamePost(promoTemplateFor(game), scheduleWhen(about.schedule), about.schedule, about.gameStartMs) : null;
};

/** The bar's chosen style, or the three in turn. */
export const nextStyle = (style: PostStyleId | "mix", last: PostStyleId | null, brand: VenueBrand): PostStyleId => {
  if (style !== "mix") return style;
  if (!last) return firstPostStyle(brand.photos.length > 0);
  return POST_STYLE_IDS[(POST_STYLE_IDS.indexOf(last) + 1) % POST_STYLE_IDS.length];
};

/** The picture to draw. Photos are taken in turn from the one after the last used, so weekly posts don't repeat. */
export const pictureFor = (material: PostMaterial, subject: PostSubject, format: PostFormat, style: PostStyleId, lastPhoto: string | null): RenderPostInput => {
  const { brand, details, venueName } = material;
  const photos = postPhotoChoices(subject, style, brand.photos);
  const from = photos.findIndex(({ id }) => id === lastPhoto) + 1;
  return {
    format,
    style,
    subject,
    bar: { name: venueName, address: null, handle: details.instagramHandle ?? null },
    color: brand.color,
    logoUrl: brand.logo?.url ?? null,
    photos: [...photos.slice(from), ...photos.slice(0, from)],
  };
};

/** "2027-01-07" on the bar's clock. */
export const localDate = (ms: number, timeZone: string): string => formatZonedDate(ms, timeZone);
