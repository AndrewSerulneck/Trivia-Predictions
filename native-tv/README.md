# Hightop Challenge TV (Fire OS)

The Amazon Fire TV app. It's a thin native shell: one full-screen WebView on `https://hightopchallenge.com/tv-app`.
Every screen is a web page, so screen changes ship with the website and need no app update. Plan:
`docs/fire-tv-app-plan.md` (Phase 4 built this; Phase 6 adds release signing).

Separate from the phone app (`native/`, Capacitor, players only). Package `com.hightopchallenge.tv`.

## What the shell adds (plan D7)

| Feature | Where |
|---|---|
| UA token ` HightopChallengeTV/<versionName>` (never the phone app's token) | `TvPolicy.kt` `tvUserAgent`, read only by `lib/tvApp.ts` |
| Only https pages on `hightopchallenge.com`, `www.` and `play.` load; `/owner` and `/admin` never do, however the path is spelled; iframes load our own pages only (the bridge is in every frame); nothing is handed to another app | `TvPolicy.kt` `TvUrlPolicy` |
| Screen never sleeps: `FLAG_KEEP_SCREEN_ON` (the web keep-awake hook stands down in the app) | `MainActivity.onCreate`, `lib/useKeepScreenAwake.ts` |
| "Can't connect." with Retry; retries at 2, 4, 8, 16, then every 30 s, and at once when the network returns; a Wi-Fi drop longer than 10 s shows it; a 5xx, certificate or network error keeps it until the next load succeeds | `MainActivity` `showOffline` / `watchNetwork`, `TvRecovery.kt` `MainFrameLoad` |
| A crashed page renderer restarts the activity, at most 3 times in 5 minutes, then "Can't connect." until the limit allows (Retry restarts at once) | `TvRecovery.kt` `RestartLimiter` |
| Back and ☰ ask the page first (1.1.0+, `docs/tv-remote-control-plan.md` D7): `window.HightopTvRemote.back(deadline)` / `.menu(deadline)` (`deadline` = epoch ms when the shell stops waiting; a page asked too late answers `false` without acting, Phase 9.4); `true` = handled. No hooks, `false`, an error or no answer in 1 s → the shell's own action below | `MainActivity.remotePressed`, `TvPolicy.kt` `remoteAskScript` / `RemoteQuestion`, web side `lib/tvApp.ts` `registerTvRemote` |
| Back (unhandled): leaves Try demo (`/tv-app/...` sub-pages); on Connect or the display, exits | `backActionFor` |
| Menu (☰, unhandled): Change venue (clears the stored venue, loads `/tv-app?change=1`) and Reload | `MainActivity.showMenu` |
| The logo reveal, drawn by the app from bundled pictures and a chime, every time the app appears (launch, back from Home, wake); never after Reload, Change venue, a crash restart or a retry. It covers the page while it loads and lifts when the page says it's ready (`window.HightopTV.screenReady()`), at the latest after 15 s; "Can't connect." waits for it to finish. Every page loads with `intro=skip` | Rules `RevealGate.kt`, numbers `RevealTimeline.kt` (the website's `logoRevealTimeline.ts`), drawing `RevealView.kt`, wiring `RevealCover.kt`; `docs/tv-logo-reveal-plan.md` |
| Remembered venue in app storage: `window.HightopTV.getVenueId()` / `setVenueId(id)` / `clearVenueId()` | `TvBridge.kt` |
| Back after 5+ minutes away (Home, sleep, HDMI off): the page reloads | `isStaleAfterBackground` |
| In the background, page timers and retries pause: a TV on the Home screen makes no requests; opening it again retries at once | `MainActivity.onPause` / `onResume` |

## Build

Needs JDK 21 (Homebrew `openjdk@21`) and the Android SDK at `~/Library/Android/sdk`. Build output goes to
`~/Library/Caches/hightop-native-tv/` because iCloud makes "name 2" copies inside build folders in `~/Documents`.

```sh
cd native-tv
export JAVA_HOME=/opt/homebrew/opt/openjdk@21
printf 'sdk.dir=%s\n' "$HOME/Library/Android/sdk" > local.properties   # once; git-ignored
./gradlew --project-cache-dir "$HOME/Library/Caches/hightop-native-tv/gradle-project" lintDebug testDebugUnitTest assembleDebug
```

APK: `~/Library/Caches/hightop-native-tv/app/outputs/apk/debug/app-debug.apk`

The `--project-cache-dir` flag keeps Gradle's `.gradle/` out of iCloud too.

## Install on a Fire TV Stick (Phase 5)

```sh
ADB=~/Library/Android/sdk/platform-tools/adb     # adb is not on PATH
$ADB connect <stick-ip>:5555                    # approve "Allow USB debugging?" on the TV
$ADB install -r ~/Library/Caches/hightop-native-tv/app/outputs/apk/debug/app-debug.apk
$ADB logcat -s HightopTV                         # shell logs (blocked navigations, Back, logo reveal steps)
```

Debug builds allow Chrome DevTools: `adb forward tcp:9339 localabstract:webview_devtools_remote_<pid>` (the socket
name is in `adb shell cat /proc/net/unix`), then open `http://localhost:9339/json`.

A debug and a release build are signed with different keys: `adb uninstall com.hightopchallenge.tv` before switching.

## Release build (Phase 6)

The upload key was created once on 2026-11-22 by `node native-tv/scripts/create-upload-key.cjs`, which refuses to run
again. It lives outside the repo in `~/Library/Application Support/Hightop Challenge/signing/`
(`fire-tv-upload.p12` + `fire-tv-upload-credentials.json`, alias `hightop-tv-upload`; public cert
`fire-tv-upload-certificate.pem`, SHA-256 `81:22:DA:95:…:0B:AA:01`). **Never regenerate, print or commit it**; losing
it means the app can never be updated. `app/build.gradle.kts` reads it for release builds (unsigned without it).

```sh
# Raise versionCode in app/build.gradle.kts first if this build will be uploaded after an earlier one.
./gradlew --project-cache-dir "$HOME/Library/Caches/hightop-native-tv/gradle-project" clean lintRelease testReleaseUnitTest assembleRelease
~/Library/Android/sdk/build-tools/36.0.0/apksigner verify --print-certs ~/Library/Caches/hightop-native-tv/app/outputs/apk/release/app-release.apk
```

Release: R8 minify + resource shrinking; `proguard-rules.pro` keeps the bridge method names (the class itself is
renamed, which is fine). Copy each uploaded APK to
`~/Library/Application Support/Hightop Challenge/releases/fire-tv/hightop-challenge-tv-<versionName>-vc<versionCode>.apk`.

## Dev loop on a real Fire TV (`npm run fire-tv:dev`)

Your Mac's latest code on a Fire TV, driven by the remote or the Amazon Fire TV phone app (tv-remote-control D15).

1. Once, on the TV: Settings → My Fire TV → Developer options → **ADB debugging** on. Find its IP: Settings → My Fire
   TV → About → Network.
2. Keep `npm run dev` running (port 3000).
3. `npm run fire-tv:dev -- <tv-ip>`: connects, builds a debug APK that opens `http://localhost:3000/tv-app`, installs
   it, maps the TV's port 3000 to the Mac's (`adb reverse`), opens the app. Approve "Allow USB debugging?" on the TV
   the first time. The IP is remembered: next time `npm run fire-tv:dev`.
4. After saving a change: ☰ → Reload on the remote. After a TV restart: `npm run fire-tv:dev -- --no-build`.
5. If the Appstore build is installed (different signing key): `npm run fire-tv:dev -- --replace-store-build`. It
   forgets the venue; reinstall from the Appstore when done.
6. Optional, mirror the TV on the Mac: `brew install scrcpy`, then `scrcpy -s <tv-ip>:5555`.

Why `adb reverse` and not the Mac's Wi-Fi address: debug builds allow plain http only to `localhost`, `127.0.0.1` and
`10.0.2.2`, and `localhost` is Next's own dev origin, so neither the network config nor `next.config` changes. The
debug build never goes to a store.

## Point a debug build at another server

```sh
./gradlew assembleDebug -PtvStartUrl=http://10.0.2.2:3117/tv-app   # emulator → a dev server on this Mac
```

Only debug builds read `tvStartUrl`; that exact origin is then allowed too. Plain http works only for `10.0.2.2`,
`localhost` and `127.0.0.1` (`src/debug/res/xml/network_security_config.xml`). Release builds always use production.

## Art

`node native-tv/art/render-art.mjs` (from the repo root) renders the approved Option 2 store art (plan D22) into the
banner (`res/drawable-xhdpi/tv_banner.png`, 320×180) and launcher icons, plus store masters in `native-tv/art/out/`
(git-ignored): 512×512, 114×114, 1280×720 (`fire`, as approved) and `fire-store` (the same layout scaled into Amazon's
882×448 safe area), and the 1920×1080 background. The uploaded copies are in `docs/fire-tv-store/images/`.

## Tests

- `app/src/test/.../TvPolicyTest.kt`: URL allow-list, UA string, Back rule, bridge input, retry delays.
- `RevealGateTest.kt`, `RevealTimelineTest.kt`: when the logo reveal shows, every way it lifts, and how it moves.
- `tests/tv-app-contract.test.ts` (Vitest, repo root): `native-tv/` never contains the phone app's token; its UA token,
  bridge name and methods, start URL, hosts, permissions and package id match the website; and the reveal's numbers,
  pictures and chime equal the website's.
