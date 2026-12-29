// Makes the TV logo reveal's four pictures from the real logo; never redraws it. docs/tv-logo-reveal-plan.md, Phase 2.
// Usage: node scripts/make-tv-reveal-art.mjs <out-dir>   → htc-reveal-{logo,bright,glow,glint}-<VERSION>.webp
// The files live in public/brand/web, which is cached forever: raise VERSION for any change.
import { mkdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";

if (!process.argv[2]) throw new Error("usage: make-tv-reveal-art.mjs <out-dir>");
const outDir = resolve(process.argv[2]);
mkdirSync(outDir, { recursive: true });
const SRC = resolve(import.meta.dirname, "../public/brand/web/htc-logo-1254.webp");
const VERSION = "v1";
const LOGO_PX = 760;

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;

const save = async (name, image) => {
  const file = join(outDir, `htc-reveal-${name}-${VERSION}.webp`);
  await image.toFile(file);
  console.log(name, statSync(file).size);
};
const saveLogo = (name, pixels, { size, quality }) =>
  save(
    name,
    sharp(pixels, { raw: { width, height, channels: 4 } }).resize({ width: size }).webp({ quality, alphaQuality: 80, effort: 6 }),
  );

await saveLogo("logo", data, { size: LOGO_PX, quality: 74 });

// Light band: the same logo with its colours lifted toward white. Blacks stay black, or the band looks like fog.
const bright = Buffer.from(data);
for (let i = 0; i < bright.length; i += 4) {
  const lift = 0.7 * Math.min(1, Math.max(data[i], data[i + 1], data[i + 2]) / 210) ** 1.5;
  for (let c = 0; c < 3; c++) bright[i + c] = Math.round(data[i + c] + (255 - data[i + c]) * lift);
}
// Seen only through the moving band, for 0.7 s: a smaller, rougher copy looks the same.
await saveLogo("bright", bright, { size: 570, quality: 50 });

const saveSvg = (name, size, body) =>
  save(
    name,
    sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200">${body}</svg>`)).webp({
      quality: 80,
      alphaQuality: 100,
    }),
  );
await saveSvg(
  "glow",
  256,
  `<radialGradient id="g"><stop offset="0" stop-color="#2f8fff" stop-opacity=".62"/><stop offset=".45" stop-color="#1d6fe0" stop-opacity=".3"/><stop offset=".75" stop-color="#1553b0" stop-opacity=".08"/><stop offset="1" stop-color="#1553b0" stop-opacity="0"/></radialGradient><circle cx="100" cy="100" r="100" fill="url(#g)"/>`,
);
await saveSvg(
  "glint",
  240,
  `<radialGradient id="h"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="#ffe9a3" stop-opacity=".35"/><stop offset="1" stop-color="#ffe9a3" stop-opacity="0"/></radialGradient><circle cx="100" cy="100" r="46" fill="url(#h)"/><path fill="#fff" d="M100 0C101 78 122 99 200 100C122 101 101 122 100 200C99 122 78 101 0 100C78 99 99 78 100 0Z"/>`,
);
