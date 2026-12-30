// The sums behind face tracking: which part of the picture to search, where the points really are, and keeping them steady.
// Nothing here is stored or sent (docs/funny-selfie-filters-plan.md G12).

/** Points the tracker gives for one face. */
export const FACE_POINTS = 478;

/** x, y, z for each point, in pixels of the picture. z shrinks towards the camera and uses the same scale as x. */
export type FacePoints = Float32Array;

export interface Square {
  x: number;
  y: number;
  size: number;
}

/** Where to search next when nobody was found: the middle first (it finds groups best), then higher, then lower. */
const SEARCH_AT = [0.5, 0.16, 0.84] as const;
/** Tries at one place before moving on. */
const TRIES = 3;

/** The square of a picture to search. Given a whole tall picture the tracker misses people; given a square it finds them. */
export const searchSquare = (width: number, height: number, misses = 0): Square => {
  const size = Math.min(width, height);
  const along = SEARCH_AT[Math.floor(misses / TRIES) % SEARCH_AT.length];
  return { x: (width - size) * along, y: (height - size) * along, size };
};

/** The tracker's 0–1 points, back in pixels of the whole picture. */
export const facesInPicture = (points: Float32Array, square: Square): FacePoints[] =>
  Array.from({ length: Math.floor(points.length / (FACE_POINTS * 3)) }, (_, f) => {
    const face = new Float32Array(FACE_POINTS * 3);
    const start = f * FACE_POINTS * 3;
    for (let i = 0; i < face.length; i += 3) {
      face[i] = points[start + i] * square.size + square.x;
      face[i + 1] = points[start + i + 1] * square.size + square.y;
      face[i + 2] = points[start + i + 2] * square.size;
    }
    return face;
  });

export interface FaceBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const faceBox = (face: FacePoints): FaceBox => {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (let i = 0; i < face.length; i += 3) {
    box.left = Math.min(box.left, face[i]);
    box.right = Math.max(box.right, face[i]);
    box.top = Math.min(box.top, face[i + 1]);
    box.bottom = Math.max(box.bottom, face[i + 1]);
  }
  return box;
};

const centre = ({ left, top, right, bottom }: FaceBox): [number, number] => [(left + right) / 2, (top + bottom) / 2];
const area = ({ left, top, right, bottom }: FaceBox): number => (right - left) * (bottom - top);

/** The tracker sometimes finds one person twice: a face whose middle is inside a bigger one's box is dropped. */
export const withoutRepeats = (faces: FacePoints[]): FacePoints[] => {
  const kept: { face: FacePoints; box: FaceBox }[] = [];
  for (const found of faces.map((face) => ({ face, box: faceBox(face) })).sort((a, b) => area(b.box) - area(a.box))) {
    const [x, y] = centre(found.box);
    if (!kept.some(({ box }) => x > box.left && x < box.right && y > box.top && y < box.bottom)) kept.push(found);
  }
  return kept.map(({ face }) => face);
};

/** Distance between the outer corners of the eyes, in pixels: how big the face is. */
export const eyeSpan = (face: FacePoints): number =>
  Math.hypot(face[263 * 3] - face[33 * 3], face[263 * 3 + 1] - face[33 * 3 + 1], face[263 * 3 + 2] - face[33 * 3 + 2]);

export interface TrackedFace {
  /** Stays the same for one person while they are in view. */
  id: number;
  points: FacePoints;
}

interface Followed extends TrackedFace {
  speed: Float32Array;
  time: number;
  misses: number;
}

/** A face that vanishes for a moment (a blink of the tracker) is kept this many searches. */
const KEEP_MISSES = 4;
/** A still face is held steady; a moving one is followed at once ("one euro" filter: cut-off = still + moving × speed). */
const STILL_HZ = 2.2;
const MOVING = 0.09;
const SPEED_HZ = 3;

const share = (hz: number, seconds: number): number => {
  const r = 2 * Math.PI * hz * seconds;
  return r / (r + 1);
};

export interface FaceFollower {
  /** New points in; steady ones out. `time` in ms. */
  update: (faces: FacePoints[], time: number) => TrackedFace[];
  /** Where the faces should be by `time`, for drawing between two searches. */
  at: (time: number) => TrackedFace[];
  reset: () => void;
}

/** Longest look ahead, ms. Further than this a guess looks worse than being late. */
const MAX_AHEAD_MS = 70;

export const createFaceFollower = (): FaceFollower => {
  let followed: Followed[] = [];
  let nextId = 1;
  const update = (faces: FacePoints[], time: number): TrackedFace[] => {
    const free = new Set(followed);
    const next: Followed[] = [];
    for (const points of faces) {
      const [x, y] = centre(faceBox(points));
      const span = eyeSpan(points);
      let match: Followed | null = null;
      let nearest = span * 1.6;
      for (const old of free) {
        const [ox, oy] = centre(faceBox(old.points));
        const distance = Math.hypot(ox - x, oy - y);
        if (distance < nearest) {
          nearest = distance;
          match = old;
        }
      }
      if (!match) {
        next.push({ id: nextId++, points: points.slice(), speed: new Float32Array(points.length), time, misses: 0 });
        continue;
      }
      free.delete(match);
      const seconds = Math.min(0.2, Math.max(0.001, (time - match.time) / 1000));
      const bySpeed = share(SPEED_HZ, seconds);
      for (let i = 0; i < points.length; i += 1) {
        const speed = (points[i] - match.points[i]) / seconds;
        match.speed[i] += (speed - match.speed[i]) * bySpeed;
      }
      // Speed in eye spans, one value a point for x and y together, so a near and a far face feel the same.
      for (let i = 0; i < points.length; i += 3) {
        const pace = (Math.hypot(match.speed[i], match.speed[i + 1]) / span) * 100;
        const move = share(STILL_HZ + MOVING * pace, seconds);
        match.points[i] += (points[i] - match.points[i]) * move;
        match.points[i + 1] += (points[i + 1] - match.points[i + 1]) * move;
        match.points[i + 2] += (points[i + 2] - match.points[i + 2]) * share(STILL_HZ, seconds);
      }
      match.time = time;
      match.misses = 0;
      next.push(match);
    }
    for (const old of free) {
      old.misses += 1;
      old.speed.fill(0);
      if (old.misses <= KEEP_MISSES) next.push(old);
    }
    followed = next;
    return followed;
  };
  const at = (time: number): TrackedFace[] =>
    followed.map(({ id, points, speed, time: seen }) => {
      const ahead = Math.min(MAX_AHEAD_MS, Math.max(0, time - seen)) / 1000;
      return { id, points: ahead ? points.map((v, i) => (i % 3 === 2 ? v : v + speed[i] * ahead)) : points };
    });
  return {
    update,
    at,
    reset: () => {
      followed = [];
    },
  };
};
