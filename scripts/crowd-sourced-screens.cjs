#!/usr/bin/env node
/**
 * Does every Crowd Sourced phone screen fit? (docs/crowd-sourced-phone-clarity-plan.md, "The yardstick")
 *
 *   npm run crowd-sourced:screens                 every state, keyboard down and up
 *   npm run crowd-sourced:screens -- --keyboard   only with the keyboard up
 *   ... -- --shots <dir>                          keep a picture of every check
 *   ... -- --only turn-answering,miss             only these states
 *
 *   ... -- --url http://localhost:<port>          a dev server you started (never Andrew's on :3000)
 *
 * Run it from a checkout with NO .env.local (a worktree has none): it starts its own `next dev` on a free port and stops it.
 * Every /api call is answered here and every other site is blocked, so nothing is read or written.
 * The keyboard is stood in for by a shorter window. Real keyboard heights are measured in the plan.
 */
const { spawn } = require("node:child_process");
const { existsSync, mkdirSync } = require("node:fs");
const { createServer } = require("node:net");
const { join } = require("node:path");
const { chromium } = require("playwright");

const PAGES = 4;
const SETTLE_MS = 120;

/** Visible CSS px: [name, width, height]. The app's were measured in the iOS 27 simulator; the browsers' are estimates. */
const DOWN = [
  ["iPhone SE, browser", 375, 553], ["small Android, browser", 360, 640], ["iPhone, browser", 390, 664],
  ["iPhone SE, app", 375, 647], ["iPhone 16, app", 393, 793], ["large Android, browser", 412, 780], ["iPhone Pro Max, app", 440, 894],
  ["narrow phone", 350, 600], ["narrowest phone", 289, 560],
  ["iPhone 16 on its side, app", 852, 393],
  // An iPhone SE with Display Zoom: in the browser, and in the app.
  ["iPhone SE zoomed, browser", 320, 454], ["iPhone SE zoomed, app", 320, 568],
];
/** Android's own large text, on its smallest phone. */
const ZOOMED = "small Android, browser";
const UP = [
  ["iPhone SE, browser", 375, 290], ["small Android, browser", 360, 330], ["iPhone, browser", 390, 330],
  ["iPhone SE, app", 375, 346], ["iPhone 16, app", 393, 424],
  // The same phone with a keyboard a little shorter than iOS 27's: the size that used to get the full screen.
  ["iPhone 16, app", 393, 457],
  ["large Android, browser", 412, 480], ["iPhone Pro Max, app", 440, 506],
  ["narrow phone", 350, 330], ["narrowest phone", 289, 330],
];
const STATES = [
  "round-intro", "tipoff-answering", "tipoff-watching", "tipoff-checking", "tipoff-no-match", "turn-answering", "turn-answering-ideas", "turn-retry", "turn-teammate", "turn-other-team",
  "third-miss-ours", "third-miss-teammate", "third-miss-theirs", "third-miss-late", "third-miss-empty",
  "steal-answering", "steal-teammate", "steal-waiting", "steal-waiting-empty", "steal-checking", "steal-checking-ours",
  "steal-won-ours", "steal-won-theirs", "steal-lost-ours", "steal-lost-theirs", "closing-answering", "closing-locked",
  "tipoff-result", "right-answer", "miss", "miss-late", "turn-away", "round-reveal", "closing-intro", "closing-reveal", "halftime", "finish",
].flatMap((name) => [name, `${name}-long`]).concat(
  "turn-teammate-long&offline", "round-reveal-long&offline", "third-miss-teammate-long&offline", "steal-waiting-long&offline", "closing-intro-long&offline",
  // A banner frozen as it lands: at its largest, and as it bounces.
  "third-miss-teammate-long&play=40", "third-miss-teammate-long&play=210", "steal-lost-ours-long&play=40", "steal-lost-ours-long&play=260",
  // A pop held just after it lands: over a box, over an answer, over the Tip-Off's cards, and the whole screen.
  "turn-answering-long&play=600", "right-answer-long&play=600", "miss-long&play=600", "miss-late-long&play=600",
  "tipoff-result-long&play=2300", "round-intro-long&play=600", "closing-intro-long&play=210",
).concat(
  ["1.3", "1.5"].flatMap((zoom) => [
    "turn-answering", "turn-answering-ideas", "turn-teammate", "turn-other-team", "steal-waiting", "tipoff-answering", "tipoff-result", "round-reveal", "miss", "third-miss-ours", "closing-reveal",
  ].map((name) => `${name}-long&zoom=${zoom}`)),
);
/** The screens with a box to type in. */
const TYPING = /answering|turn-retry|(turn|steal)-teammate/;

