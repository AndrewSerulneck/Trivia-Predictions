import type { StorySharePayload } from "./contracts";
import { SELFIE_FILTER_ORDER, type SelfieLookId } from "./selfieFilters";

/**
 * Who gets which selfie filters, and in what order; the camera opens on the first (docs/funny-selfie-filters-plan.md F4).
 * The only place that decides it: a filter never names a game. Without a sure result there are no funny filters, so
 * nobody is called a dunce by mistake. The usual three always follow. Whether the venue may have the funny ones at all is
 * asked in components/social-share/useSelfieFilters.ts.
 */
const FIRST_PLACE: readonly SelfieLookId[] = ["crown", "brainiac", "nerd", "genius"];
const TOP_THREE: readonly SelfieLookId[] = ["brainiac", "nerd", "genius"];
const EVERYONE_ELSE: readonly SelfieLookId[] = ["dunce", "empty"];

export const selfieFiltersFor = ({ gameType, finalRank, finalPoints }: Pick<StorySharePayload, "gameType" | "finalRank" | "finalPoints">): readonly SelfieLookId[] => {
  if (gameType !== "live-trivia" || finalRank == null || finalRank < 1 || finalPoints == null) return SELFIE_FILTER_ORDER;
  const funny = finalPoints <= 0 || finalRank > 3 ? EVERYONE_ELSE : finalRank === 1 ? FIRST_PLACE : TOP_THREE;
  return [...funny, ...SELFIE_FILTER_ORDER];
};
