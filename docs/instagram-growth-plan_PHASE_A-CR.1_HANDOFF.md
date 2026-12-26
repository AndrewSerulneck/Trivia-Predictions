# Instagram growth plan — Phase A-CR.1 handoff (four camera and preview fixes)

**For Andrew:** Four selfie problems from the review are fixed. A photo that is still opening no longer replaces a selfie you just took. Retake
reopens the camera by itself. The live filter comes back if the logo fails to load once, and a slow filter shows the plain camera instead of a frozen
picture. A selfie can't be saved without a photo in it. **Not live yet.** Needs you: a yes to A-CR.2 and A-CR.3.

## For the next agent

### 1. Next phase
**A-CR.2, only after Andrew says yes** (he asked for A-CR.1 only): the share sheet stays open when the game moves on (F6, F7), and Live Trivia's broken
icon (F8). Then A-CR.3 (F3), also awaiting his yes, then A-Ship. Scope, fixes and tests: `docs/instagram-growth-plan.md` §7.
Out of scope: the parked alcohol phases (L1, L2, M3), the Category Blitz engine, its 3 minutes and its polling.
**B1 needs no answer** and can start in its own worktree on `feat/partner-posts-v2`.

### 2. Starting state
Branch `feat/victory-selfie`, worktree `.claude/worktrees/victory-selfie`. This phase is the commit after `c9ea7ce7`. **Not pushed, not deployed.**
No data was read or changed, no migration, no new request to our server.

### 3. Decisions
- The plan's fixes were used as written; nothing was left out.
- `wake()` also runs when the page becomes visible again, so a camera that failed with "Camera didn't open" gets one new try then too. A "no" from the
  player, or no camera, is never retried.

### 4. Files changed
- `components/social-share/StoryCaptureModal.tsx`, `takePicture`: a taken selfie raises `photoRequestRef`, which cancels a photo still opening (F1).
- `components/social-share/useStoryCamera.ts`, `wake`: also reopens from `"error"` (F2).
- `lib/socialShare/livePicture.ts`: a failed `prepare` is tried again after `RETRY_MS` (2 s), checked on camera frames, so there is no timer (F4a).
- `components/social-share/CameraViewport.tsx`: `SLOW_FILTER_MS` (500 ms), then the plain camera shows until the filter draws (F4b).
- `lib/socialShare/storyCanvas.ts`, `snapshotStorySource`: refuses a video with `readyState` below `VIDEO_HAS_FRAME` (F5). `livePicture.ts` shares that constant.
- Tests: new `tests/components.camera-viewport.test.ts`; additions to `tests/selfie-first.test.ts`, `tests/lib.socialShare.livePicture.test.ts` and
  `tests/lib.socialShare.storyCanvas.test.ts`.

### 5. Traps
- The share sheet isn't a portal: removing or rebuilding the win screen closes it. That is what A-CR.2 fixes.
- `lib/categoryBlitz.ts` looks binary to plain `grep`; use `grep -a`.
- With Chrome's fake camera, one opening makes two `getUserMedia` calls: the exact front-camera request is rejected, then the looser one works.
- If the shutter is pressed the instant it lights up, the video may have no frame yet: the player now sees "That didn't work. Try again."

### 6. Checks
- The six new failing cases failed before the fixes and pass after. Full suite: 10,988 passed, 13 skipped. `npx eslint .` and `npx tsc --noEmit` clean.
- `node tests/browser/victory-selfie.mjs` passes (Chrome with a fake camera at 320, 350 and 390 px; Safari's engine without one).
- A throwaway Chrome run (removed) forced each failure. Logo failing once: asked again after 2.0 s. Slow filter: camera uncovered after about 0.5 s, filter back
  when loaded. Normal filter change: the cover never toggled. Selfie during a slow photo: the selfie stayed. Camera ended, then Retake: reopened. Shutter
  pressed at once, 15 times: refused each time, no empty selfie.
- **Not checked:** a real phone. That is at A-Ship, with F10 (15 retakes on an older iPhone, changing filters).

### 7. Open questions for Andrew
1. OK to do A-CR.2 and A-CR.3?

### 8. First steps
1. With his yes: A-CR.2 (Opus 5.6 / medium). Read the "Standing rules" of `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md`, write its tests, see them fail.
2. Without it: B1 (Opus 5.6 / high).
