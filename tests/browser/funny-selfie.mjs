/** The funny selfie filters in the real share sheet (docs/funny-selfie-filters-plan.md F2), in Chrome and Safari's engine:
 * the real tracker, drawings, camera code and components. The camera is a stand-in: a moving, AI-made photo.
 * Run: node tests/browser/funny-selfie.mjs [folder for pictures]     (about a minute; needs a computer with a real GPU)
 * Not covered: a real phone's speed, heat and camera. face-tracker-privacy.mjs watches the tracker alone for longer.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";
import sharp from "sharp";

const PHOTOS = "docs/instagram-growth-plan-mockups/photos";
const POLICY = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'";
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const shots = process.argv[2] ?? null;
const temp = await mkdtemp(join(tmpdir(), "funny-selfie-"));

const buildPage = async () => {
  execFileSync(process.execPath, ["node_modules/tailwindcss/lib/cli.js", "-i", "app/globals.css", "-o", join(temp, "styles.css"), "--content", "./components/social-share/*.{ts,tsx},./tests/browser/funny-selfie.fixture.tsx"], { stdio: "pipe" });
  const bundle = await build({ entryPoints: ["tests/browser/funny-selfie.fixture.tsx"], bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic", define: { "process.env": "{}", "process.env.NODE_ENV": '"development"', "process.env.NEXT_PUBLIC_FUNNY_SELFIES": '"all"' } });
  const css = await readFile(join(temp, "styles.css"), "utf8");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`;
};

const html = await buildPage();
const server = createServer(async ({ url }, reply) => {
  const { pathname } = new URL(url, "http://x");
  if (pathname === "/api/analytics/events") return reply.writeHead(200, { "content-type": "application/json" }).end('{"ok":true}');
  if (pathname === "/api/funny-selfies") return reply.writeHead(200, { "content-type": "application/json" }).end('{"allowed":true}');
  if (!extname(pathname)) return reply.writeHead(200, { "content-type": "text/html" }).end(html);
  const file = pathname.startsWith("/photos/") ? join(PHOTOS, pathname.slice(8)) : join("public", pathname);
  if (!existsSync(file)) return reply.writeHead(404).end();
  reply.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", ...(pathname.startsWith("/face/") ? { "content-security-policy": POLICY } : {}) }).end(await readFile(file));
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const site = `http://127.0.0.1:${server.address().port}`;

/** `sideways`: an iPhone that answers a request for a tall picture, and only that, with a sideways one. */
const fakeCamera = ({ photo, sideways }) => {
  window.__asked = [];
  window.__shared = [];
  navigator.canShare = () => true;
  navigator.share = async ({ files }) => {
    const reader = new FileReader();
    reader.readAsDataURL(files[0]);
    await new Promise((done) => (reader.onload = done));
    window.__shared.push(reader.result);
  };
  const image = new Image();
  image.src = photo;
  const getUserMedia = async ({ video }) => {
    window.__asked.push(video.width.ideal);
    await image.decode();
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = sideways === video.width.ideal ? [1920, 1080] : [1080, 1920];
    const context = canvas.getContext("2d");
    const draw = () => {
      const shift = Math.sin(performance.now() / 700) * 40;
      const scale = Math.max(canvas.width / 1080, canvas.height / 1920) * 1.1;
      context.drawImage(image, canvas.width / 2 - 540 * scale + shift, canvas.height / 2 - 960 * scale, 1080 * scale, 1920 * scale);
    };
    draw();
    const timer = setInterval(draw, 33);
    const stream = canvas.captureStream(30);
    const [track] = stream.getVideoTracks();
    const stop = track.stop.bind(track);
    track.stop = () => { clearInterval(timer); stop(); };
    return stream;
  };
  if (!navigator.mediaDevices) Object.defineProperty(navigator, "mediaDevices", { value: {}, configurable: true });
  const devices = globalThis.MediaDevices?.prototype ?? navigator.mediaDevices;
  Object.defineProperty(devices, "getUserMedia", { value: getUserMedia, configurable: true, writable: true });
  Object.defineProperty(devices, "enumerateDevices", { value: async () => [{ kind: "videoinput" }], configurable: true, writable: true });
  // How often the live picture changes: the words' layer goes on it once each time.
  const drawImage = CanvasRenderingContext2D.prototype.drawImage;
  window.__drawn = 0;
  CanvasRenderingContext2D.prototype.drawImage = function (...args) {
    if (this.canvas.isConnected && args[0] instanceof HTMLCanvasElement && args.length === 3) window.__drawn += 1;
    return drawImage.apply(this, args);
  };
};

