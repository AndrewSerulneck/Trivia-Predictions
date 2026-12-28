import type { StoryBeat, StoryImageBlock, StoryShapeBlock, StoryTextBlock } from "@/lib/socialShare/contracts";
import { fit, heightOf, PICTURE_TEXT_FLOOR_PX, setText, splitLines, stack, widthOf, type FitStep, type FittedText, type TextStyle } from "@/lib/socialShare/pictureText";
import { rectShape, solid } from "@/lib/promo/promoArt";
import { logoPlate } from "@/lib/promo/posts/logoLook";
import type { PostBar, PostLogo, PostRow, PostSubject, Rect } from "@/lib/promo/posts/postTypes";
import { moreGames, prizeEntries, typeset, whenLine } from "@/lib/promo/posts/postWords";

// The pieces every post style is built from: a logo that always reads, the bar's details, the prizes and the "What's on" list.

export const FLOOR = PICTURE_TEXT_FLOOR_PX;
export type Align = "left" | "center";

/** Something with a height that is drawn once its top is known. */
export type Piece = { height: number; draw: (top: number) => { shapes: StoryShapeBlock[]; text: StoryTextBlock[] } };

export const NOTHING: Piece = { height: 0, draw: () => ({ shapes: [], text: [] }) };

export const onBeat = <T extends { beat?: StoryBeat }>(beat: StoryBeat, blocks: readonly T[]): T[] => blocks.map((block) => ({ ...block, beat }));

/** The same piece, arriving in the Reel on `beat`. */
export const beatPiece = (beat: StoryBeat, piece: Piece): Piece => ({
  height: piece.height,
  draw: (top) => {
    const { shapes, text } = piece.draw(top);
    return { shapes: onBeat(beat, shapes), text: onBeat(beat, text) };
  },
});

/** Fitted texts, one under the other. `x` is their left edge, or their middle when centred. */
export const textPiece = (texts: readonly FittedText[], x: number, align: Align = "left"): Piece => {
  const lines = texts.flatMap(splitLines);
  return lines.length === 0 ? NOTHING : { height: heightOf(lines), draw: (top) => ({ shapes: [], text: stack(lines, x, top, align) }) };
};

/** Pieces under each other; `gap` comes before each piece that has something in it, except the first. */
export const column = (parts: readonly { piece: Piece; gap: number }[]): Piece => {
  const shown = parts.filter(({ piece }) => piece.height > 0);
  const height = shown.reduce((sum, { piece, gap }, index) => sum + piece.height + (index === 0 ? 0 : gap), 0);
  return {
    height,
    draw: (top) => {
      let y = top;
      const drawn = shown.map(({ piece, gap }, index) => {
        if (index > 0) y += gap;
        const blocks = piece.draw(y);
        y += piece.height;
        return blocks;
      });
      return { shapes: drawn.flatMap(({ shapes }) => shapes), text: drawn.flatMap(({ text }) => text) };
    },
  };
};

export const oneLine = (from: number, to: number = FLOOR): FitStep => ({ lines: 1, from, to: Math.min(from, to) });

/** Tried in turn until the photo or artwork has room: a smaller title first, then fewer prizes listed. "How to win" is never dropped. */
export const LEVELS = [
  { title: 1, listed: 3 },
  { title: 0.86, listed: 3 },
  { title: 0.72, listed: 3 },
  { title: 0.86, listed: 2 },
  { title: 0.72, listed: 2 },
  { title: 0.72, listed: 1 },
  { title: 0.6, listed: 1 },
] as const;
export type Level = (typeof LEVELS)[number];

/** The first level whose picture area is at least `enough` tall, else the last. */
export const pickLevel = <T>(build: (level: Level) => T, roomFor: (built: T) => number, enough: number): T => {
  let built = build(LEVELS[0]);
  for (const level of LEVELS.slice(1)) {
    if (roomFor(built) >= enough) return built;
    built = build(level);
  }
  return built;
};

// ── The bar ──

export type PlacedLogo = { width: number; height: number; at: (x: number, y: number) => { shapes: StoryShapeBlock[]; images: StoryImageBlock[] } };

/** A small file is drawn at most this much larger than it is. */
const MAX_LOGO_ZOOM = 2.5;

/**
 * The logo as large as `box` allows, with its empty margins cut off. A wide wordmark and a round badge get about the same
 * presence. On a `surface` it wouldn't read on, it sits on a plate.
 */
export const placeLogo = (logo: PostLogo, box: { width: number; height: number }, surface: string): PlacedLogo => {
  const { bounds } = logo.look;
  const plate = logoPlate(logo.look, surface);
  const pad = plate ? Math.round(box.height * 0.1) : 0;
  const [inkWidth, inkHeight] = [bounds.width * logo.width, bounds.height * logo.height];
  const [roomX, roomY] = [box.width - pad * 2, box.height - pad * 2];
  const scale = Math.min(roomX / inkWidth, roomY / inkHeight, Math.sqrt((roomY * roomY * 1.4) / (inkWidth * inkHeight)), MAX_LOGO_ZOOM);
  const [width, height] = [Math.round(inkWidth * scale), Math.round(inkHeight * scale)];
  const outer = { width: width + pad * 2, height: height + pad * 2 };
  return {
    ...outer,
    at: (x, y) => ({
      shapes: plate ? [rectShape(x, y, outer.width, outer.height, Math.round(box.height * 0.1), { fill: solid(plate) })] : [],
      images: [{ src: logo.src, x: x + pad, y: y + pad, width, height, crop: bounds }],
    }),
  };
};

