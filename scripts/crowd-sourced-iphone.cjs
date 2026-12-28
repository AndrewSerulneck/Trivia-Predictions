#!/usr/bin/env node
/**
 * Can a player see what they type on an iPhone? (docs/crowd-sourced-typing-plan.md)
 *
 *   npm run crowd-sourced:iphone                             every screen with a box, in the app's web view and in Safari
 *   npm run crowd-sourced:iphone -- --only turn-answering    only these states
 *   ... -- --shots <dir>                                     keep the pictures there
 *   ... -- --url http://localhost:<port>                     a dev server you started (never Andrew's on :3000)
 *
 * Types with the real keyboard on simulated iPhones, then reads the words off the picture. Don't replace the picture with
 * DOM measurements or Playwright: an iPhone gives a box a place on the screen when it hasn't painted it.
 *
 * Needs Xcode. Run it from a checkout with NO .env.local: it starts its own `next dev` on a free port and stops it. The
 * phones go through a small proxy that answers every /api call and lets no other site in, so nothing is read or written.
 */
const { execFile, spawn, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { devStates } = require("../components/crowd-sourced/fx/devGames.ts");

/** On no other part of any screen: the answers already found must not be what is read. */
const WORD = "juggling";
const PHONES = ["iPhone 17", "iPhone 17e", "iPhone Air", "iPhone 18 Pro"];
/** `lobby-naming`, `turn-again` and `turn-teammate-again` are DevMoments' own. The first has no question or clock; in the
 * others one is sent, and what is read is the next one, typed after it. */
const APP = [
  "turn-answering", "turn-answering-long", "turn-answering-ideas", "turn-retry", "turn-teammate", "steal-answering", "tipoff-answering", "closing-answering",
  "turn-again", "turn-teammate-again", "lobby-naming",
];
const SAFARI = ["turn-answering", "tipoff-answering"];
const PROJECT = join(__dirname, "ios-typing-check");
/** One for each checkout. Not in the checkout: macOS tags files under ~/Documents, and tagged apps can't be signed. */
const CACHE = join(tmpdir(), `crowd-sourced-iphone-${createHash("sha1").update(process.cwd()).digest("hex").slice(0, 8)}`);

const value = (name) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] ?? "" : "");

const run = (command, args, env = {}) =>
  new Promise((done, fail) => {
    execFile(command, args, { env: { ...process.env, ...env }, maxBuffer: 1 << 28 }, (error, stdout, stderr) =>
      error ? fail(new Error(`${command} ${args.slice(0, 2).join(" ")}\n${`${stdout}\n${stderr}`.split("\n").filter((l) => /error|failed/i.test(l)).slice(0, 12).join("\n") || error.message}`)) : done(stdout));
  });

const cleanups = [];
process.on("exit", () => cleanups.forEach((clean) => clean()));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(1));

const freePort = () =>
  new Promise((done) => {
    const probe = net.createServer().listen(0, () => { const { port } = probe.address(); probe.close(() => done(port)); });
  });

