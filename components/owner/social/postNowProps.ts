import type { SocialPostNowPanelProps } from "@/components/owner/social/SocialPostNowPanel";
import type { VenueState } from "@/lib/alcoholRules";
import type { PromoCaptionInput } from "@/lib/promo/promoCaptions";
import type { PostFormat, PostSubject } from "@/lib/promo/posts/postTypes";
import type { PromoPrize } from "@/lib/promo/promoPrizes";

// What the Share to social sheet hands the Post now panel (docs/partner-social-promo-plan.md §5.13, Phase 19).
// Pure, so the wiring is unit-tested. The sheet renders the panel only as `<SocialPostNowPanel {...postNowProps(…)} … />`.
// The trap it closes: the sheet's picture is in the STORY size while a Reel is picked (a Reel ends on it), but the panel
// needs "reel" then, or a Reel MP4 goes out as a Story picture; music only with a Reel.

export type PostNowSheetState = {
  open: boolean;
  venueId: string;
  /** A Reel is picked and this browser can make one (the sheet's `isReel`). */
  isReel: boolean;
  /** The sheet's picture size: "story" while a Reel is picked. */
  pictureFormat: PostFormat;
  musicId: string | null;
  /** The finished picture, or the finished Reel while one is picked; null while it is being made. */
  media: { blob: Blob; fileName: string } | null;
  /** What is posted about: the design ("live_trivia", "whats_on"), its schedule and what the caption says. */
  post: { subject: PostSubject; scheduleId: string | null; caption: PromoCaptionInput } | null;
  shownPrizes: readonly PromoPrize[];
  /** `venues.state`; undefined = not read. */
  venueState?: VenueState;
};

export const postNowProps = (sheet: PostNowSheetState): SocialPostNowPanelProps => ({
  open: sheet.open,
  venueId: sheet.venueId,
  format: sheet.isReel ? "reel" : sheet.pictureFormat,
  media: sheet.media ? { blob: sheet.media.blob, fileName: sheet.media.fileName } : null,
  captionInput: sheet.post?.caption ?? null,
  templateId: sheet.post?.subject.design ?? null,
  scheduleId: sheet.post?.scheduleId ?? null,
  prizeIds: sheet.shownPrizes.map((prize) => prize.id),
  musicId: sheet.isReel ? sheet.musicId : null,
  venueState: sheet.venueState,
});
