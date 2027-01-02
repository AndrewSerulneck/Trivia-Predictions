// The QR check (docs/tv-live-game-polish-plan.md Phase 6): every venue display screen in Chromium at 1920×1080 and
// 1280×720, with the longest questions, answers and names, fed by a mocked state API. On each one:
//   - exactly one QR is on screen;
//   - no words, picture or list row sits under it or its label;
//   - the code can be read back from a screenshot.
//
//   npm run build && node --import tsx scripts/verify-venue-screen-qr.mjs [--shots dir] [--only text]
//
// No keys and no database: it refuses to run where a .env file could be loaded, and the page uses a built-in venue.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import jsQR from "jsqr";
import { chromium } from "playwright";
import sharp from "sharp";
// The project's TypeScript loads as CommonJS, so its exports arrive on the default import.
import appDownloadLink from "../lib/appDownloadLink.ts";
import questionMedia from "../lib/questionMedia.ts";
import venueScreenDebug from "../lib/venueScreenDebug.ts";
import venueScreenTiming from "../lib/venueScreenTiming.ts";

const { APP_DOWNLOAD_URL } = appDownloadLink;
const { toQuestionMedia } = questionMedia;
const { applyVenueScreenDebugMode } = venueScreenDebug;
const { CROWD_SOURCED_DEBUG_SCENES, TV_EMPTY_CHANNEL_DEBUG_MODES } = venueScreenTiming;

const PORT = 3107;
const ORIGIN = `http://localhost:${PORT}`;
const VENUE = { id: "brunswick-grove", name: "Brunswick Grove" };
const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
];
/** After the screen is served: the "We're live" takeover, entrances and the longest play have finished. */
const SETTLE_MS = 6_000;

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : fallback;
};
const SHOTS = arg("shots", null);
const ONLY = arg("only", "");

for (const file of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  if (existsSync(file)) throw new Error(`${file} is here. Run this in a checkout without env files.`);
}
if (!existsSync(".next/BUILD_ID")) throw new Error("No production build: run `npm run build` first.");

// ---- The longest content there is ----

const LIVE_QUESTIONS = readdirSync("data/live-trivia/categories", { recursive: true })
  .filter((file) => String(file).endsWith(".json"))
  .flatMap((file) => {
    const json = JSON.parse(readFileSync(path.join("data/live-trivia/categories", String(file)), "utf8"));
    return Array.isArray(json) ? json : (json.questions ?? []);
  });
const longest = (values) => values.reduce((best, value) => (String(value ?? "").length > best.length ? String(value) : best), "");
const LONG_QUESTION = longest(LIVE_QUESTIONS.map((q) => q.question));
const LONG_ANSWER = longest(LIVE_QUESTIONS.map((q) => q.answer));
const LONG_CATEGORY = longest(LIVE_QUESTIONS.map((q) => q.category));
const MANIFEST = Object.values(JSON.parse(readFileSync("data/live-trivia/question-media.json", "utf8")));
// A small copy of our own (photos that stay linked have no file here), with the longest credit line.
const PICTURE = toQuestionMedia(
  `/question-media/${MANIFEST.find((entry) => entry.file).file}`,
  longest(MANIFEST.map((entry) => entry.credit)),
  "contain",
);
const BLITZ_CATEGORIES = Object.values(JSON.parse(readFileSync("data/category-blitz/category-pool.json", "utf8")).categories)
  .flat()
  .map((entry) => entry.text)
  .sort((a, b) => b.length - a.length)
  .slice(0, 6);
const NAMES = ["Wwwwwwwwwwwwwwww", "Maximilian_the_3rd", "barstool_bob", "Jordan P.", "Lee W.", "Casey B.", "Riley M.", "Sam K."];
/** The longest a survey question may be (lib/crowdSourced/survey/rules.ts). */
const SURVEY_QUESTION = "Name something people always say they will do after just one more drink, and then never get around to doing at all?".padEnd(
  120,
  "?",
);

// ---- Screens ----

const fixture = (mode, now) => applyVenueScreenDebugMode({ ok: true, mode: "idle", venue: VENUE, updatedAt: now }, mode, now);

const leaderboard = NAMES.map((username, i) => ({ rank: i + 1, username, points: 1290 - i * 90 }));

const liveTrivia = (patch) => (now) => {
  const state = fixture("live-trivia", now);
  return {
    ...state,
    liveTrivia: {
      ...state.liveTrivia,
      phase: "question",
      roundNumber: 3,
      totalRounds: 8,
      category: LONG_CATEGORY,
      question: LONG_QUESTION,
      media: null,
      correctAnswer: null,
      secondsRemaining: 45,
      leaderboard: null,
      ...patch,
    },
  };
};

const blitz = (mode) => (now) => {
  const state = fixture(mode, now);
  return {
    ...state,
    categoryBlitz: {
      ...state.categoryBlitz,
      categories: BLITZ_CATEGORIES,
      leaderboard: state.categoryBlitz.leaderboard ? leaderboard : state.categoryBlitz.leaderboard,
    },
  };
};

