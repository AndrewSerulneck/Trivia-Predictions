/**
 * Types with the real keyboard on simulated iPhones and reads the words off the picture (docs/crowd-sourced-typing-plan.md).
 * Used by scripts/crowd-sourced-iphone.cjs and scripts/live-trivia-iphone.cjs. Don't replace the picture with DOM measurements
 * or Playwright: an iPhone gives a box a place on the screen when it hasn't painted it.
 *
 * Needs Xcode. The phones go through a small proxy that answers every /api call and lets no other site in, so nothing is read
 * or written.
 */
const { execFile, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { devServer, freePort, refuseSecrets, value } = require("./phoneCheck.cjs");

const PHONES = ["iPhone 17", "iPhone 17e", "iPhone Air", "iPhone 18 Pro"];
const PROJECT = join(__dirname, "..", "ios-typing-check");

const run = (command, args, env = {}) =>
  new Promise((done, fail) => {
    execFile(command, args, { env: { ...process.env, ...env }, maxBuffer: 1 << 28 }, (error, stdout, stderr) =>
      error ? fail(new Error(`${command} ${args.slice(0, 2).join(" ")}\n${`${stdout}\n${stderr}`.split("\n").filter((l) => /error|failed/i.test(l)).slice(0, 12).join("\n") || error.message}`)) : done(stdout));
  });

const cleanups = [];
process.on("exit", () => cleanups.forEach((clean) => clean()));

/**
 * Between the phones and `next dev`: signs the player in, answers /api, and hides next dev's badge, which sits on the box.
 * `api`: what a call is answered with. `storage`: put in the phone's localStorage before the page runs.
 */
const startProxy = async (target, { player, api, storage }) => {
  const forward = (headers) => ({ ...headers, host: `localhost:${target}`, origin: `http://localhost:${target}`, "accept-encoding": "identity", cookie: `tp_user_id=${player}; tp_venue_id=${player}` });
  const script = storage && `<script>for (const [k, v] of Object.entries(${JSON.stringify(storage)})) localStorage.setItem(k, v);</script>`;
  const proxy = http.createServer((request, response) => {
    if (request.url.startsWith("/api/")) {
      return response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(api(new URL(request.url, "http://localhost"))));
    }
    const onward = http.request({ port: target, method: request.method, path: request.url, headers: forward(request.headers) }, (answer) => {
      const headers = { ...answer.headers, "content-security-policy": "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: ws:" };
      const css = /text\/css/.test(headers["content-type"] ?? "");
      const page = Boolean(script) && /text\/html/.test(headers["content-type"] ?? "");
      if (css || page) delete headers["content-length"];
      response.writeHead(answer.statusCode, headers);
      if (page) {
        const parts = [];
        answer.on("data", (part) => parts.push(part));
        answer.on("end", () => response.end(Buffer.concat(parts).toString("utf8").replace("<head>", () => `<head>${script}`)));
        return;
      }
      answer.pipe(response, { end: !css });
      if (css) answer.on("end", () => response.end("\nnextjs-portal { display: none !important; }"));
    });
    onward.on("error", () => response.destroy());
    request.pipe(onward);
  });
  // next dev's own socket: without it the page keeps reloading.
  proxy.on("upgrade", (request, socket, head) => {
    const onward = net.connect(target, "localhost", () => {
      onward.write(`${request.method} ${request.url} HTTP/1.1\r\n${Object.entries(forward(request.headers)).map(([k, v]) => `${k}: ${v}`).join("\r\n")}\r\n\r\n`);
      onward.write(head);
      onward.pipe(socket).pipe(onward);
    });
    onward.on("error", () => socket.destroy());
    socket.on("error", () => onward.destroy());
  });
  const port = await freePort();
  await new Promise((done) => proxy.listen(port, done));
  return port;
};

/** Two iPhones nobody is using. Only these are shut down again. */
const bootPhones = async (count) => {
  const { devices } = JSON.parse(await run("xcrun", ["simctl", "list", "devices", "available", "-j"]));
  const off = Object.values(devices).flat().filter((d) => d.state === "Shutdown");
  const phones = PHONES.map((name) => off.find((d) => d.name === name)).filter(Boolean).slice(0, count);
  if (phones.length < count) throw new Error(`Needs ${count} of these simulators, shut down: ${PHONES.join(", ")}.`);
  await Promise.all(phones.map(async ({ udid }) => {
    cleanups.push(() => spawnSync("xcrun", ["simctl", "shutdown", udid]));
    await run("xcrun", ["simctl", "bootstatus", udid, "-b"]);
  }));
  return phones;
};

const build = async (cache) => {
  const products = join(cache, "build");
  await run("xcodebuild", ["build-for-testing", "-quiet", "-project", join(PROJECT, "P.xcodeproj"), "-scheme", "UI", "-destination", "generic/platform=iOS Simulator", "-derivedDataPath", products]);
  const dir = join(products, "Build", "Products");
  return join(dir, readdirSync(dir).find((name) => name.endsWith(".xctestrun")));
};

const buildReader = async (cache) => {
  const reader = join(cache, "read");
  await run("xcrun", ["swiftc", "-O", join(PROJECT, "Read", "main.swift"), "-o", reader]);
  return reader;
};

