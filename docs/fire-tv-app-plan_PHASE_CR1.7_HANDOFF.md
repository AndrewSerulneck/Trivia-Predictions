# Fire TV plan — Phase CR1.7 handoff (shell 1.0.1: recovery and hardening)

**Date:** 2026-11-28 · **Model:** Claude Opus 5.5 (the plan's model).

## Summary for Andrew

- **Hightop Challenge TV 1.0.1 (version code 4) is submitted to Amazon.** Until they approve it, Fire Sticks get 1.0.0.
- It fixes F29–F34, plus one bug found while testing: on "Can't connect." the remote's OK could do nothing, because the
  hidden page took the focus on each automatic retry.
- The release script now sends Amazon's required "What's new" text. The first try was refused without it; nothing was
  submitted and the script undid itself.
- **Needs you:** tell the agent when Amazon approves 1.0.1; find a Fire Stick that runs Fire OS (not Vega OS); send the
  Appstore link for Phase 8. The tester's list is section G of `docs/tv-display-physical-device-checklist.md`.

## For the next agent

### 1. Next phase
**Phase 5** (device review of the store build; Andrew + agent, Sonnet 5.5 / medium), then 12, 8, 13, 14, 15 (D41). Starts
when 1.0.1 is live and someone has a Fire OS stick. Out of scope: Phase 8's dashboard link until Phase 5 passes; Vega.

### 2. Starting state
- Branch `fix/fire-tv-shell-recovery`, one PR; it also carries the three AZ1/AZ2 commits that were local only. No database,
  env var, website or cron change. No data touched, no undo log needed.
- Amazon edit / release `amzn1.devportal.apprelease.07e94ab9e2fa46f29a4979c5183c6bc8`. `native-tv/app/build.gradle.kts` is
  1.0.1 / vc4. vc3 was built and uploaded to a draft that was deleted; its APK stays in the releases folder, never reuse it.
- `npm run fire-tv:release` refuses (HTTP 412) while 1.0.1 is in review. A shell bug found in Phase 5 waits for that.

### 3. Decisions (Andrew, 2026-11-28: approved all; D41)
Test 1.0.1, not 1.0.0. Vega after Phase 8. Phase 12 tests Live Trivia only.
Agent's departures from the written steps:
- **F29:** no generation counter. `MainFrameLoad.begin()` (shell load) and `follow()` (redirect, link, Back) clear the
  failure; `begin()` also requires a new `onPageStarted`, so a replaced load's late finish doesn't hide the overlay.
- **F31:** the written fix would not have worked. `shouldOverrideUrlLoading` isn't called for http(s) iframes (reproduced),
  so `shouldInterceptRequest` also answers 403 for a foreign iframe document (`isFrameDocumentRequest`).
- **F34:** after the cap the overlay waits until the 5-minute window allows a restart; Retry, Change venue and Reload
  restart at once. A renderer killed in the background restarts on return, not in the background.
- **Release notes:** default text in `release.cjs`; `-- --notes "Text"` overrides.

### 4. Files
- `native-tv/app/src/main/java/com/hightopchallenge/tv/TvRecovery.kt` (new): `MainFrameLoad`, `RestartLimiter`.
- `MainActivity.kt`: `load` / `reload` / `retryNow` / `restartAfterCrash` / `connectionLost`, `paused`, `webViewGone`,
  lifecycle guards, focus kept on Retry (`showOverlay`, `onPageFinished`, `dispatchKeyEvent`).
- `TvPolicy.kt`: `normalizedPath` (F33), `allowsFrame`, `isFrameDocumentRequest`.
- Tests: `TvRecoveryTest.kt` (new, 11), `TvPolicyTest.kt`; `tests/fire-tv-release-script.test.ts` and
  `tests/helpers/fire-tv-release-preload.cjs` (5 new cases).
- `native-tv/scripts/release.cjs`: `setReleaseNotes` (GET listing, PUT with `recentChanges`, GET again; stops if any other
  field changed; keyword order ignored). `native-tv/README.md`.

### 5. Facts and traps
- Amazon: an update without `recentChanges` fails `validate` with 403 `error_release_notes_incomplete`. API schema:
  `https://amzndevresources.com/appsubapi/swagger-en/oas-en.yml`.
- A site may contain the word "connect": the production Connect page does. Match "Can't connect." exactly, or look at a
  screenshot, when testing for the overlay.
- Emulator AVD `hightop_tv_api29`, port 5584 (boot command: `docs/fire-tv-app-plan_PHASE_4_HANDOFF.md` §5). It has no
  Fire OS; nothing here ran on a real stick. WebView there is Chromium 91, and stock Fire OS WebViews differ.

### 6. Verified
Local server on :3119 / :3120, debug build `-PtvStartUrl=http://10.0.2.2:3119/tv-app`.
- **Old build reproduced F29** (503: overlay hidden, no retry in 25 s) **and F31** (foreign iframe saw the bridge).
- New build: 503 retries at 2 / 4 / 8 / 16 / 30 s and recovers by itself; slow 503; redirect; foreign and `data:` frames
  blocked, own frame and bridge fine; Home on overlay and on a page = 0 requests in 40 s / 15 s, return retries at once;
  Wi-Fi loss on a page using pushState; 3 renderer kills restart, the 4th shows the overlay, Retry and Change venue
  restart; background kill restarts on return; Retry works after several failed retries; no crash logged.
- Production site, debug build: clock at 2020 shows the overlay; clock fixed, it recovers by itself; Try demo and one Back.
- Signed, minified release build (vc3, same app code as vc4): opens, survives Wi-Fi loss. The vc4 APK itself was not installed.
- Gradle lint and unit tests, `npm run test`, `npm run lint`, `npx tsc --noEmit`.
**Unverified:** any real Fire Stick; a real renderer crash (kills were simulated); the automatic restart when the 5-minute
limit ends (unit-tested only).

### 7. Waiting on Andrew
Amazon's answer on 1.0.1; a Fire OS stick; the Appstore link.

### 8. First steps
Confirm 1.0.1 is live, go through section G of the checklist with the tester, record each result, then Phase 12.
