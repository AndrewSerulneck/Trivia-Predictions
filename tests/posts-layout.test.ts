import { describe, expect, it } from "vitest";
import { buildPostLayout, firstPostStyle } from "@/lib/promo/posts/buildPost";
import type { LogoLook } from "@/lib/promo/posts/logoLook";
import { POST_DESIGN_IDS, hasPostDesign, postThemeFor } from "@/lib/promo/posts/postThemes";
import { POST_FORMATS, POST_STYLE_IDS, type PostBar, type PostInput, type PostLogo, type PostPhoto, type PostSubject } from "@/lib/promo/posts/postTypes";
import { gameSubject, whatsOnSubject } from "@/lib/promo/posts/postWords";
import { promoTemplateFor } from "@/lib/promo/promoTemplates";
import type { StoryTextBlock } from "@/lib/socialShare/contracts";
import { measurePictureText, pictureFontOf } from "@/lib/socialShare/pictureFonts";
import { PICTURE_TEXT_FLOOR_PX } from "@/lib/socialShare/pictureText";

// The bars' posts (docs/instagram-growth-plan.md Phase B2): every style, size and logo/photo case, with awkward words.
// scripts/preview-posts.cjs checks the same posts on real pixels.

const look = (step: number, background: string | null = null): LogoLook => ({
  bounds: { x: 0, y: 0, width: 1, height: 1 },
  background,
  lightness: Array.from({ length: 16 }, (_, index) => (index === step ? 1 : 0)),
});
const LOGOS: Record<string, PostLogo | null> = {
  none: null,
  badge: { src: "badge.png", width: 512, height: 512, look: look(15) },
  wordmark: { src: "wordmark.png", width: 1200, height: 240, look: look(2) },
  tall: { src: "tall.png", width: 200, height: 900, look: look(4, "#ffffff") },
};
const PHOTO: PostPhoto = { src: "photo.jpg", focus: { x: 0.5, y: 0.4 } };

const JOES: PostBar = { name: "Joe's Bar and Grill", address: "48 Mill Street · Riverton, NJ", handle: "joesbarandgrill" };
const LONG: PostBar = {
  name: "The Greater Riverton Valley Brewing Company and Kitchen",
  address: "11827 Old Riverton Turnpike Suite 204 · Upper Riverton Township, PA",
  handle: "greaterrivertonbrewingcompany1",
};
const BARE: PostBar = { name: "Rex", address: null, handle: null };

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

type Case = PostInput & { label: string };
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

type Box = { left: number; right: number; top: number; bottom: number; what: string };

/** Where a text's letters are: no ascender or descender goes further. */
const boxOf = (block: StoryTextBlock): Box => {
  const { id, weight, px } = pictureFontOf(block.font)!;
  const width = measurePictureText(block.text, id, weight, px, block.letterSpacing);
  const left = block.align === "center" ? block.x - width / 2 : block.align === "right" ? block.x - width : block.x;
  return { left, right: left + width, top: block.y - px * 0.74, bottom: block.y + px * 0.02, what: block.text };
};
/** The drawn "?" is artwork, not words. */
const wordsOf = (blocks: readonly StoryTextBlock[]) => blocks.filter(({ text }) => text.length > 1);
const overlap = (a: Box, b: Box) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

/** Only the cases that break a rule, so a failure names them. */
const broken = (rule: (input: Case, built: ReturnType<typeof buildPostLayout>) => string[]): string[] =>
  CASES.flatMap((input) => rule(input, buildPostLayout(input)).map((problem) => `${input.label}: ${problem}`));