/** Address and @name on one line; when they don't fit, one under the other. */
export const barDetails = (bar: PostBar, style: TextStyle, width: number, px: number = FLOOR): FittedText[] => {
  const parts = [bar.address && typeset(bar.address), bar.handle && `@${bar.handle}`].filter((part): part is string => Boolean(part));
  if (parts.length === 0) return [];
  const joined = parts.join("  ·  ");
  if (widthOf(joined, style, FLOOR) <= width) return [fit(joined, style, width, [oneLine(px)])];
  // A long address breaks between the street and the town before it breaks anywhere else.
  return parts
    .flatMap((part) => (widthOf(part, style, FLOOR) <= width ? [part] : part.split(" · ")))
    .map((part) => fit(part, style, width, [oneLine(px), { lines: 2, from: FLOOR, to: FLOOR }]));
};

// ── What the post says ──

/** The one prize, or the list, each with how to win it. */
export const prizePiece = (
  subject: PostSubject,
  listed: number,
  at: { x: number; width: number; align?: Align },
  styles: { win: TextStyle; how: TextStyle },
  px: { win: number; how: number },
): Piece => {
  if (subject.design === "whats_on" || subject.prizes.length === 0) return NOTHING;
  const { entries, more, note } = prizeEntries(subject.prizes, listed);
  const line = (text: string, style: TextStyle, size: number) =>
    fit(typeset(text), style, at.width, [oneLine(size, Math.max(FLOOR, size - 4)), { lines: 2, from: Math.max(FLOOR, size - 4), to: FLOOR }]);
  const size = entries.length > 1 ? Math.round(px.win * 0.92) : px.win;
  return column([
    ...entries.map(({ win, how }) => ({
      piece: textPiece([line(win, styles.win, size), ...(how ? [line(how, styles.how, px.how)] : [])], at.x, at.align),
      gap: 16,
    })),
    // One line for both, to leave the photo its room.
    { piece: more || note ? textPiece([line([more, note].filter(Boolean).join(" · "), styles.how, px.how)], at.x, at.align) : NOTHING, gap: 16 },
  ]);
};

export const whenText = (subject: PostSubject, style: TextStyle, width: number, px: number): FittedText[] =>
  subject.design === "whats_on" ? [] : [fit(typeset(whenLine(subject.when)), style, width, [oneLine(px, 44), { lines: 2, from: 44, to: 38 }])];

/** The "What's on" list: day, game, time, in three straight columns at one size. */
export const rowsPiece = (
  subject: PostSubject,
  at: { x: number; width: number },
  styles: { day: TextStyle; name: TextStyle; time: TextStyle },
  size: { from: number; row: number },
): Piece => {
  if (subject.design !== "whats_on") return NOTHING;
  const rows: readonly PostRow[] = subject.rows.map((row) => ({ day: typeset(row.day), name: typeset(row.name), time: row.time && typeset(row.time) }));
  const more = moreGames(subject.more);
  const widest = (texts: readonly string[], style: TextStyle, px: number) => Math.max(0, ...texts.map((text) => widthOf(text, style, px)));
  const measure = (px: number) => {
    const timePx = Math.max(FLOOR, Math.round(px * 0.86));
    const day = Math.max(130, widest(rows.map((row) => row.day), styles.day, px) + 28);
    const time = widest(rows.flatMap((row) => row.time ?? []), styles.time, timePx);
    return { px, timePx, day, time, name: at.width - day - time - 24 };
  };
  let sizes = measure(size.from);
  while (sizes.px > FLOOR && widest(rows.map((row) => row.name), styles.name, sizes.px) > sizes.name) sizes = measure(sizes.px - 1);
  const cell = (text: string, style: TextStyle, px: number, width: number): FittedText => fit(text, { ...style, leading: 1 }, width, [oneLine(px, px)]);
  // One baseline a row: the smaller time is dropped by half of what it lacks in height.
  const lift = (px: number) => (sizes.px - px) * 0.85;
  const rowHeight = sizes.px + size.row;
  return {
    height: rowHeight * rows.length - size.row + (more ? rowHeight : 0),
    draw: (top) => ({
      shapes: [],
      text: [
        ...rows.flatMap((row, index) => {
          const y = top + rowHeight * index;
          const timeWidth = row.time ? widthOf(row.time, styles.time, sizes.timePx) : 0;
          return [
            setText(cell(row.day, styles.day, sizes.px, sizes.day - 20), at.x, y),
            setText(cell(row.name, styles.name, sizes.px, sizes.name), at.x + sizes.day, y),
            // Times share a left edge, so their figures line up down the list.
            ...(row.time ? [setText(cell(row.time, styles.time, sizes.timePx, timeWidth), at.x + at.width - sizes.time, y + lift(sizes.timePx))] : []),
          ];
        }),
        ...(more ? [setText(cell(more, styles.time, sizes.timePx, at.width - sizes.day), at.x + sizes.day, top + rowHeight * rows.length)] : []),
      ],
    }),
  };
};

/** The photo filling `box`, or nothing. */
export const photoBlock = (photo: { src: string; focus: { x: number; y: number } } | null, box: Rect, clip?: string): StoryImageBlock[] =>
  photo ? [{ ...box, src: photo.src, cover: photo.focus, ...(clip ? { clip } : {}) }] : [];
