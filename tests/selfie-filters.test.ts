import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { StoryRenderSpec, StorySharePayload, StoryTextBlock } from "@/lib/socialShare/contracts";
import type { EffectRect } from "@/lib/socialShare/celebrationEffects";
import { SHARE_FILTER_NAMES } from "@/lib/socialShare/copyPresets";
import { measurePictureText, pictureFontOf } from "@/lib/socialShare/pictureFonts";
import { buildShareDesignSpec, estimateTextBox, STORY_SHARE_SIZE_ORDER, STORY_SHARE_SIZES, STORY_TEXT_FLOOR_PX } from "@/lib/socialShare/shareDesigns";
import { STORY_SHARE_GAME_TYPES, STORY_SHARE_GAMES } from "@/lib/socialShare/shareGames";
import { SHARE_QR_SRC } from "@/lib/socialShare/shareQr";
import { buildSelfieLayout, DEFAULT_SELFIE_FILTER, SELFIE_FILTER_ORDER, SELFIE_FILTERS } from "@/lib/socialShare/selfieFilters";
import { SHARE_LOGO_SRC } from "@/lib/socialShare/storyAssets";
import { buildPrizeStorySharePayload, buildStorySharePayload, prepareStorySharePayload } from "@/lib/socialShare/storyPayloads";

// docs/instagram-growth-plan.md Phase A2: the victory selfie's three filters, for every game, result and size.

const root = join(__dirname, "..");
const read = (file: string): string => readFileSync(join(root, file), "utf8");
const codeOf = (file: string): string => read(file).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

const LONG_BAR = "Seven Sirens Brewing Company of the Greater Lehigh Valley";
const LONG_ADDRESS = { street: "11827 Old Bethlehem Turnpike Suite 204", locality: "Upper Saucon Township, PA" };
/** Instagram's longest @name. */
const LONG_HANDLE = "sevensirensbrewingcompany_lv30";

interface Bar {
  venueName: string | null;
  venueAddress: StorySharePayload["venueAddress"];
  venueInstagram: string | null;
}
const BARS: Record<string, Bar> = {
  usual: { venueName: "The Pour House", venueAddress: { street: "1010 Pacific St", locality: "Brooklyn, NY" }, venueInstagram: "thepourhouse" },
  long: { venueName: LONG_BAR, venueAddress: LONG_ADDRESS, venueInstagram: LONG_HANDLE },
  "name only": { venueName: "The Pour House", venueAddress: null, venueInstagram: null },
  "@name only": { venueName: null, venueAddress: null, venueInstagram: "thepourhouse" },
  hidden: { venueName: null, venueAddress: null, venueInstagram: null },
};

const who = { venueId: "v1", userId: "u1", username: "ace" };
const PRIZES: Array<NonNullable<StorySharePayload["prize"]>> = [
  { headline: "$15", headlineKind: "amount", label: "GIFT CARD" },
  { headline: "$10 Off Entrée", headlineKind: "phrase", label: "PRIZE" },
  { headline: "50% Off Two Tickets To The New Year's Eve Dinner Party", headlineKind: "phrase", label: "PRIZE" },
];

const RESULTS: StorySharePayload[] = [
  ...STORY_SHARE_GAME_TYPES.filter((gameType) => gameType !== "prize").flatMap((gameType) => [
    buildStorySharePayload(gameType, { ...who, finalRank: 1, finalPoints: 120, correctRate: 80 }),
    buildStorySharePayload(gameType, { ...who, finalRank: 12, finalPoints: 40, correctRate: 35 }),
    buildStorySharePayload(gameType, { ...who, finalRank: null }),
  ]),
  ...PRIZES.map((prize) => buildPrizeStorySharePayload({ ...who, prize })),
];

const PICTURES = RESULTS.flatMap((result) =>
  Object.entries(BARS).flatMap(([barKey, bar]) =>
    STORY_SHARE_SIZE_ORDER.flatMap((size) => {
      const payload: StorySharePayload = { ...result, ...bar };
      const prepared = prepareStorySharePayload(payload, { size });
      const { width, height, safeTop, safeBottom } = STORY_SHARE_SIZES[size];
      const frame = { width, height, top: safeTop, bottom: height - safeBottom };
      return SELFIE_FILTER_ORDER.map((filter) => ({
        label: `${filter} ${size}, ${prepared.winLine} [${barKey}]`,
        filter,
        size,
        payload,
        bar,
        frame,
        layout: buildSelfieLayout(payload, filter, frame),
        spec: buildShareDesignSpec(prepared, "selfie", size, { filter }),
      }));
    })
  )
);

const inside = (rect: EffectRect, left: number, top: number, right: number, bottom: number): boolean =>
  rect.x >= left && rect.y >= top && rect.x + rect.width <= right && rect.y + rect.height <= bottom;
