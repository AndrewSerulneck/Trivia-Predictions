import { describe, expect, it } from "vitest";
import { firstPostStyle } from "@/lib/promo/posts/buildPost";
import { promoTemplateFor } from "@/lib/promo/promoTemplates";
import { POST_FORMATS, POST_STYLE_IDS, type PostSubject } from "@/lib/promo/posts/postTypes";
import { gameSubject, whatsOnSubject } from "@/lib/promo/posts/postWords";
import { BARE, itFollowsTheRules, JOES, LOGOS, LONG, PHOTO, type Case } from "./helpers/postRules";

// The bars' posts (docs/instagram-growth-plan.md Phase B2): every style, size and logo/photo case, with awkward words. Every game
// and prize is in tests/posts-matrix-*.test.ts; scripts/preview-posts.cjs checks the same posts on real pixels.

const GIFT = { headline: "$50 gift card", inSentence: "a $50 gift card", howToWin: "Win the Live Trivia game" };
const PLACES = { headline: "20% off your whole order", inSentence: "20% off your whole order", howToWin: "Finish at the top of Live Trivia this week · Top 3 win" };
const WORDY = { ...PLACES, headline: "Two tickets to the New Year's Eve dinner party", inSentence: "two tickets to the New Year's Eve dinner party" };
const trivia = (prizes: Parameters<typeof gameSubject>[2], days = "Every Thursday", time = "8 PM") => gameSubject(promoTemplateFor("live_trivia"), { days, time }, prizes);
const row = (day: string, name: string, time: string | null) => ({ day, name, time });
const SUBJECTS: Record<string, PostSubject> = {
  usual: trivia([GIFT]),
  "no prize": trivia([]),
  "how to win": trivia([PLACES], "Every Mon, Wed, Thu, Fri & Sat", "11:30 PM"),
  "three prizes": trivia([GIFT, PLACES, WORDY]),
  "five prizes": trivia([WORDY, PLACES, WORDY, GIFT, GIFT]),
  "two games": whatsOnSubject([row("Thu", "Live Trivia", "8 PM"), row("Daily", "Category Blitz", "Any time")], "this week"),
  "six games": whatsOnSubject(
    [row("Tue & Thu", "Live Trivia", "10:30 PM"), row("Wednesdays", "Crowd Sourced", "10:30 PM"), row("Sep 16", "Category Blitz", "9 PM"), row("Daily", "Snatchphrase", "Any time"), row("Weekly", "Super Bowl Squares", null), row("Weekly", "Pick 'Em", null)],
    "in September",
  ),
};

const CASES: Case[] = POST_FORMATS.flatMap((format) =>
  POST_STYLE_IDS.flatMap((style) =>
    Object.entries(SUBJECTS).flatMap(([about, subject]) =>
      Object.entries({ joes: JOES, long: LONG, bare: BARE }).flatMap(([who, bar]) =>
        Object.entries(LOGOS).flatMap(([mark, logo]) =>
          [PHOTO, null].map((photo) => ({ label: `${style} ${format}, ${about}, ${who}, logo ${mark}, ${photo ? "photo" : "artwork"}`, format, style, subject, bar, color: null, logo, photo })),
        ),
      ),
    ),
  ),
);

describe("a bar's post, in every style, size and logo/photo case", () => itFollowsTheRules(CASES));

describe("post designs", () => {
  it("opens on Full Photo only when the bar has a photo of its own (I29)", () => {
    expect([firstPostStyle(true), firstPostStyle(false)]).toEqual(["full-photo", "bold-color"]);
  });
});
