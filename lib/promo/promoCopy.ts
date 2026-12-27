import type { PostFormat, PostStyleId } from "@/lib/promo/posts/postTypes";
import type { SocialConnectResult, SocialProvider } from "@/lib/social/socialTypes";

/** What the partner picks under Size: a picture (Post / Story) or a Reel with sound. */
export type PromoSize = PostFormat | "reel";

export const PROMO_SIZES: readonly PromoSize[] = ["post", "story", "reel"];

// Every word the Share to social sheet shows (docs/partner-social-promo-plan.md §4.4, D9). On screen it
// is "Share to social" and "Prize" — never "Reward" (tests/prizes-wording-contract.test.ts).

export const SHARE_SOCIAL_COPY = {
  sheetTitle: "Share to social",
  entryLabel: "Share to social",
  entryHint: "Posts for Instagram & Facebook",
  /** The confirmation toast's follow-up after a new game or prize (plan §4.5). */
  afterCreateAction: "Share to social →",
  intro: "Pick a game, then a picture.",
  gameHeading: "Game",
  formatHeading: "Size",
  formats: { post: "Post", story: "Story", reel: "Reel" } satisfies Record<PromoSize, string>,
  formatHints: { post: "4:5", story: "9:16", reel: "Video with sound" } satisfies Record<PromoSize, string>,
  picturesHeading: "Picture",
  styles: { "full-photo": "Full Photo", "bold-color": "Bold Color", "house-card": "House Card" } satisfies Record<PostStyleId, string>,
  /** Prizes, the address, the Instagram handle and the photo, for this post only. */
  edit: "Edit",
  prizeLabel: "Prize",
  addressLabel: "Address",
  instagramHandle: "Instagram handle",
  changePhoto: "Change photo",
  detailsLoadFailed: "Couldn't load your address and Instagram handle.",
  brandMissing: "Couldn't load your logo or photos.",
  saveHandle: "Save",
  savingHandle: "Saving…",
  musicHeading: "Music",
  noMusic: "No music",
  musicHint: "Applause, a drumroll and a crowd cheer are built in.",
  playPreview: "Play preview",
  stopPreview: "Stop",
  makeReel: "Make Reel",
  makingReel: "Making your Reel…",
  reelFailed: "Couldn't make the Reel. Try again.",
  reelUnsupported: "This browser can't make video. Try Chrome or Safari, or share a Post or Story.",
  captionHeading: "Caption",
  copyCaption: "Copy caption",
  captionCopied: "Copied.",
  captionCopyFailed: "Couldn't copy. Press and hold the caption to copy it.",
  share: "Share",
  download: "Download",
  making: "Making your pictures…",
  renderFailed: "Couldn't make the picture. Try again.",
  retry: "Try again",
  loading: "Loading your games…",
  loadFailed: "Couldn't load your games and prizes. Close this and try again.",
  noGames: "Schedule a game or offer a prize first, then come back to share it.",
  saved: "Saved to your downloads.",
  shareUnavailable: "Sharing isn't available here, so the picture was downloaded instead.",
  noPrizeShown: "No prize on this picture.",
} as const;

// "Post now" to Instagram (Phase 5) and a Facebook Page (Phase 6), docs/partner-social-promo-plan.md,
// on the Share to social sheet for the venues in lib/social/flags.ts.

type SocialName = "Instagram" | "Facebook";

export type SocialConnectProblem = { at: SocialProvider | "both"; text: string };