const open = async (browser, path, { photo = "/photos/solo.jpg", sideways = 0, broken = false, width = 390, height = 844 } = {}) => {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const problems = [];
  const faceFiles = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("request", (request) => {
    const url = request.url();
    if (/^https?:/.test(url) && !url.startsWith(site)) problems.push(`contacted ${url}`);
    if (url.startsWith(`${site}/face/`)) faceFiles.push(url);
  });
  if (broken) await context.route("**/face/**", (route) => route.abort());
  await page.addInitScript(fakeCamera, { photo, sideways });
  await page.goto(`${site}${path}`);
  await page.getByRole("button", { name: /^Take a/ }).click();
  await page.waitForFunction(() => document.querySelector("canvas")?.classList.contains("opacity-100"));
  return { page, problems, faceFiles, close: () => context.close() };
};
const button = (page, name) => page.getByRole("dialog").getByRole("button", { name, exact: true });
const radio = (page, name) => page.getByRole("radio", { name, exact: true });
/** Chooses a filter wherever it is in the row. */
const pick = (page, name) => radio(page, name).evaluate((item) => item.click());
const looks = (page) => page.getByRole("radio").allTextContents();
const checked = (page, name) => page.getByRole("radio", { name, exact: true, checked: true }).waitFor();
const ready = (page) => page.waitForFunction(() => [...document.querySelectorAll("button")].some((item) => item.textContent === "Facebook" && !item.disabled));
/** The live picture's color at a place (0–1 across and down). */
const live = (page, x, y) => page.evaluate(([x, y]) => { const c = document.querySelector("canvas"); return [...c.getContext("2d").getImageData(x * c.width, y * c.height, 1, 1).data.slice(0, 3)]; }, [x, y]);
/** The finished picture's. */
const saved = async (page, name) => {
  const url = await page.evaluate(async () => {
    const blob = await (await fetch(document.querySelector('[role="dialog"] img[src^="blob:"]').src)).blob();
    const reader = new FileReader();
    reader.readAsDataURL(blob);
    await new Promise((done) => (reader.onload = done));
    return reader.result;
  });
  const bytes = Buffer.from(url.split(",")[1], "base64");
  if (shots) await writeFile(join(shots, `${name}.png`), bytes);
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { ...info, bytes, at: (x, y) => [...data.subarray((Math.floor(y * info.height) * info.width + Math.floor(x * info.width)) * 3).subarray(0, 3)] };
};
const isBoard = ([r, g, b]) => g > r + 30 && g > b;
const until = async (what, check) => {
  const end = Date.now() + 8_000;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`Never happened: ${what}`);
    await new Promise((done) => setTimeout(done, 100));
  }
};
const shoot = async (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });

