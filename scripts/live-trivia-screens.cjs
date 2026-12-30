#!/usr/bin/env node
/**
 * Pictures of every Live Trivia phone screen, and how much of each is off the bottom.
 * DRAFT from planning (docs/live-trivia-phone-hierarchy-plan.md). Phase 1 turns it into the check that fails.
 *
 *   npx next dev -p 4377        in a checkout with NO .env.local (a worktree has none); never Andrew's :3000
 *   node scripts/live-trivia-screens.cjs --url http://localhost:4377 --shots <dir> [--only break,lobby]
 *
 * Every /api call is answered here and every other site is blocked, so nothing is read or written.
 * The keyboard is stood in for by a shorter window. That can't prove an iPhone shows the answer box: see Phase 1.
 */
const { mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");

const value = (name) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] ?? "" : "");
const BASE = value("url") ? new URL(value("url")).origin : "";
const SHOTS = value("shots");
const ONLY = value("only").split(",").filter(Boolean);

/** [width, height, height with the keyboard up]: Andrew's iPhone 16 in the app, and an iPhone SE in the browser. */
const SIZES = [[393, 793, 424], [375, 553, 290]];

const QUESTION = {
  questionId: "q1", options: [], category: "History", isClosestGuess: false, imageUrl: null,
  question: "Which founding father appears on the front of the one-hundred-dollar bill, even though he never held the office?",
};
const LONG_QUESTION = {
  ...QUESTION, isClosestGuess: true,
  question: "In what year did the Titanic, the largest passenger ship in the world at the time, strike an iceberg and sink on its very first voyage?",
};
const NAMES = ["TapRoomTina", "BigMike", "QuizKhalifa", "Andrew", "HopHead", "LagerLarry", "SamA", "PintSizePete", "JessT", "Rosa"];
const board = (rounds) => NAMES.map((username, i) => {
  const points = 120 - i * 10;
  return {
    rank: i + 1, userId: username === "Andrew" ? "u1" : `p${i}`, username, pointsThisRound: points, totalPoints: points * rounds,
    roundPoints: Object.fromEntries(Array.from({ length: rounds }, (_, r) => [r + 1, points])),
  };
});
const live = (over) => ({
  isGameActive: true, scheduleId: "s1", scheduleTitle: "Tuesday Trivia", venueName: "The Tap Room", intermissionAdDelaySeconds: 300, lobbyAdEnabled: false,
  totalRounds: 3, currentRound: 1, currentQuestionIndex: 4, activePhase: "answering", secondsRemaining: 42, activeQuestion: QUESTION, revealedAnswer: null,
  emceeAnnouncement: null, viewerResult: null, isFinalResultsWindow: false, currentRoundCategory: "History", upcomingRoundNumber: null,
  upcomingRoundCategory: null, leaderboard: null, viewerRank: null, viewerRoundByRound: null, ...over,
});
const upcoming = (seconds, scheduled = true) => ({
  isGameActive: false, activePhase: "mid_game_break", secondsRemaining: seconds, totalRounds: 0, currentRound: null, currentQuestionIndex: null,
  activeQuestion: null, revealedAnswer: null, emceeAnnouncement: null, viewerResult: null,
  nextSchedule: scheduled ? {
    id: "s1", title: "Tuesday Trivia", timezone: "America/New_York", startTime: new Date(Date.now() + seconds * 1000).toISOString(),
    numRounds: 3, intermissionAdDelaySeconds: 300, lobbyAdEnabled: false, firstRoundCategory: "History",
  } : null,
});
const reveal = (isCorrect) => live({
  activePhase: "rest_warning", secondsRemaining: 11, revealedAnswer: "Benjamin Franklin",
  viewerResult: { userId: "u1", scheduleId: "s1", roundNumber: 1, questionIndex: 4, submittedAnswer: "Franklin", isCorrect, pointsAwarded: isCorrect ? 10 : 0, pendingClosestGuess: false },
});
const roundBreak = (round, over = {}) => live({
  activePhase: "mid_game_break", currentRound: round, currentQuestionIndex: null, activeQuestion: null, secondsRemaining: 312, revealedAnswer: "Paris",
  upcomingRoundNumber: round + 1, upcomingRoundCategory: "Science & Nature", leaderboard: board(round), viewerRank: 4, ...over,
});
const FINAL = {
  isFinalResultsWindow: true, upcomingRoundNumber: null, upcomingRoundCategory: null,
  viewerRoundByRound: ["History", "Science & Nature", "Sports"].map((category, i) => ({ roundNumber: i + 1, category, correctCount: 9, totalAnswered: 15, points: 90 })),
};

