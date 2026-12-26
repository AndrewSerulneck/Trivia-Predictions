import type {
  StoryFill,
  StoryImageBlock,
  StoryPhotoLayer,
  StoryShapeBlock,
  StorySharePayload,
  StoryTextBlock,
  StoryTransform,
} from "./contracts";
import { SHARE_FILTER_NAMES, shareInstagramMention, shareWinWords, type ShareWinWords } from "./copyPresets";
import { measurePictureText, pictureFont, type PictureFontId } from "./pictureFonts";
import { storyShareGame } from "./shareGames";
import { SHARE_LOGO_SRC } from "./storyAssets";

/**
 * The victory selfie's filters (docs/instagram-growth-plan.md A2, I24): a color treatment over the photo plus a frame,
 * ported from the approved mockups (docs/instagram-growth-plan-mockups/selfies.js), at Story and Post size.
 *
 * - A filter is one entry in SELFIE_FILTERS: it takes the words, the game's colors and the size, and returns blocks for
 *   the one renderer (storyCanvas.ts). It never names a game: a game's colors are its `selfie` entry in shareGames.ts.
 * - The treatment is blend layers in `photo`, beside the photo itself; the live camera and the saved picture both paint
 *   them, so they can't differ. No strong color over a face: it makes skin look ill.
 * - At most four things are written: the win, what was won, the bar (name, then address and @name), and the logo.
 * - Words, logo and frame stay out of `people`, the part of the photo the players fill, with room for a group. When the
 *   bar needs more lines, the big words shrink; they never move up into it.
 */

export type SelfieFilterId = keyof typeof SHARE_FILTER_NAMES;

/** The order players swipe through; the camera opens on the first (I24). */
export const SELFIE_FILTER_ORDER: readonly SelfieFilterId[] = ["house-lights", "champion-card", "bar-print"];
export const DEFAULT_SELFIE_FILTER: SelfieFilterId = SELFIE_FILTER_ORDER[0];

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A picture size: `top` and `bottom` bound what may carry words (Instagram covers the rest of a Story). */
export interface SelfieFrame {
  width: number;
  height: number;
  top: number;
  bottom: number;
}

export interface SelfieLayout {
  photo: StoryPhotoLayer[];
  shapes: StoryShapeBlock[];
  images: StoryImageBlock[];
  textBlocks: StoryTextBlock[];
  /** Parts of the frame the celebration effects stay off, besides the words and the logo. */
  contentShapes: Rect[];
  /** Where the players are: no words, logo or frame here. */
  people: Rect;
  /** The middle of `people`: celebration effects stay out of it. */
  face: Rect;
}

interface FilterInput {
  frame: SelfieFrame;
  words: ShareWinWords;
  bar: BarLines;
  colors: { primary: string; secondary: string };
}

const TEXT_FLOOR_PX = 34;
const MARGIN = 64;
const WHITE = "#FFFFFF";
const GOLD = "#FFD24A";
const INK = "#10131F";
const PAPER = "#FBF8F1";
const PAPER_INK = "#16130F";

// ── Small drawing helpers ──