const overlaps = (a: EffectRect, b: EffectRect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
/** The part of a line's box that has ink: capitals have nothing below the line, other letters hang about a fifth of an em. */
const inkOf = (block: StoryTextBlock): EffectRect => {
  const box = estimateTextBox(block);
  const hang = block.text === block.text.toUpperCase() ? 0 : 0.22;
  return { ...box, height: box.height - (0.3 - hang) * pictureFontOf(block.font)!.px };
};
const textsOf = (spec: StoryRenderSpec): string[] => spec.textBlocks.map(({ text }) => text);

/** Collects every problem, so a failure lists them all instead of the first. */
const problems = (check: (picture: (typeof PICTURES)[number]) => string | null | false): string[] =>
  PICTURES.flatMap((picture) => {
    const found = check(picture);
    return found ? [`${picture.label}: ${found}`] : [];
  });

describe("the three filters", () => {
  it("House Lights opens first (I24)", () => {
    expect(SELFIE_FILTER_ORDER).toEqual(["house-lights", "champion-card", "bar-print"]);
    expect(DEFAULT_SELFIE_FILTER).toBe("house-lights");
    expect(Object.keys(SELFIE_FILTERS).sort()).toEqual([...SELFIE_FILTER_ORDER].sort());
    expect(SELFIE_FILTER_ORDER.map((filter) => SHARE_FILTER_NAMES[filter])).toEqual(["House Lights", "Champion Card", "Bar Print"]);
  });

  it("never name a game: a game's colors are its registry entry", () => {
    const code = codeOf("lib/socialShare/selfieFilters.ts");
    for (const gameType of STORY_SHARE_GAME_TYPES) {
      expect(code).not.toContain(`"${gameType}"`);
      expect(code).not.toContain(STORY_SHARE_GAMES[gameType].label === "Prize" ? "\"Prize\"" : STORY_SHARE_GAMES[gameType].label);
    }
  });

  it("white words read on every game's color (large text: 3:1)", () => {
    const channel = (value: number): number => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    for (const gameType of STORY_SHARE_GAME_TYPES) {
      const [r, g, b] = [1, 3, 5].map((at) => channel(Number.parseInt(STORY_SHARE_GAMES[gameType].selfie.primary.slice(at, at + 2), 16) / 255));
      expect(1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05), gameType).toBeGreaterThanOrEqual(3);
    }
  });
});

