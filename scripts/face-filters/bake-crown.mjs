// Turns the crown drawing (`kind` 1 in docs/funny-selfie-filters-plan-mockups/props.js) into a small triangle mesh, because it really turns with the head.
//   node scripts/face-filters/bake-crown.mjs
// The crown repeats eight times, so only one eighth is stored. File: vertices (x, y, z as int16 / 200; material as int16; normal as 3 int8; shade as int8), then uint16 triangles.
// Crown space: y up from the base ring, z towards the camera. Materials: 0 gold, 1 pearl, 2 jewel, 3 velvet.
import { readFile, writeFile } from "node:fs/promises";

const SG = Math.PI / 4, STEP = 1.45, OUT = "public/face/v1/art";
const len = (...a) => Math.hypot(...a), min = Math.min, max = Math.max, abs = Math.abs;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const u = len(x / a, y / b, z / c), v = len(x / (a * a), y / (b * b), z / (c * c)); return v < 1e-9 ? -min(a, b, c) : (u * (u - 1)) / v; };
const RR = (h) => 101 + 0.0016 * h * h + 0.05 * h, topH = (fa) => 25 + 58 * Math.pow(1 - min(abs(fa) / (SG * 0.5), 1), 1.45);
const fold = (a) => a - Math.floor(a / SG + 0.5) * SG;
// Each takes the angle, the distance from the middle and the height.
const shell = (a0, rr, h) => {
  const fa = fold(a0), t = topH(fa); let d = abs(rr - RR(h)) - 2.6; d = smax(d, (h - t) * 0.62, 3); d = smax(d, -h, 3);
  d = min(d, len(rr - RR(h), abs(h - t) * 0.55) - 3.4); d = smin(d, len(rr - RR(0) - 1.5, h - 2) - 5.2, 2); d = smin(d, len(rr - RR(24) - 1, h - 24) - 3.6, 2);
  return d - 0.5 * Math.sin((fa / SG + 0.5) * 50.265) * Math.exp(-Math.pow(h - 2, 2) / 12);
};
const xz = (a0, rr) => { const fa = fold(a0); return [rr * Math.sin(fa), rr * Math.cos(fa)]; };
const gold = (a, rr, h) => { const [x, z] = xz(a, rr); return min(shell(a, rr, h), ell(x, h - 13.2, z - RR(13) - 1.5, 13.4, 10.6, 5.2), ell(x, h - 45, z - RR(45) - 1, 7.6, 12.4, 4.6)); };
const pearl = (a, rr, h) => { const [x, z] = xz(a, rr); return min(len(x, h - 87, z - RR(87)) - 7.6, len(abs(x) - Math.sin(SG * 0.5) * RR(28), h - 29, z - Math.cos(SG * 0.5) * RR(28)) - 4.6); };
const gem = (a, rr, h) => { const [x, z] = xz(a, rr); return min(ell(x, h - 13.2, z - RR(13) - 3.2, 10.6, 8, 7.4), ell(x, h - 45, z - RR(45) - 2.4, 5.4, 9.8, 6.2), len(abs(x) - Math.sin(SG * 0.36) * RR(13), h - 13, z - Math.cos(SG * 0.36) * RR(13)) - 4.4); };
const velvet = (a, rr, h) => smax(ell(rr * Math.sin(a), h - 26, rr * Math.cos(a), 97, 58 + 3 * Math.sin(a * 8), 101) - 1.8 * Math.sin(a * 16 + 2 * Math.sin(h * 0.08)), 6 - h, 3);
const all = (a, r, h) => min(gold(a, r, h), pearl(a, r, h), gem(a, r, h), velvet(a, r, h));

