import { isScannableGiftCardPrize } from "@/lib/pos/prizeDelivery";
import type { ChallengeCampaign, RewardPlacePrize } from "@/types";

// Which states let a bar give an alcoholic drink as a prize, and what a prize gift card must say there
// (docs/instagram-growth-plan.md L1, §6a, I31). THE one place: the prize wizard, the server that saves a prize, Share to social and
// automatic posts all ask `alcoholPrizeCheck`, so the words always match. Pure and browser-safe.
//
// "Banned" only where the text reaches a bar's own prize: a ban on alcohol prizes, or on giving alcohol away at all. "Sealed only" where
// every line that reaches one is about drinks, so a sealed bottle isn't caught. A rule about suppliers, or one that doesn't say, is
// "unconfirmed": let through for now, Andrew's decision (I34), and never to be read as "the law allows it". Never guess from a neighboring
// state. Mark a state "allowed" only after a second person or agent has read the same sentence at the official source. Every entry has a
// link and the day it was read; a test fails after 18 months. Our reading, not legal advice.

type Answer = "allowed" | "banned" | "unconfirmed";

/** What a prize offers: a drink, or a bottle that leaves sealed (lib/promo/drinkPrizes.ts tells them apart). */
export type DrinkOffered = "drink" | "sealed_bottle";

export type AlcoholRule = {
  /** May alcohol be a prize? "sealed_only" = a sealed bottle, not a drink. */
  alcoholPrize: Answer | "sealed_only";
  /** May such a prize be advertised? Only asked where the prize itself isn't refused. */
  alcoholPrizeAds: Answer;
  /** Must a prize gift card (or money off a whole order) say it can't be used for alcohol? */
  excludeAlcoholFromCredit: "yes" | "no" | "unconfirmed";
  /** The official text we read, or a copy of it. */
  source: string;
  /** The day we last read the source, YYYY-MM-DD. */
  checked: string;
};

export type AlcoholRules = Readonly<Record<string, AlcoholRule>>;

/** A drink can't be a prize, so it can't be advertised either. */
const banned = (checked: string, source: string, excludeAlcoholFromCredit: AlcoholRule["excludeAlcoholFromCredit"] = "unconfirmed"): AlcoholRule => ({
  alcoholPrize: "banned", alcoholPrizeAds: "banned", excludeAlcoholFromCredit, source, checked,
});

/** The ban is worded about drinks only, so a sealed bottle can be a prize. */
const sealedOnly = (checked: string, source: string, alcoholPrizeAds: Answer = "unconfirmed"): AlcoholRule => ({
  alcoholPrize: "sealed_only", alcoholPrizeAds, excludeAlcoholFromCredit: "unconfirmed", source, checked,
});

/** We read this and it didn't settle it for a bar's own contest. */
const unconfirmed = (checked: string, source: string, alcoholPrizeAds: Answer = "unconfirmed"): AlcoholRule => ({
  alcoholPrize: "unconfirmed", alcoholPrizeAds, excludeAlcoholFromCredit: "unconfirmed", source, checked,
});

