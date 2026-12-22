#!/usr/bin/env node
/**
 * The product pictures on /info (docs/info-page-redesign-plan.md Phase 2), so the next refresh is one command.
 *
 * NEVER point this at Andrew's `next dev` on :3000 (production database). Run it against a build of a scratchpad
 * copy with no .env*, built with NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true:
 *
 *   rsync -a --exclude /node_modules --exclude /.next --exclude /.git --exclude '/.env*' ./ <copy>/
 *   cp -Rc node_modules <copy>/node_modules
 *   cd <copy> && NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true npx next build --webpack && npx next start -p 3102
 *   node scripts/capture-info-shots.cjs --url http://localhost:3102 --out <dir> [--only crowd-sourced,share-post]
 *
 * Snatchphrase (`--only snatchphrase`) uses the game's demo room (made-up phrases, no server; components/snatchphrase/
 * devTransport.ts), which exists only under `next dev`. For it, run the copy with
 *   NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true npx next dev -p 3103
 * instead of build + start. Crowd Sourced (`--only crowd-sourced`) needs `next dev` too, for its dev panel
 * (components/crowd-sourced/fx/DevMoments.tsx), with NEXT_PUBLIC_CROWD_SOURCED_ENABLED=true (still a scratchpad copy with no .env*, never :3000).
 *
 * Every /api/* call is answered with the made-up bar and data below, and every other origin is blocked.
 * Writes <dir>/<name>.webp. Copy the ones /info uses into public/info/ under a NEW name (served pictures are cached).
 */
const { mkdirSync } = require("node:fs");
const { join } = require("node:path");
const fixtures = require("./theme-screenshots-fixtures.cjs");

const { VENUE, VENUE_ID, USER_ID, USERNAME, FIXED_NOW_MS } = fixtures;
/** iPhone size at 2x: 750 x 1484, the size of the other /info screenshots. */
const VIEWPORT = { width: 375, height: 742 };
// The demo bar the app itself falls back to without a database (lib/defaultVenues.ts).
const BAR_NAME = "General Saloon";
const HOUR_MS = 60 * 60 * 1000;
const at = (hours) => new Date(FIXED_NOW_MS + hours * HOUR_MS).toISOString();

const liveTriviaNight = {
  id: "sched-trivia",
  venueId: VENUE_ID,
  gameType: "live_trivia",
  title: "Trivia night",
  // Thursday, Oct 29 at 8 PM in New York (the fixed "now" is Sunday, Oct 25).
  startTime: "2026-10-30T00:00:00.000Z",
  endTime: "2026-10-30T01:00:00.000Z",
  timezone: "America/New_York",
  recurringType: "weekly",
  recurringDays: ["thu"],
  windowMinutes: 60,
  isActive: true,
  createdAt: at(-240),
  updatedAt: at(-240),
};

const triviaPrize = {
  id: "prize-trivia",
  createdAt: at(-240),
  name: "Live Trivia Challenge",
  rules: "",
  venueIds: [VENUE_ID],
  scheduleType: "always",
  activeDays: [],
  gameTypes: ["live-trivia"],
  challengeMode: "progress",
  winCondition: "game_winner",
  pointsRequiredToWin: 0,
  progressPoints: 0,
  leaderboardDisplayLimit: 10,
  leaderboardTiebreaker: "first_to_score",
  pointMultiplier: 1,
  recurringType: "weekly",
  winnerQuota: 1,
  quotaRemaining: 1,
  rewardDefinitionId: "live_trivia_challenge",
  prizeKind: "gift_card",
  prizeGiftCertificateAmount: 25,
  isActive: true,
  winnerUsernames: [],
  viewerWon: false,
};

const rewardContext = {
  scheduled: true,
  hasRecurringSchedule: true,
  scheduleDays: ["thu"],
  timezone: "America/New_York",
  allowedCadences: ["weekly", "monthly", "none"],
  scheduleShapes: [{ recurringType: "weekly", recurringDays: ["thu"], startTime: liveTriviaNight.startTime, timezone: "America/New_York" }],
  gameSlots: [],
};

/** Answers for the two partner shots. */
const ownerFixture = (pathname) => {
  if (pathname === "/api/owner/dashboard") {
    return {
      ok: true,
      venues: [{ id: VENUE_ID, name: BAR_NAME }],
      venueId: VENUE_ID,
      schedules: { ok: true, items: [liveTriviaNight] },
      competitions: { ok: true, items: [triviaPrize] },
      posAttentionVenueIds: [],
    };
  }
  if (pathname === "/api/owner/venues/share-details") {
    return { ok: true, details: { instagramHandle: null, showName: true, showAddress: false, showInstagram: false, address: null } };
  }
  if (pathname === "/api/owner/rewards/context") return { ok: true, context: rewardContext };
  return null;
};

const settle = (page, ms = 1500) => page.waitForTimeout(ms);

/** A turn in a real round, on the tutorial's made-up practice question (Crowd Sourced D66: never a real survey result). */
const crowdSourced = async (page, out) => {
  // next dev draws its own badge in the corner; it isn't part of the game.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.getByRole("button", { name: "Your turn, practice question" }).click();
  await page.getByPlaceholder("Type your answer").waitFor({ timeout: 20000 });
  await settle(page, 6000);
  await page.screenshot({ path: out });
};

/** The demo room's first made-up phrase, about half its letters showing (a letter every 4 s in the demo). */
const snatchphrase = async (page, out) => {
  await page.getByText("Thing", { exact: false }).first().waitFor({ timeout: 20000 });
  // next dev draws its own badge in the corner; it isn't part of the game.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await settle(page, 26000);
  await page.screenshot({ path: out });
};

