# TV remote control — Phase 3 handoff (shells pass Back and ☰ to the page)

**Date:** 2026-12-13 · **Model:** Claude Opus 5.5 / high (as planned).

## For Andrew

- **Your mockup approval is recorded** as D18–D21: waiting screen for Category Blitz / Snatchphrase, pop-up once per
  sitting, keep "Rotates" under Auto, middle button shows the game while a pop-up is up.
- **Both TV apps are with Amazon for review:** Fire OS **1.1.0** (version code 5) and Vega OS **1.1.0** (build 2),
  submitted 2026-12-13. Amazon estimates Vega live by Dec 22. Nothing changes on screen yet: the new apps give the
  website first say on Back and ☰, and the website doesn't use that until Phase 5. Until then they behave exactly
  like today.
- **New test loop:** `npm run fire-tv:dev -- <your Fire TV's IP>` puts your Mac's latest code on a real Fire TV
  (turn on ADB debugging once; how-to in `native-tv/README.md`). Not tried on a real Fire TV yet.
- **Needs you:** nothing now. Tell the next agent if Amazon rejects either build.

## For the next agent

### 1. Next phase

**Phase 4 — Engine** (Opus 5.5 / high): `view` input to `selectVenueScreenState`, the 15-minute Live Trivia override,
the `upcoming` field, the state API `view` param, and a waiting mode for Category Blitz / Snatchphrase (D18). Read the
plan's Phase 4 section (updated for D18). Out of scope: any UI (Phase 5+), the shells.

### 2. Starting state

- Branch `feat/tv-remote-control`, **local only, not pushed** (website work ships in one batch at Phase 10; CLAUDE.md
  "Batch pushes"). Commits from this phase: `ea8e64a1` (code + D18–D21), `d4b113c7` (Fire TV 1.1.0 vc5 bump), and the
  docs commit with this note. Earlier on the branch: Phase 1 mockups and plan commits.
- `docs/crowd-sourced-tv-display-plan.md` is untracked in the checkout and belongs to another plan; leave it alone.
- **Store submissions (2026-12-13):**
  - Fire OS 1.1.0 vc5 via `npm run fire-tv:release -- --minor` (dry run first, clean). Edit id
    `amzn1.devportal.apprelease.654e47cfa5cc45d3afdb23fede84cfb0`. APK saved at
    `~/Library/Application Support/Hightop Challenge/releases/fire-tv/hightop-challenge-tv-1.1.0-vc5.apk`. Notes:
    "The remote's Back and Menu buttons now work with on-screen menus. Reliability improvements."
  - Vega 1.1.0 build 2 via the Developer Console in Andrew's signed-in Chrome (the API is Android-only). Release
    `amzn1.devportal.apprelease.07e94ab9e2fa46f29a4979c5183c6bc8` (Vega track), submitted 05:06 PM PST, 100% rollout
    (the only choice under 10,000 users), all 3 Vega sticks ticked, testing instructions = `listing.md` "Vega OS
    release" block. Package: `.../releases/fire-tv/hightop-challenge-tv-vega-1.1.0-b2.vpkg` (also `~/Downloads`),
    sha256 `464d014e7857f9c18e8d9c04f8bac8774d257902c658aa49ed1de3a12a7d7121`, Vega SDK 2.0.15159.
- No database, env var, cron or deploy change. Recurring cost: $0.

### 3. Decisions

- D18–D21 (Andrew, 2026-12-13, "I approve!" with every pre-checked mockup answer): see the plan's Decisions table.
  Phase 4 step 3 and Phase 6 step 2 were updated for them.
- **Page contract (D7):** the page defines `window.HightopTvRemote = { back(): boolean, menu(): boolean }`, only through
  `registerTvRemote` in `lib/tvApp.ts`. Shells ask before their own Back / ☰; only a literal `true` stops them. 300 ms
  timeout. One question at a time: a press while one is open is dropped.
- Not asked: "Can't connect." (no page), the shell's own native menu (Back closes it), a gone renderer (Fire OS).
- `tvAppHasRemoteHooks(userAgent)` (≥ `TV_REMOTE_MIN_VERSION` "1.1.0") is the gate Phase 5 uses before showing the web
  menu (D6).
- Dev loop uses `adb reverse` + `http://localhost:3000/tv-app`, not the Mac's IP (see §5).

### 4. Files

- `lib/tvApp.ts`: `TV_REMOTE_MIN_VERSION`, `TV_REMOTE_GLOBAL`, `TV_REMOTE_ANSWER_TIMEOUT_MS`, `TvRemoteHooks`,
  `compareTvAppVersions`, `tvAppHasRemoteHooks`, `registerTvRemote` (wraps hooks so a throw = not handled; cleanup
  removes only its own). Still the only web reader of the TV token, bridge and now `HightopTvRemote`.
