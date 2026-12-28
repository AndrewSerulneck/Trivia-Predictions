/** "We'll advertise your games" in real browsers (docs/instagram-growth-plan.md C4): the production sheet, CSS, fonts and
 * drawing code. A small local server stands in for our API and for storage; no Next server, no database, nothing sent to Meta.
 * Run: node tests/browser/advertise.mjs [folder for screenshots]
 * Not covered: connecting on Facebook, and what the hourly job does (tests/lib.social-autopost.test.ts).
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";

const shots = process.argv[2] ?? null;
const temp = await mkdtemp(join(tmpdir(), "advertise-"));
if (shots) await mkdir(shots, { recursive: true });

execFileSync(process.execPath, ["node_modules/tailwindcss/lib/cli.js", "-i", "app/globals.css", "-o", join(temp, "styles.css"), "--content", "./components/**/*.{ts,tsx},./tests/browser/advertise.fixture.tsx"], { stdio: "pipe" });
const bundle = await build({ entryPoints: ["tests/browser/advertise.fixture.tsx"], bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic", define: { "process.env.NEXT_PUBLIC_SUPABASE_URL": '""', "process.env.NODE_ENV": '"development"' }, banner: { js: "var process = { env: {} };" } });
const css = await readFile(join(temp, "styles.css"), "utf8");
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}@font-face{font-family:"Nunito";src:url(/fonts/nunito-latin-v1.woff2);font-weight:200 1000}:root{--font-nunito:"Nunito"}</style></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>`;

// Every ready-made photo is this one picture: the test is about the screen, not the library.
const stock = await readFile("docs/instagram-growth-plan-mockups/photos/crowd.jpg");
const TYPES = { ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };

const bar = { name: "Joe’s Bar and Grill", address: null, handle: "joesbarandgrill" };
const picture = (format, design, title, style, day) => ({
  format,
  style,
  bar,
  color: null,
  logoUrl: null,
  photos: [{ id: "crowd", src: "/_ready/crowd.jpg", focus: { x: 0.5, y: 0.5 }, own: false }],
  subject: { design, title, when: { days: day, time: "8 PM" }, prizes: [] },
});
const post = (id, when, title, format, design, style, day) => ({ id, when, title, format, providers: format === "story" ? ["instagram"] : ["instagram", "facebook"], picture: picture(format, design, title.split(" "), style, day) });
const UPCOMING = [
  post("p1", "Wed, Jan 6 · 5 PM", "Live Trivia", "post", "live_trivia", "full-photo", "Every Thursday"),
  post("p2", "Thu, Jan 7 · 12 PM", "Live Trivia", "story", "live_trivia", "bold-color", "Tonight"),
  post("p3", "Tue, Jan 12 · 5 PM", "Crowd Sourced", "post", "crowd_sourced", "house-card", "Every Wednesday"),
];
const SUBJECTS = [
  { key: "schedule:s1", label: "Live Trivia · Thursday", kind: "schedule", game: "live_trivia", weekly: true },
  { key: "schedule:s2", label: "Crowd Sourced · Wednesday", kind: "schedule", game: "crowd_sourced", weekly: true },
  { key: "game:speed_trivia", label: "Speed Trivia", kind: "game", game: "speed_trivia", weekly: false },
  { key: "whats_on", label: "What's on", kind: "whats_on", game: null, weekly: false },
];
const CHOICE = { frequency: "every_game", weekday: 1, post: { on: true, timing: "day_before", hour: 17 }, story: { on: true, timing: "game_day", hour: 12 }, instagram: true, facebook: true, showPrize: true, style: "mix" };
const NOT = { state: "not_connected" };
const IG = { state: "connected", username: "joesbarandgrill" };
const FB = { state: "connected", pageName: "Joe’s Bar and Grill" };

let state;
let asked;
// Reads are left out: React reads twice in development.
const changes = () => asked.filter((action) => action !== "get");
const reset = (over = {}) => {
  asked = [];
  state = { ok: true, posting: true, subscribed: true, instagram: IG, facebook: FB, status: "off", pauseReason: null, subjects: SUBJECTS, choices: { "schedule:s1": CHOICE, "schedule:s2": CHOICE }, upcoming: UPCOMING.slice(0, 1), recent: [], ...over };
};

const readAll = async (request) => {
  const parts = [];
  for await (const part of request) parts.push(part);
  return Buffer.concat(parts);
};

const server = createServer((request, response) => void (async () => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname);
  const send = (type, body) => response.writeHead(200, { "Content-Type": type }).end(body);
  const json = (body) => send("application/json", JSON.stringify({ ok: true, ...body }));
  if (path === "/") return send("text/html", html);
  if (path === "/bundle.js") return send("text/javascript", bundle.outputFiles[0].text);
  if (path === "/api/owner/social/advertise") {
    if (request.method === "GET") {
      asked.push("get");
      return json(state);
    }
    const body = JSON.parse(String(await readAll(request)));
    asked.push(body.action);
    if (body.action === "preview") return json({ upcoming: UPCOMING.slice(0, 1) });
    if (body.action === "save") state = { ...state, status: "on", pauseReason: null, choices: body.choices, upcoming: UPCOMING, saved: body };
    if (body.action === "pause") state = { ...state, status: "paused", pauseReason: "partner", upcoming: [] };
    if (body.action === "skip") state = { ...state, upcoming: state.upcoming.filter(({ id }) => id !== body.postId) };
    return json(state);
  }
  if (path.endsWith("/share-details")) return json({ details: { instagramHandle: "joesbarandgrill", showName: true, showAddress: true, showInstagram: true, address: "48 Mill Street" } });
  if (path.endsWith("/venues/brand")) return json({ brand: { logo: null, photos: [], color: null } });
  if (path.includes("/_ready/")) return send("image/jpeg", stock);
  const file = await readFile(join("public", path)).catch(() => null);
  return file ? send(TYPES[path.slice(path.lastIndexOf("."))] ?? "application/octet-stream", file) : response.writeHead(404).end();
})().catch((error) => response.writeHead(500).end(String(error))));
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const run = async (browser, name, width) => {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && !/favicon/.test(message.location().url) && problems.push(`${message.text()} ${message.location().url}`));
  const sheet = page.locator('[role="dialog"]').first();
  const button = (label) => sheet.getByRole("button", { name: label, exact: true });
  const shot = async (what) => {
    if (!shots) return;
    await page.setViewportSize({ width, height: 2600 });
    await page.screenshot({ path: join(shots, `${name}-${width}-${what}.png`) });
    await page.setViewportSize({ width, height: 844 });
  };
  /** Nothing sticks out sideways, and no text is under 12px. */
  const sound = async () => {
    await page.waitForTimeout(400);
    const found = await sheet.evaluate((root) => {
      const all = [...root.querySelectorAll("*")];
      // A step that has slid away is not on screen.
      const hidden = (node) => node.closest("[inert], [aria-hidden='true']");
      const wide = all.filter((node) => {
        const box = node.getBoundingClientRect();
        return !hidden(node) && box.width > 0 && (box.right > window.innerWidth + 0.5 || box.left < -0.5);
      });
      const small = all.filter((node) => [...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim()) && parseFloat(getComputedStyle(node).fontSize) < 12);
      return [...wide.map((node) => `wide: ${node.outerHTML.slice(0, 120)}`), ...small.map((node) => `small: ${node.textContent.slice(0, 60)}`)];
    });
    assert.deepEqual(found, []);
  };
  /** Every picture listed is drawn. */
  const drawn = (count) => page.waitForFunction((want) => {
    const images = [...document.querySelectorAll('[role="dialog"] li img')];
    return images.length === want && images.every((image) => image.naturalWidth > 0);
  }, count);

  reset({ instagram: NOT, facebook: NOT, upcoming: [] });
  await page.goto(origin);
  const connect = sheet.getByRole("link", { name: "Connect Instagram" });
  await connect.waitFor();
  assert.match(await connect.getAttribute("href"), /\/meta\/connect\?venueId=bar-1&from=advertise$/);
  assert.equal(await button("Turn on").count(), 0);
  await sound();
  await shot("1-connect");

  await page.goto(`${origin}/?socialVenue=bar-1&socialResult=no_instagram`);
  await sheet.getByRole("link", { name: "Connect again" }).waitFor();
  await page.waitForFunction(() => !location.search.includes("socialResult"));
  await sound();
  await shot("2-connect-problem");

  reset();
  await page.goto(origin);
  await drawn(1);
  const turnOn = sheet.getByRole("button", { name: /^Turn on/ });
  assert.match(await turnOn.innerText(), /Posts to @joesbarandgrill and Joe’s Bar and Grill/);
  assert.deepEqual(changes(), [], "opening writes nothing and asks for no preview");
  await sound();
  await shot("3-off");

  await button("Change").click();
  await sheet.getByRole("heading", { name: "Choices" }).waitFor();
  await sound();
  await shot("4-choices");
  await button("Once a week").click();
  await sheet.locator('select[aria-label="For"]').selectOption("schedule:s2");
  await button("Game day").first().click();
  await button("Done").click();
  await drawn(1);
  await page.waitForTimeout(900);
  assert.deepEqual(changes(), ["preview"], "one preview, asked on the first screen only");

  await turnOn.click();
  await button("Pause all").waitFor();
  await drawn(3);
  assert.equal(state.saved.turnOn, true);
  assert.deepEqual(state.saved.accounts, { instagram: "joesbarandgrill", facebook: "Joe’s Bar and Grill" });
  assert.equal(state.saved.choices["schedule:s2"].post.timing, "game_day");
  assert.equal(state.saved.choices["schedule:s1"].frequency, "weekly");
  await sound();
  await shot("5-on");

  await sheet.getByRole("button", { name: /^Skip Live Trivia, Wed/ }).click();
  await drawn(2);
  await button("Pause all").click();
  await sheet.getByRole("button", { name: /^Turn back on/ }).waitFor();
  await sound();
  await shot("6-paused");

  reset({ status: "on", instagram: { state: "reconnect_needed", username: "joesbarandgrill" }, pauseReason: "reconnect", upcoming: [] });
  await page.goto(origin);
  await sheet.getByRole("link", { name: "Reconnect" }).waitFor();
  assert.equal(await sheet.getByRole("button", { name: /^Turn back on/ }).count(), 0, "reconnecting comes first, or the Stories would be lost");
  await sound();
  await shot("7-reconnect");

  reset({ status: "on", instagram: NOT, pauseReason: "not_connected", upcoming: [] });
  await page.goto(origin);
  await sheet.getByRole("link", { name: "Connect again" }).waitFor();
  assert.match(await sheet.getByRole("button", { name: /^Turn back on/ }).innerText(), /Posts to Joe’s Bar and Grill$/);
  await sound();
  await shot("7b-disconnected");

  reset({ status: "paused", instagram: { state: "connected", username: "joesotherbar" }, pauseReason: "account_changed", upcoming: [] });
  await page.goto(origin);
  await sheet.getByText("Your connected account changed.").waitFor();
  assert.match(await sheet.getByRole("button", { name: /^Turn back on/ }).innerText(), /Posts to @joesotherbar and Joe’s Bar and Grill$/);
  await sound();
  await shot("7c-account-changed");

  reset({ status: "on", subscribed: false, upcoming: [] });
  await page.goto(origin);
  await sheet.getByText("Posts need an active subscription.").waitFor();
  assert.equal(await sheet.getByText("No posts coming up.").count(), 0);
  await sound();
  await shot("7d-not-subscribed");

  reset({ status: "on", choices: { "schedule:s1": CHOICE }, upcoming: UPCOMING });
  await page.goto(`${origin}/?focus=s2`);
  await sheet.getByText("Advertise Crowd Sourced · Wednesday?").waitFor();
  await drawn(3);
  await sound();
  await shot("8-add-game");
  await sheet.getByRole("button", { name: /^Add Posts to/ }).click();
  await sheet.getByText("Advertise Crowd Sourced · Wednesday?").waitFor({ state: "detached" });
  assert.equal(state.saved.turnOn, false);
  assert.deepEqual(Object.keys(state.saved.choices).sort(), ["schedule:s1", "schedule:s2"]);

  assert.deepEqual(problems, []);
  await context.close();
  console.log(`${name} ${width}: ok`);
};

try {
  const chrome = await chromium.launch({ channel: "chrome" }).catch(() => null);
  const desktop = chrome ?? (await chromium.launch());
  await run(desktop, "chrome", 390);
  await desktop.close();
  const safari = await webkit.launch();
  await run(safari, "webkit", 350);
  await safari.close();
} finally {
  server.close();
  await rm(temp, { recursive: true, force: true });
}