const flag = (name) => process.argv.includes(`--${name}`);
const value = (name) => (flag(name) ? process.argv[process.argv.indexOf(`--${name}`) + 1] ?? "" : "");
let BASE = value("url") ? new URL(value("url")).origin : "";

/** Runs in the page. Everything wrong with what is on screen, in words. `keyboard`: it is up, and this player has a box. */
const look = (keyboard) => {
  const wrong = [];
  const height = window.innerHeight;
  const width = window.innerWidth;
  const frame = document.querySelector("[data-moment]").parentElement;
  const over = frame.scrollHeight - frame.clientHeight;
  // Very large text and the smallest screens may scroll (the narrowest only while it also says "Reconnecting"). Everything
  // has to be reachable then, and nothing else may.
  const zoomed = /&zoom/.test(location.search);
  const mayScroll = zoomed || (width === 320 && height === 454) || (width === 289 && /&offline/.test(location.search));
  // Halftime and the finish may scroll as they are.
  const scrolls = mayScroll && (frame.hasAttribute("data-scroll") || (over > 1 && getComputedStyle(frame).overflowY === "auto"));
  if (scrolls ? over < 1 : over > 1) wrong.push(scrolls ? "scrolls with nothing to scroll" : `${over}px too tall`);
  if (!mayScroll && frame.hasAttribute("data-scroll")) wrong.push("scrolls");
  if (scrolls && !/auto|scroll/.test(getComputedStyle(frame).overflowY)) wrong.push("can't be scrolled");
  if (!scrolls && frame.scrollTop > 0) wrong.push(`scrolled ${Math.round(frame.scrollTop)}px`);
  /** What the frame holds, on screen: all of it, scrolled away or not. */
  const top = scrolls ? -frame.scrollTop : 0;
  const bottom = scrolls ? top + frame.scrollHeight : height;
  const parts = {
    question: "[data-fx=question] h1", clock: "[role=timer]:not([data-fx=headline] [role=timer])", status: "[data-fx=headline]", misses: "[aria-label^=Misses]", pot: "[data-fx=pot]", box: "form input", button: "form button",
  };
  const boxes = [];
  for (const [name, selector] of Object.entries(parts)) {
    const el = document.querySelector(selector);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.top < top - 1 || r.bottom > bottom + 1 || r.left < -1 || r.right > width + 1) wrong.push(`${name} not all on screen`);
    boxes.push([name, r]);
  }
  // With the keyboard up: the question, the clock beside Back, the box right under the question, what went wrong, ideas (T1, T2, T5).
  if (keyboard) {
    const at = (selector) => document.querySelector(selector)?.getBoundingClientRect();
    const [question, box, clock, back] = [parts.question, parts.box, "[role=timer]", "header button"].map(at);
    const extra = { scores: "[data-fx^=score-]", "whose turn": "[data-fx=headline]", pot: "[data-fx=pot]", misses: "[aria-label^=Misses]", "found answers": "[data-found]", "the crowd": "[data-stage]" };
    for (const [name, selector] of Object.entries(extra)) if (document.querySelector(selector)) wrong.push(`shows ${name}`);
    if (!clock || clock.bottom > question.top + 1 || clock.left < back.right) wrong.push("the clock isn't beside Back");
    if (box.top < question.bottom - 1 || box.top - question.bottom > 12) wrong.push("the box isn't right under the question");
    if (document.activeElement !== document.querySelector("form input[data-same]")) wrong.push("a new box, or it lost the keyboard");
    const retry = document.querySelector("[data-try-again]");
    if (/retry/.test(location.search) !== Boolean(retry)) wrong.push("why to try again");
    const ideas = at("[aria-label=Ideas]");
    if (/ideas|turn-teammate/.test(location.search) !== Boolean(ideas)) wrong.push("ideas");
    if (ideas && ideas.top < box.bottom - 1) wrong.push("ideas over the box");
    if (retry && (retry.getBoundingClientRect().top < box.bottom - 1 || retry.getBoundingClientRect().bottom > bottom + 1)) wrong.push("why to try again isn't under the box");
  }
  // Report, How to play and Sound stay on every screen that isn't the keyboard's (D53).
  if (height >= 430 && document.querySelector("[data-stage], [data-found=all]")) {
    for (const label of ["Report or block a player", "How to play", "Sound"]) {
      const r = document.querySelector(`[aria-label="${label}"]`)?.getBoundingClientRect();
      if (!r?.width || r.top < top - 1 || r.right > width + 1) { wrong.push(`no ${label}`); continue; }
      // The picture on the button. The room around it may lie over the words.
      const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
      const question = document.querySelector(parts.question);
      if (!question) continue;
      const range = document.createRange();
      range.selectNodeContents(question);
      if ([...range.getClientRects()].some((w) => w.height > 2 && w.right > x - 10 && w.left < x + 10 && w.bottom > y - 8 && w.top < y + 8)) wrong.push(`the question under ${label}`);
    }
  }
  boxes.forEach(([a, x], i) => boxes.slice(i + 1).forEach(([b, y]) => {
    if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) wrong.push(`${a} over ${b}`);
  }));
  // A banner covers what is between the question and the box, and nothing else, and all its words are on it.
  // With the keyboard up one that has no room is left out.
  const leftOut = keyboard && document.querySelector("[data-callout] > [data-left-out]") !== null;
  const banner = leftOut ? null : document.querySelector("[data-callout]");
  const state = new URLSearchParams(location.search).get("state");
  const stays = /third-miss|steal-(won|lost)|closing-intro/.test(state);
  if (stays !== (banner?.dataset.callout === "banner")) wrong.push(banner ? "a banner" : "no banner");
  const pops = /^(turn-answering(-ideas)?|right-answer|miss(-late)?|tipoff-result)(-long)?$|^round-intro-long$/.test(state);
  if (!leftOut && pops !== (banner?.dataset.callout === "pop")) wrong.push(banner ? "a pop" : "no pop");
  // The first Closing Time covers everything; nobody is answering. With the connection gone it leaves the reason in sight.
  const full = state.startsWith("closing-intro") && !new URLSearchParams(location.search).has("offline");
  if (/steal-(waiting|checking(?!-ours))/.test(location.search) !== Boolean(document.querySelector("[data-panel]"))) wrong.push("the waiting panel");
  if (banner) {
    const b = banner.getBoundingClientRect();
    if (getComputedStyle(banner).overflowY !== "hidden") wrong.push("the banner isn't cut to its room");
    const others = { question: parts.question, scores: "[data-fx^=score-]", box: parts.box, button: parts.button, clock: keyboard ? "[role=timer]" : "#none", ideas: "[aria-label=Ideas]", message: "[role=status]:not(:empty)" };
    for (const [name, selector] of Object.entries(full ? {} : others)) {
      for (const el of document.querySelectorAll(selector)) {
        const r = el.getBoundingClientRect();
        if (Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1 && r.width > 1) wrong.push(`banner over ${name}`);
      }
    }
    if (/&play/.test(location.search) && !banner.firstElementChild.getAnimations().length) wrong.push("the banner didn't land");
    if (!/&play/.test(location.search)) {
      for (const el of banner.querySelectorAll("p, span:not([data-fx=callout-top])")) {
        const r = el.getBoundingClientRect();
        if (r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.left < b.left - 1 || r.right > b.right + 1) wrong.push(`off the banner: ${el.textContent.slice(0, 30)}`);
      }
      // A name may be one very long word. Nothing else should need them.
      if (banner.firstElementChild.dataset.fit === "8" && !keyboard && !/teammate-long/.test(location.search)) wrong.push("the banner's smallest words");
    }
  }
  for (const el of frame.querySelectorAll("*")) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own || el.closest("svg, .sr-only")) continue;
    if (parseFloat(getComputedStyle(el).fontSize) < 12) wrong.push(`under 12px: ${el.textContent.slice(0, 30)}`);
    const clips = getComputedStyle(el).overflowX !== "visible" || getComputedStyle(el).overflowY !== "visible";
    if (clips && !el.closest("[data-name]") && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) wrong.push(`cut off: ${el.textContent.slice(0, 30)}`);
  }
  // No answer lies over the next one, and no line runs over what is beside it.
  const said = [...document.querySelectorAll("[data-found] li > span:first-child")].map((el) => el.getBoundingClientRect());
  if (said.some((x, i) => said.slice(i + 1).some((y) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 3))) wrong.push("answers over each other");
  for (const el of document.querySelectorAll("[data-fx=headline], [data-fx=headline] p")) if (el.scrollWidth > el.clientWidth + 1) wrong.push("the line runs over");
  // Found answers may scroll as a last resort. None of these sizes should need it.
  const list = document.querySelector("[data-found=all], [data-found=play]");
  if (list && !mayScroll && !/&play/.test(location.search) && getComputedStyle(list).display === "grid" && list.scrollHeight > list.clientHeight + 1) wrong.push("found answers scroll");
  // On one line, the newest is all there.
  const newest = document.querySelector("[data-latest]")?.getBoundingClientRect();
  if (newest?.width && (newest.left < -1 || newest.right > width - 11)) wrong.push("newest answer cut");
  const count = frame.innerText.match(/\d+ answers?\b/i);
  if (count) wrong.push(`shows a count: ${count[0]}`);
  return wrong;
};

