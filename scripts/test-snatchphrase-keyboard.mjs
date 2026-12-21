// The Snatchphrase phone screen with the keyboard up, turned sideways and while letters arrive (docs/snatchphrase-plan.md
// Phase 6), in iPhone (WebKit) and Pixel (Chromium) emulation. Every /api request is answered here with made-up data, so
// nothing is read or written. This can't show a real keyboard: that is Phase 7's device check.
//
// Needs a server built with the game switched on, from a checkout with NO .env.local, e.g.
//   NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 \
//   NEXT_PUBLIC_SUPABASE_ANON_KEY=fake SUPABASE_SERVICE_ROLE_KEY=fake npm run build && npx next start -p 3217
//   npm run test:snatchphrase-keyboard            (BASE_URL to point elsewhere; SHOTS=<dir> to keep screenshots)
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, devices, webkit } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:3217";
const SHOTS = process.env.SHOTS || "";
const USER = "00000000-0000-4000-8000-000000000001";
const VENUE = "venue-keyboard-check";

// Made up, and as long as a puzzle can be: 20 letters, 5 words, one of 11.
const WORDS = ["EXTRAVAGANT", "OWL,", "IN", "A", "HAT!"];
const ANSWER = WORDS.join("").replace(/[^A-Z]/g, "");
let position = 0;
const LAYOUT = WORDS.map((word) => ({
  word: [...word].map((ch) => (/[A-Z]/.test(ch) ? { kind: "letter", i: position++ } : { kind: "punct", ch })),
}));

const room = (shown) => {
  const now = Date.now();
  return {
    phase: "open",
    phaseEndsAtMs: now + 60_000,
    live: true,
    matchId: "match-1",
    puzzlesPerMatch: 5,
    puzzle: {
      id: "puzzle-1",
      index: 1,
      category: "Around the House",
      layout: LAYOUT,
      letterCount: ANSWER.length,
      startedAtMs: now - 15_000,
      endsAtMs: now + 180_000,
      revealIntervalMs: 10_000,
      status: "open",
      step: shown.length,
      revealed: shown.map((i) => ({ position: i, letter: ANSWER[i] })),
      cluesAtClose: null,
      phrase: null,
      closedAtMs: null,
      winner: null,
    },
    standings: [],
    viewer: { eliminated: false, solved: false, matchPoints: 0 },
    realtimeChannel: "snatchphrase:keyboard-check",
    serverNowMs: now,
    snapshotAtMs: now,
  };
};

const failures = [];
const check = (ok, label) => {
  if (!ok) failures.push(label);
};

/** iPhones draw the keyboard over the page: only the visual viewport shrinks (and may scroll). Stood in here. */
const fakeViewport = () => {
  const viewport = new EventTarget();
  let height = null;
  let offsetTop = 0;
  Object.defineProperties(viewport, {
    height: { get: () => height ?? window.innerHeight },
    width: { get: () => window.innerWidth },
    offsetTop: { get: () => offsetTop },
    offsetLeft: { get: () => 0 },
    scale: { get: () => 1 },
  });
  window.addEventListener("resize", () => viewport.dispatchEvent(new Event("resize")));
  Object.defineProperty(window, "visualViewport", { configurable: true, get: () => viewport });
  window.__keyboard = (visible, top = 0) => {
    height = visible;
    offsetTop = top;
    viewport.dispatchEvent(new Event("resize"));
  };
};

