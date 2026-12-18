# TV app smoothness — Phase 4 handoff

## For Andrew

The intro on every venue display (TV app, Silk Display URL, dashboard Expand) is now the video from Phase 3 instead of
an animation drawn live by the TV's processor. In a test that froze the page for 2.5 s (like a slow TV loading the
screen), the video kept playing smoothly and the screen still appeared on time, at about 4.5 s. If the video can't start
within 1.5 s it's skipped, so the intro can't hold up the screen. **Not live yet:** it's committed on the branch and goes
out with the rest of the plan at Ship. Still needed from you: watch the video once
(`/Users/andrewserulneck/Documents/Trivia-Predictions/public/brand/web/htc-stinger-v1.mp4`), and the ~30-minute
Phase 2 session at a TV with both sticks.

## For the next agent

### 1. Next phase
**Phase 5 — intro only when the app is opened (D4)**, Sonnet 5.5 / medium. Scope and steps are in
`docs/tv-app-smoothness-plan.md` → "Phase 5". It needs no Phase 2 result. Out of scope for Phase 5: anything about how
the intro plays (this phase), the menu (Phase 6) and switching screens (Phase 7). Phase 2 (Andrew at the TV) can happen
any time; it baselines the **live** site, which still has the canvas intro until Ship. That's intended, because the
baseline should be the old intro.

### 2. Starting state
- Branch `feat/tv-smoothness`. Commits on top of `origin/main` (6a3078a9, which includes Phase 1 / PR #99):
  Phase 3 (55968ae0) and Phase 4 (this commit). **Not pushed** (batch rule: push once at Ship).
- No data, migration, env var, store or deploy changes.

### 3. Decisions made in this phase (not to be re-asked)
- **The canvas code moved instead of being deleted.** It now lives in `scripts/stinger-video/stingerFrame.ts` (`buildScene`,
  `renderStingerFrame`, `stingerGeometry`, `stingerParticles`, particle counts), and only
  `scripts/render-stinger-video.mjs` imports it. Reason: without it the video can't be re-rendered (for Andrew's changes,
  or a 30 fps cut if a stick drops frames). The shared fx sprites (`coinSprite`, `glowStarSprite` in `fx/fxSprites.ts`)
  stay because the fx engine uses them.
