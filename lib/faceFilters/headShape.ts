import type { FacePoints } from "./faceGeometry";

/**
 * Turns tracked points into "head space": the origin between the eyes, x along the eyes, y down the face, z towards the
 * camera, outer eye corners 100 apart. A face looking anywhere comes out looking straight ahead, which is how one
 * ready-made head fits everybody. The sums are the example drawings' (evil.js `face`, props.js `load`).
 */
export type Vec3 = [number, number, number];

export interface HeadPose {
  /** Between the eyes, in picture pixels. */
  origin: Vec3;
  x: Vec3;
  y: Vec3;
  z: Vec3;
  /** Picture pixels per head unit. */
  scale: number;
  /** The nose's side of the face shifts the middle: subtracted from every x. */
  middle: number;
  /** Tilt of the eyes in the picture, radians. */
  roll: number;
  /** Turned towards the picture's left (below 0) or right, from how wide each eye looks. 0 = near enough straight. */
  side: -1 | 0 | 1;
}

export interface MeshShape {
  /** Three point numbers a triangle. */
  triangles: Uint16Array;
  /** 0 on the edge of the face, 0.6 next to it, 1 inside. */
  inside: Float32Array;
}

/** Points in the mesh; the last ten of the tracker's 478 are the irises. */
export const MESH_POINTS = 468;
export const LEFT_IRIS = 468;
export const RIGHT_IRIS = 473;
const [EYE_A, EYE_B, CHIN, TOP] = [33, 263, 152, 10];

/** A pull on the face: point it starts from, how far it moves, how wide it spreads. */
export type Pull = readonly [point: number, move: readonly [number, number], spread: number];

/** Nerd: eyes and eyebrows up, a bigger smile. */
export const RISE: readonly Pull[] = [[159, [0, -3.6], 7], [386, [0, -3.6], 7], [145, [0, 2.6], 6], [374, [0, 2.6], 6], [105, [0, -9], 15], [334, [0, -9], 15], [66, [0, -7], 13], [296, [0, -7], 13], [70, [0, -6], 14], [300, [0, -6], 14], [61, [-4, -3], 13], [291, [4, -3], 13]];
/** Empty Head: inner eyebrows up a touch, a little lost. */
export const VACANT: readonly Pull[] = [[107, [0, -4], 12], [336, [0, -4], 12]];
/** Nerd's mouth and teeth: this much bigger in the middle, fading out before the ears and the nose. */
export const BIG_MOUTH = 1.65;

const at = (points: FacePoints, i: number): Vec3 => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const meshShape = (triangles: readonly number[], edge: readonly number[]): MeshShape => {
  const inside = new Float32Array(MESH_POINTS).fill(1);
  const rim = new Set(edge);
  for (let t = 0; t < triangles.length; t += 3) {
    const corners = triangles.slice(t, t + 3);
    if (corners.some((i) => rim.has(i))) for (const i of corners) inside[i] = 0.6;
  }
  for (const i of edge) inside[i] = 0;
  return { triangles: new Uint16Array(triangles), inside };
};

export const headPose = (points: FacePoints): HeadPose => {
  const [a, b] = [at(points, EYE_A), at(points, EYE_B)];
  const across = minus(b, a);
  const x = unit(across);
  const down = minus(at(points, CHIN), at(points, TOP));
  const y = unit(minus(down, [x[0] * dot(x, down), x[1] * dot(x, down), x[2] * dot(x, down)]));
  const origin: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const scale = Math.max(0.01, Math.hypot(...across) / 100);
  const flat = (i: number, j: number): number => Math.hypot(points[i * 3] - points[j * 3], points[i * 3 + 1] - points[j * 3 + 1]);
  const eyes = flat(33, 133) / Math.max(0.01, flat(362, 263));
  const cheeks = (dot(minus(at(points, 234), origin), x) + dot(minus(at(points, 454), origin), x)) / scale / 2;
  return { origin, x, y, z: cross(x, y), scale, middle: cheeks * 0.6, roll: Math.atan2(b[1] - a[1], b[0] - a[0]), side: eyes < 0.7 ? -1 : eyes > 1 / 0.7 ? 1 : 0 };
};

/** Numbers for each corner drawn: x, y, z in head space, then u, v in the picture (0–1), then how side-on, then how far inside. */
export const FRONT_STRIDE = 7;

export interface FrontFace {
  pose: HeadPose;
  /** Ready to draw: FRONT_STRIDE numbers for each mesh point. */
  corners: Float32Array;
  /** Any of the 478 points, straightened. */
  point: (i: number) => [number, number];
  /** Lowest point of the chin. */
  chin: number;
  /** Gap between the lips, head units. */
  mouthOpen: number;
}

