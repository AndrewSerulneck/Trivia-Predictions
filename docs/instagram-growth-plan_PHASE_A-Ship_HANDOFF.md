# Instagram growth plan — Phase A-Ship handoff (iPhone release, PR, merge)

**For Andrew:** The iPhone app 2.0.3 is with Apple for review. Its only change is the camera message, which now mentions the victory
selfie. The selfie itself is a website change. It is finished and tested, and waits in one pull request. **It is not live yet:** the
plan is to wait until Apple approves 2.0.3, so nobody sees the old "only to scan a QR code" message when they take a selfie.
**Needs you:** nothing now. After the merge, your phone check (`docs/native-app-device-checklist.md` §R, items 91–101).

## For the next agent

### 1. What is left of A-Ship
1. `node native/scripts/store-release.cjs asc-status`: go on when 2.0.3 says `READY_FOR_SALE`. It releases itself on approval. If Apple
   rejects it, fix the cause, raise the build to 6 and submit again.
2. If `origin/main` has moved, merge it in and rerun the checks. If the merge is on a later day, set `LEGAL_LAST_UPDATED` in
   `lib/legalInfo.ts` to that day. Push both together, once.
3. CI green → merge the PR (branch `feat/victory-selfie`) → wait for the production build.
4. Live check, without writing data: `https://play.hightopchallenge.com/privacy` says "victory selfie", and
   `/fonts/picture/archivo-latin-v1.woff2` and `/brand/live-trivia-icon.png` answer 200.
5. Mark A-Ship done in the plan (in the next PR that touches it) and ask Andrew for items 91–101. Item 101 is finding F10.

Out of scope: part B, and the parked alcohol phases (L1, L2, M3).

### 2. State
- Branch `feat/victory-selfie`, worktree `.claude/worktrees/victory-selfie`, with `origin/main` (`21c6d6e2`) merged in, no conflicts.
- iOS **2.0.3 (5)**: uploaded and submitted 2026-12-26, submission `15bcb086-d62e-4d05-9df5-85ac841cc11a`. Archive and IPA are in
  `~/Library/Caches/hightop-native/releases/`. IPA SHA-256 `30219c635e246d6528a76b50c88f86742384b966408009dbf67a773c791032b3`.
- What's New: "Win a game, take a victory selfie and share it with your friends."
- **No Android build:** only a comment changed in its manifest. Google Play stays on 2.0.1 (code 3); the next build needs code 4.
- The migration `20261226040000` was applied to production in A2. No other data change, env var or new cost.

### 3. Decisions
- The merge waits for the iPhone release to be live (plan §7, A1).
- The version is raised in all four places, Android's too, because they must agree. That is not an Android release.

### 4. Changed in this phase
`native/package.json`, `native/capacitor.config.json`, `native/ios/App/App.xcodeproj/project.pbxproj`, `native/android/app/build.gradle`
(versions); `lib/legalInfo.ts` (date); `docs/native-app-release-runbook.md`, `docs/native-app-device-checklist.md` (item 101), the plan.

### 5. Traps
- A new worktree has no `native/node_modules`: run `npm ci && npx cap sync ios` in `native/` before archiving.
- `tsc` can fail on a stale `.next/dev/types/validator.ts` that names a page `main` removed. Move `.next/dev/types` away and rerun.
- `git fetch` prints `bad object refs/heads/feat/victory-selfie 2`. It is a stray copy of the branch file, made by iCloud, in
  `.git/refs/heads/feat/`, holding the older commit `1b243e1c`, which is already in the branch. Left alone.
- `feat/partner-posts-v2` (B1) already contains part A up to A-CR.2. Merge `main` into it after this PR merges.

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
