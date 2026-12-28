import { describe, expect, it } from "vitest";
import { ALCOHOL_RULES, alcoholPrizeCheck, isCreditPrize, needsNoAlcoholLine, NO_STATE_MESSAGE, type AlcoholRule } from "@/lib/alcoholRules";

// docs/instagram-growth-plan.md L1: one answer per state, in words a partner can read.
const rule = (over: Partial<AlcoholRule>): AlcoholRule => ({
  alcoholPrize: "allowed", alcoholPrizeAds: "allowed", excludeAlcoholFromCredit: "no", source: "https://example.test", checked: "2026-12-27", ...over,
});
/** Made up: no state we have read allows it yet. */
const MADE_UP: Record<string, AlcoholRule> = {
  TX: rule({}),
  CA: rule({ alcoholPrizeAds: "banned" }),
  OH: rule({ alcoholPrizeAds: "unconfirmed" }),
  NJ: rule({ alcoholPrize: "banned", alcoholPrizeAds: "banned" }),
  FL: rule({ alcoholPrize: "unconfirmed", excludeAlcoholFromCredit: "unconfirmed" }),
};
const said = (states: (string | null)[], use: "offer" | "advertise" = "offer", rules = MADE_UP) => {
  const check = alcoholPrizeCheck(states, use, rules);
  return check.ok ? "ok" : check.message;
};

describe("alcoholPrizeCheck", () => {
  it("says each answer in the plan's words", () => {
    expect(said(["NJ"])).toBe("Alcohol can't be a prize in New Jersey. State law doesn't allow it.");
    expect(said(["NY"])).toBe("We can't offer alcohol prizes in New York yet. We're still checking the state's rules.");
    expect(said(["FL"])).toBe("We can't offer alcohol prizes in Florida yet. We're still checking the state's rules.");
    expect(said(["TX"])).toBe("ok");
    expect(said(["TX"], "advertise")).toBe("ok");
    expect(said(["CA"])).toBe("ok");
    expect(said(["CA"], "advertise")).toBe("California law doesn't let you advertise alcohol prizes.");
    expect(said(["OH"], "advertise")).toBe("We can't advertise alcohol prizes in Ohio yet. We're still checking the state's rules.");
    expect(said(["NJ"], "advertise")).toBe("Alcohol can't be a prize in New Jersey. State law doesn't allow it.");
  });

  it.each([[[]], [[null]], [[""]], [["Jersey"]], [["ZZ"]], [["constructor"]]])("no usable state: %j", (states) => {
    expect(said(states)).toBe(NO_STATE_MESSAGE);
    expect(said(states, "advertise")).toBe(NO_STATE_MESSAGE);
  });

  it("reads a code however it was typed", () => expect(said([" nj "])).toContain("New Jersey"));

  it("the strictest of several states answers, in any order", () => {
    for (const states of [["TX", "NJ", null, "NY"], ["NY", null, "NJ", "TX"]]) expect(said(states)).toContain("New Jersey");
    expect(said(["TX", "NY"])).toContain("New York");
    expect(said(["TX", "CA"], "advertise")).toContain("California");
    expect(said(["TX", null])).toBe(NO_STATE_MESSAGE);
  });
});

/** Every state and DC, by what its own rules say (L2, read 2026-12-27). Moving one means its rule was read again. */
const BANNED = "AL AK CA CT DE HI IL IN KS KY ME MA MI MO NH NJ NM NC OH OK OR PA RI TN TX UT VT WA".split(" ");
const UNCONFIRMED = "AZ AR CO DC FL GA ID IA LA MD MN MS MT NE NV NY ND SC SD VA WV WI WY".split(" ");
const MAX_AGE_MONTHS = 18;
const staleOn = (checked: string): Date => {
  const day = new Date(`${checked}T00:00:00Z`);
  day.setUTCMonth(day.getUTCMonth() + MAX_AGE_MONTHS);
  return day;
};

