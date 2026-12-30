# TV logo reveal: Phase 3 handoff (2026-12-29)

## For Andrew
The Fire TV app now draws the logo reveal itself, with no internet needed. It plays every time the app appears: launch,
back from Home, and wake. **Nothing is live yet**, and nothing is needed from you. It works on a TV emulator; how smooth it
looks on your real Fire Stick, and how the chime sounds there, is Phase 5.

## For the next agent

**1. Next phase: Phase 4, the Vega app** (`native-tv-vega/`), as written in `docs/tv-logo-reveal-plan.md`. Out of scope:
`native-tv/`, any push, any store build, any version bump (Release does that).

**2. Starting state.** Branch `feat/tv-logo-reveal`, worktree `.claude/worktrees/tv-logo-reveal`, local commits only (this
phase is the commit titled "TV logo reveal Phase 3"). Nothing pushed, deployed or submitted. No data, migration, env var
or cron change. The Fire OS version is still 1.1.1 / vc6.

**3. Decisions.** L1–L11 are settled; don't ask again. Made in this phase:
- **One view draws all four pictures from a clock**, not four Android views with animators. "Animations off" on the device
  can't break it, it does almost no work per frame, and `RevealView.onDraw` can move to a `SurfaceView` if Phase 5 stutters.
- **"Can't connect." is hidden, not just covered, while the reveal plays.** It sits above the cover in the layout, so
  `offlineWanted` (it's due) is now separate from its visibility.
- **A page Android threw away while the app was in the background counts as opening the app**, so the reveal plays. A
  renderer that dies while the display is up is a crash restart: no reveal.
- The chime is silent with animations off, like the web version. The volume buttons never end the reveal.
- A ☰ menu left open is closed when the app leaves the screen, or it would sit on top of the logo on return.

**4. Files** (`native-tv/app/src/main/java/com/hightopchallenge/tv/`).
- `RevealGate.kt`: the rules, pure. Phases DOWN, PARKED, UP, LIFTING. `liftAtMs()` answers "when should it lift, as things
  stand?"; the caller asks again after every event. `onKey()` is the remote. **Port this one to TypeScript for Vega**, with
  `RevealGateTest.kt` as the list of cases.
- `RevealTimeline.kt`: the numbers and `RevealFrame.moveTo(ms)`, pure.
- `RevealView.kt`: drawing, and decoding the pictures off the main thread. `RevealCover.kt`: timers, chime, logs.
- `MainActivity.kt`: `onStart` → `cover.appear()`, `onStop` → `cover.park()`; `load`, `onPageStarted`, `onPageFinished`,
  `showOverlay`, `hideOffline`, `onRenderProcessGone` and `dispatchKeyEvent` report to the cover. Every load goes through
  `withIntroSkipped`.
- `TvBridge.kt`: `screenReady()`. `res/layout/activity_main.xml`: the cover, between the WebView and "Can't connect.".
- `res/drawable-nodpi/htc_reveal_*_v1.webp` and `res/raw/htc_reveal_chime_v1.m4a`: byte copies of `public/brand/web/`.
- Tests: `RevealGateTest.kt`, `RevealTimelineTest.kt`, `tests/tv-app-contract.test.ts` (numbers, pictures and chime equal
  the website's), `tests/tv-perf-contract.test.ts` (every load skips the web reveal).
- Docs: `native-tv/README.md`, the hype plan's §8.

**5. Facts and traps.**
- **"Ready" is accepted only after the current page has started** (`mainFrame.finishedOk()`), and `onPageStarted` clears
  it, because `/tv-app` → display is a real page change. Vega needs the same two rules.
- The page's 4 s grace restarts with each page, so a slow display behind a fast `/tv-app` isn't uncovered half-loaded.
- The release of a button belongs to its press. Without that, a Back that ended the reveal would leave the app on release.
- The light: the bright picture's transform is turn, then move. Drawn as a rectangle filled with that picture, so its
  edges are smooth and nothing is clipped.
- The shell's working folder can fall back to the main checkout between commands, and both checkouts share one build
  folder (`~/Library/Caches/hightop-native-tv`). Use absolute paths, or you test old code.
- `screenrecord` fails on the `hightop_tv_api29` emulator (`err=-38`). A loop of raw `screencap` on the device works, about
  one frame every 50 ms.
- Debug builds log each step: `adb logcat -s HightopTV | grep reveal`.

**6. Build, run, test.** Commands are in `native-tv/README.md`. `native-tv/local.properties` was created in this worktree
(git-ignored). Repo checks: `npx vitest run`, `npm run lint`, `npx tsc --noEmit`: all pass (806
test files). App: `lintDebug lintRelease testDebugUnitTest testReleaseUnitTest assembleDebug assembleRelease`: all pass, 68
unit tests; the minified app keeps `screenReady`.

Verified on the Android TV emulator (API 29, WebView 91) against a small test page that could be ready, silent, slow, hung
or down, with the log and screen captures:

| Case | Result |
|---|---|
| Launch | Moving 0.13–0.2 s after the cover goes up; lifts at 2.5 s; page visible |
| Back from Home after 5 s; asleep then awake | Plays; the page's earlier "ready" still counts |
| Back after 5 min 6 s | Plays; the page reloads underneath with `intro=skip` |
| App, or only its page, thrown away in the background | Plays once |
| ☰ Reload, ☰ Change venue, a killed renderer (three times) | No reveal |
| Page ready after 7 s; display 6 s behind `/tv-app` | Logo holds, lifts as soon as it's ready |
| Page that never signals / never answers | Lifts 4 s after loading / 15 s after appearing |
| Server down; network off | Whole reveal, then "Can't connect." |
| OK or Back over a ready page | Ends the reveal, nothing else happens; the next press reaches the page |
| OK, ☰, then Back before the page is ready | Only Back does anything: it leaves the app |
| ☰ menu open, Home, return | Menu gone, reveal plays |
| Animations off on the device | Still logo 1.2 s, no sound, then the page |
| The real website code, run locally | The Connect screen's own signal lifts it |
| Minified release build, network off | Whole reveal, then "Can't connect.", no crash |

Screen captures at 1.26 s show the light exactly on the logo, no doubled edges. The chime's audio track starts at its cue.
**Not verified:** a real Fire Stick (smoothness, time to first movement, sound; Phase 5), a real display page with live
data, and Fire OS 6 (API 25). The emulator draws in software, so its late-frame count (98 %) means nothing.

**7. Waiting on Andrew:** nothing.

**8. First steps.** Read `native-tv-vega/src/App.tsx`, `bridge.ts`, `keepAwake.ts` and the app state manager, then port
`RevealGate` and its tests before any view code. Model / effort: Opus 5.6 / medium.
