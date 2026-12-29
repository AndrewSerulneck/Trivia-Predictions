// Cuts the TV logo reveal pictures from the real logo; never redraws it. docs/tv-logo-reveal-plan.md, Phase 1.
// Usage: node scripts/make-tv-reveal-art.mjs <out-dir>
import { mkdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";

if (!process.argv[2]) throw new Error("usage: make-tv-reveal-art.mjs <out-dir>");
const outDir = resolve(process.argv[2]);
mkdirSync(outDir, { recursive: true });
const SRC = resolve(import.meta.dirname, "../public/brand/web/htc-logo-1254.webp");
const LOGO_PX = 760;

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const at = (x, y) => (y * W + x) * 4;

const save = async (name, pixels, { width = W, height = H, size = LOGO_PX, quality = 82 } = {}) => {
  const file = join(outDir, `${name}.webp`);
  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .resize({ width: size })
    .webp({ quality, alphaQuality: 90, effort: 6 })
    .toFile(file);
  console.log(name, statSync(file).size);
};

await save("logo", data);

// Light band: the same logo with its colours lifted toward white. Blacks stay black, or the band looks like fog.
const bright = Buffer.from(data);
for (let i = 0; i < bright.length; i += 4) {
  const lift = 0.7 * Math.min(1, Math.max(data[i], data[i + 1], data[i + 2]) / 210) ** 1.5;
  for (let c = 0; c < 3; c++) bright[i + c] = Math.round(data[i + c] + (255 - data[i + c]) * lift);
}
await save("logo-bright", bright, { quality: 60 });

// Lock-up: per column, the seam runs midway between the blue word's bottom and the yellow word's top.
const isBlue = (i) => data[i + 3] > 200 && data[i + 2] > 170 && data[i + 1] > 130 && data[i + 2] > data[i] + 15;
const isYellow = (i) => data[i + 3] > 200 && data[i] > 200 && data[i + 1] > 140 && data[i] > data[i + 2] + 60;
const bottoms = new Array(W).fill(null);
const tops = new Array(W).fill(null);
for (let x = 128; x < 1090; x++) {
  for (let y = 560; y < 735; y++) if (isBlue(at(x, y))) bottoms[x] = y;
  for (let y = 600; y < 800; y++) {
    if (isYellow(at(x, y))) {
      tops[x] = y;
      break;
    }
  }
}
const seam = new Array(W);
const REACH = 7;
for (let x = 0; x < W; x++) {
  if (x < 140) seam[x] = 700;
  else if (x > 1078) seam[x] = 687;
  else {
    const near = (list) => list.slice(x - REACH, x + REACH + 1).filter((v) => v !== null);
    const above = Math.max(...near(bottoms), 600);
    const below = Math.min(...near(tops), 760);
    seam[x] = Math.round((above + below) / 2);
  }
}
const half = (keepTop) => {
  const out = Buffer.from(data);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) if (y < seam[x] !== keepTop) out[at(x, y) + 3] = 0;
  }
  return out;
};
await save("logo-top", half(true));
await save("logo-bottom", half(false));

// Coin: the top coin, found by flood fill over its gold, then holes filled row by row.
const isGold = (i) => data[i + 3] > 200 && data[i] > 60 && data[i] > data[i + 2] + 25;
const mask = new Uint8Array(W * H);
const stack = [[645, 190]];
let [x0, x1, y0, y1] = [W, 0, H, 0];
while (stack.length) {
  const [x, y] = stack.pop();
  if (x < 0 || y < 0 || x >= W || y >= H || mask[y * W + x] || !isGold(at(x, y))) continue;
  mask[y * W + x] = 1;
  x0 = Math.min(x0, x);
  x1 = Math.max(x1, x);
  y0 = Math.min(y0, y);
  y1 = Math.max(y1, y);
  stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
}
for (let y = y0; y <= y1; y++) {
  const row = mask.subarray(y * W, (y + 1) * W);
  const first = row.indexOf(1);
  row.fill(1, first, row.lastIndexOf(1) + 1);
}
const PAD = 4;
const side = Math.max(x1 - x0, y1 - y0) + 1 + PAD * 2;
const left = Math.round((x0 + x1 - side) / 2);
const top = Math.round((y0 + y1 - side) / 2);
const coin = Buffer.alloc(side * side * 4);
for (let y = 0; y < side; y++) {
  for (let x = 0; x < side; x++) {
    const [sx, sy] = [x + left, y + top];
    let inside = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) inside += mask[(sy + dy) * W + sx + dx];
    data.copy(coin, (y * side + x) * 4, at(sx, sy), at(sx, sy) + 3);
    coin[(y * side + x) * 4 + 3] = Math.round((inside / 9) * 255);
  }
}
console.log("coin box", { left, top, side });
await save("coin", coin, { width: side, height: side, size: 280, quality: 88 });

const svg = async (name, size, body) => {
  const file = join(outDir, `${name}.webp`);
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200">${body}</svg>`))
    .webp({ quality: 80, alphaQuality: 100 })
    .toFile(file);
  console.log(name, statSync(file).size);
};
await svg(
  "glow",
  256,
  `<radialGradient id="g"><stop offset="0" stop-color="#2f8fff" stop-opacity=".62"/><stop offset=".45" stop-color="#1d6fe0" stop-opacity=".3"/><stop offset=".75" stop-color="#1553b0" stop-opacity=".08"/><stop offset="1" stop-color="#1553b0" stop-opacity="0"/></radialGradient><circle cx="100" cy="100" r="100" fill="url(#g)"/>`,
);
await svg(
  "glint",
  240,
  `<radialGradient id="h"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="#ffe9a3" stop-opacity=".35"/><stop offset="1" stop-color="#ffe9a3" stop-opacity="0"/></radialGradient><circle cx="100" cy="100" r="46" fill="url(#h)"/><path fill="#fff" d="M100 0C101 78 122 99 200 100C122 101 101 122 100 200C99 122 78 101 0 100C78 99 99 78 100 0Z"/>`,
);