const crowd = (mode) => (now, servedAt) => {
  const state = fixture(mode, servedAt);
  const tv = state.crowdSourced;
  if (tv.kind !== "game") return { ...state, updatedAt: now };
  const { view } = tv;
  return {
    ...state,
    updatedAt: now,
    crowdSourced: {
      ...tv,
      serverNowMs: now,
      view: {
        ...view,
        board: view.board ? { ...view.board, question: SURVEY_QUESTION } : view.board,
        closing: view.closing ? { ...view.closing, question: SURVEY_QUESTION } : view.closing,
      },
    },
  };
};

const plain = (mode) => (now, servedAt) => ({ ...fixture(mode, servedAt), updatedAt: now });

const SCENES = [
  { name: "live trivia question", screen: liveTrivia({}) },
  { name: "live trivia picture question", screen: liveTrivia({ media: PICTURE }), picture: true },
  { name: "live trivia last seconds", screen: liveTrivia({ secondsRemaining: 9 }) },
  { name: "live trivia answer", screen: liveTrivia({ phase: "reveal", correctAnswer: LONG_ANSWER, secondsRemaining: 7 }) },
  { name: "live trivia picture answer", screen: liveTrivia({ phase: "reveal", correctAnswer: LONG_ANSWER, media: PICTURE, secondsRemaining: 7 }), picture: true },
  { name: "live trivia round break", screen: liveTrivia({ phase: "intermission", question: null, leaderboard, secondsRemaining: 525 }) },
  { name: "live trivia final standings", screen: liveTrivia({ phase: "final", question: null, leaderboard, secondsRemaining: 525 }) },
  { name: "live trivia pre-game", screen: plain("live-trivia-pregame") },
  { name: "category blitz round", screen: blitz("category-blitz") },
  { name: "category blitz results", screen: blitz("category-blitz-results") },
  { name: "category blitz waiting", screen: plain("category-blitz-waiting") },
  { name: "snatchphrase puzzle", screen: plain("snatchphrase") },
  { name: "snatchphrase solved", screen: plain("snatchphrase-solved") },
  { name: "snatchphrase standings", screen: plain("snatchphrase-standings") },
  { name: "snatchphrase waiting", screen: plain("snatchphrase-waiting") },
  ...[...CROWD_SOURCED_DEBUG_SCENES, "night"].map((scene) => ({ name: `crowd sourced ${scene}`, screen: crowd(`crowd-sourced-${scene}`) })),
  { name: "crowd sourced turn", screen: crowd("crowd-sourced") },
  ...TV_EMPTY_CHANNEL_DEBUG_MODES.map((mode) => ({
    name: mode.replaceAll("-", " "),
    query: `?mode=${mode}&intro=skip`,
    screen: plain(mode),
    settle: 2_500,
  })),
  ...["next", "pick-em", "all-time", "prizes", "crowd-sourced", "app"].map((slide) => ({
    name: `slide ${slide}`,
    query: `?mode=carousel&slide=${slide}&intro=skip`,
    screen: plain("carousel"),
    // The Pick 'Em and Play Crowd Sourced slides carry their own, larger code.
    settle: 2_500,
  })),
].filter(({ name }) => new RegExp(ONLY).test(name));

// ---- The checks, in the page ----

const measure = () => {
  const QR_SELECTOR = ["app-download-qr", "tv-cs-join-qr", "tv-crowd-sourced-qr", "tv-pickem-qr"].map((id) => `[data-testid="${id}"]`).join(",");
  const shows = (element) => {
    let opacity = 1;
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.visibility === "hidden" || style.display === "none") return false;
      opacity *= Number(style.opacity);
    }
    return opacity > 0.05;
  };
  const codes = [...document.querySelectorAll(QR_SELECTOR)].filter(shows);
  if (codes.length !== 1) return { codes: codes.length, covered: [], box: null };
  const code = codes[0];
  const dock = code.closest('[data-testid="tv-app-dock"]') ?? code;
  const box = dock.getBoundingClientRect();
  // Only what can be seen counts: a rolling score keeps its other digits above and below, cut off.
  const visible = (rect, element) => {
    let { left, top, right, bottom } = rect;
    for (let node = element; node; node = node.parentElement) {
      if (getComputedStyle(node).overflow === "visible") continue;
      const clip = node.getBoundingClientRect();
      [left, top, right, bottom] = [Math.max(left, clip.left), Math.max(top, clip.top), Math.min(right, clip.right), Math.min(bottom, clip.bottom)];
    }
    return { left, top, right, bottom };
  };
  const under = (rect, element) => {
    const { left, top, right, bottom } = visible(rect, element);
    return right > left && bottom > top && left < box.right - 1 && right > box.left + 1 && top < box.bottom - 1 && bottom > box.top + 1;
  };
  const covered = [];
  const main = document.querySelector("main");
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    // A screen's own code has its label beside it.
    if (!node.textContent.trim() || dock.contains(element) || code.parentElement.contains(element) || element.closest("title,style") || !shows(element)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    if ([...range.getClientRects()].some((rect) => under(rect, element))) covered.push(`"${node.textContent.trim().slice(0, 40)}"`);
  }
  for (const element of main.querySelectorAll("img, video, figure, li, [data-fit-keep], [data-banner], [data-slot]")) {
    if (dock.contains(element) || !shows(element)) continue;
    if (under(element.getBoundingClientRect(), element.parentElement)) covered.push(`<${element.tagName.toLowerCase()}> ${element.textContent.trim().slice(0, 30)}`);
  }
  const plate = code.getBoundingClientRect();
  return { codes: 1, covered, box: { x: plate.x, y: plate.y, width: plate.width, height: plate.height } };
};

