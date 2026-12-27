/** "Share to social" in real browsers (docs/instagram-growth-plan.md B4): the production sheet, CSS, fonts and drawing code.
 * A small local server stands in for our API and for storage; no Next server, no database.
 * Run: node tests/browser/share-to-social.mjs [folder for screenshots]
 * Not covered: a phone's share sheet, and the Reel on a real phone. Those are device QA.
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
const temp = await mkdtemp(join(tmpdir(), "share-to-social-"));
if (shots) await mkdir(shots, { recursive: true });

execFileSync(process.execPath, ["node_modules/tailwindcss/lib/cli.js", "-i", "app/globals.css", "-o", join(temp, "styles.css"), "--content", "./components/**/*.{ts,tsx},./tests/browser/share-to-social.fixture.tsx"], { stdio: "pipe" });
const bundle = await build({ entryPoints: ["tests/browser/share-to-social.fixture.tsx"], bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic", define: { "process.env.NEXT_PUBLIC_SUPABASE_URL": '""', "process.env.NODE_ENV": '"development"' }, banner: { js: 'var process = { env: { NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED: "true" } };' } });
const css = await readFile(join(temp, "styles.css"), "utf8");
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}@font-face{font-family:"Nunito";src:url(/fonts/nunito-latin-v1.woff2);font-weight:200 1000}:root{--font-nunito:"Nunito"}</style></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>`;

// Every ready-made photo is this one picture: the test is about the screen, not the library.
const stock = await readFile("docs/instagram-growth-plan-mockups/photos/crowd.jpg");
const TYPES = { ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".svg": "image/svg+xml" };
/** Weak Wi-Fi: the bar has a logo, and the first read of the brand and of the logo both fail. */
let weak = null;
const fadeLogo = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><linearGradient id="f" x2="1" y2="1"><stop stop-color="#5b2a86"/><stop offset="1" stop-color="#f08a4b"/></linearGradient></defs><rect width="512" height="512" fill="url(#f)"/><circle cx="256" cy="256" r="150" fill="#fff"/></svg>')).png().toBuffer();
let details = { instagramHandle: "joesbarandgrill", showName: true, showAddress: true, showInstagram: true, address: "48 Mill Street · Riverton, NJ" };

/** Post now: what the stand-in for our routes says is connected, and what was sent to it. */
let social = null;
const readAll = async (request) => {
  const parts = [];
  for await (const part of request) parts.push(part);
  return Buffer.concat(parts);
};
const NOT_CONNECTED = { state: "not_connected" };
const posted = (body) => ({ id: "00000000-0000-4000-8000-000000000001", provider: body.provider, format: body.format, templateId: body.templateId, status: "published", permalink: "https://www.instagram.com/p/abc/", error: null, createdAt: "2026-11-01T12:00:00.000Z" });

const server = createServer((request, response) => void (async () => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname);
  const send = (type, body) => response.writeHead(200, { "Content-Type": type }).end(body);
  const json = (body) => send("application/json", JSON.stringify({ ok: true, ...body }));
  if (path === "/") return send("text/html", html);
  if (path === "/bundle.js") return send("text/javascript", bundle.outputFiles[0].text);
  if (path.endsWith("/share-details")) return json({ details });
  if (path === "/api/owner/social/status") return json({ instagram: social.instagram, facebook: social.facebook, posts: [], postsLeftToday: 10 });
  if (path === "/api/owner/social/posts") {
    social.sent = JSON.parse(String(await readAll(request)));
    return json({ postId: "00000000-0000-4000-8000-000000000001", uploadUrl: `${origin}/upload` });
  }
  if (path === "/upload") {
    social.upload = await readAll(request);
    return json({});
  }
  if (path.endsWith("/publish")) return json({ post: posted(social.sent) });
  if (weak && path.endsWith("/venues/brand")) return weak.brand++ === 0 ? response.writeHead(500).end("{}") : json({ brand: { logo: { path: "v/logo.png", url: `${origin}/v/logo.png` }, photos: [], color: null } });
  // Asked for once per style: all three fail the first time round.
  if (weak && path === "/v/logo.png") return weak.logoFails ? response.writeHead(503).end() : send("image/png", fadeLogo);
  if (path.endsWith("/venues/brand")) return json({ brand: { logo: null, photos: [], color: null } });
  if (path.includes("/_ready/")) return send("image/jpeg", stock);
  const file = await readFile(join("public", path)).catch(() => null);
  return file ? send(TYPES[path.slice(path.lastIndexOf("."))] ?? "application/octet-stream", file) : response.writeHead(404).end();
})().catch((error) => response.writeHead(500).end(String(error))));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const run = async (browser, name, width) => {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true });
  if (name === "chrome") await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && !/favicon/.test(message.location().url) && problems.push(`${message.text()} ${message.location().url}`));
  const shot = async (what) => {
    if (!shots) return;
    await page.setViewportSize({ width, height: 2600 });
    await page.screenshot({ path: join(shots, `${name}-${width}-${what}.png`) });
    await page.setViewportSize({ width, height: 844 });
  };
  /** Nothing sticks out sideways, and no text is under 12px. */
  const sound = async () => {
    const found = await page.evaluate(() => {
      const sheet = document.querySelector('[role="dialog"]');
      const wide = [...sheet.querySelectorAll("*")].filter((node) => {
        const box = node.getBoundingClientRect();
        return box.width > 0 && (box.right > window.innerWidth + 0.5 || box.left < -0.5);
      });
      const small = [...sheet.querySelectorAll("*")].filter((node) => [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim()) && parseFloat(getComputedStyle(node).fontSize) < 12);
      return [...wide.map((node) => `wide: ${node.outerHTML.slice(0, 120)}`), ...small.map((node) => `small: ${node.textContent.slice(0, 60)}`)];
    });
    assert.deepEqual(found, []);
  };
  /** The big picture is drawn and current. */
  const drawn = () => page.waitForFunction(() => {
    const big = document.querySelector('[role="dialog"] img[aria-busy="false"]');
    const small = [...document.querySelectorAll('[role="dialog"] button[aria-label] img')];
    return big?.naturalWidth > 0 && small.length === 3 && small.every((image) => image.naturalWidth > 0 && image.classList.contains("opacity-100"));
  });
  const bigSource = () => page.locator('[role="dialog"] img[aria-busy]').getAttribute("src");
  const changes = async (action) => {
    const before = await bigSource();
    await action();
    await page.waitForFunction((old) => {
      const big = document.querySelector('[role="dialog"] img[aria-busy="false"]');
      return big && big.getAttribute("src") !== old;
    }, before);
    await drawn();
  };

  await page.goto(origin);
  await drawn();
  await sound();
  const thumbs = await page.locator('[role="dialog"] button[aria-label] img').evaluateAll((images) => images.map((image) => Math.round(image.getBoundingClientRect().width)));
  assert.ok(thumbs.every((size) => size >= 80), `thumbnails are big enough to judge: ${thumbs}`);
  await shot("1-open");

  await changes(() => page.getByRole("button", { name: "House card" }).click());
  await page.getByRole("button", { name: /^Story/ }).click();
  await drawn();
  await sound();
  await shot("2-story");

  await page.getByRole("button", { name: "Edit" }).click();
  await sound();
  await shot("3-edit");
  await changes(() => page.getByRole("button", { name: /address/i }).click());
  await changes(() => page.getByRole("button", { name: "Change photo" }).click());
  await changes(() => page.getByRole("button", { name: /What.s on this week/i }).click());
  await page.getByRole("button", { name: /^Post/ }).click();
  await drawn();
  await sound();
  await shot("4-whats-on");

  if (name === "chrome") {
    await page.getByRole("button", { name: "Copy caption" }).click();
    await page.getByText("Copied.").waitFor();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^What.s on this week:/);
  }
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download" }).click()]);
  assert.equal(download.suggestedFilename(), "hightop-whats-on-post.jpg");

  const reel = page.getByRole("button", { name: /^Reel/ });
  const canReel = (await reel.count()) > 0;
  if (canReel) {
    await reel.click();
    await page.getByRole("button", { name: "Make Reel" }).click();
    await page.locator('[role="dialog"] video').waitFor();
    await page.waitForFunction(() => document.querySelector('[role="dialog"] video').readyState >= 1);
    const video = await page.locator('[role="dialog"] video').evaluate((node) => ({ width: node.videoWidth, height: node.videoHeight, seconds: node.duration }));
    assert.deepEqual([video.width, video.height], [1080, 1920]);
    assert.ok(video.seconds > 9 && video.seconds < 16, `Reel length ${video.seconds}`);
    await sound();
    await shot("5-reel");
  }
  // Post now, for one of our own venues: a problem with connecting, then connected and posted.
  assert.equal(await page.getByRole("region", { name: "Post now" }).count(), 0, "no Post now for any other bar");
  const ours = `${origin}/?venue=venue-hightop-test`;
  social = { instagram: NOT_CONNECTED, facebook: NOT_CONNECTED };
  await page.goto(`${ours}&socialVenue=venue-hightop-test&socialResult=no_instagram`);
  await drawn();
  const postNow = page.getByRole("region", { name: "Post now" });
  await postNow.getByRole("alert").waitFor();
  assert.equal(await postNow.getByRole("link").count(), 1);
  assert.match(await postNow.getByRole("link", { name: "Connect again" }).getAttribute("href"), /\/meta\/connect\?venueId=venue-hightop-test$/);
  await sound();
  await shot("6-post-now-problem");

  social = { instagram: { state: "connected", username: "thehightopchallenge" }, facebook: NOT_CONNECTED };
  await page.goto(ours);
  await drawn();
  await postNow.getByRole("button", { name: "Post to Instagram" }).click();
  await postNow.getByRole("button", { name: "Posted to Instagram." }).waitFor();
  assert.deepEqual([social.sent.venueId, social.sent.provider, social.sent.format, social.sent.templateId], ["venue-hightop-test", "instagram", "post", "crowd_sourced"]);
  assert.match(social.sent.caption, /^Crowd Sourced/);
  assert.ok(social.upload.includes(Buffer.from([0xff, 0xd8, 0xff])), "the file sent is a JPEG");
  assert.ok(social.sent.byteSize > 50_000 && social.upload.length >= social.sent.byteSize);
  await sound();
  await shot("7-posted");
  assert.deepEqual(problems, []);
  await context.close();
  console.log(`${name} ${width}: ok, thumbnails ${thumbs.join("/")} px, Reel ${canReel ? "made" : "not offered by this browser"}`);
};

/** What the bar's own is missing is said above Share, never blocks it, and Try again brings it back. */
const runWeak = async (browser, name, width) => {
  weak = { brand: 0, logoFails: true };
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const alert = page.locator('[role="dialog"] [role="alert"]');
  const download = page.getByRole("button", { name: "Download" });
  const settled = () => page.waitForFunction(() => document.querySelectorAll('[role="dialog"] button[aria-label] img.opacity-100').length === 3);
  const shot = async (what) => {
    if (!shots) return;
    await page.setViewportSize({ width, height: 2600 });
    await page.screenshot({ path: join(shots, `${name}-${width}-${what}.png`) });
    await page.setViewportSize({ width, height: 844 });
  };
  await page.goto(origin);
  await alert.waitFor();
  await settled();
  assert.match(await alert.innerText(), /Couldn't load your logo or photos\./);
  assert.ok(await download.isEnabled());
  // The brand loads, but the logo itself doesn't.
  await page.getByRole("button", { name: "Try again" }).click();
  await page.waitForFunction(() => !document.querySelector('[role="dialog"] [role="alert"]'));
  await alert.waitFor();
  await settled();
  assert.equal(weak.brand, 2);
  assert.ok(await download.isEnabled());
  const box = await alert.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= width && box.y < (await download.boundingBox()).y);
  await shot("6-logo-missing");
  weak.logoFails = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await page.waitForFunction(() => !document.querySelector('[role="dialog"] [role="alert"]'));
  await settled();
  assert.equal(await alert.count(), 0);
  assert.ok(await download.isEnabled());
  await shot("7-logo-back");
  await context.close();
  weak = null;
  console.log(`${name} ${width}: weak connection ok`);
};

try {
  // Google Chrome when it is installed: the bundled Chromium can't encode H.264, so no Reel could be checked.
  const chrome = await chromium.launch({ channel: "chrome" }).catch(() => null);
  const desktop = chrome ?? (await chromium.launch());
  await run(desktop, "chrome", 390);
  await runWeak(desktop, "chrome", 390);
  await desktop.close();
  const safari = await webkit.launch();
  await run(safari, "webkit", 350);
  await runWeak(safari, "webkit", 350);
  await safari.close();
} finally {
  server.close();
  await rm(temp, { recursive: true, force: true });
}
