import { readFileSync, statSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FACE_POINTS, createFaceFollower, faceBox, facesInPicture, searchSquare, wholeFaces, withoutRepeats, type FacePoints } from "@/lib/faceFilters/faceGeometry";
import { FACE_FILES } from "@/lib/faceFilters/faceTracker";
import { FUNNY_FILTER_NAMES, MAX_FUNNY_FACES, SEATS } from "@/lib/faceFilters/filters";
import { BIG_MOUTH, FRONT_STRIDE, MESH_POINTS, RISE, VACANT, eyebrowsUp, frontFace, headPose, meshShape, mouthWide } from "@/lib/faceFilters/headShape";
import { FACE_HAIRS, HAIR_STRIDE, faceHair, hairline, wildHair } from "@/lib/faceFilters/wildHair";
import nextConfig from "../next.config";

const root = process.cwd();
const read = (path: string): string => readFileSync(join(root, path), "utf8");
const examples = JSON.parse(read("tests/fixtures/face-examples.json")) as { solo: number[][][]; group: number[][][] };
const mesh = JSON.parse(read("public/face/v1/art/mesh.json")) as { tri: number[]; oval: number[] };
const toPoints = (face: number[][]): FacePoints => new Float32Array(face.flat());
const solo = toPoints(examples.solo[0]);
const group = examples.group.map(toPoints);
const shape = meshShape(mesh.tri, mesh.oval);
const moved = (face: FacePoints, dx: number, dy = 0, size = 1): FacePoints => face.map((v, i) => (i % 3 === 0 ? v * size + dx : i % 3 === 1 ? v * size + dy : v * size));

describe("where the tracker looks", () => {
  it("searches the middle square, then higher, then lower, and comes back", () => {
    expect(searchSquare(1080, 1920)).toEqual({ x: 0, y: 420, size: 1080 });
    expect(searchSquare(1080, 1920, 2).y).toBe(420);
    expect(searchSquare(1080, 1920, 3).y).toBeCloseTo(134.4);
    expect(searchSquare(1080, 1920, 6).y).toBeCloseTo(705.6);
    expect(searchSquare(1080, 1920, 9).y).toBe(420);
    expect(searchSquare(1600, 900)).toEqual({ x: 350, y: 0, size: 900 });
  });

  it("puts points back where they are in the whole picture", () => {
    const found = new Float32Array(FACE_POINTS * 3 * 2);
    found.set([0.5, 0.25, -0.1], 0);
    found.set([1, 1, 0.2], FACE_POINTS * 3);
    const [a, b] = facesInPicture(found, { x: 0, y: 420, size: 1080 });
    expect([a[0], a[1]]).toEqual([540, 690]);
    expect(a[2]).toBeCloseTo(-108);
    expect([b[0], b[1]]).toEqual([1080, 1500]);
    expect(facesInPicture(new Float32Array(0), { x: 0, y: 0, size: 10 })).toEqual([]);
  });

  it("draws a body only for somebody whose whole face is in the picture, unless there is nobody else", () => {
    const { left, right } = faceBox(solo);
    const half = moved(solo, -(left + right) / 2);
    expect(wholeFaces([solo, half], 1080, 1920)).toEqual([solo]);
    expect(wholeFaces([half], 1080, 1920)).toEqual([half]);
    expect(wholeFaces([moved(solo, -left - 5)], 1080, 1920)).toHaveLength(1);
    // The missing side is borrowed from the other one, never smeared.
    const { corners } = frontFace(half, 1080, 1920, shape, []);
    for (let i = 0; i < MESH_POINTS; i += 1) if (corners[i * FRONT_STRIDE + 3] < 0) expect(corners[i * FRONT_STRIDE + 5]).toBe(1);
  });

  it("drops one person found twice and keeps four neighbours", () => {
    expect(withoutRepeats(group)).toHaveLength(4);
    const again = moved(group[0], 20, 10);
    expect(withoutRepeats([...group, again])).toHaveLength(4);
    // The bigger of the two stays.
    const { left, right, top, bottom } = faceBox(solo);
    const small = moved(solo, ((left + right) / 2) * 0.5, ((top + bottom) / 2) * 0.5, 0.5);
    expect(withoutRepeats([small, solo])).toEqual([solo]);
  });
});

