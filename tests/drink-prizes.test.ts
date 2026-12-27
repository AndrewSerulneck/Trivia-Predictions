import { describe, expect, it } from "vitest";
import { isDrinkPrize } from "@/lib/promo/drinkPrizes";

// docs/instagram-growth-plan.md I20: a drink never goes on an automatic post.
describe("isDrinkPrize", () => {
  const named = (prizeMenuItemName: string) => isDrinkPrize({ prizeMenuItem: "other", prizeMenuItemName });

  it.each(["Free pint", "Pitcher of beer", "2 IPAs", "House margarita", "Whiskey flight", "Whisky sour", "Bucket of Coronas", "$20 bar tab", "Piña colada", "Bloody Mary", "Round of shots", "Free drink"])("%s", (name) => {
    expect(named(name)).toBe(true);
  });

  it.each(["Large pizza", "Wings", "Ginger chicken", "Portobello burger", "Team T-shirt", "Rump steak", "Tablet", ""])("not %s", (name) => {
    expect(named(name)).toBe(false);
  });

  it("the ready-made bottle of wine, in any place or tier; a food prize isn't one", () => {
    expect(isDrinkPrize({ prizeMenuItem: "wine_bottle" })).toBe(true);
    expect(isDrinkPrize({ prizeMenuItem: "appetizer" })).toBe(false);
    const second = [{ place: 2, prizeMenuItem: "wine_bottle" }] as Parameters<typeof isDrinkPrize>[0]["placePrizes"];
    expect(isDrinkPrize({ prizeMenuItem: null, placePrizes: second })).toBe(true);
  });
});
