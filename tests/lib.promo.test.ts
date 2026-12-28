import { describe, expect, it } from "vitest";
import { captionAlcoholReminder } from "@/lib/promo/drinkPrizes";
import { promoCaption } from "@/lib/promo/promoCaptions";
import {
  REEL_ARRIVE_S,
  reelBeatStartS,
  reelCoverMs,
  reelFrameCount,
  reelHoldStartS,
  reelPlan,
  reelSfxCues,
} from "@/lib/promo/promoReel";
import { promoSoundFor } from "@/lib/promo/promoSounds";
import { prizesForGame, promoPrizeOf, refusedPrizeMessage, type PromoPrizeSource } from "@/lib/promo/promoPrizes";
import { promoFocusOption, promoOptions, scheduleWhen } from "@/lib/promo/promoSubjects";
import { PROMO_TEMPLATES, promoTemplateFor } from "@/lib/promo/promoTemplates";
import { gameSubject, whatsOnSubject } from "@/lib/promo/posts/postWords";
import { SQUARES_PRIZE_DEFINITION_ID } from "@/lib/squaresPrizes";
import type { OwnerSchedule } from "@/types";

// Share to social (docs/partner-social-promo-plan.md, docs/instagram-growth-plan.md Phase B4): the prize wording, the "when"
// line, what a venue can promote, the caption, and the Reel's timeline and sound. The pictures are tests/posts-*.test.ts.

const prize = (overrides: Partial<PromoPrizeSource> = {}): PromoPrizeSource => ({
  id: "p1",
  isActive: true,
  winnerUserId: null,
  rewardDefinitionId: "live_trivia_challenge",
  winCondition: "game_winner",
  pointsRequiredToWin: 500,
  placePrizes: null,
  pickemTiers: null,
  pickemPickLimit: null,
  gameWinnerSlots: null,
  prizeKind: "gift_card",
  prizeMenuItem: null,
  prizeMenuItemName: null,
  prizeDiscountKind: null,
  prizeDiscountValue: null,
  prizeGiftCertificateAmount: 50,
  ...overrides,
});

// Thu Nov 5 2026, 8:00 PM in New York (01:00Z Friday).
const schedule = (overrides: Partial<OwnerSchedule> = {}): OwnerSchedule => ({
  id: "s1",
  venueId: "v1",
  title: "Thursday Trivia",
  startTime: "2026-11-06T01:00:00.000Z",
  endTime: "2026-11-06T03:00:00.000Z",
  timezone: "America/New_York",
  recurringType: "weekly",
  recurringDays: ["thu"],
  windowMinutes: 120,
  isActive: true,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z",
  gameType: "live_trivia",
  ...overrides,
});

const NOW = Date.parse("2026-11-01T12:00:00.000Z");

describe("promoPrizeOf", () => {
  it("a $50 gift card for winning Live Trivia", () => {
    expect(promoPrizeOf(prize(), "NY")).toEqual({
      id: "p1",
      headline: "$50 gift card",
      inSentence: "a $50 gift card",
      howToWin: "Win the Live Trivia game",
    });
  });

  it("a points target uses the definition's requirement with the threshold", () => {
    expect(promoPrizeOf(prize({ winCondition: "points_threshold", pointsRequiredToWin: 750 }), "NY")?.howToWin).toBe(
      "Earn 750 points in Live Trivia",
    );
  });

  it("drops 'at this venue' (the promo is already about one bar)", () => {
    expect(promoPrizeOf(prize({ rewardDefinitionId: "nfl_pickem_challenge" }), "NY")?.howToWin).toBe("Get the most NFL picks right");
  });

  it("weekly places lead with 1st place and say how many places win", () => {
    const placed = prize({
      winCondition: "ranked_places",
      prizeKind: null,
      prizeGiftCertificateAmount: null,
      placePrizes: [2, 1, 3].map((place) => ({
        place,
        prizeKind: "gift_card" as const,
        prizeGiftCertificateAmount: place === 1 ? 100 : 25,
        prizeMenuItem: null,
        prizeMenuItemName: null,
        prizeDiscountKind: null,
        prizeDiscountValue: null,
        prizePosValueCents: null,
        prizePosDelivery: null,
      })),
    });
    expect(promoPrizeOf(placed, "NY")).toMatchObject({ headline: "$100 gift card", howToWin: "Finish at the top of Live Trivia this week · Top 3 win" });
  });

  it("a free appetizer reads as one", () => {
    const appetizer = prize({ prizeKind: "menu_item", prizeMenuItem: "appetizer", prizeDiscountKind: "percent", prizeDiscountValue: 100 });
    expect(promoPrizeOf(appetizer, "NY")?.headline).toBe("Free appetizer");
  });

  it("a pre-Rewards campaign (no definition) isn't promoted", () => {
    expect(promoPrizeOf(prize({ rewardDefinitionId: null }), "NY")).toBeNull();
  });
});

