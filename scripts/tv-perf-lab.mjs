// TV smoothness lab (docs/tv-live-game-polish-plan.md Phase 1): the venue display in Chromium at 1920×1080 with the
// CPU slowed 6×, fed made-up screens by a mocked state API. It records frame rate, worst frame, long tasks and layout
// counts per scene.
//
// Use it to compare before and after a change ON THE SAME COMPUTER. It can't reproduce a Fire Stick's graphics chip,
// so it never proves the plan's targets. Headless Chromium draws at the computer's own screen rate (120 a second on
// some Macs, 60 on a stick), so compare `slowFrames` and `worstFrameMs` before `fps`.
//
//   npm run build && node --import tsx scripts/tv-perf-lab.mjs [--runs 3] [--out file.json] [--shots dir]
//
// No keys and no database: it refuses to run where a .env file could be loaded, and the page uses a built-in venue.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
// The project's TypeScript loads as CommonJS, so its exports arrive on the default import.
import liveTriviaShared from "../lib/liveTriviaShared.ts";
import questionMedia from "../lib/questionMedia.ts";
import venueScreenDebug from "../lib/venueScreenDebug.ts";

const { REVEAL_HOLD_SECONDS } = liveTriviaShared;
const { toQuestionMedia } = questionMedia;
const { applyVenueScreenDebugMode } = venueScreenDebug;

const PORT = 3107;
const ORIGIN = `http://localhost:${PORT}`;
const VENUE = { id: "brunswick-grove", name: "Brunswick Grove" };
const CPU_SLOWDOWN = 6;
/** A frame this long missed at least one 60-a-second refresh. */
const SLOW_FRAME_MS = 25;
/** The largest map in the question bank (a 3.6 MB drawing), as a game shows it: our small copy. */
const PICTURE = JSON.parse(readFileSync("data/live-trivia/question-media.json", "utf8"))["/maps/geography-map-maine.svg"];

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : fallback;
};
const RUNS = Math.max(1, Number(arg("runs", 3)));
const OUT = arg("out", null);
const SHOTS = arg("shots", null);

for (const file of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  if (existsSync(file)) throw new Error(`${file} is here. Run the lab in a checkout without env files.`);
}
if (!existsSync(".next/BUILD_ID")) throw new Error("No production build: run `npm run build` first.");

// ---- Screens ----

const question = (patch = {}) => ({
  phase: "question",
  roundNumber: 2,
  totalRounds: 4,
  category: "World Geography",
  question: "Which US state, highlighted on this map, has the most miles of coastline on the Atlantic Ocean?",
  media: null,
  questionIndex: 3,
  correctAnswer: null,
  secondsRemaining: 45,
  revealEndsAt: null,
  leaderboard: null,
  ...patch,
});

const leaderboard = ["Maya R.", "Dre T.", "Sam K.", "Jordan P.", "Lee W.", "Casey B.", "Riley M."].map((username, i) => ({
  rank: i + 1,
  username,
  points: 90 - i * 9,
}));

const liveTrivia = (patch) => (now, age) => ({
  ok: true,
  mode: "live-trivia",
  venue: VENUE,
  liveTrivia: {
    gameId: "lab:2027-01-01",
    questionsPerRound: 15,
    ...question(patch),
    secondsRemaining: Math.max(1, (patch.secondsRemaining ?? 45) - age),
    revealEndsAt: patch.phase === "reveal" ? new Date(now + (REVEAL_HOLD_SECONDS - age) * 1000).toISOString() : null,
  },
  categoryBlitz: null,
  idle: null,
  updatedAt: now,
});

const blitz = (mode) => (now) =>
  applyVenueScreenDebugMode({ ok: true, mode: "idle", venue: VENUE, updatedAt: now }, mode, now);

/** In playing order. `settle`: ms after the screen is served before measuring (0 = measure it arriving). */
const SCENES = [
  { name: "go-live", screen: liveTrivia({}), settle: 0, measure: 4_000 },
  { name: "question, nothing changing", screen: liveTrivia({}), settle: 3_000, measure: 5_000 },
  { name: "answer reveal", screen: liveTrivia({ phase: "reveal", correctAnswer: "Maine" }), settle: 0, measure: 3_000 },
  {
    name: "round break",
    screen: liveTrivia({ phase: "intermission", question: null, leaderboard, secondsRemaining: 525 }),
    settle: 0,
    measure: 4_000,
  },
  { name: "question appearing", screen: liveTrivia({ roundNumber: 3, questionIndex: 1 }), settle: 0, measure: 3_000 },
  {
    name: "picture question appearing",
    screen: liveTrivia({ roundNumber: 3, questionIndex: 2, media: toQuestionMedia(`/question-media/${PICTURE.file}`, PICTURE.credit, PICTURE.fit) }),
    settle: 0,
    measure: 3_000,
  },
  {
    name: "question, last seconds",
    screen: liveTrivia({ roundNumber: 4, questionIndex: 1, secondsRemaining: 7 }),
    settle: 2_500,
    measure: 4_000,
  },
  {
    name: "final standings",
    screen: liveTrivia({ phase: "final", question: null, leaderboard, secondsRemaining: 525 }),
    settle: 0,
    measure: 4_000,
  },
  { name: "category blitz round", screen: blitz("category-blitz"), settle: 0, measure: 4_000 },
  { name: "category blitz results", screen: blitz("category-blitz-results"), settle: 0, measure: 4_000 },
];

