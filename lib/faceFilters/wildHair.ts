import type { FacePoints } from "./faceGeometry";
import type { HeadPose } from "./headShape";

/**
 * Mad Genius's white hair: thousands of loose strands, worked out here so there is nothing to download. Each belongs to
 * a tuft and closes in on it towards the tip. The phone bends, moves and lights them (shaders.ts HAIR_VS). All in head
 * space: origin between the eyes, y down, z towards the camera, outer eye corners 100 apart.
 */
export const HAIR_STRIDE = 14;

/** The skull the wig grows on: a middle and three radii. The painter hides what is behind it. */
export const SKULL_MIDDLE = [0, -32, -36] as const;
export const SKULL_SIZE = [85, 90, 90] as const;

const TAU = Math.PI * 2;
const numbers = (seed: number): (() => number) => {
  let s = seed;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) | 0;
    return (s >>> 0) / 4294967296;
  };
};
const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

type Vec = [number, number, number];
const unit = ([x, y, z]: Vec): Vec => {
  const long = Math.hypot(x, y, z) || 1;
  return [x / long, y / long, z / long];
};
const strand = (tuft: Vec, root: Vec, way: Vec, long: number, wide: number, shade: number, phase: number, curl: number): number[] =>
  [...tuft, root[0] - tuft[0], root[1] - tuft[1], root[2] - tuft[2], ...way, long, wide, shade, phase, curl];

/** Where hair starts: high on the forehead, down past the temples to the ears, then round the back. Shared with shaders.ts (FELT_FS, HAIR_SHADE_FS). */
export const HAIRLINE = [-84, 0.0042, 30, 0] as const;
export const hairline = (x: number, z: number): number => {
  const front = HAIRLINE[0] + x * x * HAIRLINE[1];
  return front + (HAIRLINE[2] - front) * smooth(26, -6, z);
};

const onSkull = (way: Vec, out = 1.01): Vec => [0, 1, 2].map((e) => SKULL_MIDDLE[e] + way[e] * SKULL_SIZE[e] * out) as Vec;

/** The wig, the same for everybody. `count` strands. */
export const wildHair = (count: number): Float32Array<ArrayBuffer> => {
  const r = numbers(77);
  const tufts: { root: Vec; way: Vec; long: number; shade: number; phase: number; curl: number }[] = [];
  // Even steps over a ball, then only the part that has hair.
  const steps = 430;
  for (let i = 0; i < steps; i += 1) {
    const y = 1 - (2 * (i + 0.5)) / steps;
    const turn = i * 2.39996 + r() * 0.5;
    const flat = Math.sqrt(1 - y * y);
    const way: Vec = [flat * Math.sin(turn), y, flat * Math.cos(turn)];
    const root = onSkull(way);
    if (root[1] > hairline(root[0], root[2])) continue;
    const side = Math.abs(way[0]);
    const top = Math.max(0, -way[1]);
    // Next to the face hair is combed back, so a turned head keeps its face clear.
    const front = smooth(0.05, 0.6, way[2]);
    tufts.push({
      root,
      way: unit([way[0] * (1.35 + 0.25 * front) + (r() - 0.5) * 0.8, way[1] * 0.85 - 0.12 - 0.35 * front + (r() - 0.5) * 0.75, way[2] * 0.45 - 0.08 - 0.75 * front + (r() - 0.5) * 0.5]),
      long: (48 + 44 * side ** 2 + 12 * top + 40 * r() ** 2) * (1 - 0.15 * front),
      shade: 0.6 + r() * 0.46,
      phase: r() * TAU,
      curl: 0.55 + r() * 0.95,
    });
  }
  const data = new Float32Array(count * HAIR_STRIDE);
  for (let i = 0; i < count; i += 1) {
    const tuft = tufts[i % tufts.length];
    const loose = r() < 0.1;
    // Strands start all over the skull, so no tuft shows a parting; the front edge is thin and uneven, like a real one.
    let own = tuft.root;
    for (let tries = 0; tries < 6; tries += 1) {
      const near = unit([0, 1, 2].map((e) => (tuft.root[e] - SKULL_MIDDLE[e]) / SKULL_SIZE[e] + (r() - 0.5) * 0.4) as Vec);
      own = onSkull(near);
      if (own[1] < hairline(own[0], own[2]) + 5 * r() ** 3) break;
      own = tuft.root;
    }
    const way = unit([0, 1, 2].map((e) => tuft.way[e] + (r() - 0.5) * (loose ? 0.6 : 0.2)) as Vec);
    data.set(strand(tuft.root, own, way, tuft.long * (loose ? 0.9 + r() * 0.45 : 0.62 + r() * 0.48), loose ? 0.32 : 0.45 + r() * 0.42, clamp(tuft.shade + (r() - 0.5) * 0.34, 0.4, 1.12), tuft.phase + (r() - 0.5) * (loose ? 1.6 : 0.7), tuft.curl * (loose ? 0.8 : 1)), i * HAIR_STRIDE);
  }
  return data;
};

