# Hightop Challenge TV (Vega OS)

The Amazon Fire TV app for sticks that run **Vega OS** (they can't run Android apps). The same thin shell as
[`native-tv/`](../native-tv/README.md): one full-screen WebView on `https://hightopchallenge.com/tv-app`. Plan:
`docs/fire-tv-app-plan.md` Phase 13.

| File | What |
|---|---|
| `src/config.ts` | Version, build number, start URL, hosts, the keep-awake switch |
| `src/policy.ts` | URL allow-list, UA, Back, retry rules (twin of `TvPolicy.kt`) |
| `src/mainFrameLoad.ts` | When "Can't connect." shows and clears (twin of `TvRecovery.kt`) |
| `src/bridge.ts` | `window.HightopTV`, injected before the page runs; writes come back as messages with a secret |
| `src/keepAwake.ts` | Silent-audio screensaver workaround (plan D42, unsupported by Amazon) |
| `src/App.tsx`, `src/Screens.tsx` | The shell, "Can't connect.", Menu |

A rule changed here must change in `native-tv/` too, and the other way round.

## Build

Needs Amazon's [Vega SDK 2.0](https://developer.amazon.com/docs/vega/2.0/install-vega-sdk.html). Its installer edits shell
profiles and turns telemetry on; `~/vega/telemetry/config.json` `{"optIn": false}` turns it off.

```sh
native-tv-vega/scripts/build.sh Debug      # or Release
```

It builds in `~/Library/Caches/hightop-native-tv-vega` (outside iCloud). `_aarch64.vpkg` is for the Virtual Device on an
Apple Silicon Mac; `_armv7.vpkg` is for sticks, and the Release one goes to Amazon.

```sh
vega run-app <path>_aarch64.vpkg com.hightopchallenge.tv.main -d VirtualDevice
vega exec vpt info <path>_armv7.vpkg --json
```

Raise `BUILD_NUMBER` (and `APP_VERSION`, with `package.json`) in `src/config.ts` for every package sent to Amazon.

## Tests

`npm run test` at the repo root runs `tests/tv-vega-contract.test.ts` and `tests/tv-vega-app.test.ts`. They need no
packages from here (`vitest.config.ts` stands in for them). `scripts/build.sh` also type-checks against Amazon's packages.

`node scripts/make-silence.mjs` regenerates `assets/audio/silence.mp3`.
