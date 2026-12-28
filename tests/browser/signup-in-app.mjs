/** Signing up inside Instagram's browser (docs/instagram-growth-plan.md D1), on the real pages, in Safari's and Chrome's engines.
 * Starts its own `next dev` (no .env.local allowed: every API answer is faked here, so nothing reaches a database, Google or
 * Stripe). The pages are served as https://hightopchallenge.com, because the links out only exist for https.
 * Run: node tests/browser/signup-in-app.mjs [folder for screenshots]
 * Not covered, and only a phone can show it: whether Instagram obeys the link, shows Apple Pay, or asks for the location.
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
const PORT = 3417;
const LOCAL = `http://localhost:${PORT}`;
const SITE = "https://hightopchallenge.com";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const UA = {
  instagramIos: `${IPHONE} Mobile/15E148 Instagram 389.0.0.35.71 (iPhone15,2; iOS 18_5; en_US; en; scale=3.00; 1179x2556; 0)`,
  safari: `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`,
  instagramAndroid: "Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 389.0.0.42.83 Android (35/15; 420dpi)",
  chrome: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};

const next = spawn("node_modules/.bin/next", ["dev", "-p", String(PORT)], {
  env: { ...process.env, NEXT_PUBLIC_SELF_SERVE_SIGNUP_ENABLED: "1", NEXT_TELEMETRY_DISABLED: "1" },
  stdio: "ignore",
});
const stop = () => next.kill("SIGTERM");
process.on("exit", stop);

const ready = async () => {
  for (let i = 0; i < 90; i += 1) {
    const answer = await fetch(`${LOCAL}/owner/signup`).catch(() => null);
    if (answer?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("next dev did not start");
};

const open = async (browser, userAgent, { location = null, silent = false } = {}) => {
  const context = await browser.newContext({
    userAgent,
    viewport: { width: 390, height: 700 },
    ...(location ? { geolocation: location, permissions: ["geolocation"] } : {}),
  });
  const sent = [];
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== SITE) return route.abort();
    if (url.pathname.startsWith("/api/")) {
      if (url.pathname === "/api/signup/email-available") return json(route, { ok: true, available: true });
      if (url.pathname === "/api/owner/signup") {
        sent.push(request.postDataJSON());
        return json(route, { ok: true, venueId: "venue-x" });
      }
      if (url.pathname === "/api/owner/billing") return json(route, { ok: true, venueIds: ["venue-x"], subscriptions: [] });
      return json(route, { ok: false }, 503);
    }
    const answer = await route.fetch({ url: `${LOCAL}${url.pathname}${url.search}`, maxRedirects: 0 }).catch(() => null);
    return answer ? route.fulfill({ response: answer }) : route.abort();
  });
  // Instagram's worst case: the question is never shown, so no answer ever comes.
  if (silent) await context.addInitScript(() => { navigator.geolocation.getCurrentPosition = () => undefined; });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  return { context, page, sent };
};

const step = (page, number) => page.getByText(`Step ${number} of 7`).waitFor({ timeout: 45_000 });
const nextStep = (page) => page.getByRole("button", { name: "Next", exact: true }).click();
const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };

const run = async (engine, name, inApp, outside, hrefStart) => {
  const browser = await engine.launch();
  try {
    // 1. Inside Instagram: fill it in, and the location doesn't work.
    const ig = await open(browser, inApp, { silent: name === "ios" });
    if (name === "ios") await ig.page.clock.install();
    await ig.page.goto(`${SITE}/owner/signup?ref=instagram`);
    await step(ig.page, 1);
    await ig.page.getByRole("radio", { name: "Bar/Restaurant" }).click();
    await step(ig.page, 2);
    await ig.page.locator("input").first().fill("Zoë O’Brien");
    await nextStep(ig.page);
    await step(ig.page, 3);
    await ig.page.getByLabel("Email address").fill("zoe@example.com");
    await nextStep(ig.page);
    await step(ig.page, 4);
    await ig.page.getByLabel("Password", { exact: true }).fill("correct-horse");
    await nextStep(ig.page);
    await step(ig.page, 5);
    assert.equal(await ig.page.getByRole("link", { name: "Open in browser" }).count(), 0, "offered only when something fails");
    await ig.page.getByRole("button", { name: /Enter it by hand/ }).click();
    await ig.page.getByLabel("Street").fill("12 Main St");
    await ig.page.getByLabel("City").fill("Denver");
    await ig.page.getByLabel("State").fill("CO");
    await ig.page.getByLabel("ZIP code").fill("80202");
    await ig.page.getByLabel("Venue name").fill("Zoë’s Café");
    await ig.page.getByRole("button", { name: "Use my current location" }).click();
    if (name === "ios") await ig.page.clock.runFor(26_000);
    const link = ig.page.getByRole("link", { name: "Open in browser" });
    await link.scrollIntoViewIfNeeded();
    await shot(ig.page, `${name}-1-location-fails`);
    const href = await link.getAttribute("href");
    assert(href.startsWith(hrefStart), href);
    // The link itself is not followed: only a phone with Instagram knows that address.
    await ig.page.evaluate(() => document.addEventListener("click", (event) => event.target.closest("a") && event.preventDefault(), true));
    await link.click();
    await ig.page.getByRole("button", { name: "Copy link instead" }).waitFor();
    await shot(ig.page, `${name}-2-copy-link`);

    // 2. Outside: the same answers, no password, a clean address, and the email to confirm first.
    const url = name === "ios" ? decodeURIComponent(href.split("?url=")[1]) : `https://${href.slice("intent://".length, href.lastIndexOf("#"))}`;
    const out = await open(browser, outside, { location: { latitude: 39.7392, longitude: -104.9903 } });
    await out.page.goto(url);
    await step(out.page, 3);
    assert.equal(await out.page.getByLabel("Email address").inputValue(), "zoe@example.com");
    await out.page.waitForTimeout(1500);
    assert.equal(out.page.url(), `${SITE}/owner/signup?ref=instagram`, "the answers leave the address");
    await nextStep(out.page);
    await step(out.page, 4);
    assert.equal(await out.page.getByLabel("Password", { exact: true }).inputValue(), "", "the password never travels");
    await out.page.getByLabel("Password", { exact: true }).fill("correct-horse");
    await nextStep(out.page);
    await step(out.page, 5);
    assert.equal(await out.page.getByLabel("Venue name").inputValue(), "Zoë’s Café");
    await out.page.getByText("12 Main St").waitFor();
    await nextStep(out.page);
    await step(out.page, 6);
    await out.page.getByRole("button", { name: /Use my current location/ }).click();
    await out.page.getByText(/Pin set from your phone/).waitFor();
    await nextStep(out.page);
    await step(out.page, 7);
    assert.equal(await out.page.evaluate(() => location.hash), "");
    await out.page.getByRole("button", { name: "Continue to checkout" }).click();
    await out.page.waitForURL("**/owner/billing/setup");
    await out.page.getByRole("button", { name: "Continue to checkout" }).waitFor({ timeout: 45_000 });
    assert.equal(await out.page.getByText("Open in browser").count(), 0, "never offered in a normal browser");
    assert.equal(out.sent.length, 1);
    assert.equal(out.sent[0].source, "instagram");
    assert.equal(out.sent[0].venueName, "Zoë’s Café");
    assert.equal(out.sent[0].password, "correct-horse");

    // 2b. The same link pasted into a tab that already has sign-up open: only the part after "#" differs, so nothing reloads.
    const same = await open(browser, outside);
    await same.page.goto(`${SITE}/owner/signup?ref=instagram`);
    await step(same.page, 1);
    await same.page.waitForTimeout(1500);
    await same.page.evaluate(() => { window.sameTab = true; });
    await same.page.goto(url);
    await step(same.page, 3);
    assert.equal(await same.page.getByLabel("Email address").inputValue(), "zoe@example.com");
    await same.page.waitForTimeout(500);
    assert.equal(same.page.url(), `${SITE}/owner/signup?ref=instagram`, "the answers leave the address");
    assert.equal(await same.page.evaluate(() => window.sameTab), true, "the page didn't reload");

    // 3. Inside Instagram: the payment page offers the way out, through sign-in.
    await ig.page.goto(`${SITE}/owner/billing/setup`);
    const pay = ig.page.getByRole("link", { name: "Open in browser" });
    await pay.waitFor({ timeout: 45_000 });
    await shot(ig.page, `${name}-3-payment`);
    const payHref = decodeURIComponent(await pay.getAttribute("href"));
    assert(payHref.includes("hightopchallenge.com/owner/login?next="), payHref);
    assert(decodeURIComponent(payHref).includes("next=/owner/billing/setup"), payHref);

    // 4. Leaving works even when the app never shows a confirm box, and the answers stay.
    const back = await open(browser, inApp);
    await back.context.addInitScript(() => { window.confirm = () => false; });
    await back.page.goto(`${SITE}/owner/signup`);
    await step(back.page, 1);
    await back.page.getByRole("radio", { name: "Bar/Restaurant" }).click();
    await step(back.page, 2);
    await back.page.getByRole("button", { name: "Leave signup" }).click();
    await back.page.waitForURL("**/info", { timeout: 45_000, waitUntil: "commit" });
    assert(await back.page.evaluate(() => sessionStorage.getItem("hc_signup_draft")));
    console.log(`${name}: ok`);
  } finally {
    await browser.close();
  }
};

try {
  await ready();
  await Promise.all([
    run(webkit, "ios", UA.instagramIos, UA.safari, "instagram://extbrowser/?url="),
    run(chromium, "android", UA.instagramAndroid, UA.chrome, "intent://hightopchallenge.com/owner/signup"),
  ]);
} finally {
  stop();
}
