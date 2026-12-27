import { fit, type TextStyle } from "@/lib/socialShare/pictureText";
import { pathShape, polygonPath, solid, strokeOf, withAlpha } from "@/lib/promo/promoArt";
import { houseColors } from "@/lib/promo/posts/postColors";
import { barDetails, beatPiece, column, FLOOR, oneLine, photoBlock, pickLevel, placeLogo, prizePiece, rowsPiece, textPiece, whenText } from "@/lib/promo/posts/postLayout";
import type { PostStyle, Rect } from "@/lib/promo/posts/postTypes";
import { POWERED_BY, typeset } from "@/lib/promo/posts/postWords";

// House Card: a printed card with a gold double border, the photo in an arch, everything centred.

const PADDING = 84;

const n = (value: number): string => String(Math.round(value * 100) / 100);

/** A window with a wide rounded top, `width` across. */
const archPath = ({ x, y, width, height }: Rect): string => {
  const shoulder = y + Math.min(width / 2.6, height * 0.8);
  const middle = x + width / 2;
  return `M${n(x)} ${n(y + height)}V${n(shoulder)}Q${n(x)} ${n(y)} ${n(middle)} ${n(y)}Q${n(x + width)} ${n(y)} ${n(x + width)} ${n(shoulder)}V${n(y + height)}Z`;
};

/** Sunrays behind the drawn sign. */
const raysPath = (cx: number, cy: number): string =>
  Array.from({ length: 36 }, (_, index) => {
    const at = (degrees: number, r: number): [number, number] => [cx + Math.sin((degrees * Math.PI) / 180) * r, cy - Math.cos((degrees * Math.PI) / 180) * r];
    return polygonPath([[cx, cy], at(index * 10 - 0.9, 900), at(index * 10 + 0.9, 900)]);
  }).join(" ");

export const houseCard: PostStyle = ({ frame, subject, bar, color, logo, photo, theme }) => {
  const colors = houseColors(theme, color);
  const story = frame.height > 1500;
  const middle = frame.width / 2;
  const width = frame.width - PADDING * 2;
  const display: TextStyle = { id: "abril-fatface", weight: 400, color: colors.ink, leading: 1, tracking: -0.01 };
  const serif: TextStyle = { id: "fraunces", weight: 600, color: colors.ink, leading: 1.2 };
  const small: TextStyle = { ...serif, weight: 500, leading: 1.35 };
  const powered: TextStyle = { ...small, color: colors.quiet, leading: 1.2 };

  // The border. A Story's sits inside what Instagram leaves free.
  const card: Rect = story
    ? { x: 36, y: frame.top - 30, width: frame.width - 72, height: frame.bottom - frame.top + 50 }
    : { x: 36, y: 36, width: frame.width - 72, height: frame.height - 72 };
  const [top, bottom] = [card.y + 46, card.y + card.height - 42];
  const border = (by: number) => ({ x: card.x + by, y: card.y + by, width: card.width - by * 2, height: card.height - by * 2 });

  // Top: the logo, or the bar's name in its place.
  const mark = logo ? placeLogo(logo, { width: 520, height: story ? 204 : 180 }, colors.ground) : null;
  const name = mark ? null : fit(typeset(bar.name), { ...display, leading: 1.05 }, width - 40, [oneLine(68, 52), { lines: 2, from: 58, to: 44 }, { lines: 3, from: FLOOR, to: FLOOR }]);
  const headHeight = mark?.height ?? name?.height ?? 0;
  const placed = mark?.at(middle - mark.width / 2, top) ?? { shapes: [], images: [] };

  // Bottom: the bar's details, then Hightop small.
  const foot = beatPiece("details", textPiece(
    [
      ...(mark ? [fit(typeset(bar.name), serif, width, [oneLine(38, FLOOR), { lines: 2, from: FLOOR, to: FLOOR }, { lines: 3, from: FLOOR, to: FLOOR }])] : []),
      ...barDetails(bar, small, width),
      fit(POWERED_BY.join(" "), powered, width, [oneLine(FLOOR)]),
    ],
    middle,
    "center",
  ));
  const footTop = bottom - foot.height;

  const list = subject.design === "whats_on";
  const words = pickLevel(
    (level) => {
      const at = (px: number) => Math.round(px * level.title);
      const title = typeset(subject.title.join(" "));
      return column([
        { piece: beatPiece("title", textPiece([fit(title, display, width, list ? [oneLine(104, 70)] : [oneLine(at(172), at(112)), { lines: 2, from: at(124), to: 64 }])], middle, "center")), gap: 0 },
        { piece: beatPiece("when", textPiece(whenText(subject, serif, width, 52), middle, "center")), gap: 18 },
        {
          piece: beatPiece("prize", prizePiece(subject, level.listed, { x: middle, width, align: "center" }, { win: { ...serif, color: colors.gold }, how: small }, { win: 46, how: 36 })),
          gap: 10,
        },
        {
          piece: beatPiece("when", rowsPiece(subject, { x: PADDING + 24, width: width - 48 }, { day: { ...serif, color: colors.gold }, name: serif, time: small }, { from: 47, row: story ? 28 : 20 })),
          gap: 28,
        },
      ]);
    },
    (built) => footTop - 36 - built.height - 30 - (top + headHeight + 26),
    260,
  );
  const wordsTop = footTop - 36 - words.height;
  const drawn = words.draw(wordsTop);

  const room = wordsTop - 30 - (top + headHeight + 26);
  const archHeight = Math.min(room, story ? 640 : 600);
  const archWidth = Math.min(840, Math.max(460, archHeight * 2));
  const arch: Rect = { x: middle - archWidth / 2, y: top + headHeight + 26 + (room - archHeight) / 2, width: archWidth, height: archHeight };
  const path = archPath(arch);
  const [cx, cy] = [middle, arch.y + arch.height * 0.56];
  const art = theme.emblem({ cx, cy, size: archHeight * 0.44, color: colors.ink, cut: colors.ground, face: "abril-fatface" });
  return {
    background: solid(colors.ground),
    underlay: photoBlock(photo, arch, path),
    shapes: [
      // A light wash of the card's color settles any photo into the print.
      ...(photo
        ? [pathShape(path, { fill: solid(withAlpha(colors.ground, 0.14)) })]
        : [pathShape(raysPath(cx, cy), { fill: solid(withAlpha(colors.gold, 0.22)), clip: path }), ...art.shapes]),
      pathShape(path, { stroke: strokeOf(colors.gold, 5) }),
      { ...border(0), stroke: strokeOf(colors.gold, 4) },
      { ...border(13), stroke: strokeOf(withAlpha(colors.gold, 0.7), 2) },
      ...placed.shapes,
      ...drawn.shapes,
    ],
    images: placed.images,
    textBlocks: [
      ...(photo ? [] : art.text),
      ...(name ? textPiece([name], middle, "center").draw(top).text : []),
      ...drawn.text,
      ...foot.draw(footTop).text,
    ],
    picture: arch,
  };
};
