/** The victory selfie in real browsers (docs/instagram-growth-plan.md A3): production components and CSS, the real camera
 * code, canvas and fonts. The camera is a stand-in (Chrome's fake device showing a mockup photo). No Next server, no
 * database, and every request that isn't one of our own files or the event log fails the run.
 * Run: node tests/browser/victory-selfie.mjs [folder for screenshots]
 * Not covered: a real phone's permission question, camera speed, share sheet and Instagram. Those are device QA.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";
import sharp from "sharp";

const ORIGIN = "https://player.test";
const PHOTOS = "docs/instagram-growth-plan-mockups/photos";
const TYPES = { ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png", ".css": "text/css" };
const shots = process.argv[2] ?? null;
const temp = await mkdtemp(join(tmpdir(), "victory-selfie-"));

const buildPage = async () => {
  execFileSync(process.execPath, ["node_modules/tailwindcss/lib/cli.js", "-i", "app/globals.css", "-o", join(temp, "styles.css"), "--content", "./components/social-share/*.{ts,tsx},./tests/browser/victory-selfie.fixture.tsx"], { stdio: "pipe" });
  const bundle = await build({
    entryPoints: ["tests/browser/victory-selfie.fixture.tsx"],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    jsx: "automatic",
    define: { "process.env": "{}", "process.env.NODE_ENV": '"development"' },
  });
  const css = await readFile(join(temp, "styles.css"), "utf8");
  const font = '@font-face{font-family:"Nunito";src:url(/fonts/nunito-latin-v1.woff2);font-weight:200 1000}:root{--font-nunito:"Nunito"}';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}${font}</style></head><body><div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`;
};

const openPage = async (browser, html, { width, height, init }) => {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  // Not "**/*": a picture's own blob: address must stay the browser's.
  await page.route(/^https?:/, async (route) => {
    const url = new URL(route.request().url());
    const file = join("public", url.pathname);
    if (url.origin === ORIGIN && TYPES[extname(url.pathname)] && existsSync(file)) return route.fulfill({ contentType: TYPES[extname(url.pathname)], body: await readFile(file) });
    if (url.origin === ORIGIN && route.request().isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: html });
    if (url.pathname === "/api/analytics/events") return route.fulfill({ contentType: "application/json", body: '{"ok":true}' });
    problems.push(`unexpected request: ${route.request().method()} ${url.href.slice(0, 120)}`);
    return route.abort();
  });
  await page.addInitScript(() => {
    window.__shared = [];
    navigator.canShare = () => true;
    navigator.share = async ({ files, text }) => {
      const picture = await createImageBitmap(files[0]);
      window.__shared.push({ width: picture.width, height: picture.height, bytes: files[0].size, name: files[0].name, text });
    };
  });
  if (init) await page.addInitScript(init);
  return { context, page, problems };
};

/** Every visible button is a fair target and nothing sticks out sideways. The rows that scroll sideways may. */
const checkLayout = async (page, label) => {
  const { width, scrollWidth, buttons, small } = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]') ?? document.body;
    const visible = [...dialog.querySelectorAll("button")].filter((button) => button.offsetParent && !button.closest('[aria-label="Share to"], [role="radiogroup"]'));
    return {
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      buttons: visible.map((button) => {
        const { left, right, height } = button.getBoundingClientRect();
        return { name: button.getAttribute("aria-label") ?? button.textContent, left, right, height };
      }),
      small: [...dialog.querySelectorAll("*")].filter((element) => element.childElementCount === 0 && element.textContent.trim() && parseFloat(getComputedStyle(element).fontSize) < 12).map((element) => element.textContent),
    };
  });
  assert(scrollWidth <= width, `${label}: the page is ${scrollWidth}px wide on a ${width}px phone`);
  assert.deepEqual(small, [], `${label}: text under 12px`);
  for (const { name, left, right, height } of buttons) {
    assert(left >= 0 && right <= width + 0.5, `${label}: "${name}" runs off the screen (${Math.round(left)}–${Math.round(right)})`);
    assert(height >= 36, `${label}: "${name}" is ${height}px tall`);
  }
};