export const ALCOHOL_RULES: AlcoholRules = {
  // Ala. Admin. Code r. 20-X-7-.01(1)(i): "No promotional activities, sweepstakes, or contests may award alcoholic beverages as prizes."
  // The ABC Board's 2021 guidance goes further: "giving a bar tab or gift card as a prize would be the same as giving alcohol as a prize
  // and would be prohibited" (https://alabcboard.gov/sites/default/files/2021-05/Covid19%20Information_0.pdf). We say "Not valid for
  // alcohol"; whether that is enough is a question for the Board.
  AL: banned("2026-12-27", "https://admincode.legislature.state.al.us/api/chapter/20-X-7", "yes"),
  // AS 04.16.015(a)(6): "encourage or permit an organized game or contest on the licensed premises that involves drinking alcoholic
  // beverages or the awarding of alcoholic beverages as prizes".
  AK: banned("2026-12-27", "https://www.akleg.gov/basis/statutes.asp?media=print&secStart=04.16.015&secEnd=04.16.015"),
  // A.A.C. R19-1-314(A): "if receipt of the inducement is contingent on the purchase or consumption of spirituous liquor". A bar can't
  // give a prize that depends on buying or drinking. Nothing found about a drink won in a free game.
  AZ: unconfirmed("2026-12-27", "https://www.law.cornell.edu/regulations/arizona/Ariz-Admin-Code-SS-R19-1-314"),
  // 3 CAR § 3-302: "No person holding any permit to sell controlled beverages shall advertise by any means that such controlled beverages
  // are to be given away." Advertising one is banned. Nothing found about the prize itself.
  AR: unconfirmed("2026-12-27", "https://www.dfa.arkansas.gov/wp-content/uploads/ABC_Rulebook.pdf", "banned"),
  // 4 CCR § 106(i)(1): "retail licensees may furnish prizes other than alcoholic beverages, to participants in competitive events held on
  // the licensed premises".
  CA: banned("2026-12-27", "https://www.law.cornell.edu/regulations/california/4-CCR-106"),
  // 1 CCR 203-2, Reg. 47-922(C)(2): "A licensee is permitted to conduct, on its licensed premises, tournaments or competitions involving
  // games of skill". Prizes for games of skill are allowed. Whether a drink can be one isn't said.
  CO: unconfirmed("2026-12-27", "https://sbg.colorado.gov/sites/sbg/files/documents/2024_01_01_Liquor_Rules.pdf"),
  // Conn. Agencies Regs. § 30-6-A24b(b)(4): "encourage or permit, on the licensed premises, any game or contest which involves drinking or
  // the awarding of drinks as prizes".
  CT: sealedOnly("2026-12-27", "https://www.law.cornell.edu/regulations/connecticut/Regs-Conn-State-Agencies-SS-30-6-A24b"),
  // 4 Del. Admin. Code 908-3.1.1.1: "Giving alcoholic beverages in any form, either directly or indirectly, to any individual,
  // organization, group or other entity except that a licensee may 'comp' alcohol to compensate a patron for a failure to provide
  // satisfactory service". A ban on giving alcohol away; contests aren't named.
  DE: banned("2026-12-27", "https://archive.regulations.delaware.gov/AdminCode/title4/900/908.shtml"),
  // D.C. Code Title 25 and 23 DCMR (ABRA code book, 2022). Nothing found about contest prizes or free drinks.
  DC: unconfirmed("2026-12-27", "https://abra.dc.gov/sites/default/files/dc/sites/abra/publication/attachments/ABRA%20Code%20Book%20-%20Updated%208-22.pdf"),
  // Fla. Stat. ch. 561 and 562. Nothing found for bars. The contest rules (61A-1) are about suppliers.
  FL: unconfirmed("2026-12-27", "https://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0500-0599/0562/0562.html"),
  // Ga. Comp. R. & Regs. 560-2-2-.13. The gift rule is about suppliers. Nothing found for bars, and cities and counties add their own
  // rules.
  GA: unconfirmed("2026-12-27", "https://www.law.cornell.edu/regulations/georgia/Ga-Comp-R-Regs-R-560-2-2-.13"),
  // HRS § 281-85(a): "it shall be unlawful for any person to offer or to provide any intoxicating liquor as a prize or inducement at any
  // public amusement, public gathering or place open to the public".
  HI: banned("2026-12-27", "https://www.honolulu.gov/liq/wp-content/uploads/sites/9/2026/10/2026-1003-HRS-281-Website.pdf"),
  // IDAPA 11.05.01. Nothing found about prizes or free drinks.
  ID: unconfirmed("2026-12-27", "https://adminrules.idaho.gov/rules/current/11/110501.pdf"),
  // 235 ILCS 5/6-28(b)(5): "any game or contest which involves drinking alcoholic liquor or the awarding of drinks of alcoholic liquor as
  // prizes for such game or contest on the licensed premises".
  IL: sealedOnly("2026-12-27", "https://www.ilga.gov/Documents/legislation/ilcs/documents/023500050K6-28.htm"),
  // Ind. Code § 7.1-5-10-20(a)(3)(B): "awards alcoholic beverages or reduced price alcoholic beverages as prizes for the game or contest".
  IN: banned("2026-12-27", "https://iga.in.gov/ic/2025/Title_7.1.pdf"),
  // Iowa Code § 123.49. Nothing found about prizes or free drinks, here or in 701 IAC ch. 1000.
  IA: unconfirmed("2026-12-27", "https://www.legis.iowa.gov/docs/code/2026/123.49.pdf"),
  // K.S.A. 41-2640(a)(1), (4): "Offer or serve any free cereal malt beverage or alcoholic liquor in any form to any person" and "any game
  // or contest which involves drinking alcoholic liquor or cereal malt beverage or the awarding of individual drinks as prizes".
  KS: banned("2026-12-27", "https://www.ksrevisor.org/statutes/chapters/ch41/041_026_0040.html"),
  // KRS 244.050(1): "A retail licensee shall not sell, give away, or deliver any alcoholic beverage at retail in any quantity for less
  // than paid or current wholesale cost". A ban on giving alcohol away; contests aren't named.
  KY: banned("2026-12-27", "https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=45986"),
  // LAC 55:VII.305(C): "contest and game promotions are allowed in accordance with the following restrictions". Free contests are allowed,
  // with limits. Whether a drink can be the prize isn't said.
  LA: unconfirmed("2026-12-27", "https://atc.louisiana.gov/media/dx4bcx25/2026-atc-lawbook.pdf"),
  // 28-A M.R.S. § 709(1)(A)(1), (4): "Offer or deliver any free liquor to any person or group of persons" and "any game or contest that
  // involves drinking or the awarding of drinks as prizes".
  ME: banned("2026-12-27", "https://legislature.maine.gov/statutes/28-A/title28-Asec709.html"),
  // ATCC, Events and Promotions: "A licensed retailer may also sponsor their own promotion at their premises". Rules are set by each
  // county or city board. No statewide rule found on a drink as a prize.
  MD: unconfirmed("2026-12-27", "https://atcc.maryland.gov/reporting-requirements/events-and-promotions/"),
  // 204 CMR 4.03(1)(h): "encourage or permit, on the licensed premises, any game or contest which involves drinking or the awarding of
  // drinks as prizes".
  MA: sealedOnly("2026-12-27", "https://www.law.cornell.edu/regulations/massachusetts/204-CMR-4-03"),
  // Mich. Admin. Code R 436.1019: "A licensee shall not participate in or sponsor any contest that requires the use or consumption of
  // alcoholic liquor or features alcoholic liquor as a prize in connection with a contest."
  MI: banned("2026-12-27", "https://www.law.cornell.edu/regulations/michigan/Mich-Admin-Code-R-436-1019"),
  // Minn. R. 7515.0740, subp. 3: "No alcoholic beverages, prizes, or premiums shall be given away in connection with the sale of alcoholic
  // beverages". An advertising rule. Whether it reaches a drink won in a free game isn't clear.
  MN: unconfirmed("2026-12-27", "https://www.revisor.mn.gov/rules/7515/full"),
  // 35 Miss. Code R. 2-02-02-101: "A retailer and its employees may not participate in a contest or sweepstakes in any way." Written about
  // alcohol promotions. It isn't clear whether it reaches a bar's own game. If it does, it reaches every prize, not only drinks.
  MS: unconfirmed("2026-12-27", "https://www.law.cornell.edu/regulations/mississippi/35-Miss-Code-R-SS-2-02-02-101"),
  // 11 CSR 70-2.140(16)(B): "Intoxicating liquor may not be a prize of a promotional game, raffle, or similar contest either directly or
  // indirectly." Paragraph (16)(B)1: licensees "must notify any winners and recipients of cash prizes, gift cards, coupons, discounts, or
  // other similar prizes that those prizes exclude the purchase of intoxicating liquor".
  MO: banned("2026-12-27", "https://www.law.cornell.edu/regulations/missouri/11-CSR-70-2-140", "yes"),
  // Montana DOJ, Gambling Control Division, 2012: "allowing the customer to win a drink or a six-pack based on rolling certain dice
  // combinations. This is an acceptable practice". The closest to a yes, but it is about dice games, is old, and isn't from the liquor
  // regulator, whose rule for suppliers (ARM 42.13.210) bans alcohol prizes.
  MT: unconfirmed("2026-12-27", "https://dojmt.gov/wp-content/uploads/3-23-12-Shake-a-Days.pdf"),
  // 237 Neb. Admin. Code ch. 6, 019.01U. Limits some drink deals. Nothing found about prizes or free drinks.
  NE: unconfirmed("2026-12-27", "https://lcc.nebraska.gov/sites/default/files/legal-enforcement/Rules%20and%20Regulations%209-12-24.pdf"),
  // NRS ch. 369. Nothing found about prizes or free drinks. Cities and counties license bars.
  NV: unconfirmed("2026-12-27", "https://www.leg.state.nv.us/nrs/nrs-369.html"),
  // RSA 179:44, I: "No licensee shall give away free drinks to customers, patrons, members, or guests, in any manner." A ban on free
  // drinks; contests and sealed bottles aren't named.
  NH: sealedOnly("2026-12-27", "https://gc.nh.gov/rsa/html/XIII/179/179-44.htm"),
  // N.J.A.C. 13:2-23.16(a)4: "Offers any prize, gift or award which consists of alcoholic beverages or coupons or gift certificates which
  // may be redeemed for alcoholic beverages". It adds that a coupon or gift certificate "shall expressly state that the certificate shall
  // not be applied toward the purchase or consumption of alcoholic beverages" (one a customer paid full price for aside). A licensed
  // raffle of sealed containers is excepted. The state's ABC handbook ("Contest prizes", "Gambling") says the same, free meals included.
  NJ: banned("2026-12-27", "https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-13-2-23-16", "yes"),
  // 15.10.51.11(B)(1) NMAC: "games or contests that involve drinking alcoholic beverages or the awarding of alcoholic beverage drinks as
  // prizes". The weakest of the sealed-bottle readings: D(7) protects sweepstakes only for "goods that are not or do not include alcoholic
  // beverages", without banning the others.
  NM: sealedOnly("2026-12-27", "https://www.law.cornell.edu/regulations/new-mexico/N-M-Admin-Code-SS-15.10.51.11"),
  // ABC Law § 117-a. About free and unlimited drinks "in the judgment of the authority". Neither it nor the State Liquor Authority's
  // retail handbook (rev. 7-31-2025) mentions a contest prize or a prize gift card.
  NY: unconfirmed("2026-12-27", "https://www.nysenate.gov/legislation/laws/ABC/117-A"),
  // 14B NCAC 15B .0223(b): "shall not give away a drink or sell one at a price that is different from the usual or established price
  // charged for the drink for any period of time less than one full business day." and "shall be offered to all customers, not just a
  // segment of the population". A free drink has to be for every customer, so it can't be for the winner. (c) makes a "drink"
  // a single serving, so a sealed bottle isn't one. 15B .1004(b) also bans advertising a free alcoholic beverage, bottles included.
  NC: sealedOnly("2026-12-27", "https://abc.nc.gov/legal/subchapter-b-rulespdf/open", "banned"),
  // N.D.C.C. ch. 5-02. Nothing found for a bar's own contest.
  ND: unconfirmed("2026-12-27", "https://ndlegis.gov/cencode/t05c02.pdf"),
  // Ohio Adm.Code 4301:1-1-50(A)(2): "Encourage or allow any game or contest that involves the drinking of alcoholic beverages or the
  // awarding of alcoholic beverages as a prize."
  OH: banned("2026-12-27", "https://codes.ohio.gov/ohio-administrative-code/rule-4301:1-1-50"),
  // 37A O.S. § 6-102(A)(3): "Give any alcoholic beverage as a prize, premium or consideration for any lottery, game of chance or skill or
  // any type of competition".
  OK: banned("2026-12-27", "https://www.oklegislature.gov/OK_Statutes/CompleteTitles/os37A.pdf"),
  // ORS 471.408(1): "alcoholic liquor may not be given as a prize, premium or consideration for a lottery, contest, game of chance or
  // skill, or competition of any kind".
  OR: banned("2026-12-27", "https://www.oregonlegislature.gov/bills_laws/ors/ors471.html"),
  // 40 Pa. Code § 5.32(e)(3): "no amount of liquor, alcohol or malt or brewed beverages may be offered as a prize for participating in an
  // event, contest or tournament, whether for on-premises or off-premises consumption". It says nothing about gift cards.
  PA: banned("2026-12-27", "https://www.pacodeandbulletin.gov/Display/pacode?file=/secure/pacode/data/040/chapter5/s5.32.html"),
  // R.I. Gen. Laws § 3-7-26(a)(4): "Allow or encourage any game or promotion on the premises which involves the drinking of alcoholic
  // beverages or the awarding of alcoholic beverages as prizes for consumption on the premises."
  RI: sealedOnly("2026-12-27", "https://webserver.rilegislature.gov/Statutes/TITLE3/3-7/3-7-26.htm"),
  // S.C. Code §§ 61-4-160, 61-6-4550: "may advertise, sell, or dispense these beverages for free" and "does not apply to dispensing to a
  // customer on an individual basis". Advertising one is banned. The prize itself isn't settled: § 61-4-580(A)(7) says a game where beer
  // or wine is "used solely as a reward or prize" isn't a drinking contest.
  SC: unconfirmed("2026-12-27", "https://www.scstatehouse.gov/code/t61c004.php", "banned"),
  // ARSD 64:75: "no alcoholic beverages may be given by a wholesaler to any groups, associations, or conventions for use in contests, for
  // prizes, or other activity". That is about wholesalers. Nothing found for bars.
  SD: unconfirmed("2026-12-27", "https://sdlegislature.gov/api/Rules/64:75.html?all=true"),
  // Tenn. Comp. R. & Regs. 0100-01-.03(14)(c): "Awarding any wine or alcoholic beverages as a prize or free drink or encouraging or
  // conducting any game or contest which involves drinking or uses wine or alcohol as a prize or free drink." Regular beer is licensed by
  // each city or county, so a beer-only bar needs a local answer.
  TN: banned("2026-12-27", "https://www.law.cornell.edu/regulations/tennessee/Tenn-Comp-R-Regs-0100-01-.03"),
  // 16 TAC § 45.103(c)(10): "where alcoholic beverages or reduced price alcoholic beverages are awarded as prizes".
  TX: banned("2026-12-27", "https://www.law.cornell.edu/regulations/texas/16-Tex-Admin-Code-SS-45-103"),
  // Utah Code § 32B-5-305(2)(f): "A retail licensee may not engage in a promotion involving or offering a free alcoholic product to the
  // general public." A ban on free-alcohol promotions; contests aren't named.
  UT: banned("2026-12-27", "https://le.utah.gov/xcode/Title32B/Chapter5/C32B-5-P3_1800010118000101.pdf"),
  // 26-020-001 Code Vt. R., General Regulation 43(a): "No licensee or licensee employee shall furnish beverage alcohol to any individual
  // for no charge." A ban on giving alcohol away; contests aren't named.
  VT: banned("2026-12-27", "https://www.law.cornell.edu/regulations/vermont/26-001-Code-Vt-R-26-020-001-X"),
  // 3VAC5-70-100(B)(3): "may give a gift of one alcoholic beverage to a patron or one bottle of wine to a group of two or more patrons". A
  // bar may give a patron one drink a day. Whether that can be a prize isn't said, and the state's page on (supplier) contests says
  // alcohol prizes are prohibited.
  VA: unconfirmed("2026-12-27", "https://law.lis.virginia.gov/admincode/title3/agency5/chapter70/section100/"),
  // WAC 314-11-085(2): "Free liquor may not be used in advertising or as part of a promotion." A ban on free-alcohol promotions; contests
  // aren't named.
  WA: banned("2026-12-27", "https://app.leg.wa.gov/wac/default.aspx?cite=314-11-085"),
  // W. Va. Code ch. 60, art. 7. Nothing found about a drink as a contest prize.
  WV: unconfirmed("2026-12-27", "https://code.wvlegislature.gov/pdf/60-7/"),
  // DOR Fact Sheet 3110 (Feb. 2026): "the following are limited situations where Wisconsin law allows alcohol beverages to be given away
  // free of charge". A bar's own contest isn't on that list, but the sheet doesn't say it is banned.
  WI: unconfirmed("2026-12-27", "https://www.revenue.wi.gov/DOR%20Publications/3110SellingDonatingAndGivingAway.pdf"),
  // Wyo. Stat. Title 12. Nothing found about prizes or free drinks.
  WY: unconfirmed("2026-12-27", "https://wyoleg.gov/statutes/compress/title12.pdf"),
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

export const stateCodeOf = (state: VenueState): string | null => {
  const code = (state ?? "").trim().toUpperCase();
  return Object.hasOwn(STATE_NAMES, code) ? code : null;
};

const ruleOf = (state: VenueState, rules: AlcoholRules): AlcoholRule | null => {
  const code = stateCodeOf(state);
  return code && Object.hasOwn(rules, code) ? rules[code] : null;
};

export type AlcoholPrizeCheck = { ok: true } | { ok: false; message: string };

export const NO_STATE_MESSAGE = "Add your address first. Alcohol rules depend on your state.";

/** How strict a refusal is: a ban is said before anything else. */
type Refusal = { rank: number; message: string };

const refusalOf = (state: VenueState, use: "offer" | "advertise", drink: DrinkOffered, rules: AlcoholRules): Refusal | null => {
  const code = stateCodeOf(state);
  if (!code) return { rank: 1, message: NO_STATE_MESSAGE };
  const name = STATE_NAMES[code];
  const rule = ruleOf(state, rules);
  if (rule?.alcoholPrize === "banned") return { rank: 4, message: `Alcohol can't be a prize in ${name}. State law doesn't allow it.` };
  if (rule?.alcoholPrize === "sealed_only" && drink !== "sealed_bottle") {
    return { rank: 3, message: `Only a sealed bottle can be a prize in ${name}. State law doesn't allow drinks.` };
  }
  return use === "advertise" && rule?.alcoholPrizeAds === "banned"
    ? { rank: 2, message: `${name} law doesn't let you advertise alcohol prizes.` }
    : null;
};

/** May this alcoholic prize be offered (or advertised) in all of these states? The strictest one answers; no states = no address. */
export const alcoholPrizeCheck = (
  states: readonly VenueState[],
  use: "offer" | "advertise",
  drink: DrinkOffered,
  rules: AlcoholRules = ALCOHOL_RULES,
): AlcoholPrizeCheck => {
  const refusals = (states.length > 0 ? states : [null]).flatMap((state) => refusalOf(state, use, drink, rules) ?? []);
  const strictest = refusals.sort((a, b) => b.rank - a.rank)[0];
  return strictest ? { ok: false, message: strictest.message } : { ok: true };
};

/** On a bottle given as a prize where only a sealed one may be. Short enough for a post's picture. */
export const SEALED_BOTTLE = "Sealed bottle, to go";

export const isSealedOnly = (state: VenueState): boolean => ruleOf(state, ALCOHOL_RULES)?.alcoholPrize === "sealed_only";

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
