// Every funny filter on one sheet, drawn by the real tracker and the share sheet's own renderer: one person and a group,
// Story and Post. AI-made people only. Needs a computer with a real GPU. About 10 seconds.
// Run: node scripts/face-filters/contact-sheet.mjs <out.jpg> [filters, comma separated] [sizes]
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";

const [out, filters = "crown,brainiac,nerd,dunce,empty", sizes = "story,post"] = process.argv.slice(2);
if (!out) throw new Error("Say where to put the sheet");
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const PLACE = { crown: 1, brainiac: 2, nerd: 3, dunce: 12, empty: 9 };
const bundle = await build({ entryPoints: ["scripts/face-filters/contact-sheet.page.ts"], bundle: true, write: false, format: "iife", platform: "browser", define: { "process.env": "{}", "process.env.NODE_ENV": '"development"' } });
const browser = await chromium.launch({ ...(existsSync("/Applications/Google Chrome.app") ? { channel: "chrome" } : {}), args: ["--use-angle=metal", "--enable-gpu"] });
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  await page.route(/^https?:/, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><script>${bundle.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script>` });
    const file = pathname.startsWith("/photos/") ? join("docs/instagram-growth-plan-mockups", pathname) : join("public", pathname);
    return existsSync(file) ? route.fulfill({ contentType: TYPES[extname(file)] ?? "application/octet-stream", body: await readFile(file) }) : route.abort();
  });
  await page.goto("https://player.test/");
  const [cells, columns] = [[], filters.split(",")];
  let top = 0;
  for (const size of sizes.split(",")) {
    for (const photo of ["solo", "group"]) {
      for (const [i, filter] of columns.entries()) {
        const { faces, picture } = await page.evaluate((input) => window.draw(...input), [`/photos/${photo}.jpg`, filter, size, PLACE[filter]]);
        console.log(`${size} ${photo} ${filter}: ${faces} found`);
        cells.push({ input: await sharp(Buffer.from(picture, "base64")).resize({ width: 360 }).toBuffer(), left: i * 370, top });
      }
      top += (size === "story" ? 640 : 450) + 10;
    }
  }
  await sharp({ create: { width: 370 * columns.length, height: top, channels: 3, background: "#222" } }).composite(cells).jpeg({ quality: 88 }).toFile(out);
} finally {
  await browser.close();
}
