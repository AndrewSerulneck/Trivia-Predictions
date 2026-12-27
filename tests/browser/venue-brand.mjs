/** "Your brand" in real browsers (docs/instagram-growth-plan.md B1): production components and CSS, the real shrinking, canvas
 * and logo color, and a real cross-origin upload. A small local server stands in for our API and for storage; no Next server,
 * no database. Run: node tests/browser/venue-brand.mjs [folder for screenshots]
 * Not covered: Supabase's own storage, and a phone's photo picker (iPhone HEIC photos). Those are device QA.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";
import sharp from "sharp";

const shots = process.argv[2] ?? null;
const temp = await mkdtemp(join(tmpdir(), "venue-brand-"));
if (shots) await mkdir(shots, { recursive: true });

const FOLDERS = ["components/owner/brand", "components/owner/account", "components/owner/social", "components/admin/sections"];
execFileSync(process.execPath, ["node_modules/tailwindcss/lib/cli.js", "-i", "app/globals.css", "-o", join(temp, "styles.css"), "--content", [...FOLDERS.map((dir) => `./${dir}/*.tsx`), "./components/owner/account/accountUi.ts", "./tests/browser/venue-brand.fixture.tsx"].join(",")], { stdio: "pipe" });
const bundle = await build({ entryPoints: ["tests/browser/venue-brand.fixture.tsx"], bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic", define: { "process.env": "{}", "process.env.NODE_ENV": '"development"' } });
const css = await readFile(join(temp, "styles.css"), "utf8");
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}@font-face{font-family:"Nunito";src:url(/nunito.woff2);font-weight:200 1000}:root{--font-nunito:"Nunito"}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`;

const listen = (handler) => new Promise((resolve) => {
  const server = createServer((request, response) => void handler(request, response).catch((error) => response.writeHead(500).end(String(error))));
  server.listen(0, "127.0.0.1", () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
});
const bodyOf = async (request) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
};

let files;
let brand;
let details;
const reset = () => {
  files = new Map();
  brand = { logo: null, photos: [], color: null };
  details = { instagramHandle: null, showName: true, showAddress: false, showInstagram: true };
};

const storage = await listen(async (request, response) => {
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "x-upsert", "Access-Control-Allow-Methods": "GET,PUT" };
  if (request.method === "OPTIONS") return response.writeHead(200, cors).end();
  if (request.method === "PUT") {
    const form = await new Response(await bodyOf(request), { headers: { "Content-Type": request.headers["content-type"] } }).formData();
    assert.equal(form.get("cacheControl"), "31536000");
    const file = form.get("");
    files.set(request.url, { type: file.type, bytes: Buffer.from(await file.arrayBuffer()) });
    return response.writeHead(200, cors).end("{}");
  }
  const file = files.get(request.url);
  return file ? response.writeHead(200, { ...cors, "Content-Type": file.type }).end(file.bytes) : response.writeHead(404, cors).end();
});

let made = 0;
const site = await listen(async (request, response) => {
  const json = (body) => response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ ok: true, ...body }));
  const path = new URL(request.url, "http://x").pathname;
  if (path === "/nunito.woff2") return response.writeHead(200).end(await readFile("public/fonts/nunito-latin-v1.woff2"));
  if (path === "/") return response.writeHead(200, { "Content-Type": "text/html" }).end(html);
  const body = request.method === "GET" ? null : JSON.parse((await bodyOf(request)).toString());
  if (path.endsWith("/share-details")) {
    if (body) details = { ...body, venueId: undefined };
    return json({ details });
  }
  if (path.endsWith("/upload")) {
    const file = `/bar-1/${body.kind}-${++made}.${body.type === "image/png" ? "png" : "jpg"}`;
    return json({ path: file, uploadUrl: storage.origin + file });
  }
  if (path.endsWith("/venues/brand")) {
    const change = body?.change;
    const picture = change?.path ? { path: change.path, url: storage.origin + change.path } : null;
    if (change?.type === "color") brand = { ...brand, color: change.color };
    if (change?.type === "add") brand = change.kind === "logo" ? { ...brand, logo: picture } : { ...brand, photos: [...brand.photos, picture] };
    if (change?.type === "remove") brand = { ...brand, logo: brand.logo?.path === change.path ? null : brand.logo, photos: brand.photos.filter((photo) => photo.path !== change.path) };
    return json({ brand });
  }
  return response.writeHead(404).end();
});

// A see-through logo, red with a little black; and a sideways phone photo that says where it was taken.
const logo = await sharp({ create: { width: 1400, height: 700, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: Buffer.from('<svg width="1400" height="700"><circle cx="350" cy="350" r="300" fill="#c81e28"/><rect x="760" y="280" width="560" height="140" fill="#111"/></svg>') }])
  .png().toBuffer();
const photo = await sharp("docs/instagram-growth-plan-mockups/photos/crowd.jpg").resize(3000, 2000, { fit: "cover" })
  .withExif({ IFD0: { Artist: "SECRET-PLACE" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
assert.ok(photo.includes("SECRET-PLACE"));
const upload = (name, mimeType, buffer) => ({ name, mimeType, buffer });

const run = async (type, name, width) => {
  reset();
  const browser = await type.launch();
  const page = await (await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: true })).newPage();
  page.setDefaultTimeout(10_000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && !/favicon/.test(message.location().url) && problems.push(message.text()));
  const shot = (what) => shots && page.screenshot({ path: join(shots, `${name}-${width}-${what}.png`), fullPage: true });
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "nothing sticks out sideways");

  await page.goto(`${site.origin}/?view=share`);
  await page.getByText("Your logo and photos make better posts.").waitFor();
  await fits();
  await shot("1-nudge");

  await page.goto(site.origin);
  await page.getByRole("button", { name: "Add logo" }).waitFor();
  await shot("2-empty");
  await page.setInputFiles('input[aria-label="Add photo"]', upload("menu.pdf", "image/png", Buffer.from("%PDF-1.7 not a picture")));
  await page.getByText("Couldn’t open that picture. Try a JPG or PNG.").waitFor();
  assert.equal(files.size, 0);

  await page.setInputFiles('input[aria-label="Add logo"]', upload("logo.png", "image/png", logo));
  await page.getByAltText("Your logo").waitFor();
  const sentLogo = [...files.values()][0];
  const facts = await sharp(sentLogo.bytes).metadata();
  assert.deepEqual([facts.format, facts.width, facts.height, facts.hasAlpha], ["png", 512, 256, true]);
  assert.equal((await sharp(sentLogo.bytes).raw().toBuffer())[3], 0, "the background is still see-through");

  await page.getByRole("button", { name: /Use your logo’s color/ }).waitFor();
  await shot("3-logo");
  await page.getByRole("button", { name: /Use your logo’s color/ }).click();
  await page.getByRole("img", { name: /^#/ }).waitFor();
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(brand.color.slice(at, at + 2), 16));
  assert.ok(Math.abs(r - 200) < 12 && Math.abs(g - 30) < 12 && Math.abs(b - 40) < 12, `logo color ${brand.color}`);

  for (let n = 1; n <= 3; n += 1) {
    await page.setInputFiles('input[aria-label="Add photo"]', upload("bar.jpg", "image/jpeg", photo));
    await page.getByAltText(`Photo ${n}`).waitFor();
  }
  const sentPhoto = [...files.values()].at(-1);
  const photoFacts = await sharp(sentPhoto.bytes).metadata();
  assert.deepEqual([photoFacts.format, photoFacts.width, photoFacts.height], ["jpeg", 1067, 1600], "turned upright and shrunk");
  assert.ok(!sentPhoto.bytes.includes("SECRET-PLACE"), "what the phone hid in the photo is gone");
  assert.ok(sentPhoto.bytes.length < 1_500_000);
  assert.equal(await page.getByRole("button", { name: "Add photo" }).count(), 0);

  await page.getByLabel("Pick a color").fill("#ffd400");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("img", { name: "#ffd400" }).waitFor();
  await page.getByRole("button", { name: "Save" }).waitFor({ state: "detached" });
  await page.getByLabel("Instagram").fill("@thepourhouse");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByText("Saved.").waitFor();
  assert.deepEqual([details.instagramHandle, details.showAddress], ["thepourhouse", false]);
  await fits();
  await shot("4-full");
  await page.getByRole("button", { name: "Remove photo 2" }).click();
  await page.getByRole("button", { name: "Add photo" }).waitFor();
  assert.equal(brand.photos.length, 2);

  await page.goto(`${site.origin}/?view=share`);
  await page.getByRole("button", { name: "Your brand" }).click();
  await page.getByAltText("Photo 2").waitFor();
  assert.equal(await page.getByText(/better posts/).count(), 0);
  await shot("5-share");
  await page.goto(`${site.origin}/?view=admin`);
  await page.getByAltText("Picture 3").waitFor();
  await shot("6-admin");
  assert.deepEqual(problems, []);
  await browser.close();
  console.log(`${name} ${width}: ok, logo ${sentLogo.bytes.length} B, photo ${sentPhoto.bytes.length} B, color ${brand.color}`);
};

try {
  await run(chromium, "chromium", 390);
  await run(webkit, "webkit", 350);
} finally {
  storage.server.close();
  site.server.close();
  await rm(temp, { recursive: true, force: true });
}
