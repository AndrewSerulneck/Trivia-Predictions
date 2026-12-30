# Hightop Challenge TV (Vega OS)

The Amazon Fire TV app for sticks that run **Vega OS** (they can't run Android apps). The same thin shell as
[`native-tv/`](../native-tv/README.md): one full-screen WebView on `https://hightopchallenge.com/tv-app`. Plan:
`docs/fire-tv-app-plan.md` Phase 13.

| File | What |
|---|---|
| `src/config.ts` | Version, build number, start URL, hosts, the keep-awake switch |
| `src/policy.ts` | URL allow-list, UA, Back, retry rules (twin of `TvPolicy.kt`) |
| `src/mainFrameLoad.ts` | When "Can't connect." shows and clears (twin of `TvRecovery.kt`) |
| `src/bridge.ts` | `window.HightopTV`, injected before the page runs; writes come back as messages with a secret. `askRemote` asks the page's Back / ☰ hooks (`window.HightopTvRemote`, 1.1.0+) with the shell's deadline (a page asked too late answers `false` without acting, Phase 9.4) and answers as a `remote-answer` message; no answer in 1 s → the shell's own Back / Menu |
| `src/keepAwake.ts` | Silent-audio screensaver workaround (plan D42, unsupported by Amazon); restarts itself when the page's sound takes the audio focus |
| `src/revealGate.ts`, `src/revealTimeline.ts` | The logo reveal's rules (twin of `RevealGate.kt`) and numbers (the website's `logoRevealTimeline.ts`); `docs/tv-logo-reveal-plan.md` |
| `src/useRevealCover.ts`, `src/LogoReveal.tsx`, `src/chime.ts` | Its timers, its drawing (one native-driven clock moves every layer) and its sound, which must end before keep-awake starts |
| `src/App.tsx`, `src/Screens.tsx` | The shell, "Can't connect.", Menu |

A rule changed here must change in `native-tv/` too, and the other way round.

## Build

Needs Amazon's [Vega SDK 2.0](https://developer.amazon.com/docs/vega/2.0/install-vega-sdk.html). On Andrew's Mac it is in
`~/vega` (2.0.15159, 6 GB), installed 2026-11-29 without the VS Code extension and without editing shell profiles, so put
it on the PATH yourself. Telemetry is off (`~/vega/telemetry/config.json`). To remove it, delete `~/vega`.

```sh
export PATH="$HOME/vega/bin:$PATH"
native-tv-vega/scripts/build.sh Debug      # or Release
```

It builds in `~/Library/Caches/hightop-native-tv-vega` (outside iCloud). `_aarch64.vpkg` is for the Virtual Device on an
Apple Silicon Mac; `_armv7.vpkg` is for sticks, and the Release one goes to Amazon.

**Package versions:** `react-native-kepler` and AsyncStorage must keep the SDK's own range, build suffix included
(`~4.0.0+rn0.83.0`). A plain pin builds with only a warning ("Skipping module lineage"), the native half isn't linked and
the app crashes on launch. `build.sh` fails on that warning. Exact versions are still pinned by `package-lock.json`.

```sh
vega virtual-device start --timeout 240       # stop: vega virtual-device stop
vega run-app <path>_aarch64.vpkg com.hightopchallenge.tv.main -d VirtualDevice   # reinstalls: forgets the venue
vega device launch-app -d VirtualDevice -a com.hightopchallenge.tv.main          # kills and relaunches: keeps it
vega exec vpt validate <path>_armv7.vpkg && vega exec vpt info <path>_armv7.vpkg --json
```

## Testing on a device

- **Remote keys:** `vega exec vda shell "inputd-cli button_press KEY_MENU"` (`KEY_ENTER`, `KEY_BACK`, `KEY_UP`, `KEY_HOMEPAGE`);
  text: `inputd-cli send_text J6NK`. In a **Debug** build Menu opens React Native's own menu: test the remote on Release.
- **A held button:** add `--holdDuration 2500` to `button_press`. It repeats every 0.2 s; Back is reported only on release.
- **Logs:** `vega exec vda shell "loggingctl log -f -o short_precise"`. They only stream: start it before the app.
- **Page debugger (Debug build only):** `vega exec vda forward tcp:9229 tcp:9229`, then `chrome://inspect`.
- **Screenshots (Virtual Device):** emulator console, `screenrecord screenshot <dir>`. Never run `gwsi-tool-screenshooter` on
  it: it hangs the compositor, and every app then dies with "Creating surfaces" until the device restarts.
- **Screen video (Virtual Device):** emulator console, `screenrecord start --time-limit 10 <file.webm>`.
- **Back from Home:** `KEY_HOMEPAGE`, `KEY_DOWN`, `KEY_ENTER`. `launch-app` starts a new process instead.
- **Network off (Virtual Device):** QMP `set_link` on `virtio-wifi` and `virtio-wifi-device` (`/tmp/qmp-socket-5554.sock`).
- **Screensaver (Virtual Device):** it has none to show. The test is the log line `Screensaver watchdog: idle but no
  screensaver visible`, 300 s after the last key or sound.

Raise `BUILD_NUMBER` (and `APP_VERSION`, with `package.json`) in `src/config.ts` for every package sent to Amazon.

## Tests

`npm run test` at the repo root runs `tests/tv-vega-contract.test.ts`, `tests/tv-vega-app.test.ts` and `tests/tv-vega-reveal.test.ts`. They need no
packages from here (`vitest.config.ts` stands in for them). `scripts/build.sh` also type-checks against Amazon's packages.

`node scripts/make-silence.mjs` regenerates `assets/audio/silence.mp3`.