/** The face looking straight ahead, otherwise its own shape: only `pulls` and a `mouth` over 1 change it. */
export const frontFace = (points: FacePoints, width: number, height: number, shape: MeshShape, pulls: readonly Pull[], mouth = 1): FrontFace => {
  const pose = headPose(points);
  const count = points.length / 3;
  const straight = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const d = minus(at(points, i), pose.origin);
    straight[i * 3] = dot(d, pose.x) / pose.scale - pose.middle;
    straight[i * 3 + 1] = dot(d, pose.y) / pose.scale;
    straight[i * 3 + 2] = -dot(d, pose.z) / pose.scale;
  }
  const lips = [0, 1].map((e) => (straight[61 * 3 + e] + straight[291 * 3 + e] + straight[13 * 3 + e] + straight[14 * 3 + e]) / 4);
  const bumps = pulls.map(([i, [dx, dy], spread]) => ({ x: straight[i * 3], y: straight[i * 3 + 1], dx, dy, fall: 1 / (2 * spread * spread), reach: (spread * 3.5) ** 2 }));
  const front = straight.slice();
  for (let i = 0; i < count; i += 1) {
    const [x0, y0] = [straight[i * 3], straight[i * 3 + 1]];
    let [x, y] = [x0, y0];
    for (const bump of bumps) {
      const far = (x0 - bump.x) ** 2 + (y0 - bump.y) ** 2;
      if (far > bump.reach) continue;
      const pull = Math.exp(-far * bump.fall);
      x += bump.dx * pull;
      y += bump.dy * pull;
    }
    if (mouth > 1) {
      const [dx, dy] = [x0 - lips[0], y0 - lips[1]];
      const grow = (mouth - 1) * Math.exp(-(dx * dx) / (2 * 38 * 38) - (dy * dy) / (2 * 30 * 30));
      x += dx * grow;
      y += dy * grow;
    }
    front[i * 3] = x;
    front[i * 3 + 1] = y;
  }
  // How far each part is turned away from the camera: its far side has little picture, and borrows the near side's.
  const facing = new Float32Array(MESH_POINTS * 3);
  const { triangles } = shape;
  for (let t = 0; t < triangles.length; t += 3) {
    const [i, j, k] = [triangles[t], triangles[t + 1], triangles[t + 2]];
    const n = cross(minus(at(points, j), at(points, i)), minus(at(points, k), at(points, i)));
    const ahead = (front[j * 3] - front[i * 3]) * (front[k * 3 + 1] - front[i * 3 + 1]) - (front[j * 3 + 1] - front[i * 3 + 1]) * (front[k * 3] - front[i * 3]);
    const sign = ahead < 0 ? -1 : 1;
    for (const v of [i, j, k]) for (let e = 0; e < 3; e += 1) facing[v * 3 + e] += n[e] * sign;
  }
  const corners = new Float32Array(MESH_POINTS * FRONT_STRIDE);
  for (let i = 0; i < MESH_POINTS; i += 1) {
    const o = i * FRONT_STRIDE;
    const length = Math.hypot(facing[i * 3], facing[i * 3 + 1], facing[i * 3 + 2]) || 1;
    corners[o] = front[i * 3];
    corners[o + 1] = front[i * 3 + 1];
    corners[o + 2] = front[i * 3 + 2];
    corners[o + 3] = points[i * 3] / width;
    corners[o + 4] = points[i * 3 + 1] / height;
    // What is outside the photo has no picture at all, like the far side of a turned face.
    const outside = Math.min(corners[o + 3], corners[o + 4], 1 - corners[o + 3], 1 - corners[o + 4]) < 0.01;
    corners[o + 5] = outside ? 1 : 1 - smooth(0.12, 0.5, facing[i * 3 + 2] / length);
    corners[o + 6] = shape.inside[i];
  }
  return {
    pose,
    corners,
    point: (i) => [front[i * 3], front[i * 3 + 1]],
    chin: front[CHIN * 3 + 1],
    mouthOpen: Math.hypot(front[14 * 3] - front[13 * 3], front[14 * 3 + 1] - front[13 * 3 + 1]),
  };
};

/** How far the eyebrows are up, 0 to 1. At rest they sit 22 to 28 units above the eyes on the example faces. */
export const eyebrowsUp = (points: FacePoints): number => {
  const { origin, y, scale } = headPose(points);
  const high = [105, 334, 66, 296].reduce((sum, i) => sum - dot(minus(at(points, i), origin), y) / scale / 4, 0);
  return smooth(29.5, 36, high);
};
/** How far the mouth is open, 0 to 1: nothing for a smile, all the way for a shout. */
export const mouthWide = (face: FrontFace): number => smooth(12, 38, face.mouthOpen);
