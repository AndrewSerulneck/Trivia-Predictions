# TV logo reveal: Release handoff (2026-12-29)

**For Andrew:** both TV app updates are with Amazon: Fire OS 1.2.0 and Vega 1.2.0. They make the logo play every time the
app opens, even on slow Wi-Fi. Amazon estimates the Vega one is live before January 7, 2027; it gave no date for Fire OS.
TVs update by themselves after approval. Nothing waits on you.

## For the next agent

**1. Next phase:** none; the plan is closed. If Amazon rejects either app, fix that and resubmit with a higher number.
Out of scope: Phase 5 (Andrew checks his Fire Stick himself).

**2. State.** Branch `chore/tv-apps-1.2.0-release` off `main` `ce1fb59c`: version numbers and docs only; no app code
changed since PR #139. No data, env var, migration or cron.

| | Fire OS | Vega OS |
|---|---|---|
| Version | 1.2.0, versionCode 7 | 1.2.0, build 5 |
| Status on 2026-12-29 | In Review | Submitted 07:25 PM PST; estimated live before 07:30 PM PST, Jan 7, 2027 |
| Release ID | `amzn1.devportal.apprelease.5cbb5fae35c3482ca52ab24a1eae437e` | `amzn1.devportal.apprelease.0e5c8bf34aaa407ab9b37b8ac845382e` (shared with live vc6) |
| Replaces | 1.1.1 (vc6), live since 2026-12-19 | 1.1.2 (b4), live |
| sha256 | `e35b2196fc26ae7c78e85ecc1c849fa8caa3a49d76e59225c75f33efed553fc8` | `20aa62bc0dbb790aaa01f386c01f5268c83f5864ea4e0631e5cd8e5019153d1b` |

Files, in `~/Library/Application Support/Hightop Challenge/releases/fire-tv/`: `hightop-challenge-tv-1.2.0-vc7.apk` and
`hightop-challenge-tv-vega-1.2.0-b5.vpkg`. Vega: 100% rollout, the 3 Amazon Vega TV sticks, testing instructions from the
"Vega OS release" block in `docs/fire-tv-store/listing.md`. Fire OS "What's new": "The Hightop Challenge logo now plays
every time you open the app, even on slow Wi-Fi. Faster, smoother start-up."

**3. Decision:** Andrew had dropped Release when he closed the plan, then asked for both submissions on 2026-12-29.

**4. Files changed:** `native-tv/app/build.gradle.kts`, `native-tv-vega/src/config.ts`, `native-tv-vega/package.json`,
`native-tv-vega/package-lock.json` (its two own version lines), this note, the plan, `docs/fire-tv-store/listing.md`.

**5. Traps.**
- A worktree has no `.env.local`, so `npm run fire-tv:release` fails there. Run `native-tv/scripts/release.cjs` from the
  worktree with `node --env-file=` pointing at the main checkout's copy, plus `--minor` and `--notes "…"`.
- Vega console: after "Validating", the new file didn't appear until the page was reloaded. Don't upload it twice.
- Deleting build 4 from the draft clears the device ticks. Tick them again on build 5: Amazon Fire TV tab → Amazon Vega
  TV → Select all → Save.
- Type the testing instructions only once the page says "Last saved"; anything typed during "Updating…" is lost.
- The browser tool uploads only from the session's own folders: copy the `.vpkg` to the scratchpad and check its sha256.

**6. Verified:** `npm run test` (11,896 passed, 13 skipped), `npm run lint` and `npx tsc --noEmit` before the version bump;
the TV tests (362) again after it. Gradle lint, unit tests and signature check; `vpt validate`. Release builds against the
live site: on the Android TV emulator the logo plays at launch and after Home, then the Connect screen; on the Vega
Virtual Device the logo plays at launch, then the Connect screen. The emulator ran the dry-run APK (same code and
version); the release script rebuilt it for the upload. **Not verified:** a real Fire Stick or Vega stick (smoothness,
chime sound).

**7. Waiting on Andrew:** nothing.

**8. First step:** check the review status with a read-only `GET /edits` (Amazon App Submission API) for Fire OS, and the
console's Release Tracks page for Vega. Sonnet 5.6 / medium.
