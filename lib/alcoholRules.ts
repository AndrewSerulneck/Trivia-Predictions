import { isScannableGiftCardPrize } from "@/lib/pos/prizeDelivery";
import type { ChallengeCampaign, RewardPlacePrize } from "@/types";

// Which states let a bar give an alcoholic drink as a prize, and what a prize gift card must say there
// (docs/instagram-growth-plan.md L1, §6a, I31). THE one place: the prize wizard, the server that saves a prize, Share to social and
// automatic posts all ask `alcoholPrizeCheck`, so the words always match. Pure and browser-safe.
//
// A state with no entry is "unconfirmed": refused, and never called illegal. Add an entry only after reading the rule at its own
// official source, with the sentence quoted here. This is our reading, not legal advice.

type Answer = "allowed" | "banned" | "unconfirmed";

export type AlcoholRule = {
  /** May an alcoholic drink be a prize? */
  alcoholPrize: Answer;
  /** May such a prize be advertised? Only asked where the prize itself is allowed. */
  alcoholPrizeAds: Answer;
  /** Must a prize gift card (or money off a whole order) say it can't be used for alcohol? */
  excludeAlcoholFromCredit: "yes" | "no" | "unconfirmed";
  source: string;
  /** The day we last read the source, YYYY-MM-DD. */
  checked: string;
};

export type AlcoholRules = Readonly<Record<string, AlcoholRule>>;

export const ALCOHOL_RULES: AlcoholRules = {
  // N.J.A.C. 13:2-23.16(a)4 bars a licensee from: "Offers any prize, gift or award which consists of alcoholic beverages or coupons or
  // gift certificates which may be redeemed for alcoholic beverages, such as two for one, and the like" (a licensed raffle of sealed
  // containers aside), and adds: "A coupon or gift certificate, other than a certificate purchased by a consumer for an amount equal to
  // the dollar value of the certificate, shall expressly state that the certificate shall not be applied toward the purchase or
  // consumption of alcoholic beverages". The state's ABC handbook ("Contest prizes", "Gambling") says the same, free meals included.
  NJ: {
    alcoholPrize: "banned",
    alcoholPrizeAds: "banned",
    excludeAlcoholFromCredit: "yes",
    source: "https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-13-2-23-16",
    checked: "2026-12-27",
  },
  // 40 Pa. Code § 5.32(e)(3): "no amount of liquor, alcohol or malt or brewed beverages may be offered as a prize for participating in an
  // event, contest or tournament, whether for on-premises or off-premises consumption." It says nothing about gift cards.
  PA: {
    alcoholPrize: "banned",
    alcoholPrizeAds: "banned",
    excludeAlcoholFromCredit: "unconfirmed",
    source: "https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/040/chapter5/s5.32.html",
    checked: "2026-12-27",
  },
  // 11 CSR 70-2.140(16)(B): "Intoxicating liquor may not be a prize of a promotional game, raffle, or similar contest either directly or
  // indirectly." (16)(B)1: licensees "must notify any winners and recipients of cash prizes, gift cards, coupons, discounts, or other
  // similar prizes that those prizes exclude the purchase of intoxicating liquor".
  MO: {
    alcoholPrize: "banned",
    alcoholPrizeAds: "banned",
    excludeAlcoholFromCredit: "yes",
    source: "https://www.law.cornell.edu/regulations/missouri/11-CSR-70-2-140",
    checked: "2026-12-27",
  },
  // New York has no entry on purpose. ABC Law § 117-a is about free and unlimited drinks "in the judgment of the authority", and neither
  // it nor the State Liquor Authority's retail handbook (rev. 7-31-2025) says anything about a contest prize or a prize gift card.
};

const STATE_NAMES: Readonly<Record<string, string>> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  DC: "Washington, DC", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas",
  KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi",
  MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island",
  SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington",
  WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

/** `venues.state` is loose text: only a real two-letter code counts. */
export type VenueState = string | null | undefined;

const codeOf = (state: VenueState): string | null => {
  const code = (state ?? "").trim().toUpperCase();
  return Object.hasOwn(STATE_NAMES, code) ? code : null;
};