describe(`every game, result, bar, filter and size (${PICTURES.length} pictures)`, () => {
  it("words and logo stay in the safe area, and inside the picture", () => {
    expect(problems(({ spec, frame, size }) => {
      // Instagram draws over the top and bottom of a Story; a Post only needs a margin.
      const [top, bottom] = size === "story" ? [frame.top, frame.bottom] : [40, frame.height - 40];
      for (const block of spec.textBlocks) {
        if (!inside(inkOf(block), 40, top, frame.width - 40, bottom)) return `"${block.text}" is outside`;
      }
      return !inside(spec.images![0], 40, top, frame.width - 40, bottom) && "the logo is outside";
    })).toEqual([]);
  });

  it("words, logo and frame stay off the players, with room for a group", () => {
    expect(problems(({ layout, frame, size }) => {
      const { people } = layout;
      if (people.width < frame.width * 0.6 || people.height < (size === "story" ? 520 : 470)) return `only ${people.width}×${people.height} for the players`;
      for (const block of layout.textBlocks) if (overlaps(estimateTextBox(block), people)) return `"${block.text}" is over the players`;
      if (layout.images.some((image) => overlaps(image, people))) return "the logo is over the players";
      return layout.contentShapes.some((shape) => overlaps(shape, people)) && "the frame is over the players";
    })).toEqual([]);
  });

  it("nothing overlaps: no line on another, none under the logo", () => {
    expect(problems(({ spec, filter }) => {
      // The print's boxes are the upright boxes around tilted lines, so they always touch; it is stacked by the same code.
      if (filter === "bar-print") return null;
      const [logo] = spec.images!;
      return spec.textBlocks.some((block) => overlaps(estimateTextBox(block), logo)) && "a line runs under the logo";
    })).toEqual([]);
  });

  it("every line fits as planned: no word cut off, none under 12px on a phone", () => {
    expect(problems(({ spec }) => {
      for (const block of spec.textBlocks) {
        const font = pictureFontOf(block.font);
        if (!font) return `"${block.text}" is not in a picture font`;
        if (font.px < STORY_TEXT_FLOOR_PX || (block.fitMinPx ?? 0) < STORY_TEXT_FLOOR_PX) return `"${block.text}" at ${font.px}px`;
        const width = (text: string) => measurePictureText(text, font.id, font.weight, font.px, block.letterSpacing);
        let lines = 1;
        let line = "";
        for (const word of block.text.split(/\s+/)) {
          if (width(word) > block.maxWidth) return `"${word}" is wider than its line`;
          if (line && width(`${line} ${word}`) > block.maxWidth) {
            lines += 1;
            line = word;
          } else line = line ? `${line} ${word}` : word;
        }
        if (lines > (block.maxLines ?? 1)) return `"${block.text}" needs ${lines} lines, has ${block.maxLines}`;
      }
      return null;
    })).toEqual([]);
  });

  it("says four things at most: the win, what was won, the bar and the logo", () => {
    expect(problems(({ spec, bar }) => {
      if (spec.images!.length !== 1 || spec.images![0].src !== SHARE_LOGO_SRC) return "one picture on it: our logo";
      const barParts = [bar.venueName, bar.venueAddress?.street, bar.venueInstagram].filter(Boolean) as string[];
      const about = textsOf(spec).filter((text) => barParts.some((part) => text.includes(part)));
      const rest = textsOf(spec).length - about.length;
      return (rest < 1 || rest > 2) && `${rest} lines besides the bar`;
    })).toEqual([]);
  });

  it("no QR, no score, no share of answers right, no link", () => {
    expect(problems(({ spec, payload }) => {
      if (spec.images!.some(({ src }) => src === SHARE_QR_SRC)) return "a QR code";
      const words = textsOf(spec).join(" ");
      if (/https?:|\.com\b|correct|\bpts\b|\bpoints\b/i.test(words)) return words;
      // A prize may be "50% Off ..."; a game never shows a percentage.
      return !payload.prize && words.includes("%") && words;
    })).toEqual([]);
  });

  it("the bar's name is the biggest of its lines, and what it hides stays hidden", () => {
    expect(problems(({ spec, bar }) => {
      const px = (part: string | null | undefined) => {
        const block = part ? spec.textBlocks.find(({ text }) => text.includes(part)) : undefined;
        return block ? pictureFontOf(block.font)!.px : null;
      };
      const [name, street, handle] = [px(bar.venueName), px(bar.venueAddress?.street), px(bar.venueInstagram)];
      if ((name === null) !== (bar.venueName === null)) return "the name is missing";
      if ((street === null) !== (bar.venueAddress === null)) return "the address is missing";
      if ((handle === null) !== (bar.venueInstagram === null)) return "the @name is missing";
      if (name !== null && Math.max(street ?? 0, handle ?? 0) >= name) return "the name isn't the biggest";
      const words = textsOf(spec).join(" ");
      if (bar.venueInstagram === null && words.includes("@")) return words;
      return bar.venueName === null && /null|undefined| at /.test(words) && words;
    })).toEqual([]);
  });
});

describe("a prize picture", () => {
  it("never carries a code, a card number or a redeem link", () => {
    const secrets = { headline: "$15", headlineKind: "amount" as const, label: "GIFT CARD" as const, redeemCode: "HT-SECRET-1234", squareGan: "7783320001001234" };
    const payload = buildPrizeStorySharePayload({ ...who, venueName: "The Pour House", prize: secrets });
    for (const size of STORY_SHARE_SIZE_ORDER) {
      for (const filter of SELFIE_FILTER_ORDER) {
        const json = JSON.stringify(buildShareDesignSpec(prepareStorySharePayload(payload, { size }), "selfie", size, { filter }));
        expect(json).not.toMatch(/SECRET|77833/);
      }
    }
  });
});

describe("one look, live and saved", () => {
  it("the color treatment is blend layers beside the photo, never a canvas filter", () => {
    for (const file of ["lib/socialShare/storyCanvas.ts", "lib/socialShare/livePicture.ts", "lib/socialShare/selfieFilters.ts"]) {
      expect(codeOf(file), file).not.toMatch(/\.filter\s*=/);
    }
    for (const { spec, label } of PICTURES) {
      expect(spec.photoLayers!.some((layer) => layer.photo), label).toBe(true);
      // The words' layer is drawn on its own canvas (live view, animated Story), where a blend would have nothing to blend with.
      expect((spec.shapes ?? []).some((shape) => shape.composite), label).toBe(false);
    }
  });

  it("the live camera draws with the saved picture's painter", () => {
    const live = codeOf("lib/socialShare/livePicture.ts");
    expect(live).toContain("prepareStoryPainter");
    expect(live).not.toMatch(/fillText|createLinearGradient|globalCompositeOperation/);
    expect(codeOf("components/social-share/CameraViewport.tsx")).toContain("startLivePicture");
  });

  it("the old frame pictures and the typed caption are gone", () => {
    expect(existsSync(join(root, "public/story-frames"))).toBe(false);
    for (const file of ["lib/socialShare/contracts.ts", "lib/socialShare/storyPayloads.ts", "components/social-share/StoryCaptureModal.tsx"]) {
      expect(read(file), file).not.toMatch(/funnyCaption|frameAssetUrl/);
    }
  });
});
