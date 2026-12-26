import type { StoryFill, StoryShapeBlock, StoryStroke, StoryTextBlock, StoryTransform } from "@/lib/socialShare/contracts";

// Drawing helpers for the bar-post pictures (lib/promo/posts/). Pure: they build StoryShapeBlock / StoryTextBlock data for the
// one share renderer (lib/socialShare/storyCanvas.ts), in the 1080-wide picture's pixels. Artwork is generic: never a team's,
// league's or event's mark (docs/game-themes-plan.md G6).

export type Blocks = { shapes: StoryShapeBlock[]; text: StoryTextBlock[] };

export const emptyBlocks = (): Blocks => ({ shapes: [], text: [] });

export const deg = (degrees: number): number => (degrees * Math.PI) / 180;

export const withAlpha = (hex: string, alpha: number): string => {
  const value = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// ── Fills ──

type Stops = readonly (readonly [number, string])[];

const stopsOf = (stops: Stops) => stops.map(([offset, color]) => ({ offset, color }));

export const solid = (color: string): StoryFill => ({ kind: "solid", color });

export const linear = (x0: number, y0: number, x1: number, y1: number, stops: Stops): StoryFill => ({
  kind: "linear",
  x0,
  y0,
  x1,
  y1,
  stops: stopsOf(stops),
});

export const radial = (cx: number, cy: number, r: number, stops: Stops): StoryFill => ({ kind: "radial", cx, cy, r, stops: stopsOf(stops) });

// ── Paths (SVG path data) ──

const n = (value: number): string => String(Math.round(value * 100) / 100);

export const circlePath = (cx: number, cy: number, r: number): string => ellipsePath(cx, cy, r, r);

export const ellipsePath = (cx: number, cy: number, rx: number, ry: number): string =>
  `M ${n(cx - rx)} ${n(cy)} A ${n(rx)} ${n(ry)} 0 1 0 ${n(cx + rx)} ${n(cy)} A ${n(rx)} ${n(ry)} 0 1 0 ${n(cx - rx)} ${n(cy)} Z`;

export const polygonPath = (points: readonly (readonly [number, number])[]): string =>
  `${points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${n(x)} ${n(y)}`).join(" ")} Z`;

export const roundedRectPath = (x: number, y: number, width: number, height: number, radius: number): string => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  return [
    `M ${n(x + r)} ${n(y)}`,
    `H ${n(x + width - r)}`,
    `A ${n(r)} ${n(r)} 0 0 1 ${n(x + width)} ${n(y + r)}`,
    `V ${n(y + height - r)}`,
    `A ${n(r)} ${n(r)} 0 0 1 ${n(x + width - r)} ${n(y + height)}`,
    `H ${n(x + r)}`,
    `A ${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + height - r)}`,
    `V ${n(y + r)}`,
    `A ${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}`,
    "Z",
  ].join(" ");
};

/** A ticket: a rounded rect with a half-round notch bitten out of each side, centred on `notchY`. */
export const ticketPath = (x: number, y: number, width: number, height: number, radius: number, notchR: number): string => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const cy = y + height / 2;
  return [
    `M ${n(x + r)} ${n(y)}`,
    `H ${n(x + width - r)}`,
    `A ${n(r)} ${n(r)} 0 0 1 ${n(x + width)} ${n(y + r)}`,
    `V ${n(cy - notchR)}`,
    `A ${n(notchR)} ${n(notchR)} 0 0 0 ${n(x + width)} ${n(cy + notchR)}`,
    `V ${n(y + height - r)}`,
    `A ${n(r)} ${n(r)} 0 0 1 ${n(x + width - r)} ${n(y + height)}`,
    `H ${n(x + r)}`,
    `A ${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + height - r)}`,
    `V ${n(cy + notchR)}`,
    `A ${n(notchR)} ${n(notchR)} 0 0 0 ${n(x)} ${n(cy - notchR)}`,
    `V ${n(y + r)}`,
    `A ${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}`,
    "Z",
  ].join(" ");
};

// ── Shapes ──

type ShapeOptions = {
  fill?: StoryFill;
  stroke?: StoryStroke;
  transform?: StoryTransform;
  opacity?: number;
  clip?: string;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetY?: number;
};

/** Any path, filled and/or stroked. */
export const pathShape = (d: string, options: ShapeOptions): StoryShapeBlock => ({ x: 0, y: 0, width: 0, height: 0, path: d, ...options });

/** A rounded rect. */
export const rectShape = (x: number, y: number, width: number, height: number, radius: number, options: ShapeOptions): StoryShapeBlock => ({
  x,
  y,
  width,
  height,
  radius,
  ...options,
});

export const strokeOf = (color: string, width: number, extra: Partial<StoryStroke> = {}): StoryStroke => ({ color, width, ...extra });