const shoot = async (page, name) => {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
};
const button = (page, name) => page.getByRole("dialog").getByRole("button", { name, exact: true });
const ready = (page) => page.waitForFunction(() => [...document.querySelectorAll("button")].some((item) => item.textContent === "Facebook" && !item.disabled));

const withCamera = async (html) => {
  // Chrome's fake camera plays a file of plain (not progressive) JPEGs; one is enough.
  await sharp(join(PHOTOS, "solo.jpg")).jpeg({ progressive: false, quality: 90 }).toFile(join(temp, "camera.mjpeg"));
  const browser = await chromium.launch({
    ...(existsSync("/Applications/Google Chrome.app") ? { channel: "chrome" } : {}),
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${join(temp, "camera.mjpeg")}`],
  });
  try {
    await Promise.all([[320, 568], [350, 760], [390, 844]].map(async ([width, height]) => {
      const { context, page, problems } = await openPage(browser, html, {
        width,
        height,
        // Playing a file, Chrome's fake phone has one camera; say two, so Flip shows. It then answers with the same one.
        init: () => {
          navigator.mediaDevices.enumerateDevices = async () => [{ kind: "videoinput" }, { kind: "videoinput" }];
        },
      });
      await page.goto(`${ORIGIN}/prize`);
      await checkLayout(page, `${width} win screen`);
      await shoot(page, `${width}-1-win`);
      await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
      await page.waitForTimeout(400);
      // Dark words on the light theme's pale page: #334155.
      assert.equal(await page.getByRole("button", { name: "Design a post" }).evaluate((item) => getComputedStyle(item).color), "rgb(51, 65, 85)");
      await shoot(page, `${width}-1-win-light`);
      await page.evaluate(() => document.documentElement.removeAttribute("data-theme"));
      await page.getByRole("button", { name: "Take a victory selfie" }).click();
      await page.waitForFunction(() => document.querySelector("canvas")?.classList.contains("opacity-100"));
      await checkLayout(page, `${width} camera`);
      await shoot(page, `${width}-2-camera`);

      // A real sideways drag over the picture changes the filter.
      const stage = await page.locator(".tp-story-camera-viewport").boundingBox();
      const [x, y] = [stage.x + stage.width / 2, stage.y + stage.height / 2];
      await page.mouse.move(x + 60, y);
      await page.mouse.down();
      await page.mouse.move(x - 60, y, { steps: 5 });
      await page.mouse.up();
      await page.getByRole("radio", { name: "Champion Card", checked: true }).waitFor();
      await page.waitForTimeout(400);
      await shoot(page, `${width}-3-swiped`);

      // The ring is round, on the screen without scrolling, and exactly over the filter that is on.
      const [shutter, chosen] = [await button(page, "Take the picture").boundingBox(), await page.getByRole("radio", { checked: true }).boundingBox()];
      assert.deepEqual([shutter.width, shutter.height, chosen.width, chosen.height], [78, 78, 60, 60], `${width}`);
      assert(shutter.y >= 0 && shutter.y + shutter.height <= height, `${width}: the shutter is off the screen`);
      assert(Math.abs(shutter.x + 39 - chosen.x - 30) < 1.5 && Math.abs(shutter.y + 39 - chosen.y - 30) < 1.5, `${width}: the ring isn't over the filter`);
      // The next one along is on the screen too, and a tap on it chooses it; the last one is an end.
      await page.getByRole("radio", { name: "Bar Print" }).click();
      await page.getByRole("radio", { name: "Bar Print", checked: true }).waitFor();
      await page.waitForTimeout(500);
      await page.getByRole("radiogroup").press("ArrowRight");
      await page.getByRole("radio", { name: "Bar Print", checked: true }).waitFor();
      await button(page, "Flip camera").click();
      await page.waitForFunction(() => [...document.querySelectorAll("button")].some((item) => item.getAttribute("aria-label") === "Take the picture" && !item.disabled));

      await button(page, "Timer, 3 sec").click();
      await button(page, "Take the picture").click();
      await page.getByRole("timer").waitFor();
      await shoot(page, `${width}-4-timer`);
      await ready(page);
      await checkLayout(page, `${width} review`);
      await shoot(page, `${width}-5-review`);

      await page.getByRole("radio", { name: "Bar Print", checked: true }).waitFor();
      // While the row runs on to another filter, the picture of the last one can't be sent.
      const row = page.getByRole("radiogroup");
      const canSend = () => page.evaluate(() => ![...document.querySelectorAll("button")].find(({ textContent }) => textContent === "Facebook").disabled);
      for (const [place, name] of [[1, "Champion Card"], [0, "House Lights"], [2, "Bar Print"]]) {
        await row.evaluate((item, left) => {
          item.style.scrollSnapType = "none";
          let by = 2;
          window.__running = setInterval(() => (item.scrollLeft = left + (by = -by)), 20);
        }, place * 72);
        await page.getByRole("radio", { name, checked: true }).waitFor();
        await page.waitForTimeout(300);
        assert.equal(await canSend(), false, `${width}: ${name} is in the ring over another picture`);
        await row.evaluate((item) => {
          clearInterval(window.__running);
          item.style.scrollSnapType = "";
        });
        await ready(page);
        await page.getByRole("radio", { name, checked: true }).waitFor();
      }
      await button(page, "Post").click();
      await ready(page);
      await shoot(page, `${width}-6-print-post`);
      await button(page, "Instagram Story").click();
      await page.waitForFunction(() => window.__shared.length === 1);
      const [shared] = await page.evaluate(() => window.__shared);
      assert.deepEqual([shared.width, shared.height], [1080, 1350]);
      assert.match(shared.text, /@thepourhouse/);
      await page.getByText(/^Copied @thepourhouse/).or(page.getByText(/^Couldn't copy/)).waitFor();
      await shoot(page, `${width}-7-shared`);

      await button(page, "Retake").click();
      await button(page, "Take the picture").waitFor();
      await button(page, "Design a post").click();
      await ready(page);
      await checkLayout(page, `${width} designs`);
      await shoot(page, `${width}-8-designs`);
      // Leaving the camera turns it off.
      assert.equal(await page.evaluate(() => document.querySelector("video")?.srcObject ?? null), null);
      assert.deepEqual(problems, [], `${width}`);
      await context.close();
    }));
    console.log("Chrome: camera, swipe, timer, review, share, retake and designs at 320, 350 and 390 px");
  } finally {
    await browser.close();
  }
};