const winner = async (engine, browser) => {
  const { page, problems, close } = await open(browser, "/first", { sideways: 1080 });
  await checked(page, "Crown");
  assert.deepEqual(await looks(page), ["Crown", "Brainiac", "Nerd", "Mad Genius", "House Lights", "Champion Card", "Bar Print"]);
  // Asked for a wide picture, the phone gives an upright one: nothing is zoomed in.
  assert.deepEqual(await page.evaluate(() => [window.__asked, document.querySelector("video").videoWidth]), [[1920], 1080]);
  await until("the crown is drawn", async () => (await page.evaluate(() => window.__drawn)) > 5);
  const speeds = [];
  for (const name of ["Crown", "Brainiac", "Nerd", "Mad Genius"]) {
    await pick(page, name);
    await page.waitForTimeout(700);
    const before = await page.evaluate(() => [window.__drawn, performance.now()]);
    await page.waitForTimeout(2000);
    const after = await page.evaluate(() => [window.__drawn, performance.now()]);
    speeds.push(`${name} ${(((after[0] - before[0]) * 1000) / (after[1] - before[1])).toFixed(0)}/s`);
    await shoot(page, `${engine}-live-${name}`);
  }
  await pick(page, "Crown");
  await button(page, "Take the picture").click();
  await ready(page);
  const crown = await saved(page, `${engine}-saved-crown`);
  await pick(page, "House Lights");
  await ready(page);
  const plain = await saved(page, `${engine}-saved-house-lights`);
  assert(!crown.bytes.equals(plain.bytes), "the crown is missing from the photo");
  await pick(page, "Crown");
  await ready(page);
  assert((await saved(page, `${engine}-again`)).bytes.equals(crown.bytes), "the same photo and filter came out different");
  assert.deepEqual(problems, []);
  await close();
  return speeds.join(", ");
};