const LIP = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291];
const NOSE = [206, 203, 98, 97, 2, 326, 327, 423, 426];
const BROWS = [
  { side: -1, over: [70, 63, 105, 66, 107], under: [46, 53, 52, 65, 55] },
  { side: 1, over: [300, 293, 334, 296, 336], under: [276, 283, 282, 295, 285] },
];

/** The moustache and eyebrows, on the player's own lip and brows, so they move when the player talks. */
export const FACE_HAIRS = 1500;
export const faceHair = (points: FacePoints, { origin, x, y, z, scale }: HeadPose): Float32Array<ArrayBuffer> => {
  const r = numbers(31);
  const at = (i: number): Vec => {
    const d = [points[i * 3] - origin[0], points[i * 3 + 1] - origin[1], points[i * 3 + 2] - origin[2]];
    const along = (axis: Vec): number => (d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2]) / scale;
    return [along(x), along(y), -along(z)];
  };
  const between = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /** A place on a row of points, 0 to 1. */
  const on = (row: Vec[], t: number): Vec => {
    const far = clamp(t, 0, 0.9999) * (row.length - 1);
    return between(row[Math.floor(far)], row[Math.floor(far) + 1], far % 1);
  };
  const [lip, nose] = [LIP.map(at), NOSE.map(at)];
  const brows = BROWS.map(({ side, over, under }) => ({ side, over: over.map(at), under: under.map(at) }));
  const data = new Float32Array(FACE_HAIRS * HAIR_STRIDE);
  for (let i = 0; i < FACE_HAIRS; i += 1) {
    const [loose, phase] = [r() < 0.1, r() * TAU];
    if (i < 1000) {
      // Moustache: parted under the nose, longest half-way out, turned up at the ends.
      const s = (r() + r() * 0.15) / 1.15;
      const side = i % 2 ? 1 : -1;
      const spot = (v: number, up: number): Vec => between(on(lip, 0.5 + side * v * 0.46), on(nose, 0.5 + side * v * 0.4), up);
      const up = 0.12 + r() * 0.62;
      const root = spot(s, up);
      const tuft = spot(Math.round(s * 9) / 9, 0.4);
      const way = unit([side * (0.55 + 0.75 * s + (r() - 0.5) * 0.3), 0.78 - 0.5 * s + (r() - 0.5) * (loose ? 0.8 : 0.24), 0.5 - 0.2 * s]);
      data.set(strand(tuft, root, way, (17 + 17 * Math.sin(Math.PI * Math.min(1, s * 0.75 + 0.2))) * (0.75 + r() * 0.5), 0.55 + r() * 0.35, 0.68 + r() * 0.36, phase, loose ? 1.4 : 0.6), i * HAIR_STRIDE);
    } else {
      const { side, over, under } = brows[i % 2];
      const t = r();
      const root = between(on(under, t), on(over, t), 0.1 + r() * 0.9);
      const step = Math.round(t * 6) / 6;
      const tuft = between(on(under, step), on(over, step), 0.5);
      // t runs from the temple to the nose: hairs near the nose stand up, the others sweep out.
      const way = unit([side * (0.95 - 0.7 * t) + (r() - 0.5) * 0.4, -0.45 - 0.5 * t + (r() - 0.5) * 0.4, 0.55]);
      data.set(strand(tuft, root, way, (11 + 9 * (1 - t)) * (0.7 + r() * 0.6), 0.5 + r() * 0.3, 0.7 + r() * 0.34, phase, loose ? 1.4 : 0.7), i * HAIR_STRIDE);
    }
  }
  return data;
};
