#!/usr/bin/env node
/**
 * Draws the bars' posts (docs/instagram-growth-plan.md Phase B2) with the REAL code and checks them. No database, no .env.local.
 *
 *   npm run posts:preview             → tmp/post-previews/<sheet>.jpg, and every picture full size in tmp/post-previews/pictures/
 *   npm run posts:preview -- colors   → only that sheet (trivia, whats-on, games, artwork, prizes, words, ready-photos, colors, logos, white-photo)
 *   npm run posts:preview -- reel     → the Reels: frames of each style, and (Chrome installed) one MP4 per style
 *   npm run posts:preview -- webkit   → the same in Safari's engine, in tmp/post-previews-webkit/
 *   npm run posts:preview -- server   → each picture drawn again by the server's code (lib/promo/server/renderPromoJpeg.ts) and
 *                                       compared: tmp/post-previews/server-worst.jpg shows the least alike, browser | server | difference
 *
 * Fails when a line comes out wider than the layout planned, or when words don't read (4.5:1, or 3:1 for big titles) on the
 * pixels really behind them. The stand-in bar photos are the mockups'; our ready-made ones are downloaded once from public storage.
 */
const { mkdirSync, readFileSync, writeFileSync, existsSync } = require("node:fs");
const { extname, join } = require("node:path");
const esbuild = require("esbuild");
const { chromium, webkit } = require("playwright");
const sharp = require("sharp");

const ROOT = join(__dirname, "..");
const WEBKIT = process.argv.includes("webkit");
const OUT = join(ROOT, "tmp", WEBKIT ? "post-previews-webkit" : "post-previews");
const READY = join(ROOT, "tmp", "ready-photos");
const MOCK_PHOTOS = join(ROOT, "docs", "instagram-growth-plan-mockups", "photos");
const STORAGE = "https://pkmxupsayzshvpirkaav.supabase.co/storage/v1/object/public/venue-brand";
// https: the browser only encodes video on a secure page.
const ORIGIN = "https://posts.local";
const PAGES = 6;
const SERVER = process.argv.includes("server");
const ONLY = process.argv.slice(2).filter((arg) => arg !== "webkit" && arg !== "server");
/**
 * The most a server picture may differ from the browser's: the mean per color channel (0-255), and the same in its most different
 * 45-pixel square, where a missing letter or sign would show. Just above what letter edges and lamps in a photo reach (2.4 and 30);
 * without one typeface it is 13 and 171, without the drawn artwork 60 and 224.
 */
const SERVER_LIMITS = { mean: 2.6, square: 32 };

