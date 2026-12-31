import { APP_DOWNLOAD_URL } from "@/lib/appDownloadLink";
import { withIndefiniteArticle } from "@/lib/rewardDefinitions";
import type { StorySharePayload, StorySharePrize } from "./contracts";
import { storyShareGame } from "./shareGames";

// All words on a share picture live in this file (docs/native-app-store-plan.md Phase 9b).
// On screen it is always "Prize", never "Reward".

// ── The headline on every share picture (Andrew, 2026-10-22, plan Phases 9a–9f decision 4) ──

/** The app line on every picture (no QR code since 2026-11-11). */
export const SHARE_PLAY_LINE = "Play on Hightop Challenge";

const atVenue = (venueName: string | null | undefined): string => {
  const name = venueName?.trim();
  return name ? ` at ${name}` : "";
};

/**
 * A prize inside a sentence, from its card face: "a Free Appetizer", "a Bottle of Wine",
 * "50% off an Appetizer", "$10 off an Entrée". An amount gift card is handled by the caller.
 */
export const sharePrizeInSentence = (prize: StorySharePrize): string => {
  const headline = prize.headline.trim();
  const discount = /^(\d+(?:\.\d+)?% Off|\$[\d.,]+ Off) (.+)$/.exec(headline);
  if (discount) return `${discount[1].replace(/ Off$/, " off")} ${withIndefiniteArticle(discount[2])}`;
  return withIndefiniteArticle(headline);
};

const ordinal = (rank: number): string => {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  return `${rank}${rank % 10 === 1 ? "st" : rank % 10 === 2 ? "nd" : rank % 10 === 3 ? "rd" : "th"}`;
};

/**
 * THE headline of a share picture — never re-derived per screen:
 * - a gift card with an amount: "I just won $15 off my tab at The Pour House!" (Andrew's words);
 * - any other prize: "I just won a Free Appetizer at The Pour House!";
 * - a game won with no prize: "I just won Live Trivia at The Pour House!";
 * - a game finished but not won: "I finished 3rd in Live Trivia at …!", else "I just played …".
 * No venue on file → the sentence simply ends without " at …".
 */
export const shareWinHeadline = (
  payload: Pick<StorySharePayload, "gameType" | "venueName" | "prize" | "isChampion" | "finalRank">,
): string => {
  const at = atVenue(payload.venueName);
  const prize = payload.prize;
  if (prize) {
    if (prize.label === "GIFT CARD" && prize.headlineKind === "amount") {
      return `I just won ${prize.headline.trim()} off my tab${at}!`;
    }
    return `I just won ${sharePrizeInSentence(prize)}${at}!`;
  }
  const game = storyShareGame(payload.gameType).label;
  if (payload.isChampion) return `I just won ${game}${at}!`;
  const rank = payload.finalRank;
  if (rank != null && Number.isFinite(rank) && rank >= 1) return `I finished ${ordinal(Math.trunc(rank))} in ${game}${at}!`;
  return `I just played ${game}${at}!`;
};

/** "an $8 Gift Card", "a $15 Gift Card": the article by how the amount is said (eight, eleven, eighteen, eighty). */
const moneyArticle = (amount: string): "a" | "an" => (/^\$(8|1[18](?!\d|,))/.test(amount) ? "an" : "a");

export interface ShareWinWords {
  /** "I just won a": the small line. */
  lead: string;
  /** "$50 Gift Card" / "Live Trivia": what it leads up to, set huge. */
  hero: string;
  /** The same win as a title: "$50 Gift Card Winner", "Live Trivia Champion", "3rd Place\nLive Trivia" (a line break it must keep). */
  title: string;
}

/**
 * The win on a selfie, split so a filter can set its two halves in different sizes. The bar isn't in it: a filter names
 * the bar on its own line. (`shareWinHeadline` stays the sentence of the ready-made designs and of the caption.)
 */
