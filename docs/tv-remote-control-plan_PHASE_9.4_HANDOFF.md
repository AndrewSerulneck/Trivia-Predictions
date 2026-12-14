# TV remote control: Phase 9.4 handoff (one remote press, one action)

## For Andrew

A slow TV could make one press of Back or ☰ do two things: the app's own action after 300 ms, and then the website's
as well, a moment later. Now the app tells the website how long it will wait, and a website that hears too late leaves
the press to the app. The app also waits 1 second instead of 300 ms, so a merely slow website still gets its say.
Checked on the Android TV emulator. **Nothing is live:** the website half ships with Phase 10, the app half reaches TVs
with the 1.1.1 store release (Phase 9.5), which can start only after Amazon approves 1.1.0. Nothing needs you now.

## For the next agent

### 1. Next phases and scope

- **9.5** (Sonnet 5.5 / medium): release Fire OS and Vega 1.1.1 with this phase's shell change. Waits on Amazon
  approving 1.1.0 (Fire OS vc5, Vega build 2); `npm run fire-tv:release` stops while a release is in review. Steps in the
  plan under "9.5". It doesn't block Phase 10.
- **10** (Sonnet 5.5 / medium): push `feat/tv-remote-control`, one PR, CI, merge. 9.1–9.4 are all done, so it waits
  only on Andrew's OK.
- Out of scope here: version bumps (9.5 does them), any store upload.

### 2. Starting state

- Branch `feat/tv-remote-control`, one new local commit for 9.4 on top of `70615f4c` (9.3). Nothing pushed.
- No migration, data change, env var, cron or deploy. Recurring cost: $0 (no new requests; the timeout only matters
  when the page is slow).
- `docs/crowd-sourced-tv-display-plan.md` is untracked and belongs to another plan: leave it.

### 3. Decisions (from the plan's 9.4 section; not re-asked)

- Shells call `HightopTvRemote.back(deadlineMs)` / `.menu(deadlineMs)`; `deadlineMs` = device epoch ms when the shell
  stops waiting (`now + timeout`). Both sides read the same device clock (Fire OS `System.currentTimeMillis()`, Vega and
  the page `Date.now()`).
- The page answers `false` without running the hook when `Date.now() > deadline - 200` (`TV_REMOTE_ANSWER_MARGIN_MS`),
  leaving 200 ms for the answer's trip back.
- No deadline, or a non-number / NaN / Infinity → exactly the old behaviour. So a 1.1.0 shell with the new page, and a
  1.1.1 shell with the old page (which ignores the argument), both behave as today.
- Timeout 300 ms → 1000 ms on the page constant and both shells (one number, pinned by the contract test).

### 4. Files