const ENTRY = `
import { buildPostLayout } from "@/lib/promo/posts/buildPost";
import { postPhotoChoices } from "@/lib/promo/posts/postPhotos";
import { encodeReel, prepareReel } from "@/lib/promo/promoReelRender";
import { reelHoldStartS } from "@/lib/promo/promoReel";
import { renderPost } from "@/lib/promo/posts/postRender";
import { gameSubject, whatsOnSubject } from "@/lib/promo/posts/postWords";
import { POST_FORMATS, POST_STYLE_IDS } from "@/lib/promo/posts/postTypes";
import { READY_PHOTOS } from "@/lib/promo/readyPhotos";
import { PROMO_TEMPLATES, promoTemplateFor } from "@/lib/promo/promoTemplates";
import { prizesOf } from "@/tests/helpers/postPrizes";
import { measurePictureText, pictureFontOf } from "@/lib/socialShare/pictureFonts";
import { renderStoryImage } from "@/lib/socialShare/storyCanvas";
import { contrastRatio } from "@/lib/venueBrand";
import { readLogoLook } from "@/lib/promo/posts/logoLook";

const STYLES = POST_STYLE_IDS;
const joes = { name: "Joe's Bar and Grill", address: "48 Mill Street · Riverton, NJ", handle: "joesbarandgrill" };
const long = { name: "The Greater Riverton Valley Brewing Company and Kitchen", address: "11827 Old Riverton Turnpike Suite 204 · Upper Riverton Township, PA", handle: "greaterrivertonbrewingcompany1" };
const short = { name: "Rex", address: null, handle: null };
const gift = { headline: "$50 gift card", inSentence: "a $50 gift card", howToWin: "Win the Live Trivia game" };
const points = { headline: "Free appetizer", inSentence: "a free appetizer", howToWin: "Earn 500 points in Live Trivia" };
const places = { headline: "20% off your whole order", inSentence: "20% off your whole order", howToWin: "Finish at the top of Live Trivia this week · Top 3 win" };
const wordy = { headline: "Two tickets to the New Year's Eve dinner party", inSentence: "two tickets to the New Year's Eve dinner party", howToWin: "Finish at the top of Live Trivia this week · Top 3 win" };
const thursday = { days: "Every Thursday", time: "8 PM" };
const trivia = (when, prizes) => gameSubject(promoTemplateFor("live_trivia"), when, prizes);
/** Any game with its own "when" and up to \`count\` of its real prizes, from the prize registry. */
const about = (game, count = 1, skip = 0) => gameSubject(game, game.standingWhen ? { days: game.standingWhen, time: null } : thursday, prizesOf(game.game).slice(skip, skip + count));
const usual = trivia(thursday, [gift]);
const row = (day, name, time) => ({ day, name, time });
const week = whatsOnSubject([row("Wed", "Crowd Sourced", "8 PM"), row("Thu", "Live Trivia", "8 PM"), row("Daily", "Category Blitz", "Any time"), row("Weekly", "NFL Pick 'Em", null)], "this week");
const month = whatsOnSubject([row("Tue & Thu", "Live Trivia", "8:30 PM"), row("Wednesdays", "Crowd Sourced", "10:30 PM"), row("Sep 16", "Category Blitz", "9 PM"), row("Daily", "Snatchphrase", "Any time"), row("Weekly", "Super Bowl Squares", null), row("Weekly", "Pick 'Em", null)], "in September");
const mock = (id) => ({ id, own: true, src: "/mock/" + id + ".jpg", focus: { x: 0.5, y: id === "crowd" ? 0.35 : 0.5 } });
const logo = (id) => "/logos/" + id + ".png";
/** Ready-made photos from number "skip" on; add() picks them for each style. */
const ready = (subject, skip = 0) => (style) => postPhotoChoices(subject, style, [], "").slice(skip);
const all = [];
const add = (sheet, name, job, styles = STYLES, formats = POST_FORMATS) => {
  for (const format of formats) for (const style of styles) all.push({ sheet, name: name + "-" + style + "-" + format, format, style, bar: joes, color: null, logoUrl: null, photos: [], subject: usual, ...job, ...(typeof job.photos === "function" ? { photos: job.photos(style) } : {}) });
};
for (const [design, subject] of [["trivia", usual], ["whats-on", week]]) {
  const own = [mock(design === "trivia" ? "crowd" : "bar")];
  add(design, "logo-photo", { subject, logoUrl: logo("badge-white"), photos: own });
  add(design, "logo-only", { subject, logoUrl: logo("badge-white"), photos: ready(subject) });
  add(design, "photo-only", { subject, photos: own });
  add(design, "neither", { subject, photos: ready(subject, 1) });
}
for (const game of PROMO_TEMPLATES) {
  const subject = about(game);
  add("games", game.game, { subject, logoUrl: logo("badge-white"), photos: ready(subject) });
  if (game.game !== "live_trivia") add("artwork", game.game, { subject });
  const prizes = prizesOf(game.game);
  if (prizes.length === 0) continue;
  add("prizes", game.game + "-3", { subject: about(game, 3, 7), photos: ready(subject, 1), color: "#1f6feb" });
  add("prizes", game.game + "-all", { bar: long, subject: about(game, 6, 12), photos: ready(subject, 2), logoUrl: logo("wordmark") });
}
add("artwork", "trivia", {});
add("artwork", "whats-on", { subject: week });
add("words", "long-bar", { bar: long, photos: ready(usual), subject: trivia({ days: "Every Mon, Wed, Thu, Fri & Sat", time: "11:30 PM" }, [places]) });
add("words", "long-bar-logo", { bar: long, logoUrl: logo("wordmark"), photos: ready(usual), subject: trivia({ days: "Wednesday, Sep 30", time: "10:30 AM" }, [wordy]) });
add("words", "three-prizes", { photos: ready(usual), logoUrl: logo("badge-white"), subject: trivia(thursday, [gift, points, places]) });
add("words", "five-prizes", { bar: long, photos: ready(usual), subject: trivia(thursday, [wordy, places, points, gift, gift]) });
// The extra line a very long name gets; 68 letters is what Full Photo holds under a logo.
add("words", "huge-name", { bar: { ...long, name: "The Greater Riverton Valley Brewing Company Kitchen Taphouse and Old Fashioned Supper Club" }, photos: ready(usual), subject: trivia(thursday, [gift]) });
add("words", "very-long-name-logo", { bar: { ...long, name: "The Greater Riverton Valley Brewing Company Kitchen and Old Taphouse" }, logoUrl: logo("badge-white"), photos: ready(usual), subject: trivia(thursday, [gift]) });
add("words", "bare", { bar: short, photos: ready(usual), subject: trivia({ days: "Every day", time: "8 PM" }, []) });
add("words", "month", { bar: long, subject: month, logoUrl: logo("badge-white"), photos: ready(month) });
for (const photo of READY_PHOTOS) for (const game of PROMO_TEMPLATES.filter(({ venueKey }) => photo.games.includes(venueKey))) add("ready-photos", photo.id + "-" + game.game, { subject: about(game, 0), photos: [{ id: photo.id, own: false, src: "/storage/v1/object/public/venue-brand/_ready/" + photo.id + ".jpg", focus: { x: photo.focus.x / 100, y: photo.focus.y / 100 } }], logoUrl: null }, STYLES.filter((style) => style !== "full-photo" || !photo.windowOnly), ["post"]);
for (const color of ["#0b1f4b", "#c8102e", "#ffd100", "#1f6feb", "#7a7a7a", "#f5f0e1", "#111111", "#00a86b", "#ff6fb5"]) add("colors", color.slice(1), { color, logoUrl: logo("badge-white"), photos: [mock("crowd")] }, STYLES, ["post"]);
for (const id of ["badge-white", "badge-dark", "badge-boxed", "wordmark", "wordmark-pale", "tiny", "gradient", "photo"]) add("logos", id, { logoUrl: logo(id), photos: [mock("bar")] }, STYLES, ["post"]);
add("white-photo", "one", { photos: [{ id: "white", own: true, src: "/white.png", focus: { x: 0.5, y: 0.5 } }] }, ["full-photo"]);
add("white-photo", "list", { subject: week, color: "#1f6feb", logoUrl: logo("badge-white"), photos: [{ id: "white", own: true, src: "/white.png", focus: { x: 0.5, y: 0.5 } }] }, ["full-photo"]);

const only = ${JSON.stringify(ONLY)};
const jobs = all.filter(({ sheet }) => only.length === 0 || only.includes(sheet));
const toDataUrl = (blob) => new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });
const picture = (src) => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
const hex = (r, g, b) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

const logoOf = async (src) => {
  const image = await picture(src);
  const c = document.createElement("canvas"); c.width = image.naturalWidth; c.height = image.naturalHeight;
  const x = c.getContext("2d"); x.drawImage(image, 0, 0);
  return { src, width: c.width, height: c.height, look: readLogoLook(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height) };
};

window.postJobs = () => jobs;

window.renderPosts = async (part, parts) => {
  const out = [];
  const ruler = document.createElement("canvas").getContext("2d");
  for (let index = part; index < jobs.length; index += parts) {
    const { sheet, name, ...job } = jobs[index];
    const { blob, photo } = await renderPost(job);
    const problems = [];
    if (job.photos.length > 0 && !photo) problems.push("no photo loaded");
    const { spec } = buildPostLayout({ ...job, logo: job.logoUrl ? await logoOf(job.logoUrl) : null, photo });
    // The same picture without its words, to read what is really behind them.
    const bare = await createImageBitmap(await renderStoryImage({ spec: { ...spec, textBlocks: [] }, outputType: "image/jpeg", quality: 0.95 }));
    const canvas = document.createElement("canvas"); canvas.width = spec.width; canvas.height = spec.height;
    const pixels = canvas.getContext("2d", { willReadFrequently: true }); pixels.drawImage(bare, 0, 0);
    for (const block of spec.textBlocks) {
      if (block.opacity != null || block.text.length === 1) continue;
      const { id, weight, px } = pictureFontOf(block.font);
      ruler.font = block.font;
      ruler.letterSpacing = (block.letterSpacing ?? 0) + "px";
      const real = ruler.measureText(block.text).width;
      const planned = measurePictureText(block.text, id, weight, px, block.letterSpacing) * 1.02;
      if (real > planned + 1) problems.push("wider than planned: " + block.text + " " + Math.round(real) + " > " + Math.round(planned));
      if ((block.maxLines ?? 1) === 1 && real > block.maxWidth + 1) problems.push("squeezed: " + block.text);
      const width = Math.min(block.maxWidth, real);
      const left = Math.max(0, block.align === "center" ? block.x - width / 2 : block.align === "right" ? block.x - width : block.x);
      const top = Math.max(0, block.y - px * 0.72);
      const height = px * 0.72 + (block.lineHeight ?? px) * ((block.maxLines ?? 1) - 1);
      const { data } = pixels.getImageData(left, top, Math.max(1, width), Math.max(1, height));
      const ratios = [];
      for (let i = 0; i < data.length; i += 4 * 97) ratios.push(contrastRatio(block.color.toLowerCase(), hex(data[i], data[i + 1], data[i + 2])));
      ratios.sort((a, b) => a - b);
      const low = ratios[Math.floor(ratios.length * 0.02)];
      if (low < (px >= 84 ? 3 : 4.5)) problems.push("hard to read (" + low.toFixed(1) + "): " + block.text);
    }
    out.push({ index, sheet, name, problems, data: await toDataUrl(blob) });
  }
  return out;
};

/**
 * One Reel per style and kind of post: its frames as a contact sheet; how far the held frame is from the Story post (0 = the same
 * picture) and the last moving frame from the held one (mean difference per color channel, 0-255); and, once per style, the MP4.
 */
window.renderReels = async (encode) => {
  const out = [];
  for (const [id, subject, extra] of [["prize", usual, {}], ["whats-on", week, { logoUrl: logo("badge-white") }], ["no-photo", about(promoTemplateFor("prop_bingo"), 0), { photos: () => [] }]]) {
    for (const style of STYLES) {
      const post = { style, subject, bar: joes, color: null, logoUrl: null, ...extra, photos: extra.photos ? [] : ready(subject)(style) };
      const scene = await prepareReel({ post, musicId: "game-night-beat" });
      const { plan } = scene;
      const hold = reelHoldStartS(plan);
      const frame = (t, width = 270) => {
        const c = document.createElement("canvas"); c.width = width; c.height = (width * 16) / 9;
        const x = c.getContext("2d", { willReadFrequently: true }); x.setTransform(width / 1080, 0, 0, width / 1080, 0, 0); scene.draw(x, t);
        return c;
      };
      const difference = (a, b) => {
        const [p, q] = [a, b].map((c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data);
        let sum = 0;
        for (let i = 0; i < p.length; i += 4) sum += Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]);
        return sum / ((p.length / 4) * 3);
      };
      const still = await createImageBitmap((await renderPost({ ...post, format: "story" })).blob);
      const reference = document.createElement("canvas"); reference.width = 270; reference.height = 480;
      reference.getContext("2d").drawImage(still, 0, 0, 270, 480);

      const times = [0, 0.5, 1.2, 3.3, ...(plan.prize ? [plan.prize[0] + 0.25, plan.prize[0] + 1] : []), plan.end[0] + 0.2, plan.durationS - 0.05];
      const sheet = document.createElement("canvas"); sheet.width = times.length * 280; sheet.height = 480;
      const context = sheet.getContext("2d");
      times.forEach((t, index) => context.drawImage(frame(t), index * 280, 0));

      const sound = await scene.mix();
      const result = { name: id + "-" + style, sheet: sheet.toDataURL("image/jpeg", 0.88), held: difference(frame(hold), reference), seam: difference(frame(hold - 1 / 30), frame(hold)), seconds: sound.duration };
      const full = document.createElement("canvas"); full.width = 1080; full.height = 1920;
      const fullContext = full.getContext("2d");
      const started = performance.now();
      for (let i = 0; i < 90; i += 1) scene.draw(fullContext, i / 10);
      fullContext.getImageData(0, 0, 1, 1);
      result.frameMs = (performance.now() - started) / 90;
      if (encode && id === "prize") {
        try {
          const blob = await encodeReel(scene);
          result.mp4 = await toDataUrl(blob);
        } catch (error) {
          result.mp4Error = String(error && error.message);
        }
      }
      out.push(result);
    }
  }
  return out;
};
`;

