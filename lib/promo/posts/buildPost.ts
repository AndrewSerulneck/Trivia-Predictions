import type { StoryRenderSpec } from "@/lib/socialShare/contracts";
import { STORY_SHARE_SIZES } from "@/lib/socialShare/shareDesigns";
import { postThemeFor } from "@/lib/promo/posts/postThemes";
import type { PostFrame, PostInput, PostStyle, PostStyleId, Rect } from "@/lib/promo/posts/postTypes";
import { boldColor } from "@/lib/promo/posts/styles/boldColor";
import { fullPhoto } from "@/lib/promo/posts/styles/fullPhoto";
import { houseCard } from "@/lib/promo/posts/styles/houseCard";

// One bar post as a render spec (docs/instagram-growth-plan.md Phase B2). Pure: the browser (postRender.ts) and, from Phase C1,
// the server draw this same spec, so what a bar previews is what gets posted.

export const POST_STYLES: Record<PostStyleId, { name: string; layout: PostStyle }> = {
  "full-photo": { name: "Full Photo", layout: fullPhoto },
  "bold-color": { name: "Bold Color", layout: boldColor },
  "house-card": { name: "House Card", layout: houseCard },
};

export type PostLayout = { spec: StoryRenderSpec; frame: PostFrame; picture: Rect };

export const buildPostLayout = ({ format, style, subject, bar, color, logo, photo }: PostInput): PostLayout => {
  const { width, height, safeTop, safeBottom } = STORY_SHARE_SIZES[format];
  const frame: PostFrame = { width, height, top: safeTop, bottom: height - safeBottom };
  const { picture, ...blocks } = POST_STYLES[style].layout({ frame, subject, bar, color, logo, photo, theme: postThemeFor(subject.design) });
  return { spec: { width, height, mirrorPreview: false, ...blocks }, frame, picture };
};

/** The style to show first (I29): the photo style once the bar has a photo of its own, else the bold one. */
export const firstPostStyle = (hasOwnPhoto: boolean): PostStyleId => (hasOwnPhoto ? "full-photo" : "bold-color");
