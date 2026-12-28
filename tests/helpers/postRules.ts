import { expect, it } from "vitest";
import { buildPostLayout } from "@/lib/promo/posts/buildPost";
import type { LogoLook } from "@/lib/promo/posts/logoLook";
import type { PostBar, PostInput, PostLogo, PostPhoto } from "@/lib/promo/posts/postTypes";
import type { StoryTextBlock } from "@/lib/socialShare/contracts";
import { measurePictureText, pictureFontOf } from "@/lib/socialShare/pictureFonts";
import { PICTURE_TEXT_FLOOR_PX } from "@/lib/socialShare/pictureText";

// What every bar post must get right (docs/instagram-growth-plan.md Phases B2 and B3), whatever it is about. Contrast is checked by
// tests/posts-parts.test.ts (colors) and scripts/preview-posts.cjs (real pixels).

const look = (step: number, background: string | null = null): LogoLook => ({
  bounds: { x: 0, y: 0, width: 1, height: 1 },
  background,
  lightness: Array.from({ length: 16 }, (_, index) => (index === step ? 1 : 0)),
});
export const LOGOS: Record<string, PostLogo | null> = {
  none: null,
  badge: { src: "badge.png", width: 512, height: 512, look: look(15) },
  wordmark: { src: "wordmark.png", width: 1200, height: 240, look: look(2) },
  tall: { src: "tall.png", width: 200, height: 900, look: look(4, "#ffffff") },
};
export const PHOTO: PostPhoto = { src: "photo.jpg", focus: { x: 0.5, y: 0.4 } };

export const JOES: PostBar = { name: "Joe's Bar and Grill", address: "48 Mill Street · Riverton, NJ", handle: "joesbarandgrill" };
export const LONG: PostBar = {
  name: "The Greater Riverton Valley Brewing Company and Kitchen",
  address: "11827 Old Riverton Turnpike Suite 204 · Upper Riverton Township, PA",
  handle: "greaterrivertonbrewingcompany1",
};
export const BARE: PostBar = { name: "Rex", address: null, handle: null };

export type Case = PostInput & { label: string };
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

/** Every rule, over every case. A failure names the first cases that break it. */
export const itFollowsTheRules = (cases: readonly Case[]): void => {
  const drawn = cases.map((input) => ({ input, built: buildPostLayout(input) }));
  const broken = (rule: (input: Case, built: ReturnType<typeof buildPostLayout>) => string[]): string[] =>
    drawn.flatMap(({ input, built }) => rule(input, built).map((problem) => `${input.label}: ${problem}`)).slice(0, 20);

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
          ...(input.subject.design === "whats_on" ? input.subject.rows.flatMap(({ day, name, time }) => [day, name, ...(time ? [time] : [])]) : [input.subject.when.time ?? input.subject.when.days]),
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
        if (input.subject.design === "whats_on" || input.subject.prizes.length === 0) return [];
        const said = wordsOf(spec.textBlocks).map(({ text }) => text).join(" ").replace(/’/g, "'");
        const { prizes } = input.subject;
        const note = prizes.find((prize) => prize.note)?.note;
        if (note ? !said.includes(note) : /Not valid for alcohol|Sealed bottle/.test(said)) return ["the alcohol note"];
        if (prizes.length === 1) {
          const [{ inSentence, howToWin }] = prizes;
          return [`Win ${inSentence}`, ...(/^win\b/i.test(howToWin) ? [] : [howToWin])].filter((text) => !said.includes(text)).map((text) => `missing ${text}`);
        }
        // Longest first, each taken out once counted: "Finish at the top" is also the start of "Finish at the top · Top 3 win".
        const count = (texts: readonly string[]) =>
          [...new Set(texts)].sort((a, b) => b.length - a.length).reduce(({ left, found }, text) => {
            const parts = left.split(text);
            return { left: parts.join("|"), found: found + parts.length - 1 };
          }, { left: said, found: 0 }).found;
        const [shown, hows] = [count(prizes.map(({ headline }) => headline)), count(prizes.map(({ howToWin }) => howToWin))];
        const left = Number(/\+ (\d+) more prize/.exec(said)?.[1] ?? 0);
        return shown === 0 || shown !== hows || shown + left !== prizes.length ? [`${shown} listed, ${hows} explained, ${left} left out, of ${prizes.length}`] : [];
      }),
    ).toEqual([]);
  });

  it("puts the name in type when there is no logo, and the logo in its place when there is one", () => {
    expect(broken((input, { spec }) => ((spec.images?.length ?? 0) === (input.logo ? 1 : 0) ? [] : ["wrong logo"]))).toEqual([]);
  });
};