/** `join: false`: stay on the first screen. `first`: what the server says before `state`, so the player has taken part. */
const STATES = {
  "join": { state: () => upcoming(754), join: false },
  "join-none-scheduled": { state: () => upcoming(0, false), join: false },
  "join-game-in-play": { state: () => live({}), join: false },
  "lobby": { state: () => upcoming(754) },
  "lobby-three-days": { state: () => upcoming(3 * 86_400 + 7_200) },
  "question": { state: () => live({}) },
  "question-typing": { state: () => live({}), keyboard: true },
  "question-long-typing": { state: () => live({ activeQuestion: LONG_QUESTION }), keyboard: true },
  "answer-right": { state: () => reveal(true) },
  "answer-wrong": { state: () => reveal(false) },
  "break": { state: () => roundBreak(1) },
  "break-round-4": { state: () => roundBreak(4, { totalRounds: 5 }) },
  "final": { state: () => roundBreak(3, FINAL), first: () => live({}) },
  "final-opened-late": { state: () => roundBreak(3, FINAL) },
};

const measure = () => {
  const scroller = document.querySelector("main .overflow-y-auto");
  const shown = [...document.querySelectorAll("main *")].filter((el) => el.getBoundingClientRect().width > 60);
  return {
    offScreen: scroller ? scroller.scrollHeight - scroller.clientHeight : null,
    boxes: shown.filter((el) => parseFloat(getComputedStyle(el).borderTopWidth) > 0).length,
    words: document.querySelector("main")?.innerText.split(/\s+/).filter(Boolean).length ?? 0,
  };
};

const shoot = async (browser, name, [width, tall, short]) => {
  const { state, first, join: joins = true, keyboard } = STATES[name];
  const context = await browser.newContext({ viewport: { width, height: tall }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await context.addCookies([["tp_user_id", "u1"], ["tp_venue_id", "v1"]].map(([key, val]) => ({ name: key, value: val, url: BASE })));
  await context.addInitScript(() => {
    for (const [key, val] of Object.entries({ "tp:user-id": "u1", "tp:venue-id": "v1", "tp:username": "Andrew", "tp:god-mode": "1" })) localStorage.setItem(key, val);
  });
  let answer = first ?? state;
  await context.route((url) => url.protocol.startsWith("http") && url.origin !== BASE, (route) => route.abort());
  await context.route(`${BASE}/api/**`, (route) => route.fulfill({ json: route.request().url().includes("/live/state") ? { ok: true, state: answer() } : { ok: true, ad: null } }));
  const page = await context.newPage();
  await page.goto(`${BASE}/trivia/live?venueId=v1`, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  const button = page.getByText("Join Live Trivia!").first();
  await button.waitFor({ timeout: 40_000 });
  if (joins) await button.click();
  // The rules appear one at a time, 0.9 s each.
  await page.waitForTimeout(joins ? 1_500 : 8_000);
  if (first) {
    answer = state;
    await page.waitForTimeout(2_500);
  }
  if (keyboard) {
    await page.setViewportSize({ width, height: short });
    await page.waitForTimeout(600);
  }
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}__${width}.png`) });
  const seen = await page.evaluate(measure);
  await context.close();
  return `${name.padEnd(22)} ${width}x${keyboard ? short : tall}  ${String(seen.offScreen).padStart(4)} px off screen  ${String(seen.boxes).padStart(2)} boxes  ${seen.words} words`;
};

const main = async () => {
  if (!BASE || /:3000$/.test(BASE)) throw new Error("Pass --url with a dev server you started. Never Andrew's on :3000.");
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const names = Object.keys(STATES).filter((name) => !ONLY.length || ONLY.includes(name));
  const jobs = names.flatMap((name) => SIZES.map((size) => [name, size]));
  const browser = await chromium.launch();
  // The first visit compiles the page.
  const warm = await browser.newPage();
  await warm.goto(`${BASE}/trivia/live?venueId=v1`);
  await warm.close();
  const lines = [];
  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) lines.push(await shoot(browser, ...job));
  };
  await Promise.all(Array.from({ length: 8 }, work));
  await browser.close();
  console.log(lines.sort().join("\n"));
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