const startServer = async () => {
  const port = await freePort();
  // In a group of its own, so that stopping it stops what it started.
  const server = spawn(join("node_modules", ".bin", "next"), ["dev", "--turbopack", "-p", String(port)], {
    stdio: "ignore", detached: true, env: { ...process.env, NEXT_PUBLIC_CROWD_SOURCED_ENABLED: "true" },
  });
  cleanups.push(() => { try { process.kill(-server.pid); } catch { /* already gone */ } });
  for (let i = 0; i < 120; i += 1) {
    if (await fetch(`http://localhost:${port}`, { redirect: "manual" }).then(() => true, () => false)) return port;
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error("The dev server didn't start. Is another `next dev` running in this checkout?");
};

/** Between the phones and `next dev`: signs the player in, answers /api, and hides next dev's badge, which sits on the box. */
const startProxy = async (target) => {
  const forward = (headers) => ({ ...headers, host: `localhost:${target}`, origin: `http://localhost:${target}`, "accept-encoding": "identity", cookie: "tp_user_id=iphone; tp_venue_id=iphone" });
  const proxy = http.createServer((request, response) => {
    if (request.url.startsWith("/api/")) return response.writeHead(200, { "content-type": "application/json" }).end("{}");
    const onward = http.request({ port: target, method: request.method, path: request.url, headers: forward(request.headers) }, (answer) => {
      const headers = { ...answer.headers, "content-security-policy": "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: ws:" };
      const css = /text\/css/.test(headers["content-type"] ?? "");
      if (css) delete headers["content-length"];
      response.writeHead(answer.statusCode, headers);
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

const build = async () => {
  const products = join(CACHE, "build");
  await run("xcodebuild", ["build-for-testing", "-quiet", "-project", join(PROJECT, "P.xcodeproj"), "-scheme", "UI", "-destination", "generic/platform=iOS Simulator", "-derivedDataPath", products]);
  const dir = join(products, "Build", "Products");
  return join(dir, readdirSync(dir).find((name) => name.endsWith(".xctestrun")));
};

const buildReader = async () => {
  const reader = join(CACHE, "read");
  await run("xcrun", ["swiftc", "-O", join(PROJECT, "Read", "main.swift"), "-o", reader]);
  return reader;
};

const words = (text) => text.toLowerCase().replace(/[’']/g, "").match(/[a-z]{3,}/g) ?? [];

/** What a player couldn't read above the keyboard. */
const judge = (state, lines, keyboard) => {
  if (!keyboard) return ["the keyboard didn't open"];
  const seen = lines.filter((line) => line.bottom <= keyboard);
  const text = seen.map((line) => line.text).join(" ");
  const wrong = [];
  // By itself: twice over is a page that was typed on before.
  if (!new RegExp(`\\b${WORD}\\b`, "i").test(text)) wrong.push("the typed word");
  const game = devStates()[state.replace("turn-again", "turn-answering").replace("-again", "")];
  if (game) {
    const question = words((game.view.board ?? game.view.closing).question);
    const read = new Set(words(text));
    // A letter may be misread here and there. A line that isn't on the picture is more than that.
    if (question.filter((word) => read.has(word)).length < question.length * 0.85) wrong.push("the question");
    // The made-up games are held under a minute, so this is never the phone's own time.
    if (!/(?<!\d)0:[0-5]\d(?!\d)/.test(text)) wrong.push("the clock");
    if (state === "turn-retry" && !/already said/i.test(text)) wrong.push("why to try again");
  }
  const faults = wrong.map((what) => `can't see ${what}`);
  if (game) {
    const typed = seen.find((line) => new RegExp(`\\b${WORD}\\b`, "i").test(line.text));
    if (typed && typed.bottom > keyboard / 2) faults.push("the typed word is below the middle");
    const { regulars, walk_ins: walkIns } = game.view.scores;
    if (/\bpot\b/i.test(text)) faults.push("shows the pot");
    if (new RegExp(`(?<![:\\d])(${regulars}|${walkIns})(?!\\d)`).test(text)) faults.push("shows the scores");
  }
  return faults;
};

const main = async () => {
  if (existsSync(join(process.cwd(), ".env.local"))) throw new Error("This checkout has a .env.local. Run it from a worktree or a copy without one.");
  const own = value("url") ? new URL(value("url")).port : "";
  if (own === "3000") throw new Error("Refusing :3000: that is Andrew's dev server on the production database.");
  const only = value("only").split(",").filter(Boolean);
  const wanted = (state) => !only.length || only.includes(state);
  const jobs = [...APP.filter(wanted).map((state) => ["app", state]), ...SAFARI.filter(wanted).map((state) => ["safari", state])];
  if (!jobs.length) throw new Error(`No such state. There are: ${APP.join(", ")}.`);
  const shots = resolve(value("shots") || join(CACHE, "shots"));
  for (const dir of [CACHE, shots]) mkdirSync(dir, { recursive: true });
  for (const [where, state] of jobs) for (const end of ["", "-dragged", "-nothing-to-tap"]) for (const type of ["png", "json"]) rmSync(join(shots, `${where}-${state}${end}.${type}`), { force: true });

  const count = Math.min(2, jobs.length);
  const [port, phones, plan, reader] = await Promise.all([(own ? Promise.resolve(Number(own)) : startServer()).then(startProxy), bootPhones(count), build(), buildReader()]);
  const page = `http://localhost:${port}/crowd-sourced?moments&state=`;
  // Compiled before a phone asks.
  const first = await fetch(`${page}${jobs[0][1]}`, { redirect: "manual" });
  if (first.status !== 200) throw new Error(`The page answered ${first.status}.`);

  await Promise.all(phones.map(async ({ udid, name }, i) => {
    const mine = jobs.filter((_, n) => n % count === i);
    const list = (kind) => mine.filter(([where]) => where === kind).map(([, state]) => state).join(",");
    const results = join(CACHE, `results-${i}.xcresult`);
    rmSync(results, { recursive: true, force: true });
    await run("xcodebuild", ["test-without-building", "-xctestrun", plan, "-destination", `id=${udid}`, "-resultBundlePath", results], {
      TEST_RUNNER_PAGE: page, TEST_RUNNER_WORD: WORD, TEST_RUNNER_OUT: shots, TEST_RUNNER_APP_STATES: list("app"), TEST_RUNNER_SAFARI_STATES: list("safari"),
    }).catch((error) => console.error(`${name}: ${error.message}`));
  }));

  // Each screen twice: as typed, and after the page has been dragged up and down.
  const pictures = jobs.flatMap(([where, state]) => ["", "-dragged"].map((end) => join(shots, `${where}-${state}${end}.png`)));
  const read = JSON.parse(await run(reader, pictures.filter((path) => existsSync(path))));
  let bad = 0;
  jobs.forEach(([where, state], i) => {
    const look = (path) => (read[path] ? judge(state, read[path], JSON.parse(readFileSync(path.replace(/png$/, "json"), "utf8")).keyboard) : ["no picture: the box never appeared"]);
    const typed = look(pictures[i * 2]);
    // Said once: a fault that was there before the drag isn't the drag's.
    const wrong = [...typed, ...look(pictures[i * 2 + 1]).filter((fault) => !typed.includes(fault)).map((fault) => `dragged: ${fault}`)];
    if (wrong.length) bad += 1;
    console.log(`${wrong.length ? "FAIL" : "ok  "} ${where.padEnd(6)} ${state.padEnd(22)} ${wrong.join("; ")}`);
  });
  console.log(`${jobs.length} screens: ${jobs.length - bad} readable while typing, ${bad} not. Pictures: ${shots}`);
  process.exit(bad ? 1 : 0);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
