import { drinkInPrize } from "@/lib/promo/drinkPrizes";
import type { PostPrize } from "@/lib/promo/posts/postTypes";
import type { PromoGameId } from "@/lib/promo/promoTemplates";
import { promoGameOfPrize, promoPrizeOf, type PromoPrizeSource } from "@/lib/promo/promoPrizes";
import { REWARD_DEFINITIONS, type RewardDefinition, type RewardPrizeSummaryInput } from "@/lib/rewardDefinitions";
import type { RewardDiscountKind, RewardMenuItem, RewardPlacePrize, RewardPrizeKind } from "@/types";

// Every prize a bar can offer, built from the prize registry (docs/instagram-growth-plan.md Phase B3): each definition × each way
// to win it × each thing it can be. The Records make a new prize kind, menu item or discount a compile error here until it is added.

type Prize = Required<RewardPrizeSummaryInput>;
const NO_PRIZE: Prize = { prizeKind: null, prizeMenuItem: null, prizeMenuItemName: null, prizeDiscountKind: null, prizeDiscountValue: null, prizeGiftCertificateAmount: null };

/** The name a bar typed for "other", as long as it is likely to be. */
const MENU_ITEMS: Record<RewardMenuItem, string | null> = {
  whole_order: null,
  appetizer: null,
  entree: null,
  dessert: null,
  wine_bottle: null,
  other: "Slow-Smoked Brisket Sandwich with Fries",
};
/** $ off with cents, some % off, and free (100% off). */
const DISCOUNTS: Record<RewardDiscountKind, readonly number[]> = { dollar: [5, 12.5], percent: [20, 100] };
const PRIZES_BY_KIND: Record<RewardPrizeKind, readonly Prize[]> = {
  gift_card: [50, 1250].map((prizeGiftCertificateAmount) => ({ ...NO_PRIZE, prizeKind: "gift_card", prizeGiftCertificateAmount })),
  menu_item: (Object.keys(MENU_ITEMS) as RewardMenuItem[]).flatMap((prizeMenuItem) =>
    (Object.keys(DISCOUNTS) as RewardDiscountKind[]).flatMap((prizeDiscountKind) =>
      DISCOUNTS[prizeDiscountKind].map((prizeDiscountValue) => ({
        ...NO_PRIZE,
        prizeKind: "menu_item" as const,
        prizeMenuItem,
        prizeMenuItemName: MENU_ITEMS[prizeMenuItem],
        prizeDiscountKind,
        prizeDiscountValue,
      })),
    ),
  ),
};
export const EVERY_PRIZE: readonly Prize[] = Object.values(PRIZES_BY_KIND).flat();

type Way = Partial<PromoPrizeSource>;
/** Each way a definition can be won, as a saved prize carries it. */
const waysOf = (definition: RewardDefinition, prize: Prize): Way[] => {
  const places = [1, 2, 3].map((place): RewardPlacePrize => ({ ...prize, place, prizeKind: prize.prizeKind!, prizePosValueCents: null, prizePosDelivery: null }));
  const largest = Math.max(0, ...definition.thresholdOptions);
  return [
    ...(definition.supportsGameWinner ? [{ ...prize, winCondition: "game_winner" as const }] : []),
    ...(definition.thresholdOptions.length > 0 ? [{ ...prize, winCondition: "points_threshold" as const, pointsRequiredToWin: largest }] : []),
    ...(definition.supportsRankedPlaces ? [1, 3].map((count) => ({ winCondition: "ranked_places" as const, placePrizes: places.slice(0, count) })) : []),
    ...(definition.description.calendar === "pickem_window"
      ? [{ winCondition: "points_threshold" as const, pickemPickLimit: 20, pickemTiers: [12, 15, 18].map((correct) => ({ ...prize, correct })) as unknown as PromoPrizeSource["pickemTiers"] }]
      : []),
  ];
};

export const PRIZE_SOURCES: readonly PromoPrizeSource[] = REWARD_DEFINITIONS.flatMap((definition) =>
  EVERY_PRIZE.flatMap((prize, item) =>
    waysOf(definition, prize).map(
      (way, index): PromoPrizeSource => ({
        ...NO_PRIZE,
        id: `${definition.id}-${item}-${index}`,
        isActive: true,
        winnerUserId: null,
        rewardDefinitionId: definition.id,
        winCondition: "points_threshold",
        pointsRequiredToWin: definition.defaultThreshold,
        placePrizes: null,
        pickemTiers: null,
        pickemPickLimit: null,
        gameWinnerSlots: null,
        ...way,
      }),
    ),
  ),
);

/**
 * Every prize that can ride on this game's post, in the prize system's own words, as it is at its longest: a New Jersey bar's, with
 * "Not valid for alcohol", or for a bottle an Illinois bar's, with "Sealed bottle, to go".
 */
export const prizesOf = (game: PromoGameId): PostPrize[] => {
  return PRIZE_SOURCES.filter((source) => promoGameOfPrize(source) === game).flatMap((source) => promoPrizeOf(source, drinkInPrize(source) ? "IL" : "NJ") ?? []);
};