/** Safari's engine has no fake camera, so this is the path without one: the player said no. */
const withoutCamera = async (html) => {
  const browser = await webkit.launch();
  try {
    const { context, page, problems } = await openPage(browser, html, {
      width: 390,
      height: 844,
      init: () => {
        Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => { throw new DOMException("no", "NotAllowedError"); } }, configurable: true });
      },
    });
    await page.goto(`${ORIGIN}/win`);
    await page.getByRole("button", { name: "Take a victory selfie" }).click();
    await page.getByText("Camera is off").waitFor();
    await checkLayout(page, "camera off");
    await shoot(page, "safari-1-camera-off");
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Choose a photo").click();
    await (await chooser).setFiles(join(PHOTOS, "group.jpg"));
    await ready(page);
    await checkLayout(page, "chosen photo");
    await shoot(page, "safari-2-photo");
    await button(page, "Facebook").click();
    await page.waitForFunction(() => window.__shared.length === 1);
    const [shared] = await page.evaluate(() => window.__shared);
    assert.deepEqual([shared.width, shared.height], [1080, 1920]);
    assert.doesNotMatch(shared.name, /group/);

    await page.locator('input[type="file"]').setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
    await page.getByText("Couldn't open that photo. Try another.").waitFor();
    assert.deepEqual(problems, []);
    await context.close();
    console.log("Safari's engine: camera refused, a chosen photo is drawn and shared, a broken file says so");
  } finally {
    await browser.close();
  }
};

try {
  if (shots) await mkdir(shots, { recursive: true });
  const html = await buildPage();
  await Promise.all([withCamera(html), withoutCamera(html)]);
} finally {
  await rm(temp, { recursive: true, force: true });
}