- `lib/tvApp.ts`: `TV_REMOTE_ANSWER_TIMEOUT_MS = 1000`, new `TV_REMOTE_ANSWER_MARGIN_MS = 200`, private
  `InstalledTvRemote` type and `tooLateToAnswer(deadline)`; `registerTvRemote`'s installed wrappers take
  `(deadline?: unknown)` and skip the hook when too late. `TvRemoteHooks` (the page's own hooks) is unchanged, so no
  caller changed. `installTvTestKeys` calls with no deadline (test mode is never late).
- Fire OS: `TvPolicy.kt` `REMOTE_ANSWER_TIMEOUT_MS = 1000L`, `remoteAskScript(button, deadlineMs: Long)` puts the
  number in the call (`r.back(1700000001000)`); `MainActivity.remotePressed` passes
  `System.currentTimeMillis() + REMOTE_ANSWER_TIMEOUT_MS`. `TvPolicyTest.kt` updated (script carries the deadline; 1 s).
- Vega: `policy.ts` `REMOTE_ANSWER_TIMEOUT_MS = 1000`; `bridge.ts` `askRemote(button, id, deadline)` hands `deadline`
  to the hook, `askRemoteScript(button, id, deadlineMs)` truncates it to an integer; `App.tsx` `askPage` passes
  `Date.now() + REMOTE_ANSWER_TIMEOUT_MS`.
- Tests: `tests/tv-app-contract.test.ts` (new: "a hook asked at or near the shell's deadline doesn't run and answers
  false", "both shells pass their deadline: now plus the timeout"; timeout pinned at 1000, margin 200);
  `tests/tv-vega-contract.test.ts` (late question → hook not run, menu stays shut; bridge hands the hook an integer
  deadline); `tests/tv-vega-app.test.ts` (`askCalls()` helper captures the deadline; timeout case at 1 s and checks the
  deadline is `Date.now() + 1000`).
- Docs: `native-tv/README.md`, `native-tv-vega/README.md` (contract rows), the plan (Status, 9.4 row, a new Standing
  rule: "One press, one action").

### 5. Facts and traps

- The new deadline test failed before the fix ("expected true to be false": the hook ran), as required.
- A Vega shell's `asks()` test helper now needs the three-argument form `b.askRemote("back",1,<deadline>)`; a
  two-argument script won't match.
- Vega's own `node_modules` aren't installed in this checkout, so `native-tv-vega` `npm run typecheck` can't run here;
  its files are covered by the root Vitest suites (bridge in a VM, App with mocked native modules).
- On the emulator, after Back's shell action (exit), the page's queued question never logged: the activity finished
  first. Either way the page did nothing visible.
- Emulator scratch-page setup that worked (no use of Andrew's :3000 server): bundle an entry that imports the real
  `registerTvRemote` with `npx esbuild entry.ts --bundle --format=iife --alias:@=. --define:process.env.NODE_ENV='"development"'`,
  serve it from a tiny node server on 127.0.0.1:8765, `adb reverse tcp:3000 tcp:8765`, debug build with
  `JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./gradlew assembleDebug -PtvStartUrl=http://localhost:3000/tv-app`. Page
  console lines appear in logcat under tag `HightopTV` (`adb logcat -s 'HightopTV:*'`; quote the `*` in zsh). Make the
  page busy by blocking the main thread in a `keydown` (ArrowUp) handler, then send `input keyevent 19; input keyevent 82`
  in one `adb shell`.
- The debug APK in `~/Library/Caches/hightop-native-tv/app/outputs/apk/debug/` now points at localhost; it is never for
  a store (the release script builds its own).

### 6. Verified

- `npm run test`: 707 files / 10,074 tests pass. `npm run lint` clean. `npx tsc --noEmit` clean.
- Fire OS `testDebugUnitTest` 32/32; `lintDebug` only the pre-existing `@TargetApi` warning (MainActivity.kt:268).
- **Android TV emulator `hightop_tv_api29`, debug build, scratch page with the real `registerTvRemote`:**
  - Page busy 2 s, ☰: "No answer from the page for menu" at 1.08 s and the native Change venue / Reload menu; the page
    got the question 920 ms after the deadline, answered `false`, and its hook never ran (page menu stayed shut;
    screenshot).
  - Page busy 500 ms, ☰: the page's hook ran 584 ms before the deadline, answered `true`, and the shell did nothing
    ("Page answered menu: true"; page menu open, no native dialog).
  - Page menu open, page busy 2 s, Back: after 1.08 s the shell's own Back exited the app to the launcher.
- **Not verified:** a real Fire TV stick or Vega device (that's Phase 11, after 9.5); a Vega build against a hook page.

### 7. Open questions

None.

### 8. Recommended first steps

- **Phase 10 now** if Andrew says go: Sonnet 5.5 / medium, plan section "Phase 10".
- **9.5** once Amazon approves 1.1.0: Sonnet 5.5 / medium. Run `npm run test` and `npm run lint` first, then
  `npm run fire-tv:release` (bumps to 1.1.1 / vc6 itself) and Vega 1.1.1 by the runbook named in the plan's 9.5 step.