describe("keeping faces steady", () => {
  it("calms a jittering face and keeps up with a moving one", () => {
    const calm = createFaceFollower();
    let widest = 0;
    for (let i = 0; i < 40; i += 1) {
      const [face] = calm.update([moved(solo, i % 2 ? 1.5 : -1.5)], i * 33);
      if (i > 10) widest = Math.max(widest, Math.abs(face.points[0] - solo[0]));
    }
    expect(widest).toBeLessThan(1);
    const fast = createFaceFollower();
    let behind = 0;
    for (let i = 0; i < 20; i += 1) behind = i * 25 + solo[0] - fast.update([moved(solo, i * 25)], i * 33)[0].points[0];
    // Under a third of one step behind, at about a head's width a third of a second.
    expect(Math.abs(behind)).toBeLessThan(8);
  });

  it("keeps each person's id when the order changes, and lets go of someone who left", () => {
    const follow = createFaceFollower();
    const before = new Map(follow.update(group, 0).map(({ id, points }) => [Math.round(points[0]), id]));
    for (const { id, points } of follow.update([...group].reverse(), 33)) expect(before.get(Math.round(points[0]))).toBe(id);
    expect(follow.update([group[0]], 66)).toHaveLength(4);
    for (let i = 0; i < 5; i += 1) follow.update([group[0]], 99 + i * 33);
    expect(follow.at(300)).toHaveLength(1);
  });

  it("looks ahead a little, never far", () => {
    const follow = createFaceFollower();
    for (let i = 0; i < 20; i += 1) follow.update([moved(solo, i * 10)], i * 33);
    const now = follow.at(19 * 33)[0].points[0];
    const soon = follow.at(19 * 33 + 33)[0].points[0];
    const late = follow.at(19 * 33 + 5000)[0].points[0];
    expect(soon - now).toBeGreaterThan(7);
    expect(late - now).toBeLessThan(30);
  });
});

describe("the straightened head", () => {
  it("puts the eyes level, 100 apart, with the chin below, for every example face", () => {
    for (const points of [solo, ...group]) {
      const face = frontFace(points, 1080, 1920, shape, []);
      const [a, b] = [face.point(33), face.point(263)];
      expect(b[0] - a[0]).toBeCloseTo(100, 1);
      expect(a[1]).toBeCloseTo(0, 1);
      expect(b[1]).toBeCloseTo(0, 1);
      expect(face.chin).toBeGreaterThan(110);
      expect(face.chin).toBeLessThan(170);
      expect(face.corners).toHaveLength(MESH_POINTS * FRONT_STRIDE);
      expect(face.corners.every(Number.isFinite)).toBe(true);
    }
  });

  it("is the same head however the player tilts or how near they are", () => {
    const [c, s] = [Math.cos(0.4), Math.sin(0.4)];
    const turned = solo.map((_, i) => {
      const [x, y, z] = [solo[i - (i % 3)], solo[i - (i % 3) + 1], solo[i - (i % 3) + 2]];
      return [x * c - y * s, x * s + y * c, z][i % 3] * 0.6;
    });
    const [plain, tilted] = [frontFace(solo, 1080, 1920, shape, RISE, BIG_MOUTH), frontFace(turned, 1080, 1920, shape, RISE, BIG_MOUTH)];
    for (const i of [1, 10, 61, 152, 291]) for (const e of [0, 1]) expect(tilted.point(i)[e]).toBeCloseTo(plain.point(i)[e], 1);
    expect(headPose(turned).roll - headPose(solo).roll).toBeCloseTo(0.4, 2);
  });

  it("keeps the player's own face in Brainiac and Empty Head (G25)", () => {
    expect(read("lib/faceFilters/facePainter.ts")).toMatch(/const brainiac = [\s\S]*?straightened\(points, \[\]\)[\s\S]*?const nerd = /);
    for (const points of [solo, ...group]) {
      const [own, empty] = [frontFace(points, 1080, 1920, shape, []), frontFace(points, 1080, 1920, shape, VACANT)];
      for (let i = 0; i < MESH_POINTS; i += 1) expect(Math.hypot(empty.point(i)[0] - own.point(i)[0], empty.point(i)[1] - own.point(i)[1])).toBeLessThan(6);
    }
  });

  it("gives the Nerd a much bigger mouth, still inside the face (G26)", () => {
    for (const points of [solo, ...group]) {
      const [own, big] = [frontFace(points, 1080, 1920, shape, []), frontFace(points, 1080, 1920, shape, RISE, BIG_MOUTH)];
      const wide = (face: typeof own): number => face.point(291)[0] - face.point(61)[0];
      expect(wide(big) / wide(own)).toBeGreaterThan(1.3);
      expect(big.mouthOpen / own.mouthOpen).toBeGreaterThan(1.4);
      expect(big.chin).toBeGreaterThan(big.point(17)[1] + 10);
      expect(big.point(291)[0]).toBeLessThan(big.point(288)[0]);
      expect(big.point(61)[0]).toBeGreaterThan(big.point(58)[0]);
    }
  });

  it("fades the face out at its edge only", () => {
    expect(mesh.oval.every((i) => shape.inside[i] === 0)).toBe(true);
    expect(shape.inside[1]).toBe(1);
  });
});

