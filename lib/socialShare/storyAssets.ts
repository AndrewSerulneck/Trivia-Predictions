import type { StorySharePayload, StoryShareTemplateVariant } from "./contracts";

export const DEFAULT_STORY_TEMPLATE_VARIANT: StoryShareTemplateVariant = "default";

export function resolveStoryShareTemplateVariant(
  payload: Pick<StorySharePayload, "finalRank" | "isChampion">,
  requestedVariant?: StoryShareTemplateVariant | null
): StoryShareTemplateVariant {
  if (requestedVariant) {
    return requestedVariant;
  }
  if (payload.isChampion) {
    return "champion";
  }
  if (payload.finalRank != null && payload.finalRank >= 1 && payload.finalRank <= 3) {
    return "top3";
  }
  return DEFAULT_STORY_TEMPLATE_VARIANT;
}

/** The Hightop logo on every share picture. */
export const SHARE_LOGO_SRC = "/brand/web/htc-logo-192.webp";