const startServer = async () => {
  if (existsSync(join(process.cwd(), ".env.local"))) throw new Error("This checkout has a .env.local. Run it from a worktree or a copy without one.");
  // Other sessions run servers on this Mac too.
  const port = await new Promise((done) => {
    const probe = createServer().listen(0, () => { const { port: free } = probe.address(); probe.close(() => done(free)); });
  });
  BASE = `http://localhost:${port}`;
  // In a group of its own, so that stopping it stops what it started.
  const server = spawn(join("node_modules", ".bin", "next"), ["dev", "--turbopack", "-p", String(port)], {
    stdio: "ignore", detached: true, env: { ...process.env, NEXT_PUBLIC_CROWD_SOURCED_ENABLED: "true" },
  });
  const stop = () => { try { process.kill(-server.pid); } catch { /* already gone */ } };
  process.on("exit", stop);
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(1));
  for (let i = 0; i < 60; i += 1) {
    if (await fetch(BASE, { redirect: "manual" }).then(() => true, () => false)) return;
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error("The dev server didn't start.");
};

const main = async () => {
  const shots = value("shots");
  const only = value("only").split(",").filter(Boolean);
  if (shots) mkdirSync(shots, { recursive: true });
  if (/:3000$/.test(BASE)) throw new Error("Refusing :3000: that is Andrew's dev server on the production database.");
  if (!value("url")) await startServer();
  const states = STATES.filter((s) => !only.length || only.includes(s) || only.includes(s.replace(/(-long)?(&.*)?$/, "")));
  // One page load per state; its sizes follow each other in the same page.
  const jobs = states.map((state) => ({
    state,
    sizes: [
      ...(flag("keyboard") ? [] : DOWN.map((size) => ({ size, keyboard: false }))),
      ...(TYPING.test(state) ? UP.map((size) => ({ size, keyboard: true })) : []),
    ],
  })).map((job) => (/&zoom/.test(job.state) ? { ...job, sizes: job.sizes.filter(({ size }) => size[0] === ZOOMED) } : job)).filter(({ sizes }) => sizes.length);
  const total = jobs.reduce((sum, { sizes }) => sum + sizes.length, 0);
  const bad = [];
  const browser = await chromium.launch();
  const work = async () => {
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 }, reducedMotion: "reduce" });
    await context.addCookies(["tp_user_id", "tp_venue_id"].map((name) => ({ name, value: "screens", url: BASE })));
    // Only these two kinds: answering every script file as well is slow.
    await context.route((url) => url.protocol.startsWith("http") && url.origin !== BASE, (route) => route.abort());
    await context.route(`${BASE}/api/**`, (route) => route.fulfill({ json: {} }));
    // The first-time hints are part of the screen.
    await context.addInitScript(() => localStorage.clear());
    // `&play=<ms>`: every animation is held at that point from the moment it's made, so there's nothing to catch in time.
    await context.addInitScript(() => {
      const at = new URLSearchParams(location.search).get("play");
      if (at === null) return;
      const { animate } = Element.prototype;
      Element.prototype.animate = function held(...args) {
        const animation = animate.apply(this, args);
        animation.pause();
        animation.currentTime = Number(at);
        return animation;
      };
    });
    const page = await context.newPage();
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { state, sizes } = job;
      await page.emulateMedia({ reducedMotion: /&play/.test(state) ? "no-preference" : "reduce" });
      await page.goto(`${BASE}/crowd-sourced?moments&state=${state}`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-moment]", { timeout: 60_000 });
      // What Android's text size does to the app: every size the page asks for, and its line heights, times that.
      const zoom = Number(new URLSearchParams(`state=${state}`).get("zoom") ?? 1);
      if (zoom !== 1) await page.evaluate((by) => {
        const grow = (rules) => {
          for (const rule of rules) {
            for (const name of ["font-size", "line-height"]) {
              const px = rule.style?.getPropertyValue(name);
              if (/^[\d.]+(px|rem)$/.test(px ?? "")) rule.style.setProperty(name, `${parseFloat(px) * (px.endsWith("rem") ? 16 : 1) * by}px`, rule.style.getPropertyPriority(name));
            }
            if (rule.cssRules?.length) grow(rule.cssRules);
          }
        };
        for (const sheet of document.styleSheets) grow(sheet.cssRules);
        window.dispatchEvent(new Event("resize"));
      }, zoom);
      // next dev's own badge isn't part of the game.
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      for (const { size: [phone, width, height], keyboard } of sizes) {
        await page.evaluate(() => document.activeElement?.blur());
        await page.setViewportSize({ width, height: DOWN.find(([name]) => name === phone)[2] });
        await page.evaluate(() => { document.querySelector("[data-moment]").parentElement.scrollTop = 0; });
        if (keyboard) {
          await page.focus("form input");
          await page.evaluate(() => document.activeElement.toggleAttribute("data-same", true));
          await page.setViewportSize({ width, height });
          await page.waitForTimeout(SETTLE_MS);
          // What a browser does to a focused box.
          await page.evaluate(() => document.activeElement.scrollIntoView({ block: "nearest" }));
        }
        await page.waitForTimeout(SETTLE_MS);
        const wrong = await page.evaluate(look, keyboard);
        const where = `${phone}${keyboard ? ", keyboard up" : ""} (${width}×${height})`;
        if (wrong.length) bad.push({ state, where, keyboard, wrong });
        if (shots) await page.screenshot({ path: join(shots, `${state}__${width}x${height}${keyboard ? "-kb" : ""}.png`) });
      }
    }
    await context.close();
  };
  await Promise.all(Array.from({ length: PAGES }, work));
  await browser.close();
  bad.sort((a, b) => states.indexOf(a.state) - states.indexOf(b.state));
  for (const { state, where, wrong } of bad) console.log(`${state.padEnd(28)} ${where}: ${wrong.join("; ")}`);
  const up = bad.filter((b) => b.keyboard).length;
  console.log(`${total} checks: ${total - bad.length} fit, ${bad.length} don't (${up} with the keyboard up).`);
  process.exit(bad.length ? 1 : 0);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