describe("prizesForGame", () => {
  it("only active, not-yet-won prizes for that game", () => {
    const list = [
      prize({ id: "a" }),
      prize({ id: "inactive", isActive: false }),
      prize({ id: "won", winnerUserId: "u1" }),
      prize({ id: "nfl", rewardDefinitionId: "nfl_pickem_challenge" }),
    ];
    expect(prizesForGame(list, "live_trivia", null, "NY").map((p) => p.id)).toEqual(["a"]);
    expect(prizesForGame(list, "nfl_pickem", null, "NY").map((p) => p.id)).toEqual(["nfl"]);
  });

  it("a prize pinned to other games is left off this game's promo", () => {
    const list = [
      prize({ id: "pinned-here", gameWinnerSlots: [{ scheduleId: "s1", weekday: "thu" }] }),
      prize({ id: "pinned-elsewhere", gameWinnerSlots: [{ scheduleId: "s2", weekday: "tue" }] }),
      prize({ id: "every-game", gameWinnerSlots: null }),
    ];
    expect(prizesForGame(list, "live_trivia", "s1", "NY").map((p) => p.id)).toEqual(["pinned-here", "every-game"]);
  });
});

describe("scheduleWhen", () => {
  it("a weekly game: full day name and the time in the venue's zone", () => {
    expect(scheduleWhen(schedule())).toEqual({ days: "Every Thursday", time: "8 PM" });
  });

  it("two days in full, three or more short", () => {
    expect(scheduleWhen(schedule({ recurringDays: ["mon", "thu"] })).days).toBe("Every Monday & Thursday");
    expect(scheduleWhen(schedule({ recurringDays: ["mon", "wed", "fri"] })).days).toBe("Every Mon, Wed & Fri");
  });

  it("a one-off game names its date", () => {
    expect(scheduleWhen(schedule({ recurringType: "none", recurringDays: [] }))).toEqual({ days: "Thursday, Nov 5", time: "8 PM" });
  });

  it("half past shows the minutes", () => {
    expect(scheduleWhen(schedule({ startTime: "2026-11-06T01:30:00.000Z", endTime: "2026-11-06T03:30:00.000Z" })).time).toBe("8:30 PM");
  });
});

describe("promoOptions", () => {
  it("scheduled games first, then everyday games; seasonal ones only with a prize", () => {
    const options = promoOptions({ schedules: [schedule()], prizes: [], nowMs: NOW });
    expect(options.map((option) => option.key)).toEqual(["schedule:s1", "game:pickem", "game:nfl_pickem", "game:speed_trivia", "game:prop_bingo", "game:fantasy"]);
    expect(options[0].label).toBe("Live Trivia · Every Thursday · 8 PM");
  });

  it("Super Bowl Squares appears while the venue offers a Squares prize", () => {
    const without = promoOptions({ schedules: [], prizes: [], nowMs: NOW });
    expect(without.map((option) => option.game)).not.toContain("squares");
    const options = promoOptions({ schedules: [], prizes: [prize({ rewardDefinitionId: SQUARES_PRIZE_DEFINITION_ID })], nowMs: NOW });
    expect(options.map((option) => option.game)).toContain("squares");
    expect(options.map((option) => option.game)).not.toContain("bracket");
  });

  it("an inactive schedule isn't offered", () => {
    expect(promoOptions({ schedules: [schedule({ isActive: false })], prizes: [], nowMs: NOW }).map((o) => o.game)).not.toContain(
      "live_trivia",
    );
  });
});

