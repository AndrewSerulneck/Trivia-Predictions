import {
  alcoholPrizeCheck, isSealedOnly, needsNoAlcoholLine, NOT_VALID_FOR_ALCOHOL, SEALED_BOTTLE, type DrinkOffered, type VenueState,
} from "@/lib/alcoholRules";
import type { ChallengeCampaign, RewardPlacePrize } from "@/types";

// Is a prize an alcoholic drink? (docs/instagram-growth-plan.md L1.) Whether it is allowed is lib/alcoholRules.ts; this file only
// reads words. A yes can stop a partner saving a prize, so what only sounds like a drink ("root beer", "rum cake", "pint glass") is
// taken out first. A plain "free drink" or "bucket" still counts: it could be alcohol. Pure.

const DRINK_WORDS =
  /\b(alcohol\w*|ales?|aperol|beers?|bellinis?|beverages?|booze|bourbons?|brand(y|ies)|brews?|brewskis?|buckets?|bud light|budweisers?|cabernets?|chardonnays?|champagnes?|ciders?|cocktails?|cognacs?|coors|coronas?|cosmos?|daiquiris?|drafts?|draughts?|drinks?|fireball|gins?|growlers?|guinness|happy hour|hard (kombucha|lemonade|teas?)|heinekens?|hennessy|highballs?|high noons?|ipas?|irish coffees?|jameson|jack daniel'?s|kegs?|lagers?|liqueurs?|liquors?|long island iced? teas?|malbecs?|manhattans?|margaritas?|margs?|martinis?|merlots?|mezcals?|micheladas?|miller lites?|mimosas?|modelos?|mojitos?|moscatos?|moscow mules?|mules?|negronis?|old fashioneds?|palomas?|pi[nñ]a coladas?|pilsners?|pinot \w+|pints?|pitchers?|proseccos?|rieslings?|rosé|(?:bottles?|glass(?:es)?) of rose|rums?|sake|sangrias?|sauvignon \w+|scotch|seltzers?|shots?|shooters?|soju|spirits?|spritz(es)?|stella artois|stouts?|yuenglings?|pabst|pbrs?|(bar|drink|open) tabs?|open bar|tequilas?|twisted teas?|vino|vodkas?|whiske?ys?|whiskies|white claws?|wines?|bloody mar(y|ys|ies))(?![\w-]*free)(?=[^a-z]|$)/i;

/** What a pitcher, a bucket or a pint can hold that isn't alcohol. */
const PLAIN =
  "(?:root beers?|ginger (?:ales?|beers?)|sodas?|pops?|cokes?|coca[- ]colas?|pepsis?|sprites?|lemonades?|iced? teas?|sweet teas?|teas?|water|juices?|milk(?:shakes?)?|coffees?|ice creams?|gelatos?|sorbets?|wings|fries|tots|tater tots|chicken|shrimps?|crabs?|clams?|mussels|crawfish|popcorn|peanuts|pretzels?|nachos|candy|soups?|chili|ribs|balls)";
/** A dish cooked with it, or a thing to keep. "Beer and wings" has a word between, so it still counts. */
const DISH_OR_THING =
  "(?:batter(?:ed)?|braised|bread|brats?|bratwursts?|bbq|barbecue|burgers?|cakes?|cheese|chicken|cups?|donuts?|doughnuts?|floats?|glass(?:es)?|glazed?|hats?|hoodies?|infused|koozies?|marinated|mugs?|pasta|pizzas?|pong|reductions?|ribs|salmon|sauces?|shirts?|shrimps?|steaks?|steins?|t-?shirts?|tees?|totes?|vinaigrettes?|vinegars?)";
const COOKED_WITH =
  "(?:ales?|beers?|bourbons?|brandy|champagnes?|ciders?|cocktails?|drinks?|guinness|long island|margaritas?|old fashioneds?|pints?|pi[nñ]a coladas?|rums?|shots?|stouts?|tequilas?|vodkas?|whiske?ys?|(?:red |white )?wines?)";

const NOT_A_DRINK = new RegExp(
  [
    // Said to be alcohol-free: "non-alcoholic beer", "virgin piña colada", "alcohol-free wine".
    "\\b(?:non[- ]?alcoholic|alcohol[- ]free|zero[- ]proof|na|virgin)\\s+(?:pi[nñ]a\\s+)?\\p{L}+",
    `\\b(?:buckets?|pitchers?|pints?|shots?|growlers?) of (?:hot |fried |chicken |cold |fresh |free )?${PLAIN}\\b`,
    "\\broot beers?\\b|\\bbirch beers?\\b|\\bginger (?:ales?|beers?)\\b|\\bcream ales?\\b(?= soda)",
    "\\b(?:soft|fountain|energy|sports?|coffee|espresso|hot chocolate|frozen coffee) (?:drinks?|beverages?)\\b",
    "\\bespresso shots?\\b|\\bshots? of espresso\\b|\\b(?:golf|pool|trick|free throw|basketball|photo) shots?\\b|\\bshots? at\\b",
    "(?<!hard )\\b(?:(?:hot|warm|sparkling|spiced)(?: apple)?|apple) ciders?\\b",
    "\\bcold brews?\\b|\\bcoffee brews?\\b|\\bseltzer waters?\\b|\\bscotch (?:eggs?|bonnets?)\\b",
    "\\bmanhattan (?:clam )?chowders?\\b|\\b(?:nfl|fantasy|player) drafts?\\b|\\bbucket hats?\\b|\\b(?:team|holiday|school) spirit\\b|\\bspirit (?:week|day)\\b",
    `\\b${COOKED_WITH}[ -]+${DISH_OR_THING}\\b`,
    "\\bfor the sake of\\b|\\bbucket list\\b",
    `\\b(?:vodka|alla vodka|penne vodka)(?= (?:pasta|sauce|penne|rigatoni))|\\b(?:penne|rigatoni|pasta) (?:alla |alle )?vodka\\b`,
  ].join("|"),
  "giu",
);

// Words that leave alcohol out ("not valid for alcohol", "drinks not included") name a drink without offering one. NJ and MO ask a
// gift card to say so.
const DRINK = "(?:(?:alcoholic )?(?:drinks?|beverages?)|alcohol\\w*|beers?|wines?|liquors?|spirits?)\\b";
const LIST = `${DRINK}(?:(?:\\s*,\\s*(?:(?:and|or)\\s+)?|\\s+(?:and|or)\\s+)${DRINK})*`;
const LEFT_OUT = new RegExp(
  [
    `\\b(?:not (?:valid|good|redeemable|usable) (?:for|on|toward)|(?:can't|cannot|can not|may not|not to) be (?:used|redeemed|spent) (?:for|on|toward)|excludes|excluding|except(?: for)?|without|no) (?:any )?${LIST}(?: purchases?)?(?: (?:(?:is|are) )?(?:necessary|needed|required))?`,
    `\\b${LIST} (?:(?:is|are) )?(?:not included|excluded|not covered|extra)\\b`,
  ].join("|"),
  "gi",
);

/** The text without those words. A space, not a comma: "a gift card (not valid for alcohol) and a beer" stays one sentence. */
const withoutLeftOut = (text: string): string => text.replace(/[‘’]/g, "'").replace(LEFT_OUT, " ");

/** Does this text name an alcoholic drink? */
export const namesDrink = (text: string | null | undefined): boolean =>
  DRINK_WORDS.test(withoutLeftOut(text ?? "").replace(NOT_A_DRINK, " , "));

// A sealed bottle, which some states allow where a drink isn't (lib/alcoholRules.ts "sealed_only"). A typed prize has to say "sealed":
// a "bottle of Bud Light" is opened at the bar.
const SAYS_SEALED = /\b(?:sealed|unopened)\b/i;
/** A word that isn't the start of something else: "a sealed bottle of wine and a beer" is a beer too. */
const WORD = "(?!(?:and|or|with|plus|then|free|for|to)\\b)[\\p{L}\\d'’-]+";
const BOTTLE = new RegExp(`\\b(?:(?:sealed|unopened) +(?:${WORD} +){0,3}?)?bottles?\\b(?: +of(?: +${WORD}){1,3})?`, "giu");

/** The alcohol this text names: a drink if any of it is one, a sealed bottle if that is all there is, or null. */
const drinkNamed = (text: string | null | undefined, sealed = SAYS_SEALED.test(text ?? "")): DrinkOffered | null => {
  if (!namesDrink(text)) return null;
  return sealed && !namesDrink((text ?? "").replace(BOTTLE, " , ")) ? "sealed_bottle" : "drink";
};

const strongest = (found: readonly (DrinkOffered | null)[]): DrinkOffered | null =>
  found.includes("drink") ? "drink" : found.includes("sealed_bottle") ? "sealed_bottle" : null;

type Prize = Partial<Pick<RewardPlacePrize, "prizeMenuItem" | "prizeMenuItemName">>;

/** The ready-made "Bottle of Wine" is a sealed one: where that matters, the prize says so (`prizeAlcoholNote`). */
const drinkOf = ({ prizeMenuItem, prizeMenuItemName }: Prize): DrinkOffered | null =>
  prizeMenuItem === "wine_bottle" ? "sealed_bottle" : prizeMenuItem === "other" ? drinkNamed(prizeMenuItemName) : null;

type PrizeFields = Prize & Partial<Pick<ChallengeCampaign, "prizeKind" | "placePrizes" | "pickemTiers">> & { prizeType?: string | null };

/** What any of its prizes offers: the main one, a place's or a Pick 'Em tier's. Null = no alcohol. */
export const drinkInPrize = (campaign: PrizeFields): DrinkOffered | null =>
  strongest([
    !campaign.prizeKind && campaign.prizeType === "wine_bottle" ? "sealed_bottle" : null,
    ...[campaign, ...(campaign.placePrizes ?? []), ...(campaign.pickemTiers ?? [])].map(drinkOf),
  ]);

const PRIZE_WORDS = /\b(prizes?|wins?|won|winners?|winning|free|awards?|awarded|receives?|giveaways?|earns?)\b/i;

/**
 * What a prize's own name or description offers: a drink and a prize word in the same part of a sentence, or anything after
 * "Prize:". "Half-price wine, and win a $50 gift card" is an ad for wine and a gift card prize: fine. `sealed` = the prize it
 * describes is a sealed bottle, so its "bottle of wine" is that one.
 */
export const drinkInText = (text: string | null | undefined, sealed = SAYS_SEALED.test(text ?? "")): DrinkOffered | null => {
  // Before the split: "not valid for beer, wine or liquor" has commas of its own.
  const said = withoutLeftOut(text ?? "");
  const listed = /\bprizes?\s*:\s*(.+)/is.exec(said);
  return strongest([listed?.[1], ...said.split(/[.,;!?\n]/).filter((part) => PRIZE_WORDS.test(part))].map((part) => drinkNamed(part, sealed)));
};

/** What a prize, as it would be saved, offers anywhere: in what is won, its name or its description. */
export const drinkOffered = (campaign: PrizeFields & Partial<Pick<ChallengeCampaign, "name" | "rules">>): DrinkOffered | null => {
  const won = drinkInPrize(campaign);
  const sealed = won === "sealed_bottle" || undefined;
  return strongest([won, drinkInText(campaign.name, sealed), drinkInText(campaign.rules, sealed)]);
};

/** What this prize has to say about alcohol in the bar's state, or null. Worked out when it is shown, so running and won prizes say it too. */
export const prizeAlcoholNote = (state: VenueState, prize: PrizeFields & Parameters<typeof needsNoAlcoholLine>[1]): string | null => {
  if (needsNoAlcoholLine(state, prize)) return NOT_VALID_FOR_ALCOHOL;
  return isSealedOnly(state) && drinkInPrize(prize) === "sealed_bottle" ? SEALED_BOTTLE : null;
};

/**
 * A reminder beside a caption the partner wrote: it names a drink and a prize, somewhere. Said, never enforced, so it needn't be exact.
 * The bar's own name ("Main Street Ale House") doesn't count.
 */
export const captionAlcoholReminder = (caption: string, venueName: string, state: VenueState): string | null => {
  const said = venueName.trim() ? caption.replaceAll(venueName.trim(), " ") : caption;
  const drink = drinkNamed(said);
  if (!drink || !PRIZE_WORDS.test(said)) return null;
  const check = alcoholPrizeCheck([state], "advertise", drink);
  return check.ok ? null : check.message;
};