const measure = (page) =>
  page.evaluate(() => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height };
    };
    const board = document.querySelector('[data-testid="snatchphrase-board"]');
    const main = board.closest("main");
    const submit = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Submit");
    const tiles = [...board.querySelectorAll("[data-position]")];
    const split = [...board.children].some((word) => new Set([...word.querySelectorAll("[data-position]")].map((t) => t.offsetTop)).size > 1);
    const small = [...main.parentElement.querySelectorAll("*")].filter(
      (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 12,
    ).length;
    return {
      board: box(board),
      main: box(main),
      submit: box(submit),
      tiles: tiles.map(box),
      split,
      small,
      width: window.innerWidth,
      sideways: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

/** Board and Submit both inside what can be seen: [top, bottom] in page pixels. */
const visible = (m, top, bottom, label) => {
  check(m.submit.top >= top - 1 && m.submit.bottom <= bottom + 1, `${label}: Submit off screen (${Math.round(m.submit.bottom)} > ${bottom})`);
  check(
    m.tiles.every((t) => t.top >= Math.max(top, m.main.top) - 1 && t.bottom <= Math.min(bottom, m.main.bottom) + 1),
    `${label}: tiles hidden (board ${Math.round(m.board.height)}px in ${Math.round(m.main.height)}px)`,
  );
  check(m.tiles.every((t) => t.left >= -1 && t.right <= m.width + 1) && !m.sideways, `${label}: wider than the screen`);
  check(!m.split, `${label}: a word broke across lines`);
  check(m.small === 0, `${label}: text under 12px`);
};

const settle = (page) => page.waitForTimeout(250);

const run = async (engine, deviceName, width) => {
  const { defaultBrowserType: _ignored, ...device } = devices[deviceName];
  const viewport = { width: width ?? device.viewport.width, height: device.viewport.height };
  const label = `${deviceName} ${viewport.width}px`;
  const browser = await engine.launch();
  const context = await browser.newContext({ ...device, viewport, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  // There is no Realtime server here, so the room's channel can't connect (the phone then polls, as it should).
  page.on("pageerror", (error) => {
    if (!/WebSocket/i.test(error.message)) errors.push(error.message);
  });
  let shown = [0];

  await context.addCookies(
    [
      ["tp_user_id", USER],
      ["tp_venue_id", VENUE],
    ].map(([name, value]) => ({ name, value, url: BASE })),
  );
  await page.addInitScript(
    ([user, venue]) => {
      localStorage.setItem("tp_user_id", user);
      localStorage.setItem("tp_venue_id", venue);
    },
    [USER, VENUE],
  );
  await page.addInitScript(fakeViewport);
  await page.route("**/api/**", (route) => {
    const url = route.request().url();
    const body = url.includes("/api/snatchphrase/") ? { ok: true, state: room(shown) } : { ok: true };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });

  try {
    await page.goto(`${BASE}/snatchphrase`);
    const skip = page.getByRole("button", { name: "Skip" });
    const board = page.getByTestId("snatchphrase-board");
    await skip.or(board).first().waitFor({ timeout: 30_000 });
    if (await skip.isVisible()) await skip.click();
    await board.waitFor();
    await settle(page);
    const shot = async (name) => {
      if (!SHOTS) return;
      mkdirSync(SHOTS, { recursive: true });
      await page.screenshot({ path: path.join(SHOTS, `${label.replace(/\s+/g, "-")}-${name}.png`) });
    };

    visible(await measure(page), 0, viewport.height, `${label}, no keyboard`);
    await shot("open");

    // Typing goes to the tiles.
    await board.click();
    await page.keyboard.type("XT");
    check((await page.locator('[data-state="typed"]').count()) === 2, `${label}: typing didn't fill two tiles`);

    // The iPhone way: the keyboard covers the page, which stays its full height; then iOS scrolls it a little.
    for (const [height, top] of [[460, 0], [360, 0], [360, 90]]) {
      await page.evaluate(([h, t]) => window.__keyboard(h, t), [height, top]);
      await settle(page);
      visible(await measure(page), top, top + height, `${label}, keyboard over the page (${height}px visible, scrolled ${top})`);
    }
    await shot("keyboard-ios");

    // A letter arrives with the keyboard up: nothing moves.
    const before = await measure(page);
    shown = [0, 5, 12];
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.waitForFunction(() => document.querySelectorAll('[data-state="revealed"]').length === 3);
    await settle(page);
    const after = await measure(page);
    const moved = (a, b) => Math.abs(a.top - b.top) > 1 || Math.abs(a.left - b.left) > 1;
    check(!moved(before.board, after.board) && !moved(before.submit, after.submit), `${label}: the screen jumped on a reveal`);
    check(before.tiles.every((tile, i) => !moved(tile, after.tiles[i])), `${label}: a tile moved on a reveal`);
    check((await page.getByTestId("snatchphrase-input").evaluate((el) => el === document.activeElement)), `${label}: a reveal closed the keyboard`);

    // The Android way: the page itself gets shorter.
    await page.evaluate(() => window.__keyboard(null));
    await page.setViewportSize({ width: viewport.width, height: 420 });
    await settle(page);
    visible(await measure(page), 0, 420, `${label}, page shortened to 420px`);
    await shot("keyboard-android");

    // On its side with the keyboard up: almost no height is left.
    await page.setViewportSize({ width: viewport.height, height: viewport.width });
    for (const height of [230, 190]) {
      await page.evaluate((h) => window.__keyboard(h), height);
      await settle(page);
      visible(await measure(page), 0, height, `${label}, sideways with the keyboard (${height}px visible)`);
    }
    await shot("sideways-keyboard");
    await page.evaluate(() => window.__keyboard(null));

    // On its side, keyboard down. Turning back leaves things as they were.
    await settle(page);
    visible(await measure(page), 0, viewport.width, `${label}, sideways`);
    await shot("sideways");
    await page.setViewportSize(viewport);
    await settle(page);
    visible(await measure(page), 0, viewport.height, `${label}, turned back`);
    check((await page.locator('[data-state="revealed"]').count()) === 3, `${label}: turning lost letters`);

    check(errors.length === 0, `${label}: page errors: ${errors.join(" | ")}`);
  } catch (error) {
    failures.push(`${label}: ${error.message.split("\n")[0]}`);
  } finally {
    await browser.close();
  }
  console.log(`checked ${label}`);
};

await run(webkit, "iPhone 13");
await run(webkit, "iPhone 13", 289);
await run(chromium, "Pixel 7");
await run(chromium, "Pixel 7", 289);

if (failures.length > 0) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("snatchphrase keyboard: all checks passed");