describe("the states we have read", () => {
  it("covers all 50 states and DC, and none is allowed yet", () => {
    expect([...BANNED, ...UNCONFIRMED]).toHaveLength(51);
    const states = (answer: string) => Object.keys(ALCOHOL_RULES).filter((state) => ALCOHOL_RULES[state].alcoholPrize === answer).sort();
    expect(states("banned")).toEqual([...BANNED].sort());
    expect(states("unconfirmed")).toEqual([...UNCONFIRMED].sort());
    expect(states("allowed")).toEqual([]);
  });

  it("a ban is called the law; anything unsettled is never called illegal", () => {
    for (const use of ["offer", "advertise"] as const) {
      for (const state of BANNED) expect(said([state], use, ALCOHOL_RULES)).toContain("State law doesn't allow it");
      for (const state of UNCONFIRMED) expect(said([state], use, ALCOHOL_RULES)).toContain("still checking");
    }
  });

  it("every entry names its source and the day it was read", () => {
    for (const [state, entry] of Object.entries(ALCOHOL_RULES)) {
      expect(entry.source, state).toMatch(/^https:\/\//);
      expect(entry.checked, state).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${entry.checked}T00:00:00Z`).getTime(), state).toBeLessThanOrEqual(Date.now());
    }
  });

  // Fails by the calendar on purpose. Fix: read each listed state's source again, correct the entry, then change its date. Never only the date.
  it("no entry was last read more than 18 months ago", () => {
    expect(staleOn("2026-12-27").toISOString().slice(0, 10)).toBe("2028-06-27");
    const stale = Object.keys(ALCOHOL_RULES).filter((state) => staleOn(ALCOHOL_RULES[state].checked).getTime() < Date.now());
    expect(stale, "Read these states' alcohol rules again").toEqual([]);
  });
});

describe("Not valid for alcohol", () => {
  const menu = (prizeMenuItem: "whole_order" | "appetizer" | "other", prizeMenuItemName: string | null = null) =>
    ({ prizeKind: "menu_item", prizeMenuItem, prizeMenuItemName }) as const;

  it("a gift card, money off the whole order, a meal: anything a drink could be charged to", () => {
    expect(isCreditPrize({ prizeKind: "gift_card" })).toBe(true);
    expect(isCreditPrize({ prizeType: "gift_certificate" })).toBe(true);
    expect(isCreditPrize(menu("whole_order"))).toBe(true);
    expect(isCreditPrize(menu("other", "Dinner for two"))).toBe(true);
    expect(isCreditPrize(menu("other", "$20 off your tab"))).toBe(true);
    expect(isCreditPrize({ ...menu("appetizer"), prizeDiscountKind: "dollar", prizePosDelivery: "gift_card" })).toBe(true);
    expect(isCreditPrize(menu("appetizer"))).toBe(false);
    expect(isCreditPrize(menu("other", "Team T-shirt"))).toBe(false);
  });

  it("only where the state asks for it, for any place or tier", () => {
    expect(needsNoAlcoholLine("NJ", { prizeKind: "gift_card" })).toBe(true);
    expect(needsNoAlcoholLine("MO", { prizeKind: "gift_card" })).toBe(true);
    expect(needsNoAlcoholLine("AL", { prizeKind: "gift_card" })).toBe(true);
    for (const state of ["NY", "PA", "TX", null, undefined]) expect(needsNoAlcoholLine(state, { prizeKind: "gift_card" })).toBe(false);
    expect(needsNoAlcoholLine("NJ", menu("appetizer"))).toBe(false);
    type Fields = Parameters<typeof needsNoAlcoholLine>[1];
    expect(needsNoAlcoholLine("NJ", { ...menu("appetizer"), placePrizes: [{ place: 1, prizeKind: "gift_card" }] as Fields["placePrizes"] })).toBe(true);
    expect(needsNoAlcoholLine("NJ", { pickemTiers: [{ correct: 5, prizeKind: "gift_card" }] as unknown as Fields["pickemTiers"] })).toBe(true);
  });
});