const MIME = { ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2" };

/** Stand-in logos: see-through white and dark, one saved on a white box, wide wordmarks, a tiny one, and two that fill the file (a fade, a photo). */
const makeLogos = async () => {
  const badge = (color, extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-20 -20 240 240">${extra}<g fill="none" stroke="${color}"><circle cx="100" cy="100" r="96" stroke-width="6"/><circle cx="100" cy="100" r="70" stroke-width="3"/></g><text x="100" y="118" font-family="Georgia" font-weight="700" font-size="52" text-anchor="middle" fill="${color}">Joe’s</text></svg>`;
  const wordmark = (color) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="130" viewBox="0 0 512 130"><text x="256" y="92" font-family="Georgia" font-weight="700" font-size="76" text-anchor="middle" fill="${color}">Riverton Ales</text></svg>`;
  const svgs = {
    "badge-white": badge("#ffffff"),
    "badge-dark": badge("#1c2b4a"),
    "badge-boxed": badge("#8a1c1c", '<rect x="-20" y="-20" width="240" height="240" fill="#ffffff"/>'),
    wordmark: wordmark("#c8102e"),
    "wordmark-pale": wordmark("#f4e3b2"),
    gradient: badge("#ffffff", '<defs><linearGradient id="fade" x2="1" y2="1"><stop stop-color="#5b2a86"/><stop offset="1" stop-color="#f08a4b"/></linearGradient></defs><rect x="-20" y="-20" width="240" height="240" fill="url(#fade)"/>'),
  };
  const logos = Object.fromEntries(await Promise.all(Object.entries(svgs).map(async ([id, svg]) => [id, await sharp(Buffer.from(svg)).png().toBuffer()])));
  const photo = await sharp(join(MOCK_PHOTOS, "crowd.jpg")).resize(512, 512).composite([{ input: logos["badge-white"] }]).png().toBuffer();
  return { ...logos, photo, tiny: await sharp(Buffer.from(svgs["badge-dark"])).resize(56).png().toBuffer() };
};

const readyPhoto = async (name) => {
  const file = join(READY, name);
  if (!existsSync(file)) {
    const response = await fetch(`${STORAGE}/_ready/${name}`);
    if (!response.ok) return null;
    writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  return readFileSync(file);
};

/** Every picture drawn by the server's code, beside the browser's. */
const compareWithServer = async (pictures, jobs, bytesAt) => {
  const { renderPromoJpeg } = require("@/lib/promo/server/renderPromoJpeg");
  const fetchPicture = async (src) => {
    const bytes = await bytesAt(src);
    if (!bytes) throw new Error(`no picture at ${src}`);
    return bytes;
  };
  const SQUARES = { width: 24, height: 30 };
  const results = [];
  const times = [];
  const compare = async ({ index, sheet, name, bytes }) => {
    const started = performance.now();
    const { jpeg } = await renderPromoJpeg(jobs[index], fetchPicture);
    times.push(performance.now() - started);
    const difference = await sharp(bytes).composite([{ input: jpeg, blend: "difference" }]).removeAlpha().png({ compressionLevel: 0 }).toBuffer();
    const [{ channels }, squares] = await Promise.all([
      sharp(difference).stats(),
      sharp(difference).resize({ ...SQUARES, fit: "fill", kernel: "cubic" }).greyscale().raw().toBuffer(),
    ]);
    const mean = channels.reduce((sum, channel) => sum + channel.mean, 0) / channels.length;
    results.push({ name: `${sheet}-${name}`, mean, square: Math.max(...squares), size: jpeg.length, bytes, jpeg, difference: squares.length ? difference : null });
    // Only the worst are shown; the rest would fill the memory.
    results.sort((a, b) => b.square - a.square || b.mean - a.mean);
    for (const result of results.slice(12)) result.bytes = result.jpeg = result.difference = null;
  };
  const queue = [...pictures];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await compare(next);
  }));

  const shown = results.filter(({ jpeg }) => jpeg);
  const thumbs = (await Promise.all(shown.map(({ bytes, jpeg, difference }) => Promise.all([bytes, jpeg, difference].map((input) => sharp(input).resize({ width: 330, height: 413, fit: "contain" }).toBuffer()))))).flat();
  await sharp({ create: { width: 2 * 3 * 340, height: Math.ceil(shown.length / 2) * 423, channels: 3, background: "#808080" } })
    .composite(thumbs.map((input, index) => ({ input, left: (index % 6) * 340, top: Math.floor(index / 6) * 423 })))
    .jpeg({ quality: 88 })
    .toFile(join(OUT, "server-worst.jpg"));
  const bad = results.filter(({ mean, square }) => mean > SERVER_LIMITS.mean || square > SERVER_LIMITS.square);
  for (const { name, mean, square } of bad) console.log(`BAD server ${name}: mean ${mean.toFixed(2)}, worst square ${square}`);
  const most = (key) => Math.max(0, ...results.map((result) => result[key]));
  times.sort((a, b) => a - b);
  console.log(`server: ${results.length} drawn, ${bad.length} unlike the browser's; most different: mean ${most("mean").toFixed(2)}, square ${most("square")}; largest ${(most("size") / 1e6).toFixed(2)} MB; middle time ${Math.round(times[times.length >> 1] ?? 0)} ms, four at once`);
  if (bad.length > 0) process.exitCode = 1;
};

(async () => {
  mkdirSync(join(OUT, "pictures"), { recursive: true });
  mkdirSync(READY, { recursive: true });
  const [bundle, logos, white] = await Promise.all([
    esbuild.build({
      stdin: { contents: ENTRY, resolveDir: ROOT, loader: "ts" },
      bundle: true,
      write: false,
      format: "iife",
      platform: "browser",
      tsconfig: join(ROOT, "tsconfig.json"),
      define: { "process.env.NEXT_PUBLIC_SUPABASE_URL": '""', "process.env.NODE_ENV": '"production"' },
      banner: { js: "var process = { env: {} };" },
      logLevel: "error",
    }),
    makeLogos(),
    sharp({ create: { width: 1600, height: 1600, channels: 3, background: "#ffffff" } }).png().toBuffer(),
  ]);
  /** The file at an address the pictures use, or a falsy value. */
  const bytesAt = async (path) => {
    const name = path.slice(path.lastIndexOf("/") + 1);
    if (path === "/white.png") return white;
    if (path.startsWith("/logos/")) return logos[name.replace(".png", "")];
    if (path.startsWith("/mock/")) return readFileSync(join(MOCK_PHOTOS, name));
    if (path.includes("/_ready/")) return readyPhoto(name);
    return existsSync(join(ROOT, "public", path)) && readFileSync(join(ROOT, "public", path));
  };
  // Google Chrome when it is installed: the bundled Chromium can't encode H.264, so no MP4 could be checked.
  const chrome = WEBKIT ? null : await chromium.launch({ channel: "chrome" }).catch(() => null);
  const browser = chrome ?? (await (WEBKIT ? webkit : chromium).launch());
  try {
    const openPage = async () => {
      const page = await browser.newPage();
      page.on("pageerror", (error) => console.error("page error:", error.message));
      await page.route(`${ORIGIN}/**`, async (route) => {
        const path = decodeURIComponent(new URL(route.request().url()).pathname);
        if (path === "/") return route.fulfill({ contentType: "text/html", body: '<!doctype html><meta charset="utf-8"><script src="/bundle.js"></script>' });
        if (path === "/bundle.js") return route.fulfill({ contentType: "text/javascript", body: bundle.outputFiles[0].text });
        const body = await bytesAt(path);
        return body ? route.fulfill({ contentType: MIME[extname(path)] ?? "application/octet-stream", body }) : route.fulfill({ status: 404, body: "" });
      });
      await page.goto(`${ORIGIN}/`);
      return page;
    };
    const pages = await Promise.all(Array.from({ length: PAGES }, openPage));
    const done = (await Promise.all(pages.map((page, part) => page.evaluate(([a, b]) => window.renderPosts(a, b), [part, PAGES])))).flat();
    done.sort((a, b) => a.index - b.index);
    const pictures = done.map((entry) => ({ ...entry, bytes: Buffer.from(entry.data.split(",")[1], "base64") }));
    for (const { sheet, name, bytes } of pictures) writeFileSync(join(OUT, "pictures", `${sheet}-${name}.jpg`), bytes);
    const bad = pictures.filter(({ problems }) => problems.length > 0);
    for (const { sheet, name, problems } of bad) console.log(`BAD ${sheet}-${name}  ${problems.join("; ")}`);
    await Promise.all(
      [...new Set(pictures.map(({ sheet }) => sheet))].flatMap((sheet) =>
        ["post", "story"].map(async (format) => {
          const list = pictures.filter((entry) => entry.sheet === sheet && entry.name.endsWith(format));
          if (list.length === 0) return;
          const [cellW, cellH, columns] = [330, format === "post" ? 413 : 587, Math.min(list.length > 120 ? 12 : 6, list.length)];
          const thumbs = await Promise.all(list.map(({ bytes }) => sharp(bytes).resize({ width: cellW }).toBuffer()));
          await sharp({ create: { width: columns * (cellW + 10), height: Math.ceil(list.length / columns) * (cellH + 10), channels: 3, background: "#808080" } })
            .composite(thumbs.map((input, index) => ({ input, left: (index % columns) * (cellW + 10), top: Math.floor(index / columns) * (cellH + 10) })))
            .jpeg({ quality: 88 })
            .toFile(join(OUT, `${sheet}-${format}.jpg`));
        }),
      ),
    );
    const largest = Math.max(0, ...pictures.map(({ bytes }) => bytes.length));
    console.log(`${pictures.length} posts drawn, ${bad.length} with problems, largest ${(largest / 1e6).toFixed(2)} MB → ${OUT}`);
    if (bad.length > 0) process.exitCode = 1;
    if (SERVER) return await compareWithServer(pictures, await pages[0].evaluate(() => window.postJobs()), bytesAt);

    if (ONLY.length === 0 || ONLY.includes("reel")) {
      const reels = await pages[0].evaluate((encode) => window.renderReels(encode), Boolean(chrome) || WEBKIT);
      const bytesOf = (url) => Buffer.from(url.split(",")[1], "base64");
      for (const reel of reels) {
        writeFileSync(join(OUT, `reel-${reel.name}.jpg`), bytesOf(reel.sheet));
        if (reel.mp4) writeFileSync(join(OUT, `reel-${reel.name}.mp4`), bytesOf(reel.mp4));
        const mp4 = reel.mp4 ? `, MP4 ${(bytesOf(reel.mp4).length / 1e6).toFixed(2)} MB` : reel.mp4Error ? `, no MP4: ${reel.mp4Error}` : "";
        console.log(`reel ${reel.name}: held frame vs Story post ${reel.held.toFixed(2)}, seam ${reel.seam.toFixed(2)}, ${reel.seconds} s, ${reel.frameMs.toFixed(1)} ms a frame${mp4}`);
        // The held frame is a lossless copy of the post; the reference went through JPEG and was shrunk once.
        if (reel.held > 4 || reel.seam > 4) {
          console.log(`BAD reel-${reel.name}: the Reel doesn't end on the post`);
          process.exitCode = 1;
        }
      }
    }
  } finally {
    await browser.close();
  }
})();
