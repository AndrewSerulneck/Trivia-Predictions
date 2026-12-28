/** The setup screens after a partner's first payment (docs/instagram-growth-plan.md D3), on the real pages with the real Group
 * Games sheet, in Safari's and Chrome's engines. Starts its own `next dev` (no .env.local allowed: every API answer is faked
 * here, so nothing reaches a database, Stripe or Meta).
 * Run: node tests/browser/owner-welcome.mjs [folder for screenshots]
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, webkit } from "playwright";

assert(!existsSync(".env.local"), "Run this in a worktree without .env.local.");
const shots = process.argv[2] ?? null;
if (shots) await mkdir(shots, { recursive: true });
const PORT = 3418;
const LOCAL = `http://localhost:${PORT}`;

// Instagram connecting is on, so a venue on the list (ours) has the third screen and any other has two.
const next = spawn("node_modules/.bin/next", ["dev", "-p", String(PORT)], {
  env: { ...process.env, NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED: "1", NEXT_TELEMETRY_DISABLED: "1" },
  stdio: "ignore",
});
const stop = () => next.kill("SIGTERM");
process.on("exit", stop);

const ready = async () => {
  for (let i = 0; i < 90; i += 1) {
    const answer = await fetch(`${LOCAL}/owner/welcome`).catch(() => null);
    if (answer?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("next dev did not start");
};

const open = async (browser, venue, width) => {
  const context = await browser.newContext({ viewport: { width, height: 700 } });
  const games = [];
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await context.route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/api/owner/venues") return json(route, { ok: true, venues: [venue] });
    if (pathname === "/api/owner/venues/brand") return json(route, { ok: true, brand: { logo: null, photos: [], color: null } });
    if (pathname === "/api/owner/schedule" && request.method() === "POST") {
      games.push(request.postDataJSON());
      return json(route, { ok: true, schedule: { id: "schedule-1" } });
    }
    if (pathname === "/api/owner/schedule") return json(route, { ok: true, schedules: [] });
    if (pathname === "/api/owner/dashboard") {
      return json(route, {
        ok: true,
        venues: [venue],
        venueId: venue.id,
        schedules: { ok: true, items: [] },
        competitions: { ok: true, items: [] },
        setup: { logo: false, advertise: null },
      });
    }
    return json(route, { ok: false }, 503);
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return { context, page, games, errors };
};

const heading = (page, name) => page.getByRole("heading", { level: 2, name }).waitFor({ timeout: 60_000 });
const press = (page, name) => page.getByRole("button", { name, exact: true }).click();
const atOf = (page) => new URL(page.url()).searchParams.get("at");
const sheetOf = (page) => new URL(page.url()).searchParams.get("sheet");
const shot = async (page, name) => { if (shots) { await page.waitForTimeout(450); await page.screenshot({ path: join(shots, `${name}.png`) }); } };
const noSideScroll = async (page) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "scrolls sideways");

const run = async (engine, name, width) => {
  const browser = await engine.launch();
  try {
    const bar = await open(browser, { id: "venue-new", name: "The New Bar" }, width);
    const { page } = bar;
    await page.goto(`${LOCAL}/owner/welcome?venueId=venue-new`);
    await heading(page, "Pick a game night");
    await page.getByText("Step 1 of 2").waitFor();
    await noSideScroll(page);
    await shot(page, `${name}-1-game`);

    // The real Group Games sheet, from start to saved, then back on the same screen.
    await press(page, "Pick a night");
    await page.getByRole("dialog").getByRole("button", { name: /Live Trivia/ }).click();
    await page.locator('input[type="datetime-local"]').fill("2027-06-16T20:00");
    for (let i = 0; i < 3 && (await page.getByRole("button", { name: "Schedule game" }).count()) === 0; i += 1) {
      await press(page, "Next");
      await page.waitForTimeout(500);
    }
    await press(page, "Schedule game");
    await page.getByRole("status").filter({ hasText: "Live Trivia scheduled" }).waitFor();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    assert.equal(bar.games.length, 1);
    assert.equal(bar.games[0].venueId, "venue-new");
    assert.equal(sheetOf(page), null, "the sheet leaves the address");
    await shot(page, `${name}-2-scheduled`);

    // Next, then the phone's Back and Forward, then the footer's Back.
    await press(page, "Next");
    await heading(page, "Add your logo");
    assert.equal(atOf(page), "logo");
    await page.getByRole("button", { name: "Add logo" }).waitFor();
    await noSideScroll(page);
    await shot(page, `${name}-3-logo`);
    await page.goBack();
    await heading(page, "Pick a game night");
    await page.getByText("Live Trivia scheduled").waitFor();
    await page.goForward();
    await heading(page, "Add your logo");
    await press(page, "Back");
    await heading(page, "Pick a game night");
    await press(page, "Next");

    // Skipping the last one lands on the dashboard, with what's left in one line.
    await press(page, "Skip");
    await page.waitForURL("**/owner/dashboard?socialVenue=venue-new");
    await page.getByText("Finish setting up:").waitFor({ timeout: 60_000 });
    await page.getByRole("button", { name: "Pick a game night" }).waitFor();
    await noSideScroll(page);
    await shot(page, `${name}-4-dashboard`);
    assert.deepEqual(bar.errors, []);
    await bar.context.close();

    // A venue that can connect Instagram has the third screen.
    const ours = await open(browser, { id: "venue-pacific-street", name: "Our Bar" }, width);
    await ours.page.goto(`${LOCAL}/owner/welcome?venueId=venue-pacific-street&at=instagram`);
    await heading(ours.page, "We'll advertise your games");
    await ours.page.getByText("Step 3 of 3").waitFor();
    const href = await ours.page.getByRole("link", { name: "Connect Instagram & Facebook" }).getAttribute("href");
    assert.equal(href, "/api/owner/social/meta/connect?venueId=venue-pacific-street&from=advertise");
    await noSideScroll(ours.page);
    await shot(ours.page, `${name}-5-instagram`);
    assert.deepEqual(ours.errors, []);
    await ours.context.close();
    console.log(`${name}: ok`);
  } finally {
    await browser.close();
  }
};

await ready();
await run(webkit, "safari-390", 390);
await run(chromium, "chrome-350", 350);
stop();
