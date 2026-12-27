import { describe, expect, it } from "vitest";
import { firstPostStyle } from "@/lib/promo/posts/buildPost";
import { promoTemplateFor } from "@/lib/promo/promoTemplates";
import { POST_FORMATS, POST_STYLE_IDS, type PostBar, type PostStyleId, type PostSubject } from "@/lib/promo/posts/postTypes";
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

// Longer than any bar's real name (41 letters at most today): it takes another line rather than being cut with "..." (F17).
const HUGE: PostBar = { ...LONG, name: "The Greater Riverton Valley Brewing Company Kitchen Taphouse and Old Fashioned Supper Club" };
// Full Photo sets the name beside "Powered by" under a logo, where the photo only has room for three lines.
const VERY_LONG: PostBar = { ...LONG, name: "The Greater Riverton Valley Brewing Company Kitchen and Old Taphouse" };
const longNameCases = (bar: PostBar, styles: readonly PostStyleId[], abouts: readonly string[], marks: readonly string[]): Case[] =>
  POST_FORMATS.flatMap((format) =>
    styles.flatMap((style) =>
      abouts.flatMap((about) =>
        marks.flatMap((mark) =>
          [PHOTO, null].map((photo) => ({
            label: `${style} ${format}, ${about}, logo ${mark}, ${photo ? "photo" : "artwork"}`,
            format, style, subject: SUBJECTS[about], bar, color: null, logo: LOGOS[mark], photo,
          })),
        ),
      ),
    ),
  );
const ALL_ABOUTS = ["usual", "three prizes", "six games"];
const WITH_LOGO = Object.keys(LOGOS).filter((mark) => mark !== "none");

describe("a bar with a 90-letter name", () =>
  itFollowsTheRules([
    ...longNameCases(HUGE, ["bold-color", "house-card"], ALL_ABOUTS, Object.keys(LOGOS)),
    ...longNameCases(HUGE, ["full-photo"], ALL_ABOUTS, ["none"]),
  ]));

describe("Full Photo, a game post with a logo and a 68-letter name", () =>
  itFollowsTheRules(longNameCases(VERY_LONG, ["full-photo"], ["usual", "three prizes"], WITH_LOGO)));

describe("post designs", () => {
  it("opens on Full Photo only when the bar has a photo of its own (I29)", () => {
    expect([firstPostStyle(true), firstPostStyle(false)]).toEqual(["full-photo", "bold-color"]);
  });
});
