// Every funny filter (or any look, by its id) on one sheet, drawn by the real tracker and the share sheet's own renderer: one person and a group,
// Story and Post. AI-made people only. Needs a computer with a real GPU. About 10 seconds.
// Run: node scripts/face-filters/contact-sheet.mjs <out.jpg> [filters, comma separated] [sizes] [photos] [picture width]
// Photos: solo, group, and made from those two: group-0 to group-3 (one friend alone), group-4 (three of them), solo-dim, solo-dusk, solo-tilt, solo-far, solo-brows (eyebrows up).
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";

const [out, filters = "crown,brainiac,nerd,genius,dunce,empty", sizes = "story,post", photos = "solo,group", width = "360"] = process.argv.slice(2);
if (!out) throw new Error("Say where to put the sheet");
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const PLACE = { crown: 1, brainiac: 2, nerd: 3, genius: 2, dunce: 12, empty: 9 };
const WIDE = Number(width);
/** The two AI-made photos, or one of them cropped, darkened, tilted or stepped back. */
const FRIENDS = [[0, 470, 480], [150, 380, 500], [380, 590, 540], [620, 450, 460], [0, 330, 790]];
const photoOf = async (name) => {
  const [base, ...changes] = name.split("-");
  const change = changes.at(-1);
  const picture = sharp(`docs/instagram-growth-plan-mockups/photos/${base}.jpg`);
  if (!change || change === "brows") return picture.toBuffer();
  if (change === "dim") return picture.linear(0.3, 2).modulate({ saturation: 0.8 }).jpeg().toBuffer();
  if (change === "tilt") return sharp(await picture.rotate(24, { background: "#3a2a1c" }).toBuffer()).resize(1080, 1920, { fit: "cover" }).jpeg().toBuffer();
  if (change === "far") return picture.resize(620).extend({ top: 330, bottom: 488, left: 230, right: 230, background: "#3a2a1c" }).jpeg().toBuffer();
  if (change === "dusk") return picture.linear(0.55, 2).jpeg().toBuffer();
  const [left, top, size] = FRIENDS[Number(change)];
  return picture.extract({ left, top, width: size, height: Math.min(1920 - top, Math.round((size * 16) / 9)) }).resize(1080, 1920, { fit: "cover" }).jpeg().toBuffer();
};
const bundle = await build({ entryPoints: ["scripts/face-filters/contact-sheet.page.ts"], bundle: true, write: false, format: "iife", platform: "browser", define: { "process.env": "{}", "process.env.NODE_ENV": '"development"' } });
const browser = await chromium.launch({ ...(existsSync("/Applications/Google Chrome.app") ? { channel: "chrome" } : {}), args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  await page.route(/^https?:/, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><script>${bundle.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script>` });
    if (pathname.startsWith("/photos/")) return route.fulfill({ contentType: "image/jpeg", body: await photoOf(pathname.slice(8, -4)) });
    const file = join("public", pathname);
    return existsSync(file) ? route.fulfill({ contentType: TYPES[extname(file)] ?? "application/octet-stream", body: await readFile(file) }) : route.abort();
  });
  await page.goto("https://player.test/");
  const [cells, columns] = [[], filters.split(",")];
  let top = 0;
  for (const size of sizes.split(",")) {
    for (const photo of photos.split(",")) {
      for (const [i, filter] of columns.entries()) {
        const { faces, picture } = await page.evaluate((input) => window.draw(...input), [`/photos/${photo}.jpg`, filter, size, PLACE[filter] ?? 1]);
        console.log(`${size} ${photo} ${filter}: ${faces} found`);
        cells.push({ input: await sharp(Buffer.from(picture, "base64")).resize({ width: WIDE }).toBuffer(), left: i * (WIDE + 10), top });
      }
      top += Math.round((WIDE * (size === "story" ? 1920 : 1350)) / 1080) + 10;
    }
  }
  await sharp({ create: { width: (WIDE + 10) * columns.length, height: top, channels: 3, background: "#222" } }).composite(cells).jpeg({ quality: 88 }).toFile(out);
} finally {
  await browser.close();
}