const verts = [], tris = [];
/** Surface nets on a grid of angle, distance and height, so neighbouring eighths meet exactly. */
const mesh = (f, material, [r0, r1], [h0, h1], step) => {
  const na = Math.round((SG * 101) / step), da = SG / na, nr = Math.ceil((r1 - r0) / step), nh = Math.ceil((h1 - h0) / step), A = na + 2;
  const at = (i, j, k) => [-SG / 2 + (i - 1) * da, r0 + j * step, h0 + k * step], idx = (i, j, k) => (i * (nr + 1) + j) * (nh + 1) + k;
  const val = new Float32Array((A + 1) * (nr + 1) * (nh + 1)), id = new Int32Array((A + 1) * (nr + 1) * (nh + 1)).fill(-1);
  for (let i = 0; i <= A; i++) for (let j = 0; j <= nr; j++) for (let k = 0; k <= nh; k++) val[idx(i, j, k)] = f(...at(i, j, k));
  for (let i = 0; i < A - 1 + 1; i++) for (let j = 0; j < nr; j++) for (let k = 0; k < nh; k++) {
    const c = []; for (let q = 0; q < 8; q++) c.push(val[idx(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    if (c.every((v) => v > 0) || c.every((v) => v <= 0)) continue;
    let n = 0; const s = [0, 0, 0];
    for (let p = 0; p < 8; p++) for (const b of [1, 2, 4]) if (!(p & b) && c[p] > 0 !== c[p | b] > 0) { const t = c[p] / (c[p] - c[p | b]); n++; for (let e = 0; e < 3; e++) s[e] += ((p >> e) & 1) + (b === 1 << e ? t : 0); }
    let [a, r, h] = [i + s[0] / n, j + s[1] / n, k + s[2] / n]; [a, r, h] = [-SG / 2 + (a - 1) * da, r0 + r * step, h0 + h * step];
    const e = 0.5, g = [(f(a + e / r, r, h) - f(a - e / r, r, h)) / 2, (f(a, r + e, h) - f(a, r - e, h)) / 2, (f(a, r, h + e) - f(a, r, h - e)) / 2], l = len(...g) || 1, [ga, gr, gh] = g.map((v) => v / l);
    const d = f(a, r, h); r -= gr * d * 0.8; h -= gh * d * 0.8;
    const nx = gr * Math.sin(a) + ga * Math.cos(a), nz = gr * Math.cos(a) - ga * Math.sin(a), x = r * Math.sin(a), z = r * Math.cos(a);
    let o = 0, w = 1; for (let q = 1; q <= 5; q++) { const u = q * 5, X = x + nx * u, Z = z + nz * u; o += w * max(u - all(Math.atan2(X, Z), len(X, Z), h + gh * u), 0); w *= 0.7; }
    id[idx(i, j, k)] = verts.length; verts.push([x, h, z * 1.05, material, nx, gh, nz / 1.05, max(0.12, min(1, 1 - o * 0.026))]);
  }
  for (let i = 1; i < A; i++) for (let j = 1; j < nr; j++) for (let k = 1; k < nh; k++) {
    const v = val[idx(i, j, k)] > 0, quad = (b, flip) => { if (b.some((q) => q < 0)) return; const [p, q, r, s] = flip ? [b[0], b[2], b[1], b[3]] : b; tris.push([p, q, s], [p, s, r]); };
    if (i <= A - 1 && i > 0 && i < A && v !== val[idx(i + 1, j, k)] > 0 && i <= na) quad([id[idx(i, j - 1, k - 1)], id[idx(i, j, k - 1)], id[idx(i, j - 1, k)], id[idx(i, j, k)]], v);
    if (i <= na && v !== val[idx(i, j + 1, k)] > 0) quad([id[idx(i - 1, j, k - 1)], id[idx(i, j, k - 1)], id[idx(i - 1, j, k)], id[idx(i, j, k)]], !v);
    if (i <= na && v !== val[idx(i, j, k + 1)] > 0) quad([id[idx(i - 1, j - 1, k)], id[idx(i, j - 1, k)], id[idx(i - 1, j, k)], id[idx(i, j, k)]], v);
  }
};
mesh(gold, 0, [92, 130], [-9, 96], STEP); mesh(pearl, 1, [92, 134], [18, 100], 1.7); mesh(gem, 2, [92, 124], [-2, 62], 1.5); mesh(velvet, 3, [0.5, 108], [2, 92], 4);
if (verts.length > 65535) throw new Error("Too many points for 16-bit triangles");
const buf = Buffer.alloc(verts.length * 12 + tris.length * 6);
verts.forEach(([x, y, z, m, a, b, c, s], i) => { const o = i * 12; [x, y, z].forEach((v, e) => buf.writeInt16LE(Math.round(v * 200), o + e * 2)); buf.writeInt16LE(m, o + 6); const l = len(a, b, c) || 1; [a, b, c].forEach((v, e) => buf.writeInt8(Math.round((v / l) * 127), o + 8 + e)); buf.writeInt8(Math.round(s * 127), o + 11); });
tris.flat().forEach((v, i) => buf.writeUInt16LE(v, verts.length * 12 + i * 2));
await writeFile(`${OUT}/crown.bin`, buf);
const meta = JSON.parse(await readFile(`${OUT}/art.json`, "utf8")); meta.crown = { vertices: verts.length, indices: tris.length * 3 };
await writeFile(`${OUT}/art.json`, `${JSON.stringify(Object.fromEntries(Object.keys(meta).sort().map((k) => [k, meta[k]])), null, 1)}\n`);
console.log(meta.crown, `${Math.round(buf.length / 1024)} KB`);