const words = (text) => text.toLowerCase().replace(/[’']/g, "").match(/[a-z]{3,}/g) ?? [];

/** Every word of `text` can be read in `seen`. A letter may be misread here and there; a line that isn't there is more than that. */
const canRead = (text, seen) => {
  const read = new Set(words(seen));
  const wanted = words(text);
  return wanted.filter((word) => read.has(word)).length >= wanted.length * 0.85;
};

/**
 * Opens every state in the app's web view (`app`) and in Safari (`safari`), types `word`, and fails on what `judge(state, lines,
 * keyboard, dragged)` finds. `lines`: the words above the keyboard on the picture, `{ text, top, bottom }`, 0 the top of the
 * screen and 1 the bottom. `keyboard`: where it begins. `dragged`: the picture after a finger went down and up the page.
 * A state that ends in "-leave" is left for 20 seconds after typing instead, and `judgeBack(state, lines)` gets the whole picture.
 * `path(state)`: the page. `tapFirst`: a button that may stand before the box.
 */
const checkTyping = async ({ name, word, app, safari, path, judge, judgeBack, player = "iphone", api = () => ({}), storage, tapFirst, env }) => {
  refuseSecrets();
  // One for each checkout. Not in the checkout: macOS tags files under ~/Documents, and tagged apps can't be signed.
  const cache = join(tmpdir(), `${name}-iphone-${createHash("sha1").update(process.cwd()).digest("hex").slice(0, 8)}`);
  const only = value("only").split(",").filter(Boolean);
  const wanted = (state) => !only.length || only.includes(state);
  const jobs = [...app.filter(wanted).map((state) => ["app", state]), ...safari.filter(wanted).map((state) => ["safari", state])];
  if (!jobs.length) throw new Error(`No such state. There are: ${app.join(", ")}.`);
  const shots = resolve(value("shots") || join(cache, "shots"));
  for (const dir of [cache, shots]) mkdirSync(dir, { recursive: true });
  for (const [where, state] of jobs) for (const end of ["", "-dragged", "-nothing-to-tap"]) for (const type of ["png", "json"]) rmSync(join(shots, `${where}-${state}${end}.${type}`), { force: true });

  const count = Math.min(2, jobs.length);
  const started = Date.now();
  const say = (what) => console.log(`${String(Math.round((Date.now() - started) / 1000)).padStart(4)} s  ${what}`);
  const [port, phones, plan, reader] = await Promise.all([devServer(env).then((target) => startProxy(target, { player, api, storage })), bootPhones(count), build(cache), buildReader(cache)]);
  const page = `http://localhost:${port}${path("")}`;
  say("phones started, check built");
  // Compiled before a phone asks.
  const first = await fetch(`${page}${jobs[0][1]}`, { redirect: "manual" });
  if (first.status !== 200) throw new Error(`The page answered ${first.status}.`);

  await Promise.all(phones.map(async ({ udid, name: phone }, i) => {
    const mine = jobs.filter((_, n) => n % count === i);
    const list = (kind) => mine.filter(([where]) => where === kind).map(([, state]) => state).join(",");
    const results = join(cache, `results-${i}.xcresult`);
    rmSync(results, { recursive: true, force: true });
    await run("xcodebuild", ["test-without-building", "-xctestrun", plan, "-destination", `id=${udid}`, "-resultBundlePath", results], {
      TEST_RUNNER_PAGE: page, TEST_RUNNER_WORD: word, TEST_RUNNER_OUT: shots, TEST_RUNNER_APP_STATES: list("app"), TEST_RUNNER_SAFARI_STATES: list("safari"),
      TEST_RUNNER_TAP_FIRST: tapFirst ?? "",
    }).catch((error) => console.error(`${phone}: ${error.message}`));
  }));

  say(`${jobs.length} screens typed on`);
  // Each screen twice: as typed, and after the page has been dragged up and down.
  const picture = ([where, state], end = "") => join(shots, `${where}-${state}${end}.png`);
  const isLeft = ([, state]) => state.endsWith("-leave");
  const pictures = jobs.flatMap((job) => (isLeft(job) ? [picture(job)] : [picture(job), picture(job, "-dragged")]));
  const read = JSON.parse(await run(reader, pictures.filter((file) => existsSync(file))));
  let bad = 0;
  jobs.forEach((job) => {
    const [where, state] = job;
    const look = (file, dragged) => {
      if (!read[file]) return ["no picture: the box never appeared"];
      const { keyboard } = JSON.parse(readFileSync(file.replace(/png$/, "json"), "utf8"));
      return keyboard ? judge(state, read[file].filter((line) => line.bottom <= keyboard), keyboard, dragged) : ["the keyboard didn't open"];
    };
    const typed = !isLeft(job) ? look(picture(job), false) : read[picture(job)] ? judgeBack(state, read[picture(job)]) : ["no picture: the box never appeared"];
    // Said once: a fault that was there before the drag isn't the drag's.
    const wrong = isLeft(job) ? typed : [...typed, ...look(picture(job, "-dragged"), true).filter((fault) => !typed.includes(fault)).map((fault) => `dragged: ${fault}`)];
    if (wrong.length) bad += 1;
    console.log(`${wrong.length ? "FAIL" : "ok  "} ${where.padEnd(6)} ${state.padEnd(22)} ${wrong.join("; ")}`);
  });
  console.log(`${jobs.length} screens: ${jobs.length - bad} fine, ${bad} not. Pictures: ${shots}`);
  process.exit(bad ? 1 : 0);
};

module.exports = { canRead, checkTyping };