const ruleOf = (state: VenueState, rules: AlcoholRules): AlcoholRule | null => {
  const code = codeOf(state);
  return code && Object.hasOwn(rules, code) ? rules[code] : null;
};

export type AlcoholPrizeCheck = { ok: true } | { ok: false; message: string };

export const NO_STATE_MESSAGE = "Add your address first. Alcohol rules depend on your state.";

/** How strict a refusal is: a ban is said before "still checking". */
type Refusal = { rank: number; message: string };

const refusalOf = (state: VenueState, use: "offer" | "advertise", rules: AlcoholRules): Refusal | null => {
  const code = codeOf(state);
  if (!code) return { rank: 2, message: NO_STATE_MESSAGE };
  const name = STATE_NAMES[code];
  const rule = ruleOf(state, rules);
  if (rule?.alcoholPrize === "banned") return { rank: 4, message: `Alcohol can't be a prize in ${name}. State law doesn't allow it.` };
  if (rule?.alcoholPrize !== "allowed") {
    return { rank: 1, message: `We can't offer alcohol prizes in ${name} yet. We're still checking the state's rules.` };
  }
  if (use === "offer" || rule.alcoholPrizeAds === "allowed") return null;
  return rule.alcoholPrizeAds === "banned"
    ? { rank: 3, message: `${name} law doesn't let you advertise alcohol prizes.` }
    : { rank: 1, message: `We can't advertise alcohol prizes in ${name} yet. We're still checking the state's rules.` };
};

/** May an alcoholic prize be offered (or advertised) in all of these states? The strictest one answers; no states = no address. */
export const alcoholPrizeCheck = (
  states: readonly VenueState[],
  use: "offer" | "advertise",
  rules: AlcoholRules = ALCOHOL_RULES,
): AlcoholPrizeCheck => {
  const refusals = (states.length > 0 ? states : [null]).flatMap((state) => refusalOf(state, use, rules) ?? []);
  const strictest = refusals.sort((a, b) => b.rank - a.rank)[0];
  return strictest ? { ok: false, message: strictest.message } : { ok: true };
};

/** The server's refusal to save a prize. `message` is the sentence the partner reads, so routes send it back as it is (400). */
export class AlcoholPrizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AlcoholPrizeError";
  }
}

// ── Gift cards, and money off a whole order ──

export const NOT_VALID_FOR_ALCOHOL = "Not valid for alcohol";

type CreditFields = {
  [Field in "prizeKind" | "prizeMenuItem" | "prizeMenuItemName" | "prizeDiscountKind" | "prizePosDelivery"]?: RewardPlacePrize[Field] | null;
} & { prizeType?: string | null };

/** A partner's own wording for something a drink could be charged to: "Dinner for two", "$20 off your tab". */
const CREDIT_WORDS = /\b(bills?|breakfasts?|brunch(es)?|certificates?|checks?|credit|dinners?|gift ?cards?|lunch(es)?|meals?|orders?|tabs?|vouchers?)\b/i;

/** Could this prize pay for a drink? A gift card, money off the whole order, or a meal. A named dish can't. */
export const isCreditPrize = (prize: CreditFields): boolean => {
  if (prize.prizeKind === "gift_card" || (!prize.prizeKind && prize.prizeType === "gift_certificate")) return true;
  if (prize.prizeKind !== "menu_item") return false;
  return (
    prize.prizeMenuItem === "whole_order" ||
    (prize.prizeMenuItem === "other" && CREDIT_WORDS.test(prize.prizeMenuItemName ?? "")) ||
    // "$10 off an appetizer" taken as a real Square gift card can be spent on anything.
    isScannableGiftCardPrize(prize)
  );
};

/** Must these prizes say "Not valid for alcohol" in this state? */
export const needsNoAlcoholLine = (
  state: VenueState,
  prize: CreditFields & Partial<Pick<ChallengeCampaign, "placePrizes" | "pickemTiers">>,
  rules: AlcoholRules = ALCOHOL_RULES,
): boolean =>
  ruleOf(state, rules)?.excludeAlcoholFromCredit === "yes" &&
  [prize, ...(prize.placePrizes ?? []), ...(prize.pickemTiers ?? [])].some(isCreditPrize);
