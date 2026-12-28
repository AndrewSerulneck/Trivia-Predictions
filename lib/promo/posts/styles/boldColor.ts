import { fit, fitTitle, setText, widthOf, type TextStyle } from "@/lib/socialShare/pictureText";
import { pathShape, rectShape, solid } from "@/lib/promo/promoArt";
import { boldColors } from "@/lib/promo/posts/postColors";
import { barDetails, beatPiece, column, FLOOR, NOTHING, onBeat, oneLine, photoBlock, pickLevel, placeLogo, prizePiece, rowsPiece, textPiece, whenText, type Piece } from "@/lib/promo/posts/postLayout";
import type { PostStyle, Rect } from "@/lib/promo/posts/postTypes";
import { POWERED_BY, prizeEntries, typeset } from "@/lib/promo/posts/postWords";

// Bold Color: one flat color (the bar's own, when it picked one), a photo in a window shaped for the game, and a heavy title.

const MARGIN = 56;
/** The window runs a little wider than the words. */
const WINDOW_MARGIN = 40;

export const boldColor: PostStyle = ({ frame, subject, bar, color, logo, photo, theme }) => {
  const colors = boldColors(theme, color);
  const width = frame.width - MARGIN * 2;
  const heavy: TextStyle = { id: "archivo-wide", weight: 900, color: colors.ink, leading: 0.9, tracking: -0.045 };
  const strong: TextStyle = { id: "archivo", weight: 800, color: colors.ink, leading: 1.15 };
  const small: TextStyle = { id: "archivo", weight: 500, color: colors.ink, leading: 1.3 };
  const powered: TextStyle = { ...small, color: colors.quiet, leading: 1 };
  const onPop = (style: TextStyle): TextStyle => ({ ...style, color: colors.onPop });

  // The foot: logo and bar, a line, then Hightop small under it.
  const mark = logo ? placeLogo(logo, { width: 300, height: 124 }, colors.ground) : null;
  const nameX = MARGIN + (mark ? mark.width + 26 : 0);
  const nameWidth = MARGIN + width - nameX;
  const names = textPiece([fit(typeset(bar.name), strong, nameWidth, [oneLine(46, 40), { lines: 2, from: 42, to: 36 }, { lines: 3, from: FLOOR, to: FLOOR }]), ...barDetails(bar, small, nameWidth)], nameX);
  const barHeight = Math.max(names.height, mark?.height ?? 0);
  const poweredText = fit(POWERED_BY.join(" "), powered, width, [oneLine(FLOOR)]);
  const footHeight = barHeight + 22 + 3 + 20 + poweredText.height;
  const footTop = frame.bottom - footHeight;
  const placed = mark?.at(MARGIN, footTop + (barHeight - mark.height) / 2) ?? { shapes: [], images: [] };

  // The date with the prize on a label beside it; a longer prize, or several, get a panel of their own under it.
  const date = whenText(subject, strong, width, 48);
  const prizes = subject.design === "whats_on" ? [] : subject.prizes;
  const labelStyle = onPop({ ...strong, leading: 1 });
  const label = (() => {
    if (prizes.length !== 1 || date[0]?.lines !== 1) return null;
    const { entries: [{ win, how }], note } = prizeEntries(prizes, 1);
    const room = width - widthOf(date[0].text, strong, date[0].px) - 30 - 52;
    if (how || note || widthOf(typeset(win), labelStyle, 38) > room) return null;
    return fit(typeset(win), labelStyle, room, [oneLine(42, 38)]);
  })();
  const dateRow: Piece = label
    ? {
        height: 76,
        draw: (top) => {
          const labelWidth = widthOf(label.text, labelStyle, label.px) + 52;
          const x = MARGIN + width - labelWidth;
          return {
            shapes: onBeat("prize", [rectShape(x, top, labelWidth, 76, 12, { fill: solid(colors.pop) })]),
            text: [
              ...onBeat("when", [setText(date[0], MARGIN, top + 38 - date[0].height / 2)]),
              ...onBeat("prize", [setText(label, x + 26, top + 38 - label.height / 2)]),
            ],
          };
        },
      }
    : beatPiece("when", textPiece(date, MARGIN));
  const panel = (listed: number): Piece => {
    if (label || prizes.length === 0) return NOTHING;
    const [padX, padY] = [30, 24];
    const inside = prizePiece(subject, listed, { x: MARGIN + padX, width: width - padX * 2 }, { win: onPop(strong), how: onPop(small) }, { win: 44, how: 36 });
    return {
      height: inside.height + padY * 2,
      draw: (top) => {
        const { text } = inside.draw(top + padY);
        return { shapes: [rectShape(MARGIN, top, width, inside.height + padY * 2, 14, { fill: solid(colors.pop) })], text };
      },
    };
  };

  const list = subject.design === "whats_on";
  const windowTop = frame.top - (frame.height > 1500 ? 0 : 6);
  const words = pickLevel(
    (level) => {
      const at = (px: number) => Math.round(px * level.title);
      const title = list
        ? [fit(typeset(subject.title.join(" ")), heavy, width, [oneLine(94, 64)])]
        : fitTitle(subject.title.map(typeset).join("\n"), heavy, width, [oneLine(at(172), 70)], Infinity);
      return column([
        { piece: beatPiece("title", textPiece(title, MARGIN)), gap: 0 },
        { piece: dateRow, gap: 26 },
        { piece: beatPiece("prize", panel(level.listed)), gap: 24 },
        { piece: beatPiece("when", rowsPiece(subject, { x: MARGIN, width }, { day: { ...strong, color: colors.day }, name: strong, time: small }, { from: 47, row: 22 })), gap: 34 },
      ]);
    },
    (built) => footTop - 40 - built.height - 26 - windowTop,
    310,
  );

  const wordsTop = footTop - 40 - words.height;
  const drawn = words.draw(wordsTop);
  const window: Rect = { x: WINDOW_MARGIN, y: windowTop, width: frame.width - WINDOW_MARGIN * 2, height: wordsTop - 26 - windowTop };
  const path = theme.window(window);
  const body = theme.windowBody?.(window) ?? window.height;
  const art = (theme.windowEmblem ?? theme.emblem)({
    cx: frame.width / 2,
    cy: window.y + body / 2,
    size: body * 0.66,
    color: colors.art,
    cut: colors.ink,
    face: "archivo-wide",
  });
  return {
    background: solid(colors.ground),
    underlay: photoBlock(photo, window, path),
    shapes: [
      ...(photo ? [] : [pathShape(path, { fill: solid(colors.ink) }), ...art.shapes]),
      ...placed.shapes,
      ...drawn.shapes,
      rectShape(MARGIN, footTop + barHeight + 22, width, 3, 0, { fill: solid(colors.quiet) }),
    ],
    images: placed.images,
    textBlocks: [
      ...(photo ? [] : art.text),
      ...drawn.text,
      ...names.draw(footTop + (barHeight - names.height) / 2).text,
      setText(poweredText, MARGIN, frame.bottom - poweredText.height),
    ],
    picture: { ...window, height: body },
  };
};