describe("what a face sets off (S1)", () => {
  const raised = (face: FacePoints, by: number): FacePoints => {
    const { y, scale } = headPose(face);
    const up = face.slice();
    for (const i of [105, 334, 66, 296]) for (const e of [0, 1, 2]) up[i * 3 + e] -= y[e] * by * scale;
    return up;
  };
  it("nothing at rest, the whole way with the eyebrows up", () => {
    for (const face of [solo, ...group]) {
      expect(eyebrowsUp(face)).toBe(0);
      expect(eyebrowsUp(raised(face, 15))).toBe(1);
    }
  });

  it("a wide open mouth counts, a closed one doesn't", () => {
    const front = frontFace(solo, 1080, 1920, shape, []);
    expect(mouthWide({ ...front, mouthOpen: 5 })).toBe(0);
    expect(mouthWide({ ...front, mouthOpen: 40 })).toBe(1);
  });
});

describe("Mad Genius's hair", () => {
  const strands = (data: Float32Array): number[][] => Array.from({ length: data.length / HAIR_STRIDE }, (_, i) => [...data.subarray(i * HAIR_STRIDE, (i + 1) * HAIR_STRIDE)]);

  it("is the same wig every time, and grows only where hair grows", () => {
    const wig = wildHair(3000);
    expect(wildHair(3000)).toEqual(wig);
    expect(wig.every(Number.isFinite)).toBe(true);
    for (const [tx, ty, tz, dx, dy, dz] of strands(wig)) expect(ty + dy).toBeLessThan(hairline(tx + dx, tz + dz) + 5.01);
  });

  it("combs hair next to the face backwards, so a turned head keeps its face clear", () => {
    const front = strands(wildHair(9000)).filter(([, , z]) => z > 20);
    expect(front.length).toBeGreaterThan(100);
    expect(front.reduce((sum, s) => sum + s[8], 0) / front.length).toBeLessThan(-0.15);
    expect(front.filter((s) => s[8] < 0.25).length / front.length).toBeGreaterThan(0.9);
  });

  it("puts the moustache between nose and mouth, and the brows on the brows, for every face", () => {
    for (const face of [solo, ...group]) {
      const pose = headPose(face);
      const down = (i: number): number => [0, 1, 2].reduce((sum, e) => sum + (face[i * 3 + e] - pose.origin[e]) * pose.y[e], 0) / pose.scale;
      const hairs = strands(faceHair(face, pose));
      expect(hairs).toHaveLength(FACE_HAIRS);
      const root = (s: number[]): number => s[1] + s[4];
      for (const s of hairs.slice(0, 1000)) {
        expect(root(s)).toBeGreaterThan(down(2) - 14);
        expect(root(s)).toBeLessThan(Math.max(down(61), down(291), down(0)) + 3);
      }
      for (const s of hairs.slice(1000)) expect(root(s)).toBeLessThan(-8);
    }
  });
});