describe("alcohol rules on a post (docs/instagram-growth-plan.md L1)", () => {
  const wine = prize({ id: "wine", prizeKind: "menu_item", prizeMenuItem: "wine_bottle", prizeDiscountKind: "percent", prizeDiscountValue: 100 });
  const order = prize({ id: "order", prizeKind: "menu_item", prizeMenuItem: "whole_order", prizeDiscountKind: "percent", prizeDiscountValue: 20 });
  const appetizer = prize({ id: "food", prizeKind: "menu_item", prizeMenuItem: "appetizer", prizeDiscountKind: "percent", prizeDiscountValue: 100 });
  const ids = (state: string | null | undefined) => prizesForGame([wine, prize({ id: "card" })], "live_trivia", null, state).map(({ id }) => id);

  it("a refused prize is on no post, and the sheet gets the sentence for its place", () => {
    for (const state of ["NJ", "PA", "MO", "NC", "SC", "ZZ", null, undefined]) expect(ids(state), String(state)).toEqual(["card"]);
    expect(refusedPrizeMessage([wine], "live_trivia", null, "NJ")).toBe("Alcohol can't be a prize in New Jersey. State law doesn't allow it.");
    expect(refusedPrizeMessage([wine], "live_trivia", null, "SC")).toBe("South Carolina law doesn't let you advertise alcohol prizes.");
    for (const state of ["NY", "IL"]) {
      expect(ids(state)).toEqual(["wine", "card"]);
      expect(refusedPrizeMessage([wine], "live_trivia", null, state)).toBeNull();
    }
    expect(refusedPrizeMessage([wine], "live_trivia", null, null)).toBe("Add your address first. Alcohol rules depend on your state.");
    expect(refusedPrizeMessage([wine], "nfl_pickem", null, "NJ")).toBeNull();
    expect(refusedPrizeMessage([prize()], "live_trivia", null, "NJ")).toBeNull();
  });

  it("the game of a refused prize can still be opened from it", () => {
    const options = promoOptions({ schedules: [schedule()], prizes: [wine], nowMs: NOW });
    expect(promoFocusOption(options, [wine], { rewardId: "wine" })?.game).toBe("live_trivia");
  });

  it("a gift card or money off the whole order says it isn't for alcohol where the state asks, or when we couldn't tell", () => {
    for (const source of [prize(), order]) {
      for (const state of ["NJ", "MO", undefined]) expect(promoPrizeOf(source, state)?.note).toBe("Not valid for alcohol");
      for (const state of ["NY", null]) expect(promoPrizeOf(source, state)?.note).toBeUndefined();
    }
    expect(promoPrizeOf(appetizer, "NJ")?.note).toBeUndefined();
    expect(promoPrizeOf(wine, "IL")?.note).toBe("Sealed bottle, to go");
    expect(promoPrizeOf(wine, "NY")?.note).toBeUndefined();
  });

  it("the caption says it too, once", () => {
    const subject = gameSubject(promoTemplateFor("live_trivia"), { days: "Every Thursday", time: "8 PM" }, []);
    const said = (prizes: PromoPrizeSource[]) =>
      promoCaption({ subject, hashtags: [], venueName: "The Pour House", address: null, prizes: prizesForGame(prizes, "live_trivia", null, "NJ") });
    expect(said([prize()])).toContain("Win a $50 gift card. Not valid for alcohol.");
    expect(said([appetizer, prize(), order]).match(/Not valid for alcohol/g)).toHaveLength(1);
    expect(said([appetizer])).not.toContain("alcohol");
    // Our own suggested words never get the "alcohol can't be a prize" reminder under them (C-CR.2, F24).
    for (const state of ["NJ", "MO"] as const) {
      const caption = promoCaption({ subject, hashtags: [], venueName: "The Pour House", address: null, prizes: prizesForGame([prize()], "live_trivia", null, state) });
      expect(caption).toContain("Not valid for alcohol.");
      expect(captionAlcoholReminder(caption, "The Pour House", state)).toBeNull();
    }
    const bottle = promoCaption({ subject, hashtags: [], venueName: "The Pour House", address: null, prizes: prizesForGame([wine], "live_trivia", null, "IL") });
    expect(bottle).toContain("Win a free bottle of wine. Sealed bottle, to go.");
    expect(captionAlcoholReminder(bottle, "The Pour House", "IL")).toBeNull();
  });
});

