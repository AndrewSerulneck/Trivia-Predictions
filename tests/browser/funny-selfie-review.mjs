/** Shows the problems the F-CR review found (docs/funny-selfie-filters-plan.md §10), in the real share sheet. It prints what
 * happens and judges nothing. F-CR.1 and F-CR.2 move their cases into funny-selfie.mjs as real checks; the last one deletes this.
 * Run: CASE=f1,f2 node tests/browser/funny-selfie-review.mjs [folder for pictures]     (ENGINE=safari for Safari's engine)
 * Cases: f1 f2 f3 f4 f5 f6 f8, and memory (funny filters) or plain (another game) with ROUNDS=10.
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

const open = async (browser, path, { photo = "/photos/solo.jpg", sideways = 0, broken = false, width = 390, height = 844, init = null, before = null } = {}) => {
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
  if (init) await page.addInitScript(init);
  if (before) await before(page, context);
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


const names = (page) => page.evaluate(() => ({ on: document.querySelector('[role="radio"][aria-checked="true"]')?.textContent, row: [...document.querySelectorAll('[role="radio"]')].map((r) => r.textContent), status: document.querySelector('footer [role="status"],footer [role="alert"]')?.textContent ?? "", canShare: [...document.querySelectorAll("button")].some((b) => b.textContent === "Facebook" && !b.disabled) }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (a, b) => a.bytes.equals(b.bytes);

const track = () => {
  window.__m = { workers: 0, ended: 0, urls: 0, gl: [], canvases: [], bitmaps: 0 };
  const W = window.Worker;
  window.Worker = class extends W { constructor(...a) { super(...a); window.__m.workers += 1;  } terminate() { if (!this.__t) { this.__t = true; window.__m.ended += 1; } super.terminate(); } };
  const [c, r] = [URL.createObjectURL, URL.revokeObjectURL];
  URL.createObjectURL = (b) => { window.__m.urls += 1; return c.call(URL, b); };
  URL.revokeObjectURL = (u) => { window.__m.urls -= 1; return r.call(URL, u); };
  const g = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...a) {
    const x = g.apply(this, a);
    if (!this.__seen) { this.__seen = true; window.__m.canvases.push(new WeakRef(this)); }
    if (a[0] === "webgl2" && x && !this.__gl) { this.__gl = true; window.__m.gl.push(new WeakRef(x)); }
    return x;
  };
};

const memory = async (engine, browser, path = "/first") => {
  const funny = path === "/first";
  const { page, problems, close } = await open(browser, path, { init: track });
  await checked(page, funny ? "Crown" : "House Lights");
  const cdp = engine === "chrome" ? await page.context().newCDPSession(page) : null;
  const root = engine === "chrome" ? await browser.newBrowserCDPSession() : null;
  const procs = async () => { if (!root) { const sum = (what) => execFileSync("ps", ["-axo", "rss=,command="], { maxBuffer: 5e7 }).toString().split("\n").filter((l) => l.includes("ms-playwright") && l.includes(what)).reduce((n, l) => n + Math.round(Number(l.trim().split(/\s+/)[0]) / 1024), 0); return { rendererMB: sum("WebContent"), gpuMB: sum("WebKit.GPU") }; } const { processInfo } = await root.send("SystemInfo.getProcessInfo"); const out = {}; for (const { type, id } of processInfo) { let kb = 0; try { kb = Number(execFileSync("ps", ["-o", "rss=", "-p", String(id)]).toString()); } catch {} out[type] = (out[type] ?? 0) + Math.round(kb / 1024); } return { rendererMB: out.renderer, gpuMB: out.GPU }; };
  const rows = [];
  const rounds = Number(process.env.ROUNDS ?? 10);
  for (let round = 1; round <= rounds; round += 1) {
    if (round > 1) { await page.getByRole("button", { name: /^Take a/ }).click(); await checked(page, funny ? "Crown" : "House Lights"); }
    await page.waitForTimeout(500);
    for (const name of funny ? ["Brainiac", "Nerd", "Mad Genius", "Crown"] : ["Champion Card", "Bar Print", "Champion Card", "House Lights"]) { await pick(page, name); await page.waitForTimeout(350); }
    await button(page, "Take the picture").click(); await ready(page);
    await pick(page, funny ? "Nerd" : "Bar Print"); await wait(300); await ready(page);
    await page.getByRole("button", { name: "Close sharing" }).click();
    await page.waitForTimeout(2200);
    if (cdp) await cdp.send("HeapProfiler.collectGarbage"); await wait(300);
    const m = await page.evaluate(() => { const live = window.__m.canvases.map((r) => r.deref()).filter((c) => c && c.width * c.height > 0); return { workersAlive: window.__m.workers - window.__m.ended, urls: window.__m.urls, glAlive: window.__m.gl.map((r) => r.deref()).filter((x) => x && !x.isContextLost()).length, canvases: live.length, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1e6).toFixed(1) : null }; });
    rows.push({ round, ...m, ...(await procs()) });
  }
  console.log(`MEMORY ${engine} ${path}`); console.table(rows); console.log("problems", problems);
  await close();
};

const cases = {
  async f1(browser) {
    const solo = await sharp(join(PHOTOS, "solo.jpg")).resize({ height: 1920 }).toBuffer();
    const { page, close } = await open(browser, "/ninth");
    await checked(page, "Dunce");
    // The photo is 2560 x 1920; a Story shows x 740 to 1820 of it.
    for (const [label, left] of [["face far left", 0], ["face in the middle", 740]]) {
      const buffer = await sharp({ create: { width: 2560, height: 1920, channels: 3, background: "#777" } }).composite([{ input: await sharp(solo).extract({ left: 0, top: 0, width: 1080, height: 1920 }).toBuffer(), left, top: 0 }]).jpeg().toBuffer();
      await page.locator('input[type="file"]').setInputFiles({ name: "wide.jpg", mimeType: "image/jpeg", buffer });
      await wait(1500); await ready(page);
      const pic = await saved(page, `f1-${left}`);
      console.log("F1", label, (await names(page)).on, "status:", (await names(page)).status || "none", "chalkboard:", isBoard(pic.at(0.6, 0.172)));
    }
    await close();
  },
  async f2(browser) {
    const { page, close } = await open(browser, "/first", { init: track });
    await checked(page, "Crown"); await wait(500);
    await button(page, "Take the picture").click(); await ready(page);
    const crown = await saved(page, "f2-before");
    await page.evaluate(() => window.__m.gl.at(-1).deref().getExtension("WEBGL_lose_context").loseContext());
    await button(page, "Post").click(); await wait(800); await ready(page);
    await button(page, "Story").click(); await wait(800); await ready(page);
    const after = await saved(page, "f2-after");
    console.log("F2 after the phone takes the engine:", await names(page), "same crown picture:", same(crown, after));
    await pick(page, "House Lights"); await wait(800); await ready(page);
    console.log("F2 the 'Crown' picture equals House Lights:", same(after, await saved(page, "f2-plain")));
    await close();
  },
  async f3(browser) {
    let go; const gate = new Promise((r) => (go = r));
    const { page, close } = await open(browser, "/first", { before: async (p, c) => { await c.route("**/face_landmarker.task", async (route) => { await gate; await route.continue(); }); } });
    await checked(page, "House Lights");
    const stage = await page.locator(".tp-story-camera-viewport").boundingBox();
    const [x, y] = [stage.x + stage.width / 2, stage.y + stage.height / 2];
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 15, y, { steps: 3 });
    go(); await checked(page, "Crown");
    await page.mouse.move(x - 90, y, { steps: 6 }); await wait(200);
    console.log("F3 while dragging:", (await names(page)).on);
    await page.mouse.up(); await wait(1200);
    console.log("F3 after a swipe of 90 px ->", (await names(page)).on);
    await close();
    // The nudge, on a fresh sheet.
    let go2; const gate2 = new Promise((r) => (go2 = r));
    const b = await open(browser, "/first", { before: async (p, c) => { await c.route("**/face_landmarker.task", async (route) => { await gate2; await route.continue(); }); } });
    await checked(b.page, "House Lights");
    await b.page.mouse.move(x, y); await b.page.mouse.down(); await b.page.mouse.move(x - 15, y, { steps: 3 });
    go2(); await checked(b.page, "Crown"); await b.page.mouse.move(x - 20, y); await b.page.mouse.up(); await wait(1200);
    console.log("F3 after a nudge of 20 px ->", (await names(b.page)).on);
    await b.close();
  },
  async f4(browser) {
    // The worker goes silent, as when the system ends it.
    const init = () => { const post = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { if (window.__dead && m.type === "detect") return; return post.call(this, m, ...r); }; };
    const { page, close } = await open(browser, "/ninth", { init });
    await checked(page, "Dunce"); await wait(500);
    await page.evaluate(() => { window.__dead = true; });
    await wait(300);
    await button(page, "Take the picture").click();
    // No tracker ever answers again, the reopened one included. In funny-selfie.mjs the second one does.
    const start = Date.now();
    await page.waitForFunction(() => [...document.querySelectorAll("button")].some((item) => item.textContent === "Facebook" && !item.disabled), null, { timeout: 40_000 });
    console.log(`F4 can share after ${((Date.now() - start) / 1000).toFixed(1)} s:`, await names(page));
    await close();
  },
  async f5(browser) {
    const init = () => { window.__asked2 = []; const post = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { if (m.type === "load") { this.__d = m.delegate; window.__asked2.push(m.delegate); } if (m.type === "detect" && this.__d === "GPU") { setTimeout(() => this.onmessage({ data: { type: "error", id: m.id, during: "detect", message: "gpu" } })); return; } return post.call(this, m, ...r); }; };
    const { page, close } = await open(browser, "/first", { init });
    await wait(6000);
    console.log("F5 the GPU's searches fail:", await names(page), "trackers asked for:", await page.evaluate(() => window.__asked2));
    await close();
  },
  async f6(browser) {
    const { page, close } = await open(browser, "/ninth");
    await checked(page, "Dunce"); await wait(500);
    await button(page, "Take the picture").click(); await ready(page);
    const dunce = await saved(page, "f6-dunce");
    // A flick, as the browser scrolls it, held in motion.
    await page.getByRole("radiogroup").evaluate((row) => { row.style.scrollSnapType = "none"; let n = 0; const t = setInterval(() => { row.scrollLeft = Math.min(144, (n += 1) * 12) + (n % 2); if (n > 60) clearInterval(t); }, 30); });
    await wait(700);
    const seen = await names(page);
    const shares = await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent === "More"); if (!b) return "no More"; b.click(); return b.disabled; });
    await wait(900);
    const sent = await page.evaluate(() => window.__shared.length ? window.__shared[0] : null);
    console.log("F6 while the row moves:", seen, "More disabled:", shares, "sent the Dunce picture:", sent ? Buffer.from(sent.split(",")[1], "base64").equals(dunce.bytes) : "nothing sent");
    await close();
    // During a share: does the row still change the picture?
    const b = await open(browser, "/ninth", {});
    await checked(b.page, "Dunce"); await wait(500);
    await button(b.page, "Take the picture").click(); await ready(b.page);
    await b.page.evaluate(() => { navigator.share = () => new Promise((r) => (window.__finish = r)); });
    await b.page.getByRole("radiogroup").evaluate((row) => { row.style.scrollSnapType = "none"; row.scrollLeft = 144; });
    await b.page.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.textContent === "More").click());
    await wait(60);
    const during = await b.page.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.textContent === "More").disabled);
    await wait(1200);
    console.log("F6b share sheet still open; More disabled just after:", during, "1.2 s later:", await b.page.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.textContent === "More").disabled), await names(b.page));
    await b.close();
  },
  async f8(browser) {
    const { page, close } = await open(browser, "/first", { before: async (p, c) => { await c.route("**/nerd-head.webp", (r) => r.abort()); } });
    await checked(page, "Crown"); await wait(800);
    console.log("F8 before:", await names(page));
    await pick(page, "Nerd"); await wait(6000);
    console.log("F8 after tapping Nerd, whose picture won't load:", await names(page));
    await close();
  },
};

const only = process.env.CASE?.split(",");
const list = process.env.ENGINE === "safari" ? [["safari", webkit, {}]] : [["chrome", chromium, { ...(existsSync("/Applications/Google Chrome.app") ? { channel: "chrome" } : {}), args: ["--use-angle=metal", "--enable-gpu", "--js-flags=--expose-gc", "--enable-precise-memory-info"] }]];
try {
  if (shots) await mkdir(shots, { recursive: true });
  for (const [engine, type, options] of list) {
    const browser = await type.launch(options);
    for (const [name, run] of Object.entries({ ...cases, memory: (b) => memory(engine, b), plain: (b) => memory(engine, b, "/other") })) {
      if (only && !only.includes(name)) continue;
      try { await run(browser); } catch (error) { console.log(name, "ERROR", error.message.split("\n").slice(0, 4).join(" | ")); }
    }
    await browser.close();
  }
} finally { server.close(); await rm(temp, { recursive: true, force: true }); }