- Fire OS: `TvPolicy.kt` (`TV_REMOTE_NAME`, `REMOTE_ANSWER_TIMEOUT_MS`, `RemoteButton`, `remoteAskScript`,
  `pageHandledRemote`, `shouldAskPage`, `RemoteQuestion`); `MainActivity.kt` (`remotePressed` via
  `evaluateJavascript` + handler timeout, `cancelRemoteQuestion` in `onPause`); `TvPolicyTest.kt` (+5 tests);
  `build.gradle.kts` 1.1.0 / vc5 (bumped by the release script).
- Vega: `policy.ts` (same constants, `RemoteButton`), `bridge.ts` (`askRemote` on the injected bridge, `askRemoteScript`,
  `remote-answer` message), `App.tsx` (`askPage` / `settleRemote` / `cancelRemote`; Back and menu handlers),
  `config.ts` 1.1.0 / build 2, `package.json` + lock root version 1.1.0.
- `native-tv/scripts/dev.cjs` + `npm run fire-tv:dev`.
- Tests: `tests/tv-app-contract.test.ts` (new describe "Back and ☰ go to the page first": names, versions, hook
  wrapper, both shells' constants, Fire OS versionName ≥ 1.1.0), `tests/tv-vega-contract.test.ts` (bridge `askRemote`
  in a VM, message parsing), `tests/tv-vega-app.test.ts` (helpers `asks()` / `answer()`; existing Back/Menu tests now
  answer; 6 new cases: handled, 300 ms timeout + late answer, dropped second press, bad nonce/id, offline, background).
- Docs: `native-tv/README.md` (rows + dev loop how-to), `native-tv-vega/README.md`, `docs/fire-tv-store/listing.md`,
  the plan.

### 5. Facts and traps

- `npm run fire-tv:release` bumps from `build.gradle.kts` itself; don't bump by hand first (`--minor` for x.y.0).
- Next 16.1.6 dev server: without `allowedDevOrigins` it only **warns** on cross-origin `/_next` requests; with
  `adb reverse` the TV's origin is `localhost` anyway.
- Debug Fire OS builds allow plain http only to `10.0.2.2`, `localhost`, `127.0.0.1`
  (`app/src/debug/res/xml/network_security_config.xml`) — why the dev loop uses `adb reverse`.
- `vega exec vda …` fails with "more than one device/emulator" while an Android emulator also runs; stop one.
- Amazon console: the Save button in "Edit supported devices" and the Submit button sit under the DevAssistant
  bubble; click their visible left edge. Deleting a package from a draft clears its device ticks (re-tick all 3).
  Creating a Vega "upcoming version" copies the live package in; delete it after adding the new one. Fire OS and Vega
  tracks are independent: a Vega submission doesn't touch a Fire OS release in review, and sends no listing metadata.
- The Chrome upload tool only reads session files: copy the package into the session scratchpad first.
- Vega's `loads()` test helper now ignores non-navigation injections; new injected scripts must not start with
  `location.replace(`.

### 6. Build, run, test — what was verified

- `npm run test` (only the Fire OS version check failed before the release bump; after: green), `npm run lint`,
  `npx tsc --noEmit` all clean. Fire OS `testDebugUnitTest` 32/32, `lintDebug` only pre-existing warnings.
- **Android TV emulator (`hightop_tv_api29`), debug build on a scratch page:** with hooks, ☰ opened the page's menu
  and no native dialog (screenshot), Back closed it, the next Back went to the shell; no hooks / throwing hooks →
  native menu and shell Back; a page busy for 2 s → "No answer" after 300 ms and the shell's own action.
- **Same build on the live site:** ☰ → native Change venue / Reload; Back exits. Today's behaviour.
- **Vega Virtual Device, Release 1.1.0 build 2 on the live site:** ☰ opened the native menu, Back closed it, Back
  exited; no "No answer" warning in the log, so the inject → message round trip works on Vega's WebView.
- **Not verified:** `npm run fire-tv:dev` on a real Fire TV (no device on the network); the hooks on a real stick;
  a Vega Release build against a page that defines hooks (the Vega shell can't load a non-production URL).

### 7. Open questions

None. If Amazon rejects either build, fix and resubmit with a higher version code / build number.

### 8. Recommended first steps for Phase 4

1. Read `lib/venueScreen.ts` (`VenueScreenSelectionInput`, `selectVenueScreenState`) and its tests, and
   `app/api/venue-screen/state/route.ts`.
2. Pin `view: "auto"` to today's output first (byte-for-byte fixture test), then add views.
3. Model / effort: Opus 5.5 / high.