describe("a bar's post, in every style, size and logo/photo case", () => {
  it("keeps its words inside the picture, clear of what Instagram covers", () => {
    expect(
      broken((_, { spec, frame }) =>
        wordsOf(spec.textBlocks).map(boxOf).filter((box) => box.left < 36 || box.right > frame.width - 36 || box.top < frame.top - 1 || box.bottom > frame.bottom + 1).map(({ what }) => what),
      ),
    ).toEqual([]);
  });

  it("never puts words on other words, on the logo, or a logo off the picture", () => {
    expect(
      broken((_, { spec, frame }) => {
        const words = wordsOf(spec.textBlocks).map(boxOf);
        const logos = (spec.images ?? []).map(({ x, y, width, height }): Box => ({ left: x, right: x + width, top: y, bottom: y + height, what: "logo" }));
        const clashes = [...words, ...logos].flatMap((box, index, all) => all.slice(index + 1).filter((other) => overlap(box, other)).map((other) => `${box.what} / ${other.what}`));
        return [...clashes, ...logos.filter((logo) => logo.left < 36 || logo.right > frame.width - 36 || logo.top < frame.top - 1 || logo.bottom > frame.bottom).map(() => "logo off the picture")];
      }),
    ).toEqual([]);
  });

  it("fits every line: nothing is cut, squeezed or under the text floor", () => {
    expect(
      broken((_, { spec }) =>
        wordsOf(spec.textBlocks).flatMap((block) => {
          const { px } = pictureFontOf(block.font)!;
          const { left, right } = boxOf(block);
          return px < PICTURE_TEXT_FLOOR_PX || block.maxLines !== 1 || right - left > block.maxWidth + 1 ? [`${block.text} at ${px}px`] : [];
        }),
      ),
    ).toEqual([]);
  });

  it("leaves the photo or the artwork real room, free of words", () => {
    expect(
      broken((input, { spec, picture }) => {
        const words = wordsOf(spec.textBlocks).map(boxOf);
        const window: Box = { left: picture.x, right: picture.x + picture.width, top: picture.y, bottom: picture.y + picture.height, what: "picture" };
        // Full Photo's photo is the whole picture: this is only the gap between the bar's name and the title.
        const least = input.style === "full-photo" ? 48 : 160;
        return [...(picture.height < least ? [`only ${Math.round(picture.height)} tall`] : []), ...words.filter((box) => overlap(box, window)).map(({ what }) => `${what} on the picture`), ...(input.photo && spec.underlay?.length !== 1 ? ["photo missing"] : [])];
      }),
    ).toEqual([]);
  });

  it("says who, what and when, and names Hightop once, small, with no button or Follow line", () => {
    expect(
      broken((input, { spec }) => {
        const said = wordsOf(spec.textBlocks).map(({ text }) => text).join(" ").replace(/’/g, "'").toLowerCase();
        const wanted = [
          input.bar.name,
          input.subject.title.join(" "),
          ...(input.bar.address?.split(" · ") ?? []),
          ...(input.bar.handle ? [`@${input.bar.handle}`] : []),
          ...(input.subject.design === "whats_on" ? input.subject.rows.flatMap(({ day, name, time }) => [day, name, ...(time ? [time] : [])]) : [input.subject.when.time!]),
          "powered by hightop challenge",
        ];
        // Full Photo sets the address beside "Powered by", so its lines are read in order rather than joined.
        const words = new Set(said.split(/\s+/));
        const missing = wanted.filter((text) => !said.includes(text.toLowerCase()) && !text.toLowerCase().split(/\s+/).every((word) => words.has(word)));
        return [...missing.map((text) => `missing ${text}`), ...((said.match(/hightop/g) ?? []).length === 1 ? [] : ["Hightop named twice"]), ...(/play on|follow|scan|download/.test(said) ? ["a call to action"] : [])];
      }),
    ).toEqual([]);
  });

  it("always says how to win a prize it lists, and how many prizes are left out", () => {
    expect(
      broken((input, { spec }) => {
        if (input.subject.design === "whats_on" || input.subject.prizes.length < 2) return [];
        const said = wordsOf(spec.textBlocks).map(({ text }) => text).join(" ").replace(/’/g, "'");
        const count = (text: string) => said.split(text).length - 1;
        const { prizes } = input.subject;
        const listed = new Set(prizes.map(({ headline }) => headline));
        const shown = [...listed].reduce((sum, headline) => sum + count(headline), 0);
        const hows = [...new Set(prizes.map(({ howToWin }) => howToWin))].reduce((sum, how) => sum + count(how), 0);
        const left = Number(/\+ (\d+) more prize/.exec(said)?.[1] ?? 0);
        return shown === 0 || shown !== hows || shown + left !== prizes.length ? [`${shown} listed, ${hows} explained, ${left} left out, of ${prizes.length}`] : [];
      }),
    ).toEqual([]);
  });

  it("puts the name in type when there is no logo, and the logo in its place when there is one", () => {
    expect(broken((input, { spec }) => ((spec.images?.length ?? 0) === (input.logo ? 1 : 0) ? [] : ["wrong logo"]))).toEqual([]);
  });
});

describe("post designs", () => {
  it("has Live Trivia and What's on; asking for another says so", () => {
    expect(POST_DESIGN_IDS).toEqual(["live_trivia", "whats_on"]);
    expect(hasPostDesign("squares")).toBe(false);
    expect(() => postThemeFor("squares")).toThrow("No post design");
  });

  it("opens on Full Photo only when the bar has a photo of its own (I29)", () => {
    expect([firstPostStyle(true), firstPostStyle(false)]).toEqual(["full-photo", "bold-color"]);
  });
});
