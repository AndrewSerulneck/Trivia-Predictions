// Do the first screens a TV shows still animate? (docs/tv-live-game-polish-plan.md Phase CR1.1)
//
// framer hands `initial={false}` of ScreenTransition and TvCarousel down to everything inside their first child, for as
// long as it stays: entrances, beats and loops in there sit at their last frame. This drives the real display in
// Chromium with a mocked state API and checks that each part moves. About 40 seconds.
//
//   npm run build && node --import tsx scripts/verify-tv-first-screen-entrances.mjs
//
// No keys and no database: it refuses to run where a .env file could be loaded.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
// The project's TypeScript loads as CommonJS, so its exports arrive on the default import.
import venueScreenDebug from "../lib/venueScreenDebug.ts";

const { applyVenueScreenDebugMode } = venueScreenDebug;
const PORT = 3117;
const ORIGIN = `http://localhost:${PORT}`;
const VENUE = { id: "brunswick-grove", name: "Brunswick Grove" };

for (const file of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  if (existsSync(file)) throw new Error(`${file} is here. Run this in a checkout without env files.`);
}
if (!existsSync(".next/BUILD_ID")) throw new Error("No production build: run `npm run build` first.");

// ---- Screens: each is (server time, seconds since first served) => the state API's answer ----

const fixture = (mode) => (now) => applyVenueScreenDebugMode({ ok: true, mode: "idle", venue: VENUE, updatedAt: now }, mode, now);
const trivia = (patch, seconds) => (now, age) => ({
  ok: true,
  mode: "live-trivia",
  venue: VENUE,
  liveTrivia: {
    gameId: "g:1", questionsPerRound: 15, phase: "question", roundNumber: 1, totalRounds: 4, category: "Space",
    question: "Which planet is the largest?", media: null, questionIndex: 1, correctAnswer: null, revealEndsAt: null,
    leaderboard: null, ...patch, secondsRemaining: Math.max(0.5, seconds - age),
  },
  categoryBlitz: null,
  idle: null,
  updatedAt: now,
});
const question = (seconds) => trivia({}, seconds);
const roundBreak = trivia({ phase: "intermission", question: null, leaderboard: [] }, 30);
const blitz = (roundId) => (now, age) => {
  const state = fixture("category-blitz")(now);
  return { ...state, categoryBlitz: { ...state.categoryBlitz, roundId, secondsRemaining: 60 - age } };
};
const pickEm = (touchdown) => (now) => {
  const state = fixture("carousel")(now);
  const { games } = state.idle.pickEm;
  const live = games.findIndex((game) => typeof game.homeScore === "number");
  const scored = games.map((game, i) => (touchdown && i === live ? { ...game, homeScore: game.homeScore + 7 } : game));
  return { ...state, idle: { ...state.idle, pickEm: { ...state.idle.pickEm, games: scored }, heldSlide: "pick-em" } };
};

const PANEL = '.flex-1[style*="will-change"]';
const LETTER = '[style*="z-index: 40"]';
const SECONDS = "main section svg + div > span";
const GLOW = '[data-testid="pickem-flash-glow"]';

const CHECKS = [
  ["Live Trivia question after “We're live”", [fixture("live-trivia-pregame"), question(45)], PANEL, 4_000],
  ["Category Blitz letter after “We're live”", [fixture("category-blitz-waiting"), blitz("r1")], LETTER, 4_000],
  ["Last 5 seconds of the first question", [fixture("live-trivia-pregame"), question(9)], SECONDS, 7_500],
  ["Pick 'Em glow, first slide after a game", [question(45), pickEm(false), pickEm(true)], GLOW, 4_000],
  // These work whatever the first screen does: if one fails, this script is out of date.
  ["Control: question after a break", [roundBreak, question(45)], PANEL, 2_500],
  ["Control: Category Blitz letter after results", [fixture("category-blitz-results"), blitz("r2")], LETTER, 3_000],
];

// ---- Run ----

const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.includes("SUPABASE")));
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  env: { ...env, NEXT_TELEMETRY_DISABLED: "1" },
  stdio: "ignore",
});
const browser = await chromium.launch();

const check = async ([name, steps, selector, sampleMs]) => {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  // Ask every 3 s instead of every 10 to 20, so the next screen comes soon.
  await page.addInitScript(() => {
    const wait = window.setTimeout;
    window.setTimeout = (run, ms, ...args) => wait.call(window, run, ms >= 10_000 && ms <= 20_000 ? 3_000 : ms, ...args);
  });
  let step = 0;
  let firstServedAt = null;
  let onServed = null;
  await page.route("**/*", (route) => (new URL(route.request().url()).hostname === "localhost" ? route.continue() : route.abort()));
  await page.route("**/api/venue-screen/state**", async (route) => {
    const now = Date.now();
    firstServedAt ??= now;
    await route.fulfill({ json: steps[step](now, (now - firstServedAt) / 1_000) });
    onServed?.();
  });
  await page.goto(`${ORIGIN}/venue/${VENUE.id}/screen?intro=skip`, { waitUntil: "load" });
  for (; ; step += 1) {
    firstServedAt = null;
    await new Promise((resolve) => (onServed = resolve));
    onServed = null;
    if (step === steps.length - 1) break;
    await page.waitForTimeout(2_500);
  }
  const looks = await page.evaluate(
    async ({ selector: target, sampleMs: length }) => {
      const seen = new Set();
      let samples = 0;
      for (const start = performance.now(); performance.now() - start < length; ) {
        const element = document.querySelector(target);
        if (element) {
          const style = getComputedStyle(element);
          seen.add(`${Number(style.opacity).toFixed(1)} ${style.transform}`);
          samples += 1;
        }
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      return { samples, different: seen.size };
    },
    { selector, sampleMs },
  );
  await context.close();
  const moves = looks.different > 3;
  console.log(`${moves ? "ok  " : "FAIL"} ${name} (${looks.different} different looks in ${looks.samples} frames)`);
  return moves;
};

let passed = true;
try {
  for (let i = 0; i < 150 && !(await fetch(`${ORIGIN}/tv-app`).then((reply) => reply.ok, () => false)); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  const queue = [...CHECKS];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) passed = (await check(next)) && passed;
  };
  await Promise.all([worker(), worker(), worker()]);
} finally {
  await browser.close();
  server.kill();
}
process.exitCode = passed ? 0 : 1;