export const shareWinWords = (
  payload: Pick<StorySharePayload, "gameType" | "prize" | "isChampion" | "finalRank">,
): ShareWinWords => {
  const { prize } = payload;
  if (prize) {
    const headline = prize.headline.trim();
    if (prize.label === "GIFT CARD" && prize.headlineKind === "amount") {
      const hero = `${headline} Gift Card`;
      return { lead: `I just won ${moneyArticle(headline)}`, hero, title: `${hero} Winner` };
    }
    const [, article, name] = /^(an?) (.+)$/i.exec(withIndefiniteArticle(headline)) ?? [null, null, headline];
    return { lead: article ? `I just won ${article.toLowerCase()}` : "I just won", hero: name, title: `${name} Winner` };
  }
  const game = storyShareGame(payload.gameType);
  if (payload.isChampion) return { lead: "I just won", hero: game.label, title: game.winnerTitle };
  const rank = payload.finalRank;
  if (rank != null && Number.isFinite(rank) && rank >= 1) {
    const place = ordinal(Math.trunc(rank));
    return { lead: `I finished ${place} in`, hero: game.label, title: `${place} Place\n${game.label}` };
  }
  return { lead: "I just played", hero: game.label, title: game.label };
};

/** "@thepourhouse" — a handle as the picture and the caption print it. */
export const shareInstagramMention = (handle: string): string => `@${handle.replace(/^@+/, "")}`;

/**
 * The text that travels with the picture (where the target keeps it): the headline, the bar's
 * @handle when the venue shows one (a real mention in an Instagram/Facebook/X caption — Phase 9e,
 * decision 10), then the app link: "… at The Pour House! @thepourhouse Play on Hightop Challenge: <link>".
 */
export const shareWinText = (headline: string, instagram?: string | null): string => {
  const mention = instagram?.trim() ? ` ${shareInstagramMention(instagram.trim())}` : "";
  return `${headline}${mention} ${SHARE_PLAY_LINE}: ${APP_DOWNLOAD_URL}`;
};

// ── The buttons on a win screen, and the camera (docs/instagram-growth-plan.md A3) ──

export const SHARE_VICTORY_SELFIE_LABEL = "Take a victory selfie";
/** For a result that isn't a win: 12th place is no victory. */
export const SHARE_SELFIE_LABEL = "Take a selfie";
export const SHARE_DESIGN_LABEL = "Design a post";
export const SHARE_VICTORY_DESIGN_LABEL = "Design a victory post";
export const SHARE_CHOOSE_PHOTO_LABEL = "Choose a photo";
export const SHARE_ANOTHER_PHOTO_LABEL = "Choose another";
export const SHARE_RETAKE_LABEL = "Retake";
/** Films a few seconds instead of taking a picture. */
export const SHARE_CLIP_LABEL = "Clip";

/** Over the picture when there is no camera to show. The buttons under it are the way on. */
export const SHARE_CAMERA_COPY = {
  idle: { title: "Opening camera", detail: null },
  requesting: { title: "Opening camera", detail: null },
  denied: { title: "Camera is off", detail: "Turn it on in your settings." },
  unsupported: { title: "No camera here", detail: null },
  error: { title: "Camera didn't open", detail: null },
} as const;
export const SHARE_CAPTURE_FAILED = "That didn't work. Try again.";
export const SHARE_NO_FACE = "No face found.";
export const SHARE_PHOTO_FAILED = "Couldn't open that photo. Try another.";
export const SHARE_PICTURE_FAILED = "Couldn't draw the picture. Try again.";

/** The design picker's names for the designs (screen copy). */
export const SHARE_DESIGN_NAMES = {
  spotlight: "Spotlight",
  card: "Card",
  night: "Night",
  selfie: "Selfie",
} as const;

/** The selfie filters (docs/instagram-growth-plan.md I24). */
export const SHARE_FILTER_NAMES = {
  "house-lights": "House Lights",
  "champion-card": "Champion Card",
  "bar-print": "Bar Print",
} as const;

/** The size toggle. */
export const SHARE_SIZE_NAMES = { story: "Story", post: "Post" } as const;

/** The celebration effect chips (docs/share-win-celebration-plan.md Phase 1). Labels only. */
export const SHARE_EFFECT_NAMES = {
  fireworks: "Fireworks",
  lasers: "Lasers",
  confetti: "Confetti",
  clapping: "Clapping",
} as const;