export const SOCIAL_POST_COPY = {
  heading: "Post now",
  intro: "Post straight to your Instagram and Facebook Page. Connect once.",
  requirement: "Instagram needs a business or creator account linked to your Facebook Page.",
  connect: "Connect Instagram & Facebook",
  providers: { instagram: "Instagram", facebook: "Facebook" } satisfies Record<"instagram" | "facebook", SocialName>,
  rowHeading: { instagram: "Instagram", facebook: "Facebook Page" },
  notConnected: "Not connected",
  connectOne: "Connect",
  reconnect: "Reconnect",
  reconnectHint: (name: SocialName) => `${name} stopped accepting our posts.`,
  chooseHeading: { instagram: "Which Instagram account?", facebook: "Which Facebook Page?" },
  connectedAs: {
    instagram: (username: string | null) => (username ? `@${username}` : "Connected"),
    facebook: (pageName: string | null) => pageName ?? "Connected",
  },
  disconnect: "Disconnect",
  disconnectConfirm: (name: SocialName) => `Disconnect ${name}? Posts already on ${name} stay there.`,
  cancel: "Cancel",
  postNow: (name: SocialName, format: "post" | "story" | "reel") =>
    format === "reel" ? `Post Reel to ${name}` : format === "story" ? `Post Story to ${name}` : `Post to ${name}`,
  facebookNoStory: "Facebook Pages take Posts and Reels. Pick one of those to post here.",
  makeReelFirst: "Make the Reel first, then post it.",
  captionLabel: "Caption",
  storyNoCaption: "Instagram doesn't show captions on Stories.",
  uploading: "Uploading…",
  sending: (name: SocialName) => `Sending to ${name}…`,
  processing: (name: SocialName) => `${name} is processing your post. This can take a minute.`,
  stillProcessing: (name: SocialName) => `Still processing. It will appear on ${name} soon; check Recent posts later.`,
  posted: (name: SocialName) => `Posted to ${name}.`,
  view: (name: SocialName) => `View on ${name}`,
  leftToday: (left: number) => (left === 1 ? "1 post left today" : `${left} posts left today`),
  noneLeft: "You've reached today's limit for Post now. Share it yourself, or try again tomorrow.",
  recentHeading: "Recent posts",
  loadFailed: "Couldn't load your connections.",
  retry: "Try again",
  status: {
    scheduled: "Scheduled",
    uploading: "Uploading",
    publishing: "Sending",
    processing: "Processing",
    published: "Posted",
    failed: "Didn't post",
    cancelled: "Cancelled",
    skipped: "Skipped",
  },
  formats: { post: "Post", story: "Story", reel: "Reel" },
  errors: {
    reconnect: "Connect again to keep posting.",
    rate_limit: "The daily posting limit was reached. Try again tomorrow.",
    media_rejected: "This file wasn't accepted. Try making it again.",
    expired: "That took too long. Try posting again.",
    upload_missing: "The file didn't upload. Try again.",
    /** Phase 14: names the provider (it was "Check your Page", wrong for Instagram). */
    unconfirmed: (name: SocialName) => `We couldn't confirm this posted. Check ${name} before posting again.`,
    too_late: "It wasn't ready before the game started.",
    failed: "Couldn't post. Try again.",
  },
  /** Recent posts' label for an `unconfirmed` post: never "Didn't post", since it may have. */
  notConfirmed: "Not confirmed",
  connected: "Connected.",
  connectAgain: "Connect again",
  connectFailed: "Couldn't connect.",
  disconnectFailed: "Couldn't disconnect.",
  /**
   * What went wrong with connecting: ONE plain sentence, shown beside ONE "Connect again" button (instagram-growth-plan C2).
   * `at`: the row it belongs to, or "both" when nothing was connected. Null = nothing to say (connected; or the picker asks).
   */
  results: {
    connected: null,
    choose_account: null,
    no_instagram: { at: "both", text: "First switch Instagram to a business account and link it to your Facebook Page." },
    facebook_only: { at: "instagram", text: "First switch Instagram to a business account and link it to your Facebook Page." },
    instagram_declined: { at: "instagram", text: "Instagram was switched off, so leave it on this time." },
    facebook_declined: { at: "facebook", text: "Your Facebook Page was switched off, so leave it on this time." },
    facebook_no_page: { at: "facebook", text: "We didn't find a Facebook Page you can post to." },
    instagram_declined_no_page: { at: "both", text: "Instagram was switched off, so leave it on this time." },
    facebook_declined_no_instagram: { at: "both", text: "Your Facebook Page was switched off, so leave it on this time." },
    missing_permissions: { at: "both", text: "Facebook didn't let us post, so leave every option on this time." },
    denied: { at: "both", text: "Nothing was connected." },
    expired: { at: "both", text: "That took too long." },
    not_configured: { at: "both", text: "Posting isn't set up yet." },
    error: { at: "both", text: "Couldn't connect." },
  } satisfies Record<SocialConnectResult, SocialConnectProblem | null>,
} as const;
