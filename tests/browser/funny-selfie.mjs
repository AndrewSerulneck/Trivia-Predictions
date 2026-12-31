/** The funny selfie filters in the real share sheet (docs/funny-selfie-filters-plan.md F2), in Chrome and Safari's engine:
 * the real tracker, drawings, camera code and components. The camera is a stand-in: a moving, AI-made photo. It also breaks
 * things on purpose (F-CR.1): the graphics engine, the tracker and a download, one at a time. And it swipes at bad moments (F-CR.2).
 * Run: node tests/browser/funny-selfie.mjs [folder for pictures]     (about a minute and a half; needs a computer with a real GPU)
 * ENGINE=chrome or ENGINE=safari runs one of the two. CASE=arriving,moving runs only those of `failures`, `swiping` and `clips`.
 * With CASE=clip, SLOW=4 makes the processor (not the graphics chip) four times slower.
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
import { ALL_FORMATS, BufferSource, Input } from "mediabunny";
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
  // Cameras that are on.
  window.__cameras = 0;
  navigator.canShare = () => true;
  navigator.share = async ({ files }) => {
    const reader = new FileReader();
    reader.readAsDataURL(files[0]);
    await new Promise((done) => (reader.onload = done));
    window.__shared.push(reader.result);
  };
  const image = new Image();
  if (photo) image.src = photo;
  const getUserMedia = async ({ video }) => {
    window.__asked.push(video.width.ideal);
    if (photo) await image.decode();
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
    window.__cameras += 1;
    let on = true;
    const off = () => { clearInterval(timer); window.__cameras -= on ? 1 : 0; on = false; };
    // One that is on and never gives a picture.
    if (photo === "") {
      const silent = new MediaStream();
      silent.getTracks = () => [{ stop: off }];
      return silent;
    }
    const stream = canvas.captureStream(30);
    const [track] = stream.getVideoTracks();
    const stop = track.stop.bind(track);
    track.stop = () => { off(); stop(); };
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

/** Ways to break what the filters need, for `failures`. */
const breakable = () => {
  window.__engines = [];
  window.__trackers = [];
  // "gpu": the graphics chip loads the tracker, then can't search. A tracker in `__silent` never answers again.
  window.__failing = "";
  window.__silent = null;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const context = getContext.apply(this, args);
    if (args[0] === "webgl2" && context && !window.__engines.includes(context)) window.__engines.push(context);
    return context;
  };
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (message, ...rest) {
    if (message.type === "load") window.__trackers.push({ worker: this, delegate: message.delegate });
    if (message.type === "detect") {
      if (this === window.__silent) return;
      const { delegate } = window.__trackers.find(({ worker }) => worker === this);
      if (window.__failing === "gpu" && delegate === "GPU") {
        setTimeout(() => this.onmessage({ data: { type: "error", id: message.id, during: "detect", message: "gpu" } }));
        return;
      }
    }
    post.call(this, message, ...rest);
  };
};

