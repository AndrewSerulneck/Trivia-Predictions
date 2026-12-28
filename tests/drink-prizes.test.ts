import { describe, expect, it } from "vitest";
import { captionAlcoholReminder, isDrinkPrize, offersDrink, textOffersDrink } from "@/lib/promo/drinkPrizes";

// docs/instagram-growth-plan.md L1: what counts as an alcoholic prize. A miss offers one; a false alarm stops a partner saving food.
describe("isDrinkPrize", () => {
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

  it("the ready-made bottle of wine, old or new, in any place or tier; a food prize isn't one", () => {
    type Fields = Parameters<typeof isDrinkPrize>[0];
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

describe("captionAlcoholReminder", () => {
  const BANNED = "Alcohol can't be a prize in New Jersey. State law doesn't allow it.";

  it("reminds when a caption names a drink and a prize, in the state's own words", () => {
    expect(captionAlcoholReminder("Win trivia tonight. A cold pint is yours.", "The Pour House", "NJ")).toBe(BANNED);
    expect(captionAlcoholReminder("Free beer!", "The Pour House", "NY")).toContain("still checking");
  });

  it("not for a drink alone, a prize alone, or the bar's own name", () => {
    expect(captionAlcoholReminder("Half-price wine all night.", "The Pour House", "NJ")).toBeNull();
    expect(captionAlcoholReminder("Win a $50 gift card.", "The Pour House", "NJ")).toBeNull();
    expect(captionAlcoholReminder("Win a $50 gift card at Main Street Ale House.", "Main Street Ale House", "NJ")).toBeNull();
  });
});
