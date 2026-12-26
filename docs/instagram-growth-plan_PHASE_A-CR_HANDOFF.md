# Instagram growth plan — Phase A-CR handoff (review of the victory selfie)

**For Andrew:** I reviewed everything built for the victory selfie. There is no security problem, no photo leaves the phone, and nobody's
points or picks are affected. I found 8 things worth fixing before it ships. The two that matter most:
1. **The share screen can close by itself.** In Category Blitz the finish screen goes away after 3 minutes. If the winner is still
   working on a selfie, they lose it. (Live Trivia does the same after almost 9 minutes.) The website already does this with
   today's share pictures; it matters more now that people take photos.
2. **A selfie can be swapped for another photo.** Pick a large photo, take a selfie while it opens, and the photo replaces the selfie.

The rest are small: a frozen camera view on slow Wi-Fi, a camera that needs a second tap after Retake, one broken icon in Live Trivia, and usage counts
that could get stuck. **Nothing was changed in the app, and nothing is live.**

**Needs you:** a yes to the three fix phases (A-CR.1, A-CR.2, A-CR.3). Then the selfie can ship.

## For the next agent

### 1. Next phase
**A-CR.1, A-CR.2, A-CR.3, only after Andrew says yes.** They are independent; do them in that order, on this branch. Scope, fixes and tests: plan §7.
Findings: plan §6b (F1–F10). Then A-Ship: iPhone release first, push, one PR, CI, merge, Andrew's phone check.
Out of scope: the parked alcohol phases (L1, L2, M3), new filters, the ready-made designs, the Category Blitz engine.
**B1 needs no answer** and can start now, in its own worktree on `feat/partner-posts-v2`.

### 2. Starting state
- Branch `feat/victory-selfie`, worktree `.claude/worktrees/victory-selfie`. The reviewed code is `41ac9677`; the review adds one docs-only commit.
  **Not pushed, not deployed.**
- No data was read or changed. The A2 migration (`20261226040000`) is still the only part of A in production.
- `origin/main` is at `21c6d6e2` (PR #126). A trial merge had no conflicts, and no file was changed on both sides.

### 3. Decisions
- **F6 and F7 are in this plan,** though the bugs are older than it: they are about the share sheet, and A3 made them matter more.
- **F3 stops at the first failing event, on purpose.** Skipping it would save a `game_start` before its `session_start`, which breaks a foreign key and
  drops it for good.
- **F4b waits 500 ms** before uncovering the camera, so a normal swipe doesn't flash.
- F9 isn't worth a fix. F10 is unverified: test it on a real iPhone at A-Ship (15 retakes, changing filters).

### 4. Files changed
`docs/instagram-growth-plan.md` (status, phase table, order, §6b, three new sections in §7) and this file. No code.

### 5. Traps
- `tests/selfie-first.test.ts` mocks `snapshotStorySource`, and jsdom videos always have `readyState` 0. A frame check in the modal would break nearly
  every test there; F5's belongs in `storyCanvas.ts`.
- The existing Retake test sets `readyState = "ended"` but never fires `ended`, so it passes with bug F2 present.
- The share sheet isn't a portal. It lives inside the win screen, so anything that removes or rebuilds that screen closes it.
- `lib/categoryBlitz.ts` looks binary to plain `grep`, which then finds nothing. Use `grep -a`.
- Local `main` is behind; compare with `origin/main`.

### 6. Checks
- On `41ac9677`: 10,981 tests pass, 13 skipped; `npx eslint .` and `npx tsc --noEmit` clean.
- Shown with throwaway tests, all removed: F1–F5 each failed as described, and F7 on a small model of the page's two layouts. F6 and F8 were found by
  reading; F8's missing file was confirmed.
- **Not checked:** no real phone, no browser run in this phase (A3 ran `node tests/browser/victory-selfie.mjs`), F6 in the running app. The review tool's own
  second pass didn't finish; the reading and tests above replace it.

### 7. Open questions for Andrew
1. OK to do A-CR.1, A-CR.2 and A-CR.3?

### 8. First steps
1. With his yes: A-CR.1 (Opus 5.6 / medium). Write its five tests first and see them fail.
2. Without it: B1 (Opus 5.6 / high), plan §7.
