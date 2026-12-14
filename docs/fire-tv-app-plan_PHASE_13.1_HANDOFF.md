# Fire TV plan — Phase 13.1 handoff (Vega app on the Virtual Device)

**Date:** 2026-11-29 to 2026-11-30 · **Status:** done · **Model:** Claude Opus 5.5 (the plan's model).

## Summary for Andrew

- Amazon's Vega SDK is installed, and the Vega app now builds and runs on Amazon's virtual Fire TV. Nothing is live or
  submitted, and no customer is affected. It's on the local branch `feat/fire-tv-vega`.
- The first run found four faults that would have reached a bar's TV. All are fixed and tested: it crashed on opening; it
  closed itself when Wi-Fi dropped and came back; the screen would have gone to sleep after the intro; and "Can't connect."
  was cut off.
- Keep-awake (D42): **passed on the virtual device.** With silent audio on, the app ran 75 minutes untouched and the
  screensaver never tried to start. With it off, it tried after exactly 5 minutes (checked twice).
- The virtual device can't prove everything. It has no real screensaver, no HDMI and no Alexa, and it ran 75 minutes, not a
  whole evening. A real Vega stick decides it (D42: if it can't hold a whole game night, we don't submit).
- **Needs you:** a Vega stick (about $30–40, e.g. Fire TV Stick 4K Select) when you want Phase 14. 13.1 has run, so your
  condition for buying one is met. Nothing else.

## For the next agent

### 1. Next phase
**Phase 14** (Andrew + agent, Sonnet 5.5 / medium): test on a Vega stick, then add the build to the Amazon listing. It
waits on the stick. Out of scope: changes to `native-tv/` (the Fire OS app). The plan's main line still waits on Phase 5.

### 2. Starting state
- Branch `feat/fire-tv-vega` from `main` `92e57051`: `6f82852e` (Phase 13), then this phase's commit. Local only: not
  pushed, no PR.
- `CLAUDE.md` and `AGENTS.md` were modified in the working tree before Phase 13 (the "name the next phase" rule). They
  belong to neither commit. `data/crowd-sourced/` and `docs/crowd-sourced-plan.md` (untracked) are another plan's.
- No database, env var, cron, website or Fire OS app change. The tests opened the live site's display for the review venue
  (`venue-hightop-test`, code J6NK), which only reads, and the Connect screen's short-lived pairing rows.
- Release package saved: `~/Library/Application Support/Hightop Challenge/releases/fire-tv/hightop-challenge-tv-vega-1.0.0-b1.vpkg`
  (armv7, 513,467 bytes, sha256 `71084185…ced64`). `vpt info`: `com.hightopchallenge.tv`, 1.0.0, build 1. `vpt validate`: 0
  errors, 0 warnings, 5 infos (privileges we don't need). Not sent to Amazon. The device ran the aarch64 package of the same build.
- The Virtual Device, log streams, probe server and `caffeinate` were stopped. Reinstalling the app clears its venue.
- Test helpers (screenshots, keys, network off, DevTools, the 30 s recorder) were copied to
  `~/Library/Caches/hightop-vega-test-tools/` (not in the repo) and work from there. For a long run use
  `run75.sh <pid> <name> [minutes]`: it counts only uninterrupted time.
- Installed on the Mac: `~/vega` (SDK 2.0.15159, CLI 1.4.9, 6.2 GB). Telemetry off before the first run. `.zshrc` and
  `.zprofile` unchanged (checked byte for byte). No VS Code extension, no Homebrew packages, no AI add-on. The installer
  was read in full and run as `NONINTERACTIVE=true` with its `_100_modify_rc_files` step renamed away.
- Cost: $0 recurring. A TV running the Vega app makes the same requests as the Fire OS app, and none while on Home.

### 3. Decisions
- **D42 (Andrew, 2026-11-29): yes**, a Vega build may ship with silent audio, on the recommended terms: test first, and
  don't submit a build that can't hold the screen for a whole game night. He was told not to buy a stick before 13.1 ran.
- SDK install approved by Andrew, 2026-11-29. The optional parts were left out because the approval named only the SDK.
- One WebView for the app's life, replacing Phase 13's new WebView per load (see §5).
- Every 30 s the keep-awake loop checks that its time moves, and starts a new player if it doesn't. No focus events: one
  rule covers focus loss, errors and hangs.
- Retaking the audio focus waits 30–60 s so it can never cut the intro's sound.

### 4. Files
- `native-tv-vega/package.json`, `package-lock.json`: SDK version ranges with build suffix. Same locked versions.
- `native-tv-vega/scripts/build.sh`: fails on "Skipping module lineage".
- `native-tv-vega/src/App.tsx`: one WebView (`SOURCE`), later loads by `navigateScript`; the bridge script follows the venue
  state; `ERR_ABORTED` isn't a failure. `bridge.ts`: `navigateScript`. `policy.ts`: `ERR_ABORTED`, UA base Chrome 144.
- `native-tv-vega/src/keepAwake.ts`: the 30 s check. `src/Screens.tsx`: sizes scaled from the layout width.
- `tests/tv-vega-app.test.ts`, `tests/tv-vega-contract.test.ts`: the above. The new app tests failed on the Phase 13 code.
- `native-tv-vega/README.md`: how to build, drive and debug a device.

### 5. Facts and traps
- **Build that exits 0 but can't start:** AsyncStorage and `react-native-kepler` pinned without `+1.23.1` / `+rn0.83.0` match
  no SDK profile. The build only warns, leaves the module out of `[needs]`, and the app crashes on launch.
- **Second WebView kills the app:** while the first one's renderer stops, the next can't bind, and Chromium ends the process
  ("RendererService died, killing browser process", signal 5). Any renderer death does the same, and Vega offers no event.
- **Audio focus:** the WebView takes it for the intro and keeps it until destroyed. `AudioPlayer` then stops for good
  ("Audio focus lost permanently, app requested to restart") but still claims to be playing.
- **Screensaver rule, as logged:** 300 s after the last key press or audio session. Control with silent audio off: intro
  sound ended 22:58:51, `Launching component: os://ambient-component` 23:03:51. The Virtual Device has no such component, so
  the picture doesn't change; the log line is the evidence. It repeats every 5 s as "Screensaver watchdog".
- **WebView events:** `onLoadStart` → `onError` / `onHttpError` → `onLoad` (onLoad fires after a failure and after a
  cancelled certificate). All carry the URL. Subresource and iframe errors weren't reported.
- **`onShouldStartLoadWithRequest`** is asked for page-initiated top-level loads and redirects. Not for iframes,
  subresources or the shell's own `source`. Plain http is refused by Vega itself (`ERR_CLEARTEXT_NOT_PERMITTED`).
- Setting the same `source` again loads nothing. An injected `location.replace` works, also from Chromium's error page
  and while the first load hangs. A changed `injectedJavaScriptBeforeContentLoaded` applies from the next load.
- `history.length` starts at 1 (the open question from Phase 13). Page size 1920×1080, `devicePixelRatio` 1; React Native's
  layout is **960** wide on the Virtual Device (density 320).
- Real WebView UA: `Mozilla/5.0 (Linux; Kepler 2.0; AQVV01P user/…; wv) … Mobile Chrome/144.0.7559.246 Safari/537.36`.
- `exitApp()` ends the process from the display; Home only hides it (`NOT_VISIBLE`, same pid).
- The virtual Wi-Fi takes 20–30 s to notice a dead link, and only then do the shell's own 10 s start. Cold start with no
  network: blank for up to about 45 s, then "Can't connect.".
- `vpt validate manifest.toml` on the source reports a missing `IVega_2_0`: the build adds it; the package validates.
- `vpt info` lists OS versions 1.2 and 2.0 although the manifest's minimum is 2.0. Choose devices in the console by hand.
- The emulator's clock stops while the Mac sleeps and the device log shows no gap, so clock time isn't run time. Use
  `caffeinate -i` for long runs (a closed lid still sleeps).
- `vega virtual-device` and `gwsi-tool-screenshooter`: see the README's "Testing on a device".

### 6. Verification
**On the Virtual Device (SDK 2.0.15159, Release build unless noted), against the live site:**

| Handoff 13 §6 item | Result |
|---|---|
| 1 Installs, opens, validates | Pass after the AsyncStorage fix |
| 2 Bridge before the page; remembered venue skips Connect | Pass (cold start; survives a kill; Change venue forgets it) |
| 3 Load callback scope | Known now (§5) |
| 4 Event order, error URL, bad certificate | Known now (§5); never proceeds |
| 5 Menu, OK, Back on Connect / demo / display, focus on Retry | Pass |
| 6 On-screen keyboard; Back closes it and stays in the app | Pass |
| 7 Home and return | Pass: 0 requests in 80 s on Home (Debug + DevTools), same process, resumes in place. Away 7½ min (2026-11-30): the silent audio stopped on Home, the display reloaded on return (the intro replayed, same pid), silent audio back 30 s later. HDMI off and Alexa can't be tested here |
| 8 Keep-awake 60+ minutes | **Pass** (2026-11-30, Release): 06:26:24–07:41:45 UTC, 75 min uninterrupted, pid 3420 visible in all 159 samples, no key press, 0 screensaver lines, 0 crashes, no device-log gap. Two earlier stretches of the same process (48½ and 45½ min, cut by the lid closing, not added up) were also clean, so the 33-minute self-stop didn't appear. The player was restarted once, 1 min after the intro, as designed, and no seam problem showed. **Control:** on Home (silent audio off) the same log showed `Launching component: os://ambient` 300 s after the key press |
| 9 Overlay sizes | Fixed, pass |
| Network loss, flapping, cold start offline | Pass after the one-WebView fix: 4 fast flaps on one process, no crash |

Repo (2026-11-30, the committed code): `npm run test` 8,129 passed (622 files, 13 skipped), `npm run lint` 0 warnings,
`npx tsc --noEmit` clean, and `build.sh`'s type check against Amazon's packages. `/verify` covers website game pages; this
commit changes none.

**Still unverified, needs a stick:** the real screensaver and its "Never sleep"-like settings; a whole evening; HDMI off/on;
Alexa over the app; sound and smoothness; layout width on a stick; memory on a 1 GB stick; Amazon's review of silent audio.

### 7. Waiting on Andrew
A Vega stick for Phase 14. Still open from before: Phase 5 (1.0.1 live in the Appstore, a Fire OS stick).

Seen on the way, both on the website, not the shell:
- A live NBA game showed "Inn. 4" on the ticker (`lib/pickem.ts:687`). Andrew asked for the fix right after 13.1, on its own
  branch from `main`.
- On the "Get the app" slide the last "e" of the gradient "Challenge" is cut off square on the right in Vega's WebView. Not
  fixed. Not checked in other browsers or on Fire OS.

### 8. First steps for Phase 14 (Sonnet 5.5 / medium)
1. `export PATH="$HOME/vega/bin:$PATH"`, stick in developer mode, `vega device list`.
2. `vega run-app <the saved .vpkg> com.hightopchallenge.tv.main -d <serial>`.
3. Run §6 "Still unverified", first the whole evening untouched with the stick's own screensaver on. Watch the log for
   `Launching component: os://ambient` and `crashed with`. If the screensaver starts, stop: don't submit (D42).
4. Push this branch and open its PR with Phase 14's batch (CLAUDE.md, batch pushes).
5. Console steps: the plan, "Andrew's steps → Phase 14". A stick may need a new build number if 1 is already uploaded.