describe("the filters", () => {
  it("has a seat for one to four people in every scene, inside the picture", () => {
    for (const rows of Object.values(SEATS)) {
      expect(rows.map((row) => row.length)).toEqual(Array.from({ length: MAX_FUNNY_FACES }, (_, i) => i + 1));
      for (const { x, y } of rows.flat()) {
        expect(x).toBeGreaterThan(100);
        expect(x).toBeLessThan(980);
        expect(y).toBeLessThan(1000);
      }
    }
  });

  it("keeps every head in a group clear of our logo", () => {
    // How far right of its middle and how far up each head reaches, in head units (the glass dome, the beanie, the cap, the open lid).
    const reach = { brainiac: 215, nerd: 118, dunce: 75, empty: 192 };
    for (const [scene, right] of Object.entries(reach) as [keyof typeof reach, number][]) {
      for (const row of SEATS[scene].slice(2)) for (const { x, scale } of row.slice(0, 2)) expect(x + right * scale, scene).toBeLessThan(884);
    }
    const [{ x, scale }] = SEATS.empty[0];
    expect(x + reach.empty * scale).toBeLessThan(884);
  });

  it("never names a game, and never brings back Brain Loading (G23)", () => {
    expect(Object.values(FUNNY_FILTER_NAMES)).toEqual(["Brainiac", "Crown", "Nerd", "Mad Genius", "Dunce", "Empty Head"]);
    expect(read("lib/faceFilters/filters.ts")).not.toMatch(/live trivia|loading/i);
  });

  it("has every picture the painter asks for, and keeps them small", () => {
    const painter = read("lib/faceFilters/facePainter.ts");
    const names = [...painter.matchAll(/"((?:brainiac|nerd|empty|dunce|genius)-[a-z]+|star)"/g)].map(([, name]) => name);
    const list = JSON.parse(read("public/face/v1/art/art.json")) as Record<string, unknown>;
    for (const name of new Set(names)) {
      expect(existsSync(join(root, `public/face/v1/art/${name}.webp`)), name).toBe(true);
      expect(list, name).toHaveProperty([name]);
    }
    const total = readdirSync(join(root, "public/face/v1/art")).reduce((sum, file) => sum + statSync(join(root, "public/face/v1/art", file)).size, 0);
    expect(total).toBeLessThan(1_300_000);
  });

  it("uses no canvas `filter`, which Safari can't be relied on for", () => {
    for (const file of readdirSync(join(root, "lib/faceFilters"))) expect(read(`lib/faceFilters/${file}`), file).not.toMatch(/\.filter\s*=/);
  });
});

describe("nothing leaves the phone (G11, T1)", () => {
  const worker = read("public/face/v1/tracker-worker.js");

  it("locks every way out before the library is loaded", () => {
    const library = worker.indexOf('import(here("vision_bundle.mjs"))');
    expect(library).toBeGreaterThan(0);
    expect(worker).not.toMatch(/^\s*import\s/m);
    for (const way of ['lock(self, "fetch"', 'lock(self.XMLHttpRequest.prototype, "open"', '"WebSocket"', '"EventSource"', '"sendBeacon"']) {
      expect(worker.indexOf(way), way).toBeGreaterThan(0);
      expect(worker.indexOf(way), way).toBeLessThan(library);
    }
  });

  it("is served with a policy that blocks other sites too, from a folder that never changes", async () => {
    const rule = (await nextConfig.headers?.())?.find(({ source }) => source === "/face/:path*");
    const header = (name: string): string | undefined => rule?.headers.find(({ key }) => key === name)?.value;
    expect(header("Content-Security-Policy")).toBe("default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'");
    expect(header("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(FACE_FILES).toMatch(/^\/face\/v\d+$/);
  });

  it("names no other site in our own code, and never stores or logs a face", () => {
    for (const file of ["public/face/v1/tracker-worker.js", ...readdirSync(join(root, "lib/faceFilters")).map((name) => `lib/faceFilters/${name}`)]) {
      expect(read(file), file).not.toMatch(/https?:\/\/|localStorage|sessionStorage|indexedDB|console\.|supabase|analytics/i);
    }
  });

  it("keeps the private test page off the site (F1: never merged)", () => {
    expect(existsSync(join(root, "public/face-test"))).toBe(false);
  });
});