const readCode = async (png, box) => {
  const { data, info } = await sharp(png)
    .extract({ left: Math.max(0, Math.floor(box.x)), top: Math.max(0, Math.floor(box.y)), width: Math.ceil(box.width), height: Math.ceil(box.height) })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? null;
};

// ---- Run ----

const startServer = async () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.includes("SUPABASE")));
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    env: { ...env, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i += 1) {
    if (server.exitCode !== null) break;
    const up = await fetch(`${ORIGIN}/tv-app`).then((r) => r.ok, () => false);
    if (up) return server;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  server.kill();
  throw new Error(`The app didn't start on port ${PORT}.`);
};

const check = async (browser, size, scene) => {
  const context = await browser.newContext({ viewport: size });
  try {
    const page = await context.newPage();
    // An idle screen asks for the first time after 20 s. Here it asks at once.
    await page.addInitScript(() => {
      const { setTimeout: wait } = window;
      window.setTimeout = (run, ms, ...args) => wait.call(window, run, ms === 20_000 ? 300 : ms, ...args);
    });
    await page.route("**/*", (route) => (new URL(route.request().url()).hostname === "localhost" ? route.continue() : route.abort()));
    let servedAt = null;
    let served;
    const first = new Promise((resolve) => (served = resolve));
    await page.route("**/api/venue-screen/state**", async (route) => {
      servedAt ??= Date.now();
      await route.fulfill({ json: scene.screen(Date.now(), servedAt) });
      served();
    });
    await page.goto(`${ORIGIN}/venue/${VENUE.id}/screen${scene.query ?? "?intro=skip"}`, { waitUntil: "load" });
    const asked = await Promise.race([first.then(() => true), page.waitForTimeout(20_000).then(() => false)]);
    if (!asked) return ["the screen never asked for its state"];
    await page.waitForTimeout(scene.settle ?? SETTLE_MS);
    const result = await page.evaluate(measure);
    const png = await page.screenshot();
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      await sharp(png).toFile(path.join(SHOTS, `${scene.name.replace(/\W+/g, "-")}-${size.width}.png`));
    }
    const problems = [];
    if (scene.picture && !(await page.locator("[data-question-media] img").count())) problems.push("the picture didn't load");
    if (result.codes !== 1) problems.push(`${result.codes} QR codes`);
    if (result.covered.length) problems.push(`under the QR: ${[...new Set(result.covered)].join(", ")}`);
    if (result.box) {
      const read = await readCode(png, result.box);
      // Codes that join a game carry their own address; the app's must be exactly ours.
      if (!read) problems.push("the code can't be read");
      else if (!read.startsWith(APP_DOWNLOAD_URL) && !scene.name.startsWith("crowd sourced lobby") && !/slide (pick-em|crowd-sourced)|rematch/.test(scene.name)) {
        problems.push(`the code says ${read}`);
      }
    }
    return problems;
  } finally {
    await context.close();
  }
};

const server = await startServer();
let browser;
let failures = 0;
try {
  browser = await chromium.launch();
  // Four screens at a time: each waits out its own entrance, so one by one it takes minutes.
  const queue = [...SCENES];
  const next = async () => {
    for (let scene = queue.shift(); scene; scene = queue.shift()) {
      const results = await Promise.all(SIZES.map((size) => check(browser, size, scene)));
      results.forEach((problems, i) => {
        if (!problems.length) return;
        failures += 1;
        console.log(`FAIL ${scene.name} at ${SIZES[i].width}×${SIZES[i].height}: ${problems.join("; ")}`);
      });
      if (results.every((problems) => !problems.length)) console.log(`ok   ${scene.name}`);
    }
  };
  await Promise.all(Array.from({ length: 4 }, next));
} finally {
  await browser?.close();
  server.kill();
}
console.log(failures ? `${failures} failed` : `${SCENES.length} screens at ${SIZES.length} sizes: one QR each, nothing under it`);
process.exit(failures ? 1 : 0);
