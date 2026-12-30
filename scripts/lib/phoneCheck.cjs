/** What the phone checks share: the sizes, their arguments, and a dev server of their own. */
const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const { createServer } = require("node:net");
const { join } = require("node:path");

/** Visible CSS px: [name, width, height]. The app's were measured in the iOS 27 simulator; the browsers' are estimates. */
const DOWN = [
  ["iPhone SE, browser", 375, 553], ["small Android, browser", 360, 640], ["iPhone, browser", 390, 664],
  ["iPhone SE, app", 375, 647], ["iPhone 16, app", 393, 793], ["large Android, browser", 412, 780], ["iPhone Pro Max, app", 440, 894],
  ["narrow phone", 350, 600], ["narrowest phone", 289, 560],
];
/** The same phones with the keyboard up. */
const UP = [
  ["iPhone SE, browser", 375, 290], ["small Android, browser", 360, 330], ["iPhone, browser", 390, 330],
  ["iPhone SE, app", 375, 346], ["iPhone 16, app", 393, 424],
  // The same phone with a keyboard a little shorter than iOS 27's: the size that used to get the full screen.
  ["iPhone 16, app", 393, 457],
  ["large Android, browser", 412, 480], ["iPhone Pro Max, app", 440, 506],
  ["narrow phone", 350, 330], ["narrowest phone", 289, 330],
];

const flag = (name) => process.argv.includes(`--${name}`);
const value = (name) => (flag(name) ? process.argv[process.argv.indexOf(`--${name}`) + 1] ?? "" : "");

const refuseSecrets = () => {
  if (existsSync(join(process.cwd(), ".env.local"))) throw new Error("This checkout has a .env.local. Run it from a worktree or a copy without one.");
};

/** Other sessions run servers on this Mac too. */
const freePort = () =>
  new Promise((done) => {
    const probe = createServer().listen(0, () => { const { port } = probe.address(); probe.close(() => done(port)); });
  });

/** The port of the server given with `--url`, or of a `next dev` started here and stopped when this script ends. */
const devServer = async (env = {}) => {
  if (value("url")) {
    const { port } = new URL(value("url"));
    if (port === "3000") throw new Error("Refusing :3000: that is Andrew's dev server on the production database.");
    return Number(port);
  }
  refuseSecrets();
  const port = await freePort();
  // In a group of its own, so that stopping it stops what it started.
  const server = spawn(join("node_modules", ".bin", "next"), ["dev", "--turbopack", "-p", String(port)], {
    stdio: "ignore", detached: true, env: { ...process.env, ...env },
  });
  process.on("exit", () => { try { process.kill(-server.pid); } catch { /* already gone */ } });
  for (let i = 0; i < 120; i += 1) {
    if (await fetch(`http://localhost:${port}`, { redirect: "manual" }).then(() => true, () => false)) return port;
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error("The dev server didn't start. Is another `next dev` running in this checkout?");
};

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(1));

module.exports = { DOWN, UP, devServer, flag, freePort, refuseSecrets, value };
