import { describe, expect, it } from "vitest";
import { captionAlcoholReminder, drinkInPrize, drinkInText, drinkOffered, prizeAlcoholNote } from "@/lib/promo/drinkPrizes";

const isDrinkPrize = (prize: Parameters<typeof drinkInPrize>[0]) => drinkInPrize(prize) !== null;
const textOffersDrink = (text: string) => drinkInText(text) !== null;
const offersDrink = (prize: Parameters<typeof drinkOffered>[0]) => drinkOffered(prize) !== null;

// docs/instagram-growth-plan.md L1: what counts as an alcoholic prize. A miss offers one; a false alarm stops a partner saving food.
describe("drinkInPrize", () => {
  const named = (prizeMenuItemName: string) => isDrinkPrize({ prizeKind: "menu_item", prizeMenuItem: "other", prizeMenuItemName });

  it.each([
    "Free pint", "Pitcher of beer", "2 IPAs", "House margarita", "Whiskey flight", "Whisky sour", "Bucket of Coronas", "$20 bar tab",
    "Piña colada", "Bloody Mary", "Round of shots", "Free drink", "Glass of rosé", "Rosé", "Bottle of merlot", "White Claw", "6-pack of Bud Light",
    "Hard cider", "Hard apple cider", "Beer and wings", "Wine & cheese board", "Burger, fries and a beer", "Long Island iced tea", "Irish coffee",
    "Jello shots", "Root beer or real beer", "Pitcher of Guinness", "Pint glass of lager", "Hard lemonade", "Open bar", "BEER", "Champagne toast",
  ])("%s", (name) => {
    expect(named(name)).toBe(true);
  });

  it.each([
    "Large pizza", "Wings", "Ginger chicken", "Portobello burger", "Team T-shirt", "Rump steak", "Tablet", "",
    "Root beer", "Root beer float", "Ginger ale", "Ginger beer", "Soft drink", "Free soft drinks", "Fountain drink", "Energy drink",
    "Non-alcoholic beer", "Nonalcoholic wine", "NA beer", "Virgin piña colada", "Alcohol-free cocktail", "Mocktail", "Espresso shot", "Double espresso shots",
    "Pitcher of soda", "Pitcher of root beer", "Bucket of wings", "Bucket of fried chicken", "Pint of ice cream", "Hot apple cider", "Cold brew",
    "Beer cheese pretzel", "Beer-battered fish", "Bourbon chicken", "Rum cake", "Penne alla vodka", "Vodka sauce pasta", "Margarita pizza",
    "Pint glass", "Shot glass", "Beer mug", "Bucket hat", "Scotch egg", "Manhattan clam chowder", "Old fashioned donut", "Red wine vinaigrette",
    "$20 off your tab", "Dinner for two",
  ])("not %s", (name) => {
    expect(named(name)).toBe(false);
  });

  // C-CR.2 (F24): words that leave alcohol out don't offer it.
  it.each([
    "Dinner, drinks not included", "$20 off any food item (excludes alcohol)", "$25 off food, no alcohol", "Meal for two, beer and wine are extra",
    "Food only, without alcoholic beverages", "Brunch, liquor is not covered", "Dinner for the sake of it", "Bucket list night out",
  ])("not %s", (name) => {
    expect(named(name)).toBe(false);
  });

  it("the ready-made bottle of wine, old or new, in any place or tier; a food prize isn't one", () => {
    type Fields = Parameters<typeof drinkInPrize>[0];
    expect(isDrinkPrize({ prizeMenuItem: "wine_bottle" })).toBe(true);
    expect(isDrinkPrize({ prizeType: "wine_bottle" })).toBe(true);
    expect(isDrinkPrize({ prizeType: "free_appetizer" })).toBe(false);
    expect(isDrinkPrize({ prizeMenuItem: "appetizer" })).toBe(false);
    expect(isDrinkPrize({ placePrizes: [{ place: 2, prizeMenuItem: "wine_bottle" }] as Fields["placePrizes"] })).toBe(true);
    expect(isDrinkPrize({ pickemTiers: [{ correct: 8, prizeMenuItem: "other", prizeMenuItemName: "Pitcher" }] as unknown as Fields["pickemTiers"] })).toBe(true);
  });
});

describe("a prize's own words", () => {
  it.each(["Win a bottle of wine", "Free beer Friday", "Prize: dinner, dessert, wine", "Winner gets a round of shots", "Beer giveaway"])("offers a drink: %s", (text) => {
    expect(textOffersDrink(text)).toBe(true);
    expect(offersDrink({ prizeKind: "gift_card", name: text, rules: "" })).toBe(true);
    expect(offersDrink({ prizeKind: "gift_card", name: "Trivia", rules: text })).toBe(true);
  });

  it.each(["Beer Garden Trivia", "Half-price wine, and win a $50 gift card", "Win a free root beer", "Earn 500 points in Live Trivia and win 50% off an appetizer.", ""])(
    "doesn't: %s",
    (text) => expect(textOffersDrink(text)).toBe(false),
  );
});