const openPrizesTab = async (page) => {
  await page.getByRole("button", { name: /^Prizes/ }).first().click();
  await settle(page);
};

/** The player's Prizes tab: every prize on offer and how close they are. */
const prizeList = async (page, out) => {
  await openPrizesTab(page);
  await page.screenshot({ path: out });
};

/** The partner's prize wizard on its last step: the partner-side half of Prizes. */
const prizeWizard = async (page, out) => {
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: /Live Trivia/ }).click();
  for (let i = 0; i < 6; i += 1) {
    await settle(page, 900);
    if (await sheet.getByRole("button", { name: /^Create prize$/i }).count()) break;
    const gift = sheet.getByRole("button", { name: /gift card/i });
    if (await gift.count()) {
      await gift.first().click();
      await sheet.getByRole("button", { name: /\$25/ }).first().click({ timeout: 2000 }).catch(() => undefined);
      await settle(page, 400);
    }
    await sheet.getByRole("button", { name: /^(Next|Continue)/ }).last().click({ timeout: 5000 });
  }
  await settle(page);
  await page.screenshot({ path: out });
};

/** The finished Post picture itself (not the sheet around it), as the partner would download it. */
const sharePost = async (page, out) => {
  const preview = page.locator('img[src^="blob:"]');
  await preview.waitFor({ timeout: 15000 });
  await settle(page);
  const base64 = await preview.evaluate(async (img) => {
    const bytes = new Uint8Array(await (await fetch(img.src)).arrayBuffer());
    let text = "";
    for (const byte of bytes) text += String.fromCharCode(byte);
    return btoa(text);
  });
  await require("sharp")(Buffer.from(base64, "base64")).webp({ quality: 88 }).toFile(out.replace(/\.png$/, ".webp"));
  return "written";
};

const SHOTS = [
  { name: "crowd-sourced", path: "/crowd-sourced?moments", run: crowdSourced },
  { name: "snatchphrase", path: "/snatchphrase?demo=1", run: snatchphrase },
  { name: "prize-list", path: `/venue/${VENUE_ID}`, run: prizeList },
  { name: "prize-wizard", path: "/owner/dashboard?sheet=prizes&step=definition", run: prizeWizard, owner: true },
  { name: "share-post", path: "/owner/dashboard?sheet=social", run: sharePost, owner: true },
];

const flag = (name) => {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? "" : String(process.argv[index + 1] ?? "");
};

const main = async () => {
  const { chromium } = require("playwright");
  const sharp = require("sharp");
  const base = flag("url");
  const outDir = flag("out");
  if (!base || !outDir) throw new Error("Usage: node scripts/capture-info-shots.cjs --url <base> --out <dir> [--only a,b]");
  if (/:3000\b/.test(base)) throw new Error("Refusing :3000: that is Andrew's dev server on the production database.");
  const only = flag("only") ? flag("only").split(",") : null;
  mkdirSync(outDir, { recursive: true });

  const origin = new URL(base).origin;
  const browser = await chromium.launch();
  try {
    for (const shot of SHOTS.filter((entry) => !only || only.includes(entry.name))) {
      const context = await browser.newContext({
        viewport: VIEWPORT,
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: true,
        timezoneId: "America/New_York",
        locale: "en-US",
        geolocation: { latitude: VENUE.latitude, longitude: VENUE.longitude, accuracy: 10 },
        permissions: ["geolocation"],
      });
      await context.clock.setSystemTime(FIXED_NOW_MS);
      if (!shot.owner) {
        await context.addCookies([
          { name: "tp_user_id", value: USER_ID, url: origin },
          { name: "tp_venue_id", value: VENUE_ID, url: origin },
        ]);
        await context.addInitScript(
          ({ userId, venueId, username }) => {
            localStorage.setItem("tp_user_id", userId);
            localStorage.setItem("tp_venue_id", venueId);
            localStorage.setItem("tp_username", username);
          },
          { userId: USER_ID, venueId: VENUE_ID, username: USERNAME }
        );
      }
      const unmocked = new Set();
      await context.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.protocol === "blob:" || url.protocol === "data:") return route.continue();
        if (url.origin !== origin) return route.abort();
        if (!url.pathname.startsWith("/api/")) return route.continue();
        let body = shot.owner ? ownerFixture(url.pathname) : null;
        if (!body && url.pathname === "/api/crowd-sourced/lobbies") body = { ok: true, lobbies: [] };
        if (!body) body = fixtures.fixtureFor(request.method(), url.pathname, url.searchParams);
        if (!body) unmocked.add(`${request.method()} ${url.pathname}`);
        return route.fulfill({
          status: body ? 200 : 404,
          contentType: "application/json",
          body: JSON.stringify(body ?? { ok: false }),
        });
      });
      const page = await context.newPage();
      page.on("pageerror", (error) => console.warn(`  [${shot.name}] page error: ${error.message.slice(0, 200)}`));
      await page.goto(`${base}${shot.path}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await settle(page, 3000);
      const png = join(outDir, `${shot.name}.png`);
      try {
        const done = await shot.run(page, png);
        if (done !== "written") await sharp(png).webp({ quality: 88 }).toFile(join(outDir, `${shot.name}.webp`));
        console.log(`  ${shot.name} → ${join(outDir, `${shot.name}.webp`)}`);
      } catch (error) {
        await page.screenshot({ path: join(outDir, `${shot.name}-failed.png`) });
        console.log(`  ${shot.name} FAILED: ${error.message.split("\n")[0]}`);
        process.exitCode = 1;
      }
      if (unmocked.size) console.log(`    answered 404: ${[...unmocked].sort().join(", ")}`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