- **Timings** (`components/venue-screen/stingerTimeline.ts`): `STINGER_START_TIMEOUT_MS` 1500 (replaces
  `STINGER_LOGO_TIMEOUT_MS`), `STINGER_HARD_STOP_MS` 4400 from `playing` (was 5000 from the first frame),
  `STINGER_SKIP_FADE_MS` 300, `STINGER_COVER_FAILSAFE_MS` 6000 (was 7000; Tailwind `stinger-cover-failsafe` now `6s`),
  `STINGER_EXIT_EASING` `cubic-bezier(0.65, 0, 0.35, 1)` (= `stageAlpha`'s easeInOut cubic), reduced motion
  `STINGER_REDUCED_HOLD_MS` 1200 + `STINGER_REDUCED_FADE_MS` 400. Start wait + hard stop = 5.9 s < 6 s failsafe (tested).
- **The reveal**: when the video fires `playing`, a Web Animations opacity fade (`delay` T_OUT, `duration`
  T_REVEAL_END − T_OUT) is set on the cover, with `exit.currentTime` = the video's `currentTime`. It runs on the
  compositor. A later stall does **not** pause it (fail open: the screen gets revealed on schedule). `onfinish` → done.
  Fallback without `element.animate`: a timed CSS transition.
- **`stalled` only skips before `playing`.** Chrome can fire it on fully buffered media; after `playing` the scheduled
  reveal and the hard stop cover a real stall. `error` skips at any time.
- **Sound (D6)**: `video.muted = !readTvPerfFlags().sound`, then `play()`; on rejection (not `NotSupportedError`) it
  retries muted; a second rejection skips. Both shells already allow sound without a gesture
  (`native-tv/.../MainActivity.kt:97` `mediaPlaybackRequiresUserGesture = false`; `native-tv-vega/src/App.tsx:318`
  `mediaPlaybackRequiresUserAction={false}`).
- **Plan step 6 (Vega sound, H1) is NOT done.** It waits on Phase 2. If H1 holds on Vega, the options in Phase 2 step 5
  apply (pause the shell's keep-awake player for the intro, or play muted on Vega). The hook is `play()` in
  `TvIntroStinger.tsx`; `isTvAppUserAgent`/`lib/tvApp.ts` is the only allowed reader of the app's UA.
- **The D4 standing rule** is left for Phase 5 to add to §8 of `docs/venue-display-hype-and-intro-stinger-plan.md`,
  since Phase 5 implements it.

### 4. Files changed
- `components/venue-screen/TvIntroStinger.tsx`: rewritten. Server-rendered navy cover with a
  `<video src=STINGER_VIDEO_SRC preload="auto" playsInline poster=BLANK_POSTER>` (the transparent poster stops Android
  WebViews painting a grey play-button before frame 1). `object-cover`, `portrait:object-contain` (portrait phones in
  Expand see the whole logo, with letterbox bars). Reduced motion: video hidden by `motion-reduce:hidden`, its `src`
  removed in the effect (download stops), a still `<img>` of the logo shown once `useReducedMotionAfterHydration()` is
  true (no hydration mismatch). tvperf marks: `intro mounted`, `intro start, video WxH[, muted]`,
  `intro sound blocked, muted`, `intro tagline`, `intro skipped (<why>)`, `intro done, dropped N/M frames`.
- `components/venue-screen/stingerTimeline.ts`: timings above; geometry/particles/counts removed (moved).
- `scripts/stinger-video/stingerFrame.ts` (new): the canvas renderer, script-only.
- `scripts/render-stinger-video.mjs`: imports from the new module.
- `tailwind.config.ts`: failsafe `7s` → `6s`.
- Tests: `tests/venue-screen-intro-stinger-contract.test.ts` (video file, size < 2.5 MB, moov before mdat, fail-open
  wiring, muted fallback, no `<canvas>`/`requestAnimationFrame`/`new Audio(` in the component, exit easing),
  `tests/venue-screen-review-fixes.test.ts` (hard stop from `playing`, failsafe ≤ 6 s and after start + hard stop),
  `tests/tv-perf-contract.test.ts` (`tvsound=0` → muted).
- Docs: `docs/venue-display-hype-and-intro-stinger-plan.md` §8 standing rules (video, new timings, one sound track);
  `docs/tv-app-smoothness-plan.md` status and a "Done" note under Phase 4 listing the departures.
- Unchanged and still correct: `VenueScreenClient.tsx` (`introPlaying`, `FxProvider armed={!introPlaying}`, go-live
  queued behind the intro), `intro=0` thumbnail, the boom/shine `.m4a` files (kept as encode inputs; the app no longer
  loads them).

### 5. Facts and traps
- Playwright's bundled Chromium **does** play this H.264 file (checked), so headless checks work without Chrome.
- WAAPI and CSS animations on the same element: the script animation wins while it applies. The exit has no backwards
  fill, so during its delay the CSS failsafe still works.
- The `.m4a` files are no longer loaded by the app, but `scripts/encode-stinger-video.swift` needs them. Don't delete them.
- A new cut of the video must get a new file name (`htc-stinger-v2.mp4`) and `STINGER_VIDEO_SRC` updated: `/brand/web/*`
  is immutable-cached.

### 6. How to verify
- `npm run test` (10,232 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`: all clean on this commit's tree.
- Browser harness (not in the repo):
  `node /private/tmp/claude-501/s/823605846708/scratchpad/stinger-check/run.mjs "$PWD"`. It bundles the real component
  with esbuild, serves `public/` with range requests, and drives Google Chrome. Results:
  sound allowed → starts 0.23 s, unmuted, done 4.55 s, 0 dropped of 258 frames; sound blocked → muted, done 4.54 s;
  `tvsound=0` → muted from the start; video 404 → skipped, done 0.36 s; reduced motion → done 1.66 s, video never
  plays; **2.5 s main-thread stall at 0.3 s → video kept playing (2.54 s in at the first sample after the stall), 0 dropped,
  done 4.56 s**; Playwright Chromium → plays.
- **Not verified:** the real dashboard Expand iframe (the contract test pins `allow="autoplay; fullscreen"`; behaviour
  is the same component), any Fire TV stick or Silk, sound by ear on a TV, the portrait letterbox seam on a phone.
  Phase 11 covers the sticks.

### 7. Open for Andrew
- Watch the video (Phase 3's "done when").
- Phase 2 session at the TV (Vega sound verdict → Phase 4 step 6).
- D5 (video replaces the canvas on Silk and Expand too) is implemented as planned; he can still overrule.

### 8. Recommended first steps for Phase 5 (Sonnet 5.5 / medium)
1. Read the Standing rules of `docs/fire-tv-app-plan.md`, `docs/tv-remote-control-plan.md` and
   `docs/venue-display-hype-and-intro-stinger-plan.md` §8.
2. Page side first: `useTvMenu.ts` Reload → `intro=0`; `TvChangeVenue.tsx` / `useTvPairing.ts` venue change →
   `intro=0`, only when `isTvAppUserAgent` (from `lib/tvApp.ts`).
3. Then the shells (`MainActivity.kt` + `TvPolicyTest.kt`; `native-tv-vega/src/App.tsx` + its policy tests), then the
   store releases per CLAUDE.md "Native app releases".
4. Add the D4 line to §8 of the venue-display-hype plan.
