# Instagram growth plan — Phase A3 handoff (selfie first)

**For Andrew:** every win screen now has "Take a victory selfie" with a quiet "Use a design" beside it. (Below 3rd place it says
"Take a selfie".) The camera opens with the look already on it. Players can swipe between the three looks, flip the camera, use a
3-second timer, retake, or choose a photo from their phone. Instagram Story comes first, and the bar's @name is copied for
pasting. If the camera is off or missing, "Choose a photo" and "Use a design" still work. **Not live yet:** it ships with the rest
of part A. Nothing needs you now; your phone check is at A-Ship.

## For the next agent

### 1. Next phase: A-CR, the code review of part A
Review `origin/main...feat/victory-selfie` (Phases 1, 2, A1, A2, A3). Write each verified finding into the plan as `A-CR.1`, … (form
and gate: `CLAUDE.md`, "Code review findings become remedial phases"). Out of scope: B phases, the parked alcohol phases (L1, L2, M3),
new filters, changes to the ready-made designs. Then A-Ship: iPhone release first, push, one PR, CI, merge, Andrew's phone check.

### 2. Starting state
- Branch `feat/victory-selfie`, worktree `.claude/worktrees/victory-selfie`. Committed locally, **not pushed, not deployed**.
- No migration, env var or new dependency in A3. The `picture_kind` column it now fills is already in production (A2).
- No recurring cost beyond the share events already sent: photos are never uploaded.

### 3. Decisions
- **"Victory" means a win, a prize or a top 3 place.** Anything lower says "Take a selfie".
- **The size, still/animated and effect choices stay on the selfie review,** below the looks.
- **"Copied @bar and the link" also shows for designs,** not only selfies: it is the same Story button.
- **A chosen photo is cut to fit from its center.** There is no way to move it. A wide photo loses its sides.
- **Preview mirrored only for the front camera;** the saved picture never is.
- **Android Back:** stops the timer, then returns to the camera, then to the view the player opened, then closes.
- Removed because nothing used them: the launcher's `buttonLabel` / `title` / `eyebrow` / card variant, and the sheet's `onCaptureComplete`.

### 4. Files
| File | What |
|---|---|
| `components/social-share/StoryShareLauncher.tsx` | The two buttons; `ShareWinButton.tsx` wraps it for game and prize screens |
| `components/social-share/StoryCaptureModal.tsx` | The shell. `startWith: "selfie" \| "designs"` |
| `SelfieCamera.tsx`, `SelfieReview.tsx`, `ShareDesignsView.tsx`, `SharePictureControls.tsx`, `QuietButton.tsx` (same folder) | The views and their controls |
| `useStoryCamera.ts` | Open, flip, release, and recover the camera |
| `useSelfiePicture.ts`, `useCelebrationVideo.ts`, `useShutterTimer.ts`, `useShareDestinations.ts` | Saved picture, animated Story, 3-2-1, sending and copying |
| `lib/socialShare/chosenPhoto.ts` | Reads a chosen photo in the browser, at most 8 megapixels |
| `lib/socialShare/cameraSession.ts`, `platform/webStoryPlatform.ts`, `contracts.ts` | Which camera, and whether there is a second |
| `lib/analytics.ts`, `app/api/analytics/events/route.ts` | `pictureKind` → `picture_kind`: `selfie`, `photo`, `design` |
| `tests/selfie-first.test.ts`, `tests/browser/victory-selfie.mjs` | 44 tests; real-browser check |

### 5. Traps
- **The memoized spec object is the "ready to share" key.** An older picture may stay on screen, but is never shared.
- **`useStoryCamera` counts its requests,** so a late "Allow" after closing turns the camera straight off again. Keep that.
- **Snatchphrase's `onOpenChange` must stay:** it holds the standings while the sheet is open.
- Global CSS wins over plain utilities on small phones: `button:not(:disabled)` gets a minimum height and padding with
  `!important`, hence `[&:not(:disabled)]:!p-…`. `.tp-clean-button` forces a 10 px radius.
- Playwright: route `/^https?:/`, not `**/*`, or WebKit loses the picture's own `blob:` address.
- **Bug that was already live, not fixed here:** the Live Trivia winner screen shows a broken icon. `app/trivia/live/page.tsx:1362` asks for
  `/brand/live_trivia_icon.png`, which doesn't exist (404 in production). `/brand/live-trivia-icon.png` does. Put it in A-CR's findings.

### 6. Checks
- 10,981 tests pass, 13 skipped (`for n in 1 2 3 4 5; do npx vitest run --shard=$n/5 --maxWorkers=2 & done; wait`). `npx eslint .` and
  `npx tsc --noEmit` clean. Only docs changed after that run.
- `node tests/browser/victory-selfie.mjs [screenshot folder]` (10 s): passes. Chrome at 320, 350 and 390 px goes through camera, swipe, flip, timer,
  retake, share and designs, and the camera is released. WebKit: camera refused, photo chosen and shared, broken file. Any unexpected request fails it.
- Production build (`next build --webpack`) passes in a clone with no secrets. In that build, with a mocked server, the real **Category
  Blitz and Live Trivia finish screens** were run at 320 and 390 px, in 1st and 4th place: buttons, camera, capture, designs, no page errors.
- **Not checked:** a real iPhone or Android phone (permission question, speed, real flip, share sheet, Instagram); the other win screens inside the
  running app (tests only); light theme on those screens. `scripts/render-share-cards.cjs` was not rerun: the drawing code didn't change.

### 7. Open questions for Andrew
None. His phone check is `docs/native-app-device-checklist.md` §R (items 91–100), at A-Ship.

### 8. First steps for A-CR (Opus 5.6 / high)
1. Run the review on `origin/main...feat/victory-selfie`; read plan §3 (I1–I29) and the A1 and A2 handoffs first.
2. Look hardest at `useStoryCamera.ts`, `useShareDestinations.ts` and the "ready" keys in `useSelfiePicture.ts`: races there share the wrong picture
   or leave the camera on.
3. Write the findings and their phases into the plan, then wait for Andrew's OK before fixing.