// C-CR.2 (F24): NJ and MO ask a gift card to say it isn't for alcohol. Saying so isn't an offer.
describe("words that leave alcohol out", () => {
  it.each([
    "Prize not valid for alcohol",
    "Gift card prize can’t be used for alcohol or beer",
    "No drink purchase necessary to win",
    "Prize: $25 gift card. Not valid for alcohol.",
    "Win a $25 gift card (not valid for alcohol)",
    "Winner gets $25, not redeemable for beer, wine, or liquor",
  ])("not an offer: %s", (text) => {
    expect(textOffersDrink(text)).toBe(false);
    expect(captionAlcoholReminder(text, "The Pour House", "NJ")).toBeNull();
  });

  it.each([
    "Win a free beer, not valid for wine",
    "No cover and a free beer",
    "No limit on free drinks",
    "Prize: a pitcher of beer. Not valid for alcohol to go",
    "Win a gift card (not valid for alcohol) and a free beer",
  ])("still an offer: %s", (text) => expect(textOffersDrink(text)).toBe(true));
});

describe("captionAlcoholReminder", () => {
  const BANNED = "Alcohol can't be a prize in New Jersey. State law doesn't allow it.";

  it("reminds when a caption names a drink and a prize, in the state's own words", () => {
    expect(captionAlcoholReminder("Win trivia tonight. A cold pint is yours.", "The Pour House", "NJ")).toBe(BANNED);
    expect(captionAlcoholReminder("Free beer!", "The Pour House", "SC")).toBe("South Carolina law doesn't let you advertise alcohol prizes.");
    expect(captionAlcoholReminder("Free beer!", "The Pour House", "NY")).toBeNull();
  });

  it("where only drinks are banned, asks for a sealed bottle and accepts one", () => {
    const SEALED = "Only a sealed bottle can be a prize in Illinois. State law doesn't allow drinks.";
    expect(captionAlcoholReminder("Win a free beer.", "The Pour House", "IL")).toBe(SEALED);
    expect(captionAlcoholReminder("Win a bottle of wine.", "The Pour House", "IL")).toBe(SEALED);
    expect(captionAlcoholReminder("Win a sealed bottle of wine.", "The Pour House", "IL")).toBeNull();
    expect(captionAlcoholReminder("Win a bottle of wine. Sealed bottle, to go.", "The Pour House", "IL")).toBeNull();
  });

  it("not for a drink alone, a prize alone, or the bar's own name", () => {
    expect(captionAlcoholReminder("Half-price wine all night.", "The Pour House", "NJ")).toBeNull();
    expect(captionAlcoholReminder("Win a $50 gift card.", "The Pour House", "NJ")).toBeNull();
    expect(captionAlcoholReminder("Win a $50 gift card at Main Street Ale House.", "Main Street Ale House", "NJ")).toBeNull();
  });
});

// I35: some states ban drinks as prizes, not sealed bottles. A miss here lets a drink through as a "sealed bottle".
describe("a sealed bottle", () => {
  const typed = (prizeMenuItemName: string) => drinkInPrize({ prizeKind: "menu_item", prizeMenuItem: "other", prizeMenuItemName });

  it.each(["Sealed bottle of wine", "sealed bottle of Maker's Mark bourbon", "Unopened bottle of tequila", "Sealed 750ml bottle of rum", "Sealed wine bottle", "2 sealed bottles of merlot", "Bottle of wine (sealed)", "Sealed bottle of red wine and a pizza"])(
    "%s",
    (name) => expect(typed(name)).toBe("sealed_bottle"),
  );

  it.each([
    "Bottle of wine", "Bottle of Bud Light", "Glass of wine", "Sealed bottle of wine and a free beer", "Sealed bottle of wine or a pint", "Sealed bottle of wine, plus shots",
    "Sealed bottle of wine & a margarita", "Unsealed bottle of wine", "Sealed 6-pack of beer", "A beer and a sealed bottle of wine",
  ])("still a drink: %s", (name) => expect(typed(name)).toBe("drink"));

  it("the ready-made bottle is one, whatever its own description calls it, unless a drink comes with it", () => {
    const wine = { prizeKind: "menu_item", prizeMenuItem: "wine_bottle", name: "Trivia Prize" } as const;
    expect(drinkOffered({ ...wine, rules: "Win the game and win a bottle of wine." })).toBe("sealed_bottle");
    expect(drinkOffered({ ...wine, rules: "Win a bottle of wine and a free beer." })).toBe("drink");
    expect(drinkOffered({ ...wine, placePrizes: [{ place: 2, prizeMenuItem: "other", prizeMenuItemName: "Free pint" }] as Parameters<typeof drinkOffered>[0]["placePrizes"] })).toBe("drink");
    expect(drinkOffered({ prizeType: "wine_bottle", name: "Old one", rules: "" })).toBe("sealed_bottle");
  });

  it("says so where only a sealed one is allowed, and nowhere else", () => {
    const wine = { prizeKind: "menu_item", prizeMenuItem: "wine_bottle" } as const;
    for (const state of ["CT", "IL", "MA", "NH", "NM", "NC", "RI"]) expect(prizeAlcoholNote(state, wine), state).toBe("Sealed bottle, to go");
    for (const state of ["NY", "FL", "NJ", null, undefined]) expect(prizeAlcoholNote(state, wine), String(state)).toBeNull();
    expect(prizeAlcoholNote("IL", { prizeKind: "gift_card" })).toBeNull();
    expect(prizeAlcoholNote("AL", { prizeKind: "gift_card" })).toBe("Not valid for alcohol");
  });
});