/** Still picture or animated Story (Phase 2). The video is made on the phone; Cancel goes back to Still. */
export const SHARE_MOTION_NAMES = { still: "Still", animated: "Animated" } as const;
export const SHARE_VIDEO_MAKING = "Making your Story…";
export const SHARE_VIDEO_FAILED = "Couldn't make the video.";
export const SHARE_VIDEO_RETRY = "Try again";
export const SHARE_VIDEO_CANCEL = "Cancel";

// ── The share sheet (Phase 9d) ──

/** The caption box's button. */
export const SHARE_COPY_CAPTION_LABEL = "Copy caption + link";

/**
 * The one quiet line under the destinations (Andrew, 2026-10-22): "Tag @thepourhouse in your post"
 * when the venue shows its handle (Phase 9e), else "Tag The Pour House in your post", else nothing.
 */
export const shareTagNudge = (venueName: string | null | undefined, instagram?: string | null): string | null => {
  const handle = instagram?.trim();
  if (handle) return `Tag ${shareInstagramMention(handle)} in your post`;
  const name = venueName?.trim();
  return name ? `Tag ${name} in your post` : null;
};

/** What each destination is called, and what the sheet says once it has been tapped. */
export const SHARE_DESTINATION_COPY = {
  "instagram-story": {
    label: "Instagram Story",
    direct: "Caption + link copied. Paste the link in a link sticker.",
    viaSheet: "Caption + link copied. Pick Instagram, then Story. Paste the link in a link sticker.",
    // In the app, when the direct Story shortcut didn't open Instagram. The share sheet can't open
    // from here (the tap is spent), so the next tap, on More, opens it.
    directFailed: "Instagram didn't open. Tap More to share the picture.",
  },
  "instagram-post": {
    label: "Instagram post",
    direct: "Caption copied. Pick Instagram, then Feed, and paste the caption.",
    viaSheet: "Caption copied. Pick Instagram, then Feed, and paste the caption.",
  },
  facebook: {
    label: "Facebook",
    direct: "Caption copied. Pick Facebook and paste the caption.",
    viaSheet: "Caption copied. Pick Facebook and paste the caption.",
  },
  x: {
    label: "X",
    direct: "Opening X with your caption.",
    viaSheet: "Pick X. Your caption goes with the picture.",
  },
  messages: {
    label: "Messages",
    direct: "Pick Messages or WhatsApp. Your caption goes with the picture.",
    viaSheet: "Pick Messages or WhatsApp. Your caption goes with the picture.",
  },
  save: {
    label: "Save",
    direct: "Picture saved.",
    viaSheet: "Choose Save Image.",
  },
  more: {
    label: "More",
    direct: "Pick an app. Your caption goes with the picture.",
    viaSheet: "Pick an app. Your caption goes with the picture.",
  },
} as const;

/** A Story's hint when the bar shows its @name: what was copied has it, and pasting it in the Story tags the bar. */
export const shareTagCopied = (instagram: string, viaSheet: boolean): string =>
  `Copied ${shareInstagramMention(instagram)} and the link. ${viaSheet ? "Pick Instagram, then Story, and paste" : "Paste"} to tag them.`;

/** Where a destination's hint says "picture", an animated Story says "video". */
export const SHARE_DESTINATION_VIDEO_COPY = {
  "instagram-story": { directFailed: "Instagram didn't open. Tap More to share the video." },
  x: { viaSheet: "Pick X. Your caption goes with the video." },
  messages: {
    direct: "Pick Messages or WhatsApp. Your caption goes with the video.",
    viaSheet: "Pick Messages or WhatsApp. Your caption goes with the video.",
  },
  save: { direct: "Video saved.", viaSheet: "Choose Save Video." },
  more: { direct: "Pick an app. Your caption goes with the video.", viaSheet: "Pick an app. Your caption goes with the video." },
} as const;

export const SHARE_CAPTION_COPIED = "Caption + link copied.";
/** While the sheet checks what the bar shows on pictures (9f.4): nothing can be sent yet. */
export const SHARE_VENUE_LOADING = "Getting your picture ready…";
export const SHARE_CAPTION_COPY_FAILED = "Couldn't copy. Press and hold the caption to copy it.";