/** Halfway through a swipe the left half still shows the chalkboard and the right half already the desert's sky. */
const swipe = async (engine, page) => {
  const isSky = ([r, g, b]) => b > r + 20 && b > g;
  const stage = await page.locator(".tp-story-camera-viewport").boundingBox();
  const [middle, y] = [stage.x + stage.width / 2, stage.y + stage.height / 2];
  await page.mouse.move(middle + stage.width / 4, y);
  await page.mouse.down();
  await page.mouse.move(middle - stage.width / 5, y, { steps: 8 });
  await until("both filters are drawn", async () => isBoard(await live(page, 0.3, 0.172)) && isSky(await live(page, 0.93, 0.06)));
  await shoot(page, `${engine}-swiping`);
  await page.mouse.up();
  await checked(page, "Empty Head");
  await until("the desert is drawn alone", async () => !isBoard(await live(page, 0.3, 0.172)));
  // The row, moved as the browser moves it for a finger or a trackpad, and its end.
  await page.waitForTimeout(500);
  await page.getByRole("radiogroup").evaluate((row) => row.scrollTo({ left: 0, behavior: "smooth" }));
  await checked(page, "Dunce");
  await page.mouse.move(middle - 80, y);
  await page.mouse.down();
  await page.mouse.move(middle + 80, y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  await checked(page, "Dunce");
  await until("the chalkboard is back", async () => isBoard(await live(page, 0.3, 0.172)));
};

const ninth = async (engine, browser) => {
  const { page, problems, close } = await open(browser, "/ninth", { photo: "/photos/group.jpg" });
  await until("the chalkboard is drawn", async () => isBoard(await live(page, 0.3, 0.172)));
  assert.deepEqual(await looks(page), ["Dunce", "Empty Head", "House Lights", "Champion Card", "Bar Print"]);
  await shoot(page, `${engine}-live-dunce`);
  await swipe(engine, page);
  await button(page, "Take the picture").click();
  await ready(page);
  const { width, height, at } = await saved(page, `${engine}-saved-dunce`);
  assert.deepEqual([width, height, isBoard(at(0.3, 0.172))], [1080, 1920, true]);
  await button(page, "Post").click();
  await ready(page);
  assert.equal((await saved(page, `${engine}-saved-dunce-post`)).height, 1350);

  await button(page, "Story").click();
  await ready(page);

  // The animated Story carries the filter too (Chrome only: the test Safari can't make video).
  if (engine === "chrome") {
    await button(page, "Confetti").click();
    await button(page, "Animated").click();
    const videoReady = () => document.querySelector('[role="dialog"] video[src^="blob:"]')?.readyState >= 2;
    await page.waitForFunction(videoReady, null, { timeout: 40_000 });
    const [size, color] = await page.evaluate(() => {
      const video = document.querySelector('[role="dialog"] video[src^="blob:"]');
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [1080, 1920];
      const context = canvas.getContext("2d");
      context.drawImage(video, 0, 0, 1080, 1920);
      return [[video.videoWidth, video.videoHeight], [...context.getImageData(324, 330, 1, 1).data.slice(0, 3)]];
    });
    await shoot(page, `${engine}-video-dunce`);
    assert(isBoard(color), `the video lost the filter: ${size} ${color}`);
    await button(page, "Still").click();
    await button(page, "Confetti").click();
    await ready(page);
  }

  // A photo from the phone, then one with nobody in it.
  await button(page, "Retake").click();
  await until("the live picture comes back", async () => isBoard(await live(page, 0.3, 0.172)));
  const choose = (file) => page.locator('input[type="file"]').setInputFiles(join(PHOTOS, file));
  await choose("solo.jpg");
  await ready(page);
  const lit = await saved(page, `${engine}-chosen`);
  assert(isBoard(lit.at(0.3, 0.172)));
  // The same photo taken in a dark room: the face is put right, not left black on a bright scene.
  await page.locator('input[type="file"]').setInputFiles({ name: "dark.jpg", mimeType: "image/jpeg", buffer: await sharp(join(PHOTOS, "solo.jpg")).linear(0.3, 2).jpeg().toBuffer() });
  await until("the dark photo is drawn", async () => { await ready(page); const now = await saved(page, `${engine}-dark`).catch(() => null); return now !== null && !now.bytes.equals(lit.bytes); });
  await ready(page);
  const cheek = async (name, picture) => (picture ?? (await saved(page, name))).at(0.458, 0.308).reduce((a, b) => a + b);
  const [bright, dark] = [await cheek("", lit), await cheek(`${engine}-dark`)];
  assert(dark > bright * 0.6, `a dark room makes a dark face: ${dark} against ${bright}`);
  assert.equal(await page.getByText("No face found.").count(), 0);
  await choose("food.jpg");
  await page.getByText("No face found.").waitFor();
  await ready(page);
  const nobody = await saved(page, `${engine}-nobody`);
  await pick(page, "House Lights");
  await until("the message goes", async () => (await page.getByText("No face found.").count()) === 0);
  await ready(page);
  assert(nobody.bytes.equals((await saved(page, `${engine}-nobody-plain`)).bytes), "without a face it isn't House Lights");
  assert.deepEqual(problems, []);
  await close();
};

/** Nothing of the tracker for another game; and when its files don't come, the usual three and a working camera. */
const without = async (browser) => {
  const other = await open(browser, "/other");
  assert.deepEqual(await looks(other.page), ["House Lights", "Champion Card", "Bar Print"]);
  await button(other.page, "Take the picture").click();
  await ready(other.page);
  assert.deepEqual([other.faceFiles, other.problems], [[], []]);
  await other.close();

  const broken = await open(browser, "/first", { broken: true });
  await checked(broken.page, "House Lights");
  assert.deepEqual(await looks(broken.page), ["House Lights", "Champion Card", "Bar Print"]);
  await button(broken.page, "Take the picture").click();
  await ready(broken.page);
  assert.deepEqual(broken.problems, []);
  await broken.close();
};

const run = async (engine, type, options) => {
  const browser = await type.launch(options);
  try {
    // One at a time: together they would share the graphics chip and measure each other.
    const speeds = await winner(engine, browser);
    await ninth(engine, browser);
    await without(browser);
    console.log(`${engine}: all passed. Live: ${speeds}`);
  } finally {
    await browser.close();
  }
};

try {
  if (shots) await mkdir(shots, { recursive: true });
  const only = process.env.ENGINE;
  if (only !== "safari") await run("chrome", chromium, { ...(existsSync("/Applications/Google Chrome.app") ? { channel: "chrome" } : {}), args: ["--use-angle=metal", "--enable-gpu"] });
  if (only !== "chrome") await run("safari", webkit, {});
} finally {
  server.close();
  await rm(temp, { recursive: true, force: true });
}