// ---- Server ----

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

// ---- One pass through every scene ----

const collector = () => {
  const lab = { frames: [], longTasks: [], on: false };
  let last = performance.now();
  const tick = (now) => {
    if (lab.on) lab.frames.push(now - last);
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  new PerformanceObserver((list) => {
    if (lab.on) for (const entry of list.getEntries()) lab.longTasks.push(entry.duration);
  }).observe({ type: "longtask" });
  window.__lab = lab;
};

const pass = async (browser, run) => {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  await page.addInitScript(collector);

  let scene = SCENES[0];
  let servedAt = null;
  let onServed = null;
  // Nothing leaves this computer.
  await page.route("**/*", (route) => (new URL(route.request().url()).hostname === "localhost" ? route.continue() : route.abort()));
  await page.route("**/api/venue-screen/state**", async (route) => {
    const now = Date.now();
    servedAt ??= now;
    await route.fulfill({ json: scene.screen(now, Math.floor((now - servedAt) / 1000)) });
    onServed?.();
  });

  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const counters = async () =>
    Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]));

  await page.goto(`${ORIGIN}/venue/${VENUE.id}/screen?intro=skip`, { waitUntil: "load" });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });

  const results = {};
  for (const next of SCENES) {
    // The first screen arrives with the page's first poll, 20 s after it opens: an idle TV going live.
    const served = new Promise((resolve) => {
      onServed = resolve;
    });
    scene = next;
    servedAt = null;
    await served;
    onServed = null;
    if (next.settle) await page.waitForTimeout(next.settle);
    const before = await counters();
    await page.evaluate(() => Object.assign(window.__lab, { frames: [], longTasks: [], on: true }));
    await page.waitForTimeout(next.measure);
    const { frames, longTasks } = await page.evaluate(() => {
      window.__lab.on = false;
      return window.__lab;
    });
    const after = await counters();
    const seconds = frames.reduce((sum, ms) => sum + ms, 0) / 1000;
    results[next.name] = {
      fps: seconds ? frames.length / seconds : 0,
      slowFrames: frames.filter((ms) => ms > SLOW_FRAME_MS).length,
      worstFrameMs: Math.max(0, ...frames),
      longTasks: longTasks.length,
      longTaskMs: longTasks.reduce((sum, ms) => sum + ms, 0),
      layouts: after.LayoutCount - before.LayoutCount,
      styleRecalcs: after.RecalcStyleCount - before.RecalcStyleCount,
    };
    if (SHOTS && run === 0) {
      mkdirSync(SHOTS, { recursive: true });
      await page.screenshot({ path: path.join(SHOTS, `${next.name.replace(/\W+/g, "-")}.png`) });
    }
  }
  await context.close();
  return results;
};

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const server = await startServer();
let browser;
try {
  browser = await chromium.launch();
  const passes = [];
  // One page at a time: parallel pages share the CPU and make each other's numbers jump.
  for (let run = 0; run < RUNS; run += 1) passes.push(await pass(browser, run));

  const scenes = Object.fromEntries(
    SCENES.map(({ name, measure }) => {
      const merged = Object.fromEntries(
        Object.keys(passes[0][name]).map((key) => [key, Math.round(median(passes.map((p) => p[name][key])) * 10) / 10]),
      );
      return [name, { measuredMs: measure, ...merged }];
    }),
  );
  const report = {
    date: new Date().toISOString(),
    runs: RUNS,
    cpuSlowdown: CPU_SLOWDOWN,
    viewport: "1920x1080",
    chromium: browser.version(),
    computer: `${os.cpus()[0]?.model}, ${os.cpus().length} cores`,
    scenes,
  };
  console.table(scenes);
  if (OUT) writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);
} finally {
  await browser?.close();
  server.kill();
}
