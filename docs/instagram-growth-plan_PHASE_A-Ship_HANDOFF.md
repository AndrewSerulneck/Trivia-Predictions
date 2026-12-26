# Instagram growth plan — Phase A-Ship handoff (iPhone release, PR, merge)

**For Andrew:** The victory selfie is **live** on the website, and so in the phone apps, since 2026-12-26. You chose not to wait for Apple.
iPhone app 2.0.3 was still waiting for review at the merge. Until someone has it, their iPhone's camera message still says the camera is only
for QR codes. The selfie should still work.
**Needs you:** your phone check (`docs/native-app-device-checklist.md` §R, items 91–101).

## For the next agent

### 1. What was done, and what is left
- Done 2026-12-26: CI green, PR #127 merged (`6c54a3f6`), production build succeeded.
- Live check passed, no data written: `/privacy` says "victory selfie"; `/fonts/picture/archivo-latin-v1.woff2` and
  `/brand/live-trivia-icon.png` answer 200.
- Left: `node native/scripts/store-release.cjs asc-status` until 2.0.3 says `READY_FOR_SALE` (it was `WAITING_FOR_REVIEW`; it releases
  itself). If Apple rejects it, fix the cause, raise the build to 6 and submit again.
- Left: Andrew's items 91–101. Item 101 is finding F10; fix it only if it fails.

Out of scope: part B, and the parked alcohol phases (L1, L2, M3).

### 2. State
- Branch `feat/victory-selfie`, worktree `.claude/worktrees/victory-selfie`, merged to `main` as `6c54a3f6`.
- iOS **2.0.3 (5)**: uploaded and submitted 2026-12-26, submission `15bcb086-d62e-4d05-9df5-85ac841cc11a`. Archive and IPA are in
  `~/Library/Caches/hightop-native/releases/`. IPA SHA-256 `30219c635e246d6528a76b50c88f86742384b966408009dbf67a773c791032b3`.
- What's New: "Win a game, take a victory selfie and share it with your friends."
- **No Android build:** only a comment changed in its manifest. Google Play stays on 2.0.1 (code 3); the next build needs code 4.
- The migration `20261226040000` was applied to production in A2. No other data change, env var or new cost.

### 3. Decisions
- The merge was to wait for the iPhone release (plan §7, A1). **Andrew lifted that on 2026-12-26.**
- The version is raised in all four places, Android's too, because they must agree. That is not an Android release.

### 4. Changed in this phase
`native/package.json`, `native/capacitor.config.json`, `native/ios/App/App.xcodeproj/project.pbxproj`, `native/android/app/build.gradle`
(versions); `lib/legalInfo.ts` (date); `docs/native-app-release-runbook.md`, `docs/native-app-device-checklist.md` (item 101), the plan.

### 5. Traps
- A new worktree has no `native/node_modules`: run `npm ci && npx cap sync ios` in `native/` before archiving.
- `tsc` can fail on a stale `.next/dev/types/validator.ts` that names a page `main` removed. Move `.next/dev/types` away and rerun.
- `git fetch` prints `bad object refs/heads/feat/victory-selfie 2`. It is a stray copy of the branch file, made by iCloud, in
  `.git/refs/heads/feat/`, holding the older commit `1b243e1c`, which is already in the branch. Left alone.
- `feat/partner-posts-v2` (B1) already contains part A up to A-CR.2. `main` (`6c54a3f6`) was merged into it on 2026-12-26.

### 6. Checks
- After merging `main`: 11,151 tests passed, 13 skipped; `npx eslint .` and `npx tsc --noEmit` clean.
- `node tests/browser/victory-selfie.mjs` passes: Chrome at 320, 350 and 390 px, and Safari's engine.
- The real Live Trivia page in Chrome with a mocked server (throwaway script): with a selfie taken, the finish screen changed layout and the
  sheet stayed open with its selfie. The icon loads. This closes the item left open in A-CR.2.
- The signed app: right version, build, camera message, team, production push, `get-task-allow` false.
- **Not checked:** a real phone (items 91–101, F10). App Store Connect's privacy answers can't be read with our key; the recorded
  answer is "photos not collected", which is still true.

### 7. Open questions for Andrew
None from this phase.

### 8. Next phase
**B1b**, ready-made photos for bars that have none (Sonnet 5.6 / medium), on `feat/partner-posts-v2`. B1 is built there; start from
`docs/instagram-growth-plan_PHASE_B1_HANDOFF.md` on that branch.
