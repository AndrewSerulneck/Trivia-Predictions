import type { ChallengeCampaign, RewardPlacePrize } from "@/types";

// Is a prize an alcoholic drink? (docs/instagram-growth-plan.md §4 and I20.) Automatic posts leave such a prize out: some states don't let
// a bar advertise one, and nobody checks an automatic post first. When unsure it says yes, so a post loses a prize line, not a
// licence. The dashboard's own Share to social sheet doesn't use this: there a person decides. Pure.

const DRINK_WORDS =
  /\b(alcohol\w*|ales?|beers?|bellinis?|booze|bourbons?|brand(y|ies)|brews?|bucket|ciders?|champagnes?|cocktails?|cognacs?|cosmos?|daiquiris?|drafts?|draughts?|drinks?|gins?|growlers?|happy hour|highballs?|ipas?|kegs?|lagers?|liqueurs?|liquors?|manhattans?|margaritas?|margs?|martinis?|mezcals?|micheladas?|mimosas?|mojitos?|moscow mules?|mules?|negronis?|old fashioneds?|palomas?|pi[nñ]a coladas?|pilsners?|pints?|pitchers?|proseccos?|rums?|sake|sangrias?|scotch|seltzers?|shots?|shooters?|soju|spirits?|spritz(es)?|stouts?|tabs?|tequilas?|vodkas?|whiske?ys?|whiskies|wines?|bloody mar(y|ys|ies))\b/i;

type Prize = Partial<Pick<RewardPlacePrize, "prizeMenuItem" | "prizeMenuItemName">>;

const namesDrink = ({ prizeMenuItem, prizeMenuItemName }: Prize): boolean =>
  prizeMenuItem === "wine_bottle" || (prizeMenuItem === "other" && DRINK_WORDS.test(prizeMenuItemName ?? ""));

/** Any of its prizes: the main one, a place's or a Pick 'Em tier's. */
export const isDrinkPrize = (campaign: Prize & Pick<ChallengeCampaign, "placePrizes" | "pickemTiers">): boolean =>
  [campaign, ...(campaign.placePrizes ?? []), ...(campaign.pickemTiers ?? [])].some(namesDrink);
