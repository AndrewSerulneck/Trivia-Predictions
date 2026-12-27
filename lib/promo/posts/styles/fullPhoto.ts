import { fit, fitTitle, setText, widthOf, type TextStyle } from "@/lib/socialShare/pictureText";
import { linear, radial, rectShape, solid, withAlpha } from "@/lib/promo/promoArt";
import { fullColors, mix } from "@/lib/promo/posts/postColors";
import { barDetails, beatPiece, column, FLOOR, oneLine, photoBlock, pickLevel, placeLogo, prizePiece, rowsPiece, textPiece, whenText, type Piece } from "@/lib/promo/posts/postLayout";
import { lightestIn, shadeFor } from "@/lib/promo/posts/photoLook";
import type { PostStyle } from "@/lib/promo/posts/postTypes";
import { POWERED_BY, typeset } from "@/lib/promo/posts/postWords";

// Full Photo: the photo is the whole picture, with a tall title low on it. The photo is darkened behind the words
// only as much as they need (photoLook.ts), up to enough for a pure white one.

const MARGIN = 64;
const WHITE = "#ffffff";
/** The photo is darkened at least this much behind the bar's name and the title, so they stand out even on a dim one. */
const LEAST_SHADE = { top: 0.28, title: 0.34 };

export const fullPhoto: PostStyle = ({ frame, subject, bar, color, logo, photo, theme }) => {
  const { accent, scrim } = fullColors(theme, color);
  const width = frame.width - MARGIN * 2;
  const gothic: TextStyle = { id: "league-gothic", weight: 400, color: WHITE, leading: 0.86 };
  const when: TextStyle = { id: "archivo", weight: 700, color: accent, leading: 1.15 };
  const win: TextStyle = { id: "archivo", weight: 600, color: WHITE, leading: 1.25 };
  const small: TextStyle = { id: "archivo", weight: 500, color: "#e4e0de", leading: 1.3 };
  const strong: TextStyle = { ...small, weight: 700, color: WHITE };
  const powered: TextStyle = { ...small, color: "#aaa5a2" };

  // The bar, top left: its logo, or its name in type.
  const mark = logo ? placeLogo(logo, { width: 470, height: 212 }, "#35302d") : null;
  const name = mark ? null : fit(typeset(bar.name).toUpperCase(), { ...gothic, leading: 0.95 }, 560, [{ lines: 2, from: 92, to: 66 }, { lines: 3, from: 72, to: 50 }, { lines: 4, from: 50, to: 50 }]);
  const markBottom = frame.top + (mark?.height ?? name?.height ?? 0);

  // The foot: the bar on the left, Hightop small on the right.
  const poweredTexts = POWERED_BY.map((line) => fit(line, powered, 330, [oneLine(FLOOR)]));
  const footWidth = width - 330 - 30;
  const details = barDetails(bar, small, footWidth);
  // A very long name takes a third line, except on "What's on": there the list leaves the photo no room for one.
  const footNameSteps = (subject.design === "whats_on" ? [2] : [2, 3]).map((lines) => ({ lines, from: FLOOR, to: FLOOR }));
  const foot = [
    ...(mark ? [fit(typeset(bar.name), strong, footWidth, [oneLine(FLOOR), ...footNameSteps])] : []),
    ...details.map((text, index) => (mark || index > 0 ? text : { ...text, style: strong })),
  ];
  const footPiece: Piece = {
    height: Math.max(textPiece(foot, 0).height, textPiece(poweredTexts, 0).height),
    draw: (top) => ({
      shapes: [],
      // With nothing of the bar's to show, the line moves to the left edge instead of floating alone.
      text: [
        ...textPiece(foot, MARGIN).draw(top).text,
        ...(foot.length > 0
          ? poweredTexts.map((text, index) => setText(text, MARGIN + width, top + index * text.height, "right"))
          : textPiece(poweredTexts, MARGIN).draw(top).text),
      ],
    }),
  };
  const rule: Piece = { height: 3, draw: (top) => ({ shapes: [rectShape(MARGIN, top, width, 3, 0, { fill: solid(withAlpha(WHITE, 0.35)) })], text: [] }) };

  const list = subject.design === "whats_on";
  const lines = subject.title.map((line) => typeset(line).toUpperCase());
  const { title, stack } = pickLevel(
    (level) => {
      const at = (px: number) => Math.round(px * level.title);
      // On one line it is a headline; a longer name goes on two, broken where the game's name breaks.
      const whole = lines.join(" ");
      const texts = !list && widthOf(whole, gothic, at(206)) <= width
        ? [fit(whole, gothic, width, [oneLine(at(272), at(206))])]
        : fitTitle(lines.join("\n"), gothic, width, [oneLine(at(list ? 188 : 236), 84)], Infinity);
      const titlePiece = textPiece(texts, MARGIN);
      return {
        title: titlePiece,
        stack: column([
          { piece: beatPiece("title", titlePiece), gap: 0 },
          { piece: beatPiece("when", textPiece(whenText(subject, when, width, 56), MARGIN)), gap: 24 },
          { piece: beatPiece("prize", prizePiece(subject, level.listed, { x: MARGIN, width }, { win, how: small }, { win: 44, how: 36 })), gap: 16 },
          { piece: beatPiece("when", rowsPiece(subject, { x: MARGIN, width }, { day: when, name: { ...strong, leading: 1 }, time: small }, { from: 48, row: 26 })), gap: 40 },
          { piece: beatPiece("details", rule), gap: 36 },
          { piece: beatPiece("details", footPiece), gap: 26 },
        ]),
      };
    },
    (built) => frame.bottom - built.stack.height - markBottom,
    230,
  );

  const stackTop = frame.bottom - stack.height;
  const drawn = stack.draw(stackTop);
  const placed = mark?.at(MARGIN, frame.top) ?? { shapes: [], images: [] };
  const { height } = frame;
  const at = (y: number) => Math.min(1, Math.max(0, y / height));
  const titleBottom = stackTop + title.height;
  const full = { x: 0, y: 0, width: frame.width, height };
  const shadeOver = (y: number, bottom: number, least: number) =>
    photo ? Math.max(least, shadeFor(lightestIn(photo.look, photo.focus, full, { x: 0, y, width: frame.width, height: bottom - y }))) : 0;
  const topShade = shadeOver(0, markBottom, LEAST_SHADE.top);
  const titleShade = shadeOver(stackTop, titleBottom, LEAST_SHADE.title);
  // The sign is a faint tint of the background, in solid color: see-through parts would show where they overlap.
  const behind = mix(theme.full.glow, theme.full.ground, 0.55);
  const art = theme.emblem({ cx: frame.width * 0.68, cy: stackTop * 0.62, size: 860, color: mix(WHITE, behind, 0.12), cut: behind, face: "league-gothic" });
  return {
    background: radial(frame.width * 0.78, height * 0.18, Math.hypot(frame.width, height) * 0.75, [[0, theme.full.glow], [1, theme.full.ground]]),
    underlay: photoBlock(photo, full),
    shapes: [
      ...(photo ? [] : art.shapes),
      ...(photo
        ? [
            rectShape(0, 0, frame.width, height, 0, {
              fill: linear(0, 0, 0, height, [
                [0, withAlpha(scrim, topShade)],
                [at(markBottom), withAlpha(scrim, topShade)],
                [at(markBottom + 230), withAlpha(scrim, 0)],
                [1, withAlpha(scrim, 0)],
              ]),
            }),
            rectShape(0, 0, frame.width, height, 0, {
              fill: linear(0, 0, 0, height, [
                [0, withAlpha(scrim, 0)],
                [at(stackTop - 300), withAlpha(scrim, 0.06)],
                [at(stackTop), withAlpha(scrim, titleShade)],
                [at(titleBottom), withAlpha(scrim, 0.88)],
                [1, withAlpha(scrim, 0.97)],
              ]),
            }),
          ]
        : []),
      ...placed.shapes,
      ...drawn.shapes,
    ],
    images: placed.images,
    textBlocks: [
      ...(photo ? [] : art.text),
      ...(name ? textPiece([name], MARGIN).draw(frame.top).text : []),
      ...drawn.text,
    ],
    picture: { x: 0, y: markBottom, width: frame.width, height: stackTop - markBottom },
  };
};