const alpha = (hex: string, opacity: number): string => {
  const [r, g, b] = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

type Stop = readonly [offset: number, color: string];
const stopsOf = (stops: readonly Stop[]) => stops.map(([offset, color]) => ({ offset, color }));

/** A CSS `linear-gradient(<degrees>)` over a rectangle. */
const linear = (rect: Rect, degrees: number, stops: readonly Stop[]): StoryFill => {
  const angle = (degrees * Math.PI) / 180;
  const [dx, dy] = [Math.sin(angle), -Math.cos(angle)];
  const half = (Math.abs(rect.width * dx) + Math.abs(rect.height * dy)) / 2;
  const [cx, cy] = [rect.x + rect.width / 2, rect.y + rect.height / 2];
  return { kind: "linear", x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half, stops: stopsOf(stops) };
};

/** A CSS `radial-gradient(circle at <x>% <y>%)` over a rectangle (to its farthest corner). */
const radial = (rect: Rect, x: number, y: number, stops: readonly Stop[]): StoryFill => {
  const [cx, cy] = [rect.x + rect.width * x, rect.y + rect.height * y];
  const r = Math.hypot(Math.max(cx - rect.x, rect.x + rect.width - cx), Math.max(cy - rect.y, rect.y + rect.height - cy));
  return { kind: "radial", cx, cy, r, stops: stopsOf(stops) };
};

const n = (value: number): string => String(Math.round(value * 100) / 100);

const rectPath = ({ x, y, width, height }: Rect, clockwise = true): string =>
  clockwise
    ? `M${n(x)} ${n(y)}H${n(x + width)}V${n(y + height)}H${n(x)}Z`
    : `M${n(x)} ${n(y)}V${n(y + height)}H${n(x + width)}V${n(y)}Z`;

const roundedPath = ({ x, y, width, height }: Rect, r: number): string =>
  `M${n(x + r)} ${n(y)}H${n(x + width - r)}A${r} ${r} 0 0 1 ${n(x + width)} ${n(y + r)}V${n(y + height - r)}` +
  `A${r} ${r} 0 0 1 ${n(x + width - r)} ${n(y + height)}H${n(x + r)}A${r} ${r} 0 0 1 ${n(x)} ${n(y + height - r)}` +
  `V${n(y + r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}Z`;

const inset = ({ x, y, width, height }: Rect, by: number): Rect => ({ x: x + by, y: y + by, width: width - by * 2, height: height - by * 2 });

const treat = (shape: StoryShapeBlock): StoryPhotoLayer => ({ shape });

/** The approved look's grain, as the even lift it gives the photo: at phone size its dots can't be seen, and they triple the file. */
const lift = (rect: Rect, extra: Partial<StoryShapeBlock> = {}): StoryPhotoLayer =>
  treat({ ...rect, fill: { kind: "solid", color: "rgba(188, 188, 188, 0.18)" }, composite: "overlay", ...extra });

// ── Words that always fit ──

interface TextStyle {
  id: PictureFontId;
  weight: number;
  color: string;
  /** Letter spacing, in em. */
  tracking?: number;
  /** Line height, in em. */
  leading: number;
  opacity?: number;
  shadow?: { color: string; blur: number };
}

/** Cap height of the picture faces, in em: capitals are centred on their line by it. */
const CAP_HEIGHT: Partial<Record<PictureFontId, number>> = { "league-gothic": 0.735, archivo: 0.687 };

/** Real letters may set a hair wider than the widths table (kerning, rounding). */
const FIT_SAFETY = 1.02;

const widthOf = (text: string, style: TextStyle, px: number): number =>
  measurePictureText(text, style.id, style.weight, px, (style.tracking ?? 0) * px) * FIT_SAFETY;

/** Breaks words exactly as the renderer does (storyCanvas.ts `wrapWords`). */
const linesAt = (text: string, style: TextStyle, px: number, width: number): string[] => {
  const lines: string[] = [];
  let current = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = current ? `${current} ${word}` : word;
    if (!current || widthOf(next, style, px) <= width) current = next;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

/** "On up to `lines` lines, from `from` px down to `to`." */
interface FitStep {
  lines: number;
  from: number;
  to: number;
}

interface FittedText {
  text: string;
  style: TextStyle;
  px: number;
  lines: number;
  width: number;
  height: number;
}

/** The largest setting that fits, trying each step in turn. Past the last one the renderer cuts the text with "...". */
const fit = (text: string, style: TextStyle, width: number, steps: readonly FitStep[], maxHeight = Infinity): FittedText => {
  const at = (px: number, lines: number): FittedText => ({ text, style, px, lines, width, height: px * style.leading * lines });
  for (const step of steps) {
    for (let px = step.from; px >= step.to; px -= 1) {
      const lines = linesAt(text, style, px, width);
      if (lines.length > step.lines || lines.some((line) => widthOf(line, style, px) > width)) continue;
      const fitted = at(px, lines.length);
      if (fitted.height <= maxHeight) return fitted;
    }
  }
  const last = steps[steps.length - 1];
  return at(last.to, last.lines);
};

/** Sets fitted text with its first line's box starting at `top`. */
const setText = (fitted: FittedText, x: number, top: number): StoryTextBlock => {
  const { style, px } = fitted;
  const lineHeight = px * style.leading;
  return {
    text: fitted.text,
    x,
    y: top + lineHeight / 2 + (px * (CAP_HEIGHT[style.id] ?? 0.7)) / 2,
    maxWidth: fitted.width,
    font: pictureFont(style.id, style.weight, px),
    fitMinPx: TEXT_FLOOR_PX,
    lineHeight,
    maxLines: fitted.lines,
    color: style.color,
    align: "left",
    baseline: "alphabetic",
    ...(style.tracking ? { letterSpacing: style.tracking * px } : {}),
    ...(style.opacity != null ? { opacity: style.opacity } : {}),
    ...(style.shadow ? { shadowColor: style.shadow.color, shadowBlur: style.shadow.blur } : {}),
  };
};

/** A title that says where its line breaks go keeps them, all lines at one size; any other wraps where it fits. */
const fitTitle = (title: string, style: TextStyle, width: number, steps: readonly FitStep[], maxHeight: number): FittedText[] => {
  const lines = title.split("\n");
  if (lines.length === 1) return [fit(title, style, width, steps, maxHeight)];
  const [{ from }, { to }] = [steps[0], steps[steps.length - 1]];
  const fitted = lines.map((line) => fit(line, style, width, [{ lines: 1, from, to }], maxHeight / lines.length));
  const px = Math.min(...fitted.map((line) => line.px));
  return fitted.map((line) => ({ ...line, px, height: px * style.leading }));
};

const heightOf = (texts: readonly FittedText[]): number => texts.reduce((sum, { height }) => sum + height, 0);

/** Stacks fitted texts, each right under the last. */
const stack = (texts: readonly FittedText[], x: number, top: number): StoryTextBlock[] => {
  let y = top;
  return texts.map((fitted) => {
    const block = setText(fitted, x, y);
    y += fitted.height;
    return block;
  });
};

// ── The bar ──

interface BarLines {
  name: string | null;
  address: string | null;
  mention: string | null;
}

/** What the bar chose to show (`applyShareVenue` has already dropped the rest). */
const barLinesOf = (payload: StorySharePayload): BarLines => {
  const address = [payload.venueAddress?.street, payload.venueAddress?.locality]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(", ");
  const handle = payload.venueInstagram?.trim();
  return { name: payload.venueName?.trim() || null, address: address || null, mention: handle ? shareInstagramMention(handle) : null };
};

/** "48 Mill Street, Riverton · @joesbarandgrill" on one line; when that won't fit, the @name goes under the address. */
const fitDetails = (bar: BarLines, style: TextStyle, width: number, px: number): FittedText[] => {
  const parts = [bar.address, bar.mention].filter((part): part is string => part !== null);
  if (parts.length === 0) return [];
  const joined = parts.join(" · ");
  if (widthOf(joined, style, TEXT_FLOOR_PX) <= width) return [fit(joined, style, width, [{ lines: 1, from: px, to: TEXT_FLOOR_PX }])];
  return parts.map((part) => fit(part, style, width, [{ lines: 1, from: px, to: TEXT_FLOOR_PX }, { lines: 2, from: TEXT_FLOOR_PX, to: TEXT_FLOOR_PX }]));
};

// ── 1. House Lights: warm and golden, the photo is everything ──

const houseLights = ({ frame, words, bar }: FilterInput): SelfieLayout => {
  const story = frame.height > 1500;
  const full: Rect = { x: 0, y: 0, width: frame.width, height: frame.height };
  const width = frame.width - MARGIN * 2;
  const shadow = { color: "rgba(20, 8, 2, 0.55)", blur: 18 };
  const lead: TextStyle = { id: "archivo", weight: 700, color: WHITE, leading: 1, shadow };
  const hero: TextStyle = { id: "league-gothic", weight: 400, color: GOLD, leading: 0.9, shadow };
  const name: TextStyle = { id: "archivo", weight: 800, color: WHITE, leading: 1.15, tracking: -0.015, shadow };
  const detail: TextStyle = { id: "archivo", weight: 500, color: WHITE, leading: 1.35, opacity: 0.9, shadow };

  const wordsTop = story ? 1130 : 836;
  const leadText = fit(words.lead, lead, width, [{ lines: 1, from: 58, to: 44 }]);
  const under = [
    ...(bar.name ? [fit(bar.name, name, width, [{ lines: 1, from: 64, to: 46 }, { lines: 2, from: 52, to: 38 }])] : []),
    ...fitDetails(bar, detail, width, 38),
  ];
  const [leadGap, underGap] = [10, under.length > 0 ? 26 : 0];
  const heroRoom = frame.bottom - wordsTop - leadText.height - leadGap - underGap - heightOf(under);
  const heroText = fit(words.hero.toUpperCase(), hero, width, [
    { lines: 1, from: 270, to: 118 },
    { lines: 2, from: 150, to: 72 },
    { lines: 3, from: 72, to: 48 },
  ], heroRoom);
  const underTop = frame.bottom - heightOf(under);
  const heroTop = underTop - underGap - heroText.height;

  const logo = 150;
  const logoTop = story ? frame.top : 56;
  const people: Rect = { x: 56, y: logoTop + logo + 8, width: frame.width - 112, height: wordsTop - 10 - (logoTop + logo + 8) };
  return {
    photo: [
      { photo: { ...full, focusY: 0.35 } },
      treat({ ...full, fill: { kind: "solid", color: "rgba(255, 154, 60, 0.3)" }, composite: "soft-light" }),
      treat({ ...full, fill: radial(full, 0.88, 0.04, [[0, "rgba(255, 176, 80, 0.5)"], [0.34, "rgba(255, 176, 80, 0)"]]), composite: "screen" }),
      lift(full),
    ],
    shapes: [
      {
        ...full,
        fill: linear(full, 180, [
          [0, "rgba(20, 8, 2, 0.28)"],
          [0.2, "rgba(20, 8, 2, 0)"],
          [0.5, "rgba(20, 8, 2, 0)"],
          [story ? 0.72 : 0.8, "rgba(20, 8, 2, 0.84)"],
          [1, "rgba(20, 8, 2, 0.95)"],
        ]),
      },
    ],
    images: [{ src: SHARE_LOGO_SRC, x: frame.width - 56 - logo, y: logoTop, width: logo, height: logo }],
    textBlocks: [setText(leadText, MARGIN, heroTop - leadGap - leadText.height), setText(heroText, MARGIN, heroTop), ...stack(under, MARGIN, underTop)],
    contentShapes: [],
    people,
    face: { x: 90, y: people.y + 20, width: frame.width - 180, height: people.height - 40 },
  };
};

// ── 2. Champion Card: a sports card in the game's color ──

const championCard = ({ frame, words, bar, colors }: FilterInput): SelfieLayout => {
  const story = frame.height > 1500;
  const full: Rect = { x: 0, y: 0, width: frame.width, height: frame.height };
  const top = story ? frame.top + 10 : 44;
  const bottom = story ? frame.bottom - 10 : frame.height - 44;
  const card: Rect = { x: 44, y: top, width: frame.width - 88, height: bottom - top };
  const [left, right] = [card.x, card.x + card.width];
  const radius = 46;
  const outline = roundedPath(card, radius);
  const pad = 44;

  // The white strip with the bar, as tall as its lines need; no bar shown = no strip.
  const name: TextStyle = { id: "archivo", weight: 900, color: INK, leading: 1.05, tracking: -0.03 };
  const detail: TextStyle = { id: "archivo", weight: 600, color: INK, leading: 1.3 };
  const barWidth = card.width - pad * 2;
  const barTexts = [
    ...(bar.name ? [fit(bar.name, name, barWidth, [{ lines: 1, from: 56, to: 44 }, { lines: 2, from: 48, to: 36 }])] : []),
    ...fitDetails(bar, detail, barWidth, 34),
  ];
  const stripHeight = barTexts.length > 0 ? Math.max(168, heightOf(barTexts) + 60) : 0;
  const stripTop = bottom - stripHeight;

  // The color plate above it, under a gold edge that rises to the right.
  const [plateLeft, plateRight] = [stripTop - 170, stripTop - 262];
  const edge = 18;
  const title: TextStyle = { id: "archivo", weight: 900, color: WHITE, leading: 0.95, tracking: -0.035 };
  const logo = 184;
  const titleTexts = fitTitle(words.title, title, card.width - pad - 36 - logo - 24, [
    { lines: 2, from: 74, to: 50 },
    { lines: 3, from: 50, to: 36 },
  ], 146);
  const titleTop = stripTop - 20 - 146 / 2 - heightOf(titleTexts) / 2;

  const photoWindow: Rect = { x: left, y: top, width: card.width, height: plateLeft - top + 4 };
  const people: Rect = { x: left + 24, y: top + 24, width: card.width - 48, height: plateRight - edge - 8 - (top + 24) };
  return {
    photo: [
      treat({ ...full, fill: linear(full, 150, [[0, colors.primary], [0.55, INK], [1, colors.secondary]]) }),
      { photo: { x: -108, y: -frame.height * 0.1, width: frame.width * 1.2, height: frame.height * 1.2, blur: true, opacity: 0.35 } },
      treat({ ...card, radius, fill: { kind: "solid", color: colors.primary }, shadowColor: "rgba(0, 0, 0, 0.5)", shadowBlur: 80, shadowOffsetY: 30 }),
      { photo: { ...photoWindow, focusY: 0.28, clip: outline } },
      treat({
        ...card,
        fill: radial(photoWindow, 0.5, 0.45, [[0.4, alpha(colors.primary, 0)], [1, alpha(colors.primary, 1)]]),
        composite: "soft-light",
        opacity: 0.8,
        clip: outline,
      }),
      treat({ ...card, fill: linear(photoWindow, 180, [[0.72, alpha(colors.primary, 0)], [1, alpha(colors.primary, 0.9)]]), composite: "multiply", clip: outline }),
      lift(photoWindow, { clip: outline }),
    ],
    shapes: [
      { ...card, path: `M${left} ${plateLeft}L${right} ${plateRight}V${bottom}H${left}Z`, fill: { kind: "solid", color: colors.primary }, clip: outline },
      {
        ...card,
        path: `M${left} ${plateLeft - edge}L${right} ${plateRight - edge}V${plateRight}L${left} ${plateLeft}Z`,
        fill: { kind: "solid", color: GOLD },
        clip: outline,
      },
      ...(stripHeight > 0
        ? [{ ...card, path: rectPath({ x: left, y: stripTop, width: card.width, height: stripHeight }), fill: { kind: "solid", color: WHITE }, clip: outline } as StoryShapeBlock]
        : []),
      { ...card, path: roundedPath(inset(card, -4), radius + 4), stroke: { color: WHITE, width: 12 } },
    ],
    images: [{ src: SHARE_LOGO_SRC, x: right - 36 - logo, y: stripTop - 18 - logo, width: logo, height: logo }],
    textBlocks: [
      ...stack(titleTexts, left + pad, titleTop),
      ...stack(barTexts, left + pad, stripTop + (stripHeight - heightOf(barTexts)) / 2),
    ],
    contentShapes: [{ x: left, y: plateRight - edge, width: card.width, height: bottom - plateRight + edge }],
    people,
    face: { x: 150, y: people.y + 60, width: frame.width - 300, height: people.height - 60 },
  };
};

// ── 3. Bar Print: a flash photo, printed and stuck on the wall ──

const PRINT_TILT = (-2.2 * Math.PI) / 180;

const barPrint = ({ frame, words, bar, colors }: FilterInput): SelfieLayout => {
  const story = frame.height > 1500;
  const full: Rect = { x: 0, y: 0, width: frame.width, height: frame.height };
  const border = 40;
  const pictureWidth = story ? 860 : 760;
  const width = pictureWidth + border * 2;

  const win: TextStyle = { id: "league-gothic", weight: 400, color: PAPER_INK, leading: 0.94 };
  const name: TextStyle = { id: "archivo", weight: 800, color: PAPER_INK, leading: 1.15, tracking: -0.02 };
  const detail: TextStyle = { id: "archivo", weight: 500, color: PAPER_INK, leading: 1.3, opacity: 0.75 };
  const logo = 112;
  const underWidth = pictureWidth - logo - 12;
  const winText = fit(`${words.lead} ${words.hero}`.toUpperCase(), win, pictureWidth, [
    { lines: 1, from: story ? 130 : 115, to: 76 },
    { lines: 2, from: 96, to: 56 },
    { lines: 3, from: 56, to: 40 },
  ]);
  const under = [
    ...(bar.name ? [fit(bar.name, name, underWidth, [{ lines: 1, from: story ? 46 : 42, to: 38 }, { lines: 2, from: 42, to: 36 }])] : []),
    ...fitDetails(bar, detail, underWidth, 34),
  ];
  const [winGap, underGap, foot] = [story ? 32 : 26, 12, story ? 44 : 34];
  // The logo sits in the bottom corner; with little or nothing beside it, the paper still leaves it room.
  const underHeight = Math.max(heightOf(under), logo - 8);
  const caption = winGap + winText.height + underGap + underHeight + foot;
  const room = (story ? frame.bottom - frame.top : frame.height - 88) - 44;
  const pictureHeight = Math.min(story ? 900 : 800, room - border - caption);
  const height = border + pictureHeight + caption;

  // Everything on the print is placed from its centre, then tilted with it.
  const center = { x: frame.width / 2, y: story ? (frame.top + frame.bottom) / 2 : frame.height / 2 };
  const tilt: StoryTransform = { ...center, rotate: PRINT_TILT };
  const [cos, sin] = [Math.cos(PRINT_TILT), Math.sin(PRINT_TILT)];
  const place = (x: number, y: number) => ({ x: center.x + x * cos - y * sin, y: center.y + x * sin + y * cos });
  const tilted = (block: StoryTextBlock): StoryTextBlock => ({ ...block, ...place(block.x, block.y), rotate: PRINT_TILT });

  const paper: Rect = { x: -width / 2, y: -height / 2, width, height };
  const picture: Rect = { x: -pictureWidth / 2, y: paper.y + border, width: pictureWidth, height: pictureHeight };
  const captionTop = picture.y + picture.height;
  const winTop = captionTop + winGap;
  const logoAt = place(paper.x + width - 36 - logo / 2, paper.y + height - foot + 8 - logo / 2);
  const slack = Math.ceil((width / 2) * Math.abs(sin)) + 6;
  const people: Rect = { x: center.x + picture.x + slack, y: center.y + picture.y + slack, width: pictureWidth - slack * 2, height: pictureHeight - slack * 2 };

  return {
    photo: [
      { photo: { x: -81, y: -frame.height * 0.075, width: frame.width * 1.15, height: frame.height * 1.15, blur: true } },
      treat({ ...full, fill: { kind: "solid", color: alpha(colors.primary, 0.75) }, composite: "multiply" }),
      treat({ ...full, fill: { kind: "solid", color: "rgba(10, 8, 20, 0.35)" } }),
      treat({ ...paper, transform: tilt, fill: { kind: "solid", color: PAPER }, shadowColor: "rgba(0, 0, 0, 0.55)", shadowBlur: 90, shadowOffsetY: 40 }),
      { photo: { ...picture, transform: tilt, focusY: 0.3 } },
      treat({ ...picture, transform: tilt, fill: { kind: "solid", color: "rgba(207, 228, 255, 0.28)" }, composite: "soft-light" }),
      treat({ ...picture, transform: tilt, fill: radial(picture, 0.5, 0.42, [[0, "rgba(255, 255, 255, 0.12)"], [0.58, "rgba(255, 255, 255, 0)"]]), composite: "screen" }),
      treat({
        ...picture,
        transform: tilt,
        fill: linear(picture, 115, [[0, alpha(GOLD, 0.8)], [0.14, alpha(colors.primary, 0.47)], [0.32, alpha(colors.primary, 0)]]),
        composite: "screen",
      }),
      lift(picture, { transform: tilt }),
    ],
    // The paper again, with a hole for the photo, so a laser passes behind the print and over the picture on it.
    shapes: [{ ...paper, transform: tilt, path: `${rectPath(paper)}${rectPath(picture, false)}`, fill: { kind: "solid", color: PAPER } }],
    images: [{ src: SHARE_LOGO_SRC, x: logoAt.x - logo / 2, y: logoAt.y - logo / 2, width: logo, height: logo, rotate: PRINT_TILT }],
    textBlocks: [setText(winText, picture.x, winTop), ...stack(under, picture.x, winTop + winText.height + underGap)].map(tilted),
    contentShapes: [{ x: center.x + paper.x, y: center.y + captionTop - slack, width, height: caption + slack * 2 }],
    people,
    face: { x: 90, y: people.y + 40, width: frame.width - 180, height: people.height - 60 },
  };
};

export const SELFIE_FILTERS: Record<SelfieFilterId, { name: string; layout: (input: FilterInput) => SelfieLayout }> = {
  "house-lights": { name: SHARE_FILTER_NAMES["house-lights"], layout: houseLights },
  "champion-card": { name: SHARE_FILTER_NAMES["champion-card"], layout: championCard },
  "bar-print": { name: SHARE_FILTER_NAMES["bar-print"], layout: barPrint },
};

/** One filter's picture for a win, at a size. */
export const buildSelfieLayout = (payload: StorySharePayload, filter: SelfieFilterId, frame: SelfieFrame): SelfieLayout =>
  SELFIE_FILTERS[filter].layout({
    frame,
    words: shareWinWords(payload),
    bar: barLinesOf(payload),
    colors: storyShareGame(payload.gameType).selfie,
  });