describe("promoCaption (the bar's own voice)", () => {
  const trivia = gameSubject(promoTemplateFor("live_trivia"), { days: "Every Thursday", time: "8 PM" }, []);
  const base = {
    subject: trivia,
    hashtags: promoTemplateFor("live_trivia").hashtags,
    venueName: "The Pour House",
    address: "1010 Pacific St · Brooklyn, NY",
    prizes: [{ inSentence: "a $50 gift card", howToWin: "Win the Live Trivia game" }],
  };

  it("says what, when, the prize and the address; never Hightop, never 'reward'", () => {
    expect(promoCaption(base)).toBe(
      [
        "Live Trivia, every Thursday at 8 PM.",
        "Win a $50 gift card.",
        "Come play with us at 1010 Pacific St, Brooklyn, NY.",
        "",
        "#trivianight #bartrivia #thepourhouse",
      ].join("\n"),
    );
  });

  it("an accented name keeps its letters in the bar's hashtag", () => {
    expect(promoCaption({ ...base, venueName: "Café Peña" })).toContain(" #cafepena");
  });

  it("never more than three hashtags, for every game", () => {
    for (const template of PROMO_TEMPLATES) {
      const caption = promoCaption({ ...base, hashtags: template.hashtags });
      expect(caption.match(/#/g), template.game).toHaveLength(3);
      expect(caption, template.game).not.toMatch(/reward|hightop/i);
    }
  });

  it("a prize that isn't simply won says how; several say 'and more prizes'; none: no prize line", () => {
    const points = { inSentence: "a free appetizer", howToWin: "Earn 500 points in Live Trivia" };
    expect(promoCaption({ ...base, prizes: [points] })).toContain("Win a free appetizer. Earn 500 points in Live Trivia.");
    expect(promoCaption({ ...base, prizes: [points, ...base.prizes] })).toContain("Win a free appetizer, and more prizes.");
    expect(promoCaption({ ...base, prizes: [], address: null })).not.toContain("Win ");
    expect(promoCaption({ ...base, address: null })).toContain("Come play with us.");
  });

  it("What's on says how many games didn't fit, as the picture does", () => {
    const rows = Array.from({ length: 7 }, (_, at) => ({ day: "Daily", name: `Game ${at}`, time: "Any time" }));
    const subject = whatsOnSubject(rows, "this week");
    expect(subject.more).toBeGreaterThan(0);
    expect(promoCaption({ ...base, subject, prizes: [] })).toContain(`\nAnd ${subject.more} more ${subject.more === 1 ? "game" : "games"}.\n`);
  });

  it("a game with no time, and What's on", () => {
    const pickem = gameSubject(promoTemplateFor("pickem"), { days: "Make your picks every week", time: null }, []);
    expect(promoCaption({ ...base, subject: pickem, prizes: [] })).toContain("Pick 'Em: make your picks every week.");
    const week = whatsOnSubject(
      [
        { day: "Thu", name: "Live Trivia", time: "8 PM" },
        { day: "Daily", name: "Category Blitz", time: "Any time" },
      ],
      "this week",
    );
    expect(promoCaption({ ...base, subject: week, prizes: [] })).toContain(
      "What's on this week:\nThu 8 PM: Live Trivia\nDaily: Category Blitz\n",
    );
  });
});

describe("the Reel timeline and sound (Phase 2, D17, D21)", () => {
  it("15 s with a prize, 10 s without; the beats run in order and end on the end card", () => {
    const withPrize = reelPlan(true);
    expect(withPrize.durationS).toBe(15);
    expect([withPrize.title[1], withPrize.when[1], withPrize.roll?.[1], withPrize.prize?.[1]]).toEqual([
      withPrize.when[0],
      withPrize.roll?.[0],
      withPrize.prize?.[0],
      withPrize.end[0],
    ]);
    expect(withPrize.end[1]).toBe(15);
    const without = reelPlan(false);
    expect(without.durationS).toBe(10);
    expect(without.roll).toBeNull();
    expect(without.prize).toBeNull();
    expect(without.end).toEqual([6.5, 10]);
  });

  it("the end card is held for the last ~3 s, and is the cover frame", () => {
    for (const plan of [reelPlan(true), reelPlan(false)]) {
      expect(plan.durationS - reelHoldStartS(plan)).toBeGreaterThanOrEqual(2.5);
      expect(reelCoverMs(plan)).toBe(Math.round(reelHoldStartS(plan) * 1000));
    }
    expect(reelFrameCount(reelPlan(true))).toBe(450);
  });

  it("opens with applause, no whistle; the prize brings the drumroll, the crowd and the ka-ching", () => {
    const cues = reelSfxCues(reelPlan(true));
    expect(cues[0]).toMatchObject({ soundId: "applause-cheer", atS: 0 });
    expect(cues.map((cue) => cue.soundId)).toEqual(["applause-cheer", "drumroll", "stadium-crowd", "applause-cheer", "ka-ching"]);
    expect(cues.some((cue) => /whistle/.test(cue.soundId))).toBe(false);
    expect(reelSfxCues(reelPlan(false)).map((cue) => cue.soundId)).toEqual(["applause-cheer"]);
  });

  it("the words arrive on the beats and are all in before the held frames", () => {
    for (const plan of [reelPlan(true), reelPlan(false)]) {
      const [title, when, prize, details] = (["title", "when", "prize", "details"] as const).map((beat) => reelBeatStartS(plan, beat));
      expect(title).toBeLessThan(when);
      expect(when).toBeLessThan(details);
      expect(prize).toBe((plan.prize ?? plan.end)[0]);
      expect(details + REEL_ARRIVE_S).toBeLessThanOrEqual(reelHoldStartS(plan) + 1e-9);
    }
  });

  it("every cue is a registered sound effect and fits inside the Reel", () => {
    for (const plan of [reelPlan(true), reelPlan(false)]) {
      for (const cue of reelSfxCues(plan)) {
        expect(promoSoundFor(cue.soundId).kind).toBe("sfx");
        expect(cue.atS).toBeGreaterThanOrEqual(0);
        expect(cue.atS).toBeLessThan(plan.durationS);
        expect(cue.gain).toBeGreaterThan(0);
        expect(cue.gain).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("promoFocusOption (the end-of-flow prompt, plan §4.5)", () => {
  const s1 = schedule({ id: "s1" });
  const s2 = schedule({ id: "s2", startTime: "2026-11-13T01:00:00.000Z", endTime: "2026-11-13T03:00:00.000Z" });
  const options = promoOptions({ schedules: [s1, s2], prizes: [], nowMs: NOW });

  it("a new game opens on its own option, not the soonest", () => {
    expect(promoFocusOption(options, [], { scheduleId: "s2" })?.scheduleId).toBe("s2");
  });

  it("a new prize opens on the game it is for", () => {
    const nfl = prize({ id: "n1", rewardDefinitionId: "nfl_pickem_challenge" });
    const withNfl = promoOptions({ schedules: [s1], prizes: [nfl], nowMs: NOW });
    expect(promoFocusOption(withNfl, [nfl], { rewardId: "n1" })?.game).toBe("nfl_pickem");
  });

  it("a prize pinned to one scheduled game opens on that game", () => {
    const pinned = prize({ id: "p2", gameWinnerSlots: [{ scheduleId: "s2" }] as PromoPrizeSource["gameWinnerSlots"] });
    expect(promoFocusOption(options, [pinned], { rewardId: "p2" })?.scheduleId).toBe("s2");
  });

  it("nothing found (list not refetched yet) or no focus: null, so the sheet uses its first game", () => {
    expect(promoFocusOption(options, [], { scheduleId: "gone" })).toBeNull();
    expect(promoFocusOption(options, [], { rewardId: "gone" })).toBeNull();
    expect(promoFocusOption(options, [], null)).toBeNull();
  });
});
