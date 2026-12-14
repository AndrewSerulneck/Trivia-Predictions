#!/usr/bin/env node
/*
 * Real-remote dev loop (docs/tv-remote-control-plan.md D15): a DEBUG build of the Fire OS app that loads the dev server
 * on this Mac, installed on a Fire TV over Wi-Fi. The remote or the Amazon Fire TV phone app drives it; a saved change
 * shows after a reload (☰ → Reload, or `--no-build`).
 *
 *   npm run fire-tv:dev -- 192.168.1.42     # connect, build, install, open (the IP is remembered)
 *   npm run fire-tv:dev                     # the same, on the last Fire TV
 *   npm run fire-tv:dev -- --no-build       # reconnect and reopen only (after a TV restart)
 *   npm run fire-tv:dev -- --replace-store-build   # uninstall the Appstore build first (it forgets its venue)
 *
 * Once on the TV: Settings → My Fire TV → Developer options → ADB debugging ON (and approve "Allow USB debugging?"
 * the first time). Keep `npm run dev` running on port 3000.
 *
 * How the TV reaches the Mac: `adb reverse tcp:3000 tcp:3000`, so the app opens http://localhost:3000/tv-app. That host is
 * already allowed for plain http in debug builds only (app/src/debug/res/xml/network_security_config.xml), and it is
 * Next's own dev origin, so neither the network config nor next.config needs the Mac's address.
 *
 * Never for a store: the debug build is signed with the debug key and the release script builds its own APK.
 */
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const HOME = os.homedir();
const ADB = path.join(HOME, "Library/Android/sdk/platform-tools/adb");
const JAVA_HOME = "/opt/homebrew/opt/openjdk@21";
const CACHE = path.join(HOME, "Library/Caches/hightop-native-tv");
const APK = path.join(CACHE, "app/outputs/apk/debug/app-debug.apk");
const LAST_DEVICE = path.join(CACHE, "fire-tv-dev-device.txt");
const PORT = 3000;
const START_URL = `http://localhost:${PORT}/tv-app`;
const PACKAGE = "com.hightopchallenge.tv";

const args = process.argv.slice(2);
const noBuild = args.includes("--no-build");
const replaceStoreBuild = args.includes("--replace-store-build");
const ipArg = args.find((arg) => !arg.startsWith("--"));

const log = (msg) => console.log(`[fire-tv-dev] ${msg}`);
const fail = (msg) => {
  console.error(`[fire-tv-dev] ${msg}`);
  process.exit(1);
};

const run = (file, fileArgs, options = {}) =>
  execFileSync(file, fileArgs, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options }).trim();

const adb = (device, adbArgs) => run(ADB, ["-s", device, ...adbArgs]);

const isAddress = (value) => /^\d{1,3}(\.\d{1,3}){3}(:\d{1,5})?$/.test(value);

const pickDevice = () => {
  if (!fs.existsSync(ADB)) fail(`adb not found at ${ADB}. Install the Android SDK platform-tools.`);
  let address = ipArg;
  if (address && !isAddress(address)) fail(`"${address}" is not an IP address. Find it on the TV: Settings → My Fire TV → About → Network.`);
  if (!address && fs.existsSync(LAST_DEVICE)) address = fs.readFileSync(LAST_DEVICE, "utf8").trim();
  if (!address) fail("Give the Fire TV's IP address: npm run fire-tv:dev -- 192.168.1.42");
  const device = address.includes(":") ? address : `${address}:5555`;
  const answer = run(ADB, ["connect", device]);
  if (!/connected to/.test(answer)) {
    fail(`${answer}\nIs ADB debugging on (Settings → My Fire TV → Developer options), and is the TV on the same Wi-Fi?`);
  }
  const state = run(ADB, ["-s", device, "get-state"]).trim();
  if (state !== "device") fail(`The TV answered "${state}". Approve "Allow USB debugging?" on the TV, then run again.`);
  fs.mkdirSync(CACHE, { recursive: true });
  fs.writeFileSync(LAST_DEVICE, `${device}\n`);
  return device;
};

const checkDevServer = async () => {
  try {
    const res = await fetch(`${START_URL}`, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
    log(`Dev server answered ${res.status} at ${START_URL}.`);
  } catch {
    log(`Warning: nothing answers at ${START_URL}. Start \`npm run dev\` before opening the app.`);
  }
};

const build = () => {
  log("Building the debug APK…");
  execFileSync(
    "./gradlew",
    [
      "--project-cache-dir",
      path.join(CACHE, "gradle-project"),
      "-q",
      "assembleDebug",
      `-PtvStartUrl=${START_URL}`,
    ],
    { cwd: ROOT, stdio: "inherit", env: { ...process.env, JAVA_HOME } },
  );
  if (!fs.existsSync(APK)) fail(`No APK at ${APK}.`);
};

const install = (device) => {
  if (replaceStoreBuild) {
    log("Uninstalling the installed build first (it forgets its venue)…");
    try {
      adb(device, ["uninstall", PACKAGE]);
    } catch {
      // Not installed.
    }
  }
  try {
    adb(device, ["install", "-r", APK]);
  } catch (error) {
    const text = `${error.stdout ?? ""}${error.stderr ?? ""}`;
    if (/INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match/i.test(text)) {
      fail(
        "The Appstore build is installed (a different signing key). Run again with --replace-store-build to remove it. " +
          "Reinstall it from the Appstore afterwards.",
      );
    }
    fail(`Install failed: ${text.trim()}`);
  }
  log("Installed.");
};

const main = async () => {
  const device = pickDevice();
  log(`Fire TV: ${device}`);
  await checkDevServer();
  if (!noBuild) {
    build();
    install(device);
  }
  // The TV's localhost:3000 is this Mac's port 3000. Lost when the TV restarts or adb disconnects: run again.
  adb(device, ["reverse", `tcp:${PORT}`, `tcp:${PORT}`]);
  log(`TV localhost:${PORT} → this Mac's port ${PORT}.`);
  adb(device, ["shell", "am", "force-stop", PACKAGE]);
  adb(device, ["shell", "am", "start", "-n", `${PACKAGE}/.MainActivity`]);
  log("Opened on the TV. Save a change, then ☰ → Reload on the remote.");
  log("Mirror the TV on this Mac (optional): brew install scrcpy, then scrcpy -s " + device);
};

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