const open = async (browser, path, { photo = "/photos/solo.jpg", sideways = 0, broken = false, width = 390, height = 844, block = null, hold = null } = {}) => {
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
  if (block) await context.route(block, (route) => route.abort());
  // Files matching `hold.files` wait for `hold.until`.
  if (hold) await context.route(hold.files, async (route) => { await hold.until; await route.continue(); });
  await page.addInitScript(fakeCamera, { photo, sideways });
  await page.addInitScript(breakable);
  await page.goto(`${site}${path}`);
  await page.getByRole("button", { name: /^Take a/ }).click();
  if (photo) await page.waitForFunction(() => document.querySelector("canvas")?.classList.contains("opacity-100"));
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

const FUNNY = ["Crown", "Brainiac", "Nerd", "Mad Genius", "House Lights", "Champion Card", "Bar Print"];
const message = (page) => page.getByText("No face found.").count();
/** When something breaks the player is told the truth and can still share (docs/funny-selfie-filters-plan.md §10). */
const failures = {
  // R1: a wide photo whose only face is outside the picture, then one with the face in it.
  outside: async (engine, browser) => {
    const { page, problems, close } = await open(browser, "/ninth");
    await checked(page, "Dunce");
    const person = await sharp(join(PHOTOS, "solo.jpg")).resize({ height: 1920 }).toBuffer();
    const wide = async (left) => {
      const buffer = await sharp({ create: { width: 2560, height: 1920, channels: 3, background: "#777" } }).composite([{ input: await sharp(person).extract({ left: 0, top: 0, width: 1080, height: 1920 }).toBuffer(), left, top: 0 }]).jpeg().toBuffer();
      await page.locator('input[type="file"]').setInputFiles({ name: "wide.jpg", mimeType: "image/jpeg", buffer });
    };
    await wide(0);
    await page.getByText("No face found.").waitFor();
    await ready(page);
    assert(!isBoard((await saved(page, `${engine}-face-outside`)).at(0.6, 0.172)));
    await wide(740);
    await until("the face in the picture is found", async () => (await message(page)) === 0);
    await ready(page);
    assert(isBoard((await saved(page, `${engine}-face-inside`)).at(0.6, 0.172)), "a face in the picture lost its filter");
    assert.deepEqual(problems, []);
    await close();
  },
  // R2: the phone takes the graphics engine, three times in one evening. The picture stays the picture.
  lost: async (engine, browser) => {
    const { page, problems, close } = await open(browser, "/first");
    await checked(page, "Crown");
    await button(page, "Take the picture").click();
    await ready(page);
    const crown = await saved(page, `${engine}-before-loss`);
    for (const time of [1, 2, 3]) {
      const engines = await page.evaluate((time) => {
        const now = Date.now.bind(Date);
        if (time > 1) Date.now = () => now() + 60_000;
        window.__engines.at(-1).getExtension("WEBGL_lose_context").loseContext();
        return window.__engines.length;
      }, time);
      await page.waitForFunction((engines) => window.__engines.length > engines, engines);
      await ready(page);
      await button(page, "Post").click();
      await ready(page);
      await button(page, "Story").click();
      await ready(page);
      await checked(page, "Crown");
      assert((await saved(page, `${engine}-after-loss-${time}`)).bytes.equals(crown.bytes), `loss ${time} changed the picture`);
    }
    assert.deepEqual([await looks(page), problems], [FUNNY, []]);
    await close();
  },
  // R4: the tracker stops answering just before the picture is taken.
  silent: async (engine, browser) => {
    const { page, problems, close } = await open(browser, "/ninth");
    await until("the chalkboard is drawn", async () => isBoard(await live(page, 0.3, 0.172)));
    await page.evaluate(() => (window.__silent = window.__trackers.at(-1).worker));
    await button(page, "Take the picture").click();
    await ready(page);
    await checked(page, "Dunce");
    assert(isBoard((await saved(page, `${engine}-after-silence`)).at(0.3, 0.172)));
    assert.deepEqual([await message(page), problems], [0, []]);
    await close();
  },
  // R5: the graphics chip can't search, so the plain processor does.
  chip: async (engine, browser) => {
    const { page, problems, close } = await open(browser, "/first");
    await checked(page, "Crown");
    const already = await page.evaluate(() => { window.__failing = "gpu"; return window.__trackers.map(({ delegate }) => delegate); });
    // An engine without a graphics chip for the tracker has moved on by itself.
    if (already.at(-1) === "GPU") await page.waitForFunction(() => window.__trackers.at(-1).delegate === "CPU");
    await button(page, "Take the picture").click();
    await ready(page);
    await checked(page, "Crown");
    const asked = await page.evaluate(() => window.__trackers.map(({ delegate }) => delegate));
    assert.deepEqual([asked, await looks(page), await message(page), problems], [["GPU", "CPU"], FUNNY, 0, []]);
    await saved(page, `${engine}-plain-processor`);
    await close();
  },
  // R8: one filter's drawing doesn't come. Only that filter is missing, and it can be tried again.
  drawing: async (engine, browser) => {
    const { page, problems, close } = await open(browser, "/first", { block: "**/nerd-head.webp" });
    await checked(page, "Crown");
    await pick(page, "Nerd");
    await checked(page, "Nerd");
    await checked(page, "Crown");
    await button(page, "Take the picture").click();
    await ready(page);
    await pick(page, "Nerd");
    await checked(page, "House Lights");
    await ready(page);
    await page.context().unroute("**/nerd-head.webp");
    await pick(page, "Nerd");
    await checked(page, "Nerd");
    await ready(page);
    await page.waitForTimeout(500);
    await checked(page, "Nerd");
    await saved(page, `${engine}-nerd-came`);
    assert.deepEqual([await looks(page), problems], [FUNNY, []]);
    await close();
  },
};

/** The row, moved the way a flick leaves it: still running after the finger has gone. */
const flick = (page, places) => page.getByRole("radiogroup").evaluate((row, to) => {
  row.style.scrollSnapType = "none";
  let n = 0;
  const step = () => {
    row.scrollLeft = Math.min(to, (n += 1) * 12) + (n % 2);
    if (window.__flicking && n < 400) requestAnimationFrame(step);
    else row.style.scrollSnapType = "";
  };
  window.__flicking = true;
  step();
}, places * 72);
const shareButton = (page, name) => page.evaluate((name) => {
  const item = [...document.querySelectorAll("button")].find(({ textContent }) => textContent === name);
  const open = !item.disabled;
  item.click();
  return open;
}, name);

/** Swiping never lands on the wrong filter or sends the wrong picture, effects stay off faces, and the camera is let go. */
const swiping = {
  // R3: the funny filters arrive while a finger is on the picture.
  arriving: async (engine, browser) => {
    for (const [end, name] of [[20, "House Lights"], [90, "Champion Card"]]) {
      let go;
      const { page, problems, close } = await open(browser, "/first", { hold: { files: "**/face_landmarker.task", until: new Promise((done) => (go = done)) } });
      await checked(page, "House Lights");
      const stage = await page.locator(".tp-story-camera-viewport").boundingBox();
      const [x, y] = [stage.x + stage.width / 2, stage.y + stage.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 15, y, { steps: 3 });
      go();
      await radio(page, "Crown").waitFor();
      await checked(page, "House Lights");
      await page.mouse.move(x - end, y, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(700);
      await checked(page, name);
      assert.deepEqual([await looks(page), problems], [FUNNY, []]);
      await close();
    }
  },
  // R6: More is tapped while the row still runs; then a share opens under a running row.
  moving: async (engine, browser) => {
    const { page, problems, close } = await open(browser, "/ninth");
    await until("the chalkboard is drawn", async () => isBoard(await live(page, 0.3, 0.172)));
    await button(page, "Take the picture").click();
    await ready(page);
    const dunce = await saved(page, `${engine}-before-flick`);
    await flick(page, 2);
    await checked(page, "House Lights");
    assert.equal(await shareButton(page, "More"), false, "the Dunce picture can be sent as House Lights");
    await page.evaluate(() => (window.__flicking = false));
    await page.waitForTimeout(400);
    await ready(page);
    assert.equal(await page.evaluate(() => window.__shared.length), 0);
    assert(!dunce.bytes.equals((await saved(page, `${engine}-after-flick`)).bytes));
    await button(page, "More").click();
    await page.waitForFunction(() => window.__shared.length === 1);

    // While the phone's share sheet is open, the picture stays what it was.
    await pick(page, "Dunce");
    await page.waitForTimeout(500);
    await ready(page);
    await page.evaluate(() => { navigator.share = () => new Promise((done) => (window.__finish = done)); });
    await page.getByRole("radiogroup").evaluate((row) => { row.style.scrollSnapType = "none"; row.scrollLeft = 20; });
    assert.equal(await shareButton(page, "More"), true);
    await page.getByRole("radiogroup").evaluate((row) => { row.scrollLeft = 144; });
    await page.waitForTimeout(500);
    await checked(page, "Dunce");
    assert.equal(await page.getByRole("radiogroup").evaluate((row) => { row.style.scrollSnapType = ""; return row.scrollLeft; }), 0);
    await page.evaluate(() => window.__finish());
    await ready(page);
    assert((await saved(page, `${engine}-after-share`)).bytes.equals(dunce.bytes), "sharing changed the picture");
    assert.deepEqual(problems, []);
    await close();
  },
  // R7: four friends and Confetti. Where the back row's faces are, the picture is the same with and without it.
  group: async (engine, browser) => {
    const { page, problems, close } = await open(browser, "/first", { photo: "/photos/group.jpg" });
    await checked(page, "Crown");
    // A photo has the four looked for everywhere, which one camera picture hasn't.
    await page.locator('input[type="file"]').setInputFiles(join(PHOTOS, "group.jpg"));
    await ready(page);
    await pick(page, "Nerd");
    await page.waitForTimeout(400);
    await ready(page);
    for (const size of ["Story", "Post"]) {
      await button(page, size).click();
      await ready(page);
      const plain = await saved(page, `${engine}-group-${size}`);
      for (const effects of [["Confetti"], ["Fireworks", "Clapping"]]) {
        for (const name of effects) await button(page, name).click();
        await ready(page);
        const lively = await saved(page, `${engine}-group-${size}-${effects[0]}`);
        const [zoom, up] = size === "Story" ? [1, 0] : [0.72, 40];
        for (const [x, y, scale] of [[250, 350, 1.3], [705, 370, 1.3], [300, 870, 1.4], [790, 890, 1.4]]) {
          for (let dx = -55; dx <= 55; dx += 5) for (let dy = -55; dy <= 95; dy += 5) {
            const at = [(540 + (x + dx * scale - 540) * zoom) / plain.width, ((y + dy * scale) * zoom - up) / plain.height];
            const [now, before] = [lively.at(...at), plain.at(...at)];
            // The graphics chip may round a few points differently from one drawing to the next.
            assert(now.every((value, i) => Math.abs(value - before[i]) < 25), `${size}: ${effects} on the face at ${x}, ${y}: ${now} was ${before}`);
          }
        }
        assert(!lively.bytes.equals(plain.bytes), "no effects at all");
        for (const name of effects) await button(page, name).click();
        await ready(page);
      }
    }
    assert.deepEqual(problems, []);
    await close();
  },
  // R10: closed while the camera has no picture yet.
  closing: async (engine, browser) => {
    const { page, problems, close } = await open(browser, "/other", { photo: "" });
    await page.waitForFunction(() => window.__cameras === 1);
    const after = await page.evaluate(async () => {
      document.querySelector('[aria-label="Close sharing"]').click();
      await new Promise((done) => setTimeout(done, 100));
      return window.__cameras;
    });
    assert.deepEqual([after, problems], [0, []]);
    await close();
  },
};

/** The finished clip: its bytes read back, and its color at a place `t` seconds in. */
const madeClip = async (page, name) => {
  const src = await page.waitForFunction(() => { const video = document.querySelector('[role="dialog"] video[src^="blob:"]'); return video?.readyState >= 2 && video.src; }, null, { timeout: 15_000 });
  const url = await page.evaluate(async (src) => {
    const reader = new FileReader();
    reader.readAsDataURL(await (await fetch(src)).blob());
    await new Promise((done) => (reader.onload = done));
    return reader.result;
  }, await src.jsonValue());
  const bytes = Buffer.from(url.split(",")[1], "base64");
  if (shots) await writeFile(join(shots, `${name}.mp4`), bytes);
  const input = new Input({ source: new BufferSource(bytes), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  const { packetCount } = await track.computePacketStats();
  const at = (t, x, y) => page.evaluate(async ([t, x, y]) => {
    const video = document.querySelector('[role="dialog"] video[src^="blob:"]');
    video.pause();
    video.currentTime = t;
    await new Promise((done) => (video.onseeked = done));
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [1080, 1920];
    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0, 1080, 1920);
    return [...context.getImageData(x * 1080, y * 1920, 1, 1).data.slice(0, 3)];
  }, [t, x, y]);
  const seconds = await track.computeDuration();
  return { size: [track.displayWidth, track.displayHeight], codec: track.codec, seconds, bytes: bytes.length, sound: (await input.getAudioTracks()).length, smooth: (packetCount - 30) / (seconds - 1), at };
};

/** V1: a few moving seconds of the live picture. */
const clips = {
  clip: async (engine, browser) => {
    const other = await open(browser, "/other");
    assert.equal(await button(other.page, "Clip").count(), 0);
    await other.close();
    const { page, problems, close } = await open(browser, "/ninth");
    await until("the chalkboard is drawn", async () => isBoard(await live(page, 0.3, 0.172)));
    if (process.env.SLOW && engine === "chrome") await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.SLOW) });
    await button(page, "Clip").click();
    const speeds = [];
    const film = async (name) => {
      await button(page, "Record a clip").click();
      await button(page, "Stop recording").waitFor();
      await page.waitForTimeout(1200);
      const before = await page.evaluate(() => [window.__drawn, performance.now()]);
      await page.waitForTimeout(1500);
      const after = await page.evaluate(() => [window.__drawn, performance.now()]);
      await shoot(page, `${engine}-filming-${name}`);
      const clip = await madeClip(page, `${engine}-clip-${name}`);
      speeds.push(`${name} ${clip.smooth.toFixed(0)}/s (${(((after[0] - before[0]) * 1000) / (after[1] - before[1])).toFixed(0)}/s on screen, ${(clip.bytes / 1e6).toFixed(1)} MB)`);
      assert.deepEqual([clip.size, clip.codec, clip.sound], [[1080, 1920], "avc", 0]);
      assert(clip.seconds > 4.2 && clip.seconds < 4.8, `${clip.seconds} s`);
      return clip;
    };
    const dunce = await film("Dunce");
    for (const t of [0, 2, 4.3]) assert(isBoard(await dunce.at(t, 0.3, 0.172)), `the filter is missing at ${t} s`);
    await shoot(page, `${engine}-clip-review`);
    assert.deepEqual([await page.getByRole("radio").count(), await button(page, "Post").count(), await button(page, "Confetti").count(), await message(page)], [0, 0, 0, 0]);
    await button(page, "More").click();
    await page.waitForFunction(() => window.__shared.length === 1);
    assert.match(await page.evaluate(() => window.__shared[0].slice(0, 30)), /^data:video\/mp4/);
    await button(page, "Retake").click();
    await until("the live picture comes back", async () => isBoard(await live(page, 0.3, 0.172)));
    for (const name of ["Empty Head", "House Lights"]) {
      await pick(page, name);
      await page.waitForTimeout(700);
      await film(name);
      await button(page, "Retake").click();
      await page.waitForTimeout(300);
    }
    // Stopped at once: nothing is kept and nothing is wrong. Then a picture, as before.
    await button(page, "Record a clip").click();
    await button(page, "Stop recording").click();
    await button(page, "Record a clip").waitFor();
    assert.equal(await page.getByRole("alert").count(), 0);
    await button(page, "Clip").click();
    await button(page, "Take the picture").click();
    await ready(page);
    // The drawing engine goes in the middle of a clip: no clip without its filter.
    await pick(page, "Dunce");
    await ready(page);
    await button(page, "Retake").click();
    await button(page, "Clip").click();
    await button(page, "Record a clip").click();
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__engines.at(-1).getExtension("WEBGL_lose_context").loseContext());
    await page.getByText("That didn't work. Try again.").waitFor();
    assert.equal(await page.locator('[role="dialog"] video[src^="blob:"]').count(), 0);
    assert.deepEqual(problems, []);
    await close();
    console.log(`${engine} clips: ${speeds.join(", ")}`);
  },
};

const run = async (engine, type, options) => {
  const browser = await type.launch(options);
  const only = process.env.CASE?.split(",");
  try {
    if (only) {
      for (const [name, check] of Object.entries({ ...failures, ...swiping, ...clips })) if (only.includes(name)) await check(engine, browser);
      console.log(`${engine}: ${only} passed`);
      return;
    }
    // One at a time: together they would share the graphics chip and measure each other.
    const speeds = await winner(engine, browser);
    await ninth(engine, browser);
    await without(browser);
    for (const check of [...Object.values(failures), ...Object.values(swiping), ...Object.values(clips)]) await check(engine, browser);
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
