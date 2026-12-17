// Draws the TV's stage: the spotlights, then the crowd. Each person is drawn from curves once into a sheet of pictures
// and copied from it, which a Fire TV Stick can do a hundred times a frame.

import { GROUP_FLOOR, slotX, TV_STAGE, type TvFigure, type TvPose, type TvTint } from "@/components/venue-screen/crowdSourced/tvCrowd";
import { drawPerson } from "@/lib/crowdFigure";
import { CROWD_SOURCED_TV_COLORS as C } from "@/lib/venueScreenBrand";

const FILLS: Record<TvTint, readonly string[]> = { crowd: C.crowd, lit: C.shade.lit, regulars: C.shade.regulars, walk_ins: C.shade.walk_ins };
const TINTS = Object.keys(FILLS) as TvTint[];
const SHADES = 3;
const POSES: TvPose[] = ["stand", "shrug", "up"];
/** One picture before scaling: room for raised arms, feet at (9, 19). */
const CELL = { w: 18, h: 21, footX: 9, footY: 19 } as const;
/** The sheet's pixels per unit of a person: the largest scale anyone is drawn at. */
const SHEET_K = 4;

export type TvSheet = HTMLCanvasElement;

export const createTvSheet = (): TvSheet | null => {
  const sheet = document.createElement("canvas");
  const [w, h] = [CELL.w * SHEET_K, CELL.h * SHEET_K];
  sheet.width = w * TINTS.length * SHADES;
  sheet.height = h * POSES.length;
  const c = sheet.getContext("2d");
  if (!c) return null;
  TINTS.forEach((tint, i) =>
    FILLS[tint].forEach((fill, shade) =>
      POSES.forEach((pose, row) => {
        c.setTransform(SHEET_K, 0, 0, SHEET_K, (i * SHADES + shade) * w + CELL.footX * SHEET_K, row * h + CELL.footY * SHEET_K);
        drawPerson(c, fill, pose);
      }),
    ),
  );
  return sheet;
};

const drawSpotlights = (c: CanvasRenderingContext2D, levels: readonly number[]): void => {
  const radius = Math.min(110, (TV_STAGE.w / Math.max(levels.length, 1)) * 0.42);
  levels.forEach((level, i) => {
    if (level < 0.01) return;
    const x = slotX(i, levels.length);
    const beam = c.createLinearGradient(0, 0, 0, GROUP_FLOOR);
    beam.addColorStop(0, `rgba(255,241,201,${level * 0.75})`);
    beam.addColorStop(1, `rgba(255,241,201,${level * 0.12})`);
    c.fillStyle = beam;
    c.beginPath();
    c.moveTo(x - 12, 0);
    c.lineTo(x + 12, 0);
    c.lineTo(x + radius, GROUP_FLOOR);
    c.lineTo(x - radius, GROUP_FLOOR);
    c.closePath();
    c.fill();
    const pool = c.createRadialGradient(x, GROUP_FLOOR, 0, x, GROUP_FLOOR, radius);
    pool.addColorStop(0, `rgba(255,241,201,${level * 0.55})`);
    pool.addColorStop(1, "rgba(255,241,201,0)");
    c.fillStyle = pool;
    c.beginPath();
    c.ellipse(x, GROUP_FLOOR, radius, 24, 0, 0, Math.PI * 2);
    c.fill();
  });
};

/** `k`: canvas pixels per design pixel. */
export const drawTvCrowd = (
  c: CanvasRenderingContext2D, sheet: TvSheet, figures: readonly TvFigure[], levels: readonly number[], k: number,
): void => {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, TV_STAGE.w * k, TV_STAGE.h * k);
  c.setTransform(k, 0, 0, k, 0, 0);
  drawSpotlights(c, levels);
  const [w, h] = [CELL.w * SHEET_K, CELL.h * SHEET_K];
  // Farthest first, so people in front cover those behind.
  for (const f of [...figures].sort((a, z) => a.y - z.y)) {
    const col = TINTS.indexOf(f.tint) * SHADES + f.shade;
    c.drawImage(
      sheet, col * w, POSES.indexOf(f.pose) * h, w, h,
      f.x - CELL.footX * f.scale, f.y - CELL.footY * f.scale, CELL.w * f.scale, CELL.h * f.scale,
    );
  }
};
