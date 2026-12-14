# TV remote control: Phase 9.5 handoff (release 1.1.1) — half done

## For Andrew

**Vega 1.1.1 (build 3) is submitted to Amazon** (2026-12-14, 10:48 AM PST; Amazon estimates live before Dec 23).
**Fire OS 1.1.1 is not submitted:** Amazon still has Fire OS 1.1.0 (vc5) "In Review", and a second release can't be sent
on that track until it's done. Your approval email was for Vega only. Needs you: tell an agent when Fire OS 1.1.0 is
approved.

## For the next agent

### 1. What's left

**Fire OS 1.1.1 only** (Sonnet 5.5 / medium). Once vc5 is approved: `npm run test`, `npm run lint`, then
`npm run fire-tv:release -- --notes "The remote's Back and Menu buttons respond more reliably."` (bumps itself to
1.1.1 / vc6; don't bump by hand). It stops by itself while a release is in review (it did today: edit
`amzn1.devportal.apprelease.654e47cfa5cc45d3afdb23fede84cfb0`, status REVIEW; never delete it or press "Cancel
Release" in the console). Then commit the `build.gradle.kts` bump (the script prints the command) and update this note
and the plan.

### 2. State

- Branch `feat/tv-remote-control`, local, not pushed (ships in Phase 10). Vega bump commit `94c7e8e0`
  (`native-tv-vega/src/config.ts` 1.1.1 / build 3, `package.json`, `package-lock.json`), then this note.
- `docs/crowd-sourced-tv-display-plan.md` is untracked and belongs to another plan: leave it.
- No migration, data, env var, cron or deploy. Recurring cost: $0.
- Vega release `amzn1.devportal.apprelease.07e94ab9e2fa46f29a4979c5183c6bc8` (Vega track), 100% rollout, devices: all 3
  Vega sticks, testing instructions = `docs/fire-tv-store/listing.md` "Vega OS release" block, unchanged.
- Package: `~/Library/Application Support/Hightop Challenge/releases/fire-tv/hightop-challenge-tv-vega-1.1.1-b3.vpkg`
  (copy in `~/Downloads`), sha256 `92bc5bb22bb8f10521487f35e71461bb5c60abce75af2e924123233b2d42b648`, SDK 2.0.15159.

### 3. Verified

- `npm run test` 707 files / 10,074 tests pass; `npm run lint` and `npx tsc --noEmit` clean.
- `native-tv-vega/scripts/build.sh Release` (includes the SDK type-check, which Phase 9.4 couldn't run); `vpt info`:
  `com.hightopchallenge.tv`, 1.1.1, build 3.
- Vega Virtual Device, Release build on the live site: Menu opened the native menu, Back closed it (Connect screen),
  Back again exited; no "No answer" in the log.
- **Not verified:** the deadline against a page that defines the hooks on Vega (the website half isn't live; covered by
  `tests/tv-vega-contract.test.ts` / `tv-vega-app.test.ts`); a real stick (Phase 11).

### 4. Traps

- The console's "Add Upcoming Version" in the app-list menu opened a blank `release/undefined` page and created
  nothing. Use **Release Tracks → Vega OS → Add Upcoming Version**.
- The new draft copies the live package in. Upload the new one, then delete the old; that clears the device ticks
  (Fire TV tab → Amazon Vega TV → Select all → Save, left edge of the button, under the DevAssistant bubble).
- `~/Library/Caches/hightop-native-tv-vega/build` keeps older outputs; take `armv7-release/`, not `private/…`.

### 5. Next

**Phase 10 (Ship)**: Sonnet 5.5 / medium, waits on Andrew's OK. The Fire OS half above doesn't block it.
