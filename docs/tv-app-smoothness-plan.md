# Hightop Challenge TV app: smooth intro, remote and screen switching

**Status (2026-12-18):** Phase 1 done and shipped (PR #99). Phases 3, 4, 5, 6 and 7 done, committed locally on
`feat/tv-smoothness`, not pushed. **Phase 8 skipped** (measured: no main-thread task > 200 ms during the intro or while
idle; see `docs/TV_APP_SMOOTHNESS_PHASE_8_HANDOFF.md`). **Phase 2 folded into Phase 11** (D12): no TV session before
Ship. Waiting on Andrew: watch the video (Phase 3). **Store submissions wait for the whole-plan code
review (D11):** Fire OS 1.1.1 (vc6) was already submitted 2026-12-18 and stays in review; Vega 1.1.2 (b4) is built but
**held, don't upload it yet**; both go in the Release phase after CR1. **CR1 done 2026-12-18** (handoff
`docs/TV_APP_SMOOTHNESS_PHASE_CR1_HANDOFF.md`): three findings, all website-only, so **neither shell changes**. They
became **CR1.1–CR1.3**. **CR1.1 done 2026-12-18** (local, `docs/TV_APP_SMOOTHNESS_PHASE_CR1_1_HANDOFF.md`);
**CR1.2 done 2026-12-18** (local, `docs/TV_APP_SMOOTHNESS_PHASE_CR1_2_HANDOFF.md`); **CR1.3 done 2026-12-18** (local, `docs/TV_APP_SMOOTHNESS_PHASE_CR1_3_HANDOFF.md`). **Next: Ship**, then Release (vc6 stays as is; Vega b4 needs no rebuild).
Andrew's answers recorded (D1–D4, D10–D12).

Builds on `docs/fire-tv-app-plan.md`, `docs/tv-remote-control-plan.md` and
`docs/venue-display-hype-and-intro-stinger-plan.md`. Read the **Standing rules** of all three before any phase.

## Summary for Andrew

On Fire TV Stick 4K / 4K Max (Fire OS) and Fire TV Stick 4K Select (Vega), the TV app is choppy. Three problems:

1. **The intro stutters and sometimes freezes on the logo / "IT'S GAME TIME."**, so the TV never reaches the game.
2. **Moving around the remote menu lags.** Each press takes a moment to move the highlight.
3. **Picking a screen is slow.** After you press the middle button there's a pause, then a long fade, before the new
   screen appears.

What this plan does:

- **Measures first.** A hidden on-screen readout (frame rate, stalls, press-to-screen time) and a test on your sticks,
  so we fix the real cause and can prove it's fixed. (Phases 1–2.)
- **The intro becomes a video** (your choice) with the same look and sound. The TV's video chip plays it, so it stays
  smooth while the page loads behind it. If it can't start within 1.5 s it's skipped, so a TV can never get stuck on it.
  (Phases 3–4.)
- **The intro plays only when someone opens the app** (your choice), not after Reload, a venue change, or an automatic
  restart. A struggling TV can't loop on it. (Phase 5; this needs a TV app store update, submitted after the code
  review of the whole plan, D11.)
- **The remote responds instantly.** A press moves the highlight without redrawing the whole screen, and the
  background stops animating while the menu is up. (Phase 6.)
- **Picking a screen is quick.** The TV starts loading the screen you're resting on before you press, and switches with
  a short fade. (Phase 7.)

**Cost:** about $0 a month extra. The video is ~2 MB and is cached on each TV. Preloading adds about one small
request each time someone rests on a tile in the menu. No new scheduled jobs, nothing new to store.

**What you'll do:** watch the new intro once (Phase 4), then one session of about 30 minutes at a TV with the
**older stick (Fire OS)** after Ship, while an agent reads the logs (Phase 11; one setting to switch on). There is no
separate "before" session (D12). The newer Vega stick isn't tested until you have it (D10).

## Decisions

| # | Decision | Source |
|---|---|---|
| D1 | Target devices: **Fire TV Stick 4K / 4K Max (Fire OS)** and **Fire TV Stick 4K Select (Vega OS)**. Both shells are in scope (`native-tv/`, `native-tv-vega/`). | Andrew, 2026-12-17 |
| D2 | The freeze looks like **the intro stuck on the logo / tagline**. | Andrew, 2026-12-17 |
| D3 | **The intro becomes a pre-rendered video** of today's stinger (same frames, same boom and shine sounds), played by a `<video>` element. | Andrew, 2026-12-17 (picked the recommended option) |
| D4 | **In the TV app, the intro plays only when the app is opened.** No intro after the menu's Reload, a venue change, the shell's automatic restart after a crash, or a "Can't connect." retry. Silk (Display URL) and the dashboard Expand view keep today's rule (every open except `intro=0`). | Andrew, 2026-12-17 ("Only when the app is opened") |
| D5 | **The video replaces the canvas stinger everywhere** (TV app, Silk Display URL, dashboard Expand). One code path; the canvas code is deleted in Phase 4. | Planner. Reason: two intros would drift apart and double the testing; the video is smoother on every device. Andrew can overrule. |
| D6 | **Sound:** try to play the video with sound; if the browser refuses, play it muted. Never block, never prompt. | Planner, same as today's stinger (sound is best-effort). |
| D7 | **Fail open, stricter than today:** no `playing` event within 1.5 s → skip with a 300 ms fade; a CSS-only failsafe removes the cover even if scripts stall; the video element is removed when done. | Planner, from D2: the freeze must be impossible, not just rarer. |
| D8 | **Precedence still lives only in `selectVenueScreenState`.** Preloading a screen calls the same `/api/venue-screen/state?view=` the poll uses; the client never decides what to show. | tv-remote-control D10 (standing). |
| D9 | **Measure before fixing:** Phase 2's numbers are the baseline (superseded by D12: no baseline; the targets alone decide); Phase 11 must beat the targets below on the Fire OS stick (Vega when available, D10). | Planner, global cost/performance rule. |
| D11 | **Store builds are submitted only after a code review of the whole plan.** CR1 reviews every phase (1, 3–8, both shells), after the last build phase; its fixes (CR1.x) come next; then Ship (website) and then **Release** (store submissions). Fire OS 1.1.1 (vc6) was submitted on 2026-12-18, before this decision; it stays in review, and any CR1 fix to `native-tv/` ships as a new version in Release. Vega 1.1.2 (b4) is held until Release (rebuilt as b5 if CR1 changes `native-tv-vega/`). | Andrew, 2026-12-18 ("should have had a code review before we submitted the amazon build") |
| D12 | **Phase 2 is folded into Phase 11.** No baseline on the old version: Phases 3–8 were built before it could run, and the TV loads only the live site, so it would measure problems already fixed. Phase 11 tests the new version on the Fire OS stick against the targets and, only if something is still slow or stuck, runs Phase 2's diagnosis (H1–H4) there. Phase 8's skip note is the load-time evidence (no task > 200 ms during the intro or idle, CPU ×6/×12). | Andrew, 2026-12-18 ("fold phase 2 into phase 11") |
| D10 | **Real-device testing uses only the older stick, Fire TV Stick 4K / 4K Max (Fire OS).** The Vega stick isn't available, so Phases 2 and 11 run on Fire OS alone. Vega work is proven by its unit tests and the Virtual Device, and the Vega checks (Vega sound H1, a real-stick baseline, 20 opens) stay **open** until Andrew has that stick. Anything Vega-specific that isn't proven is listed as unverified in the handoff, not assumed to work. | Andrew, 2026-12-18 |

### Targets (planner's; Phase 11 judges against these, D12)

| What | Target on the Fire OS stick (Vega when available, D10) |
|---|---|
| Intro | Smooth to the eye; `getVideoPlaybackQuality().droppedVideoFrames` ≤ 2 % of frames; **0 stuck intros in 20 opens** |
| Menu press | Highlight moves ≤ 100 ms after the press (p95); holding an arrow moves steadily, no bursts |
| Pick a screen | New screen fully shown ≤ 600 ms after the press when preloaded; ≤ 1.5 s when not |
| Idle screen | No main-thread task > 200 ms while nothing is pressed |

## What the code showed before the fixes (causes Phase 2 was to confirm; now Phase 11 if needed, D12)

Read 2026-12-17 on branch `feat/tv-remove-old-connect`. Paths are exact.

**Intro (`components/venue-screen/TvIntroStinger.tsx`, timeline `stingerTimeline.ts`):**
- Drawn on a full-screen `<canvas>` with `requestAnimationFrame`, up to 2880 px on the long side. Each frame does 4–6
  full-screen fills (navy, radial bloom, 18 rotating rays with `lighter` blending, vignette, white flash), plus up to
  34 coins and 46 sparks. It doesn't use the fx quality tiers (`fx/fxQuality.ts`), so weak devices get the full cost.
- It runs **on the main thread at the same moment React hydrates the whole screen**, runs the first poll and starts
  `BrandStage`. Any long task there freezes the canvas.
- The shine sound's `play()` fires at `T_TAG` = 2.15 s, **the instant the tagline appears**, which is exactly where
  Andrew sees it stick (D2). On Vega, `native-tv-vega/src/keepAwake.ts` notes the WebView and the shell's silent
  keep-awake player fight over audio focus during the intro. Hypothesis H1 below.
- Fail-safes: a 5 s JS hard stop (after the logo loads, ≤ 1.5 s) and a CSS fade at 7 s
  (`animate-stinger-cover-failsafe`, `tailwind.config.ts`). Both need the page alive: a stalled main thread delays the
  JS one, and a hung compositor stops both. A picture stuck for good therefore points at a stalled or hung renderer.
- On Fire OS, a renderer crash makes the shell restart the page at `START_URL`
  (`native-tv/app/src/main/java/com/hightopchallenge/tv/MainActivity.kt`, `onRenderProcessGone`), which plays the
  intro again.

**Remote menu (`useTvMenu.ts`, `TvMenu.tsx`):**
- Menu focus is React state **inside `VenueScreenClient`**, which has no `memo` anywhere. Every arrow press re-renders
  the whole display tree (header, current game screen, carousel, framer-motion components). So does the 1 s `nowMs`
  tick (`VenueScreenClient.tsx` ~line 378).
- The focus ring (`SCREEN_FOCUS_RING`, `lib/venueScreenBrand.ts`) is a `box-shadow` with a 48 px blur. Moving it
  repaints the old and new tile.
- While the menu is up, `BrandStage`'s two 1100 px washes keep drifting under a full-screen 55 % scrim, so the GPU
  composites the whole screen every frame.
- Back and ☰ go through the shell's ask-the-page round trip (up to 1 s, `REMOTE_ANSWER_TIMEOUT_MS`). That's quick
  when the main thread is free and slow when it's busy re-rendering.

**Switching screens:**
- Picking a tile sets `view`. That restarts the poll effect, which fetches `/api/venue-screen/state?view=…`, then
  `ScreenTransition` (`AnimatePresence mode="wait"`) runs a 0.55 s exit, then a 0.55 s enter with `y` and `scale`, on a
  2304×1296 layer. Total: network time + about 1.1 s, with an empty stage between the exit and the enter.

### Hypotheses for the freeze (Phase 11 tests each only if a symptom remains, D12)

| # | Hypothesis | Test (was Phase 2; now Phase 11 if needed) |
|---|---|---|
| H1 | The shine `play()` at 2.15 s stalls the page (audio focus or decoder start), worst on Vega where the keep-awake player competes. | 10 opens with sound, 10 with `tvsound=0` (Phase 1 adds it), on the Fire OS stick. **Vega: open** until that stick is available (D10); Fire OS evidence alone can't clear it. |
| H2 | Hydration + first poll + effects block the main thread during the intro. | Phase 1 readout: long tasks during the first 5 s. |
| H3 | The canvas is too heavy at the stick's real backing size (Vega's viewport and DPR are unknown). | Readout: viewport, DPR, canvas size, frame times. |
| H4 | The renderer runs out of memory and dies or hangs. | Fire OS: `adb logcat` for "Renderer gone"; Vega: device logs. |

The video (D3) removes H2 and H3 by design (video frames are composited off the main thread). H1 may survive because
the video has a sound track, so the Vega H1 verdict (Phase 11 once that stick is available, D10, D12) decides how sound is handled on Vega.

## Phases

| Phase | What | Model / effort | Why this tier |
|---|---|---|---|
| 1 | Perf readout (`?tvperf=1`), sound-off switch (`tvsound=0`), forward both through `/tv-app`; ship it | Sonnet 5.5 / medium | Well-specified client-only diagnostics; no data or auth. Ships alone because Phase 2 needs it on live TVs. |
| 2 | ~~Baseline on the Fire OS stick~~ **Folded into Phase 11 (D12, 2026-12-18).** | — | No separate session. |
| 3 | Render today's stinger to a video file (frame-exact, boom + shine muxed) | Sonnet 5.5 / medium | A pipeline with a clear spec (headless render → encode); judgment is mostly on quality and file size. |
| 4 | Swap the canvas stinger for the video, keeping every fail-open and timing rule; delete the canvas code | Opus 5.5 / high | Shared renderer on every display, standing rules, autoplay edge cases on four browsers. |
| 5 | Intro only on app open (D4): page side (Reload, venue change) and both shells. **Done.** (Store submissions moved to Release, D11.) | Sonnet 5.5 / medium | Small, well-specified changes in each shell plus scripted store releases with runbooks. |
| 6 | Remote menu: isolate menu state, memoize the screen, compositor-only focus ring, pause the stage under the menu. **Done 2026-12-18.** | Opus 5.5 / high | Re-render architecture of the shared display client; easy to break polling or takeovers. |
| 7 | Screen switching: preload the rested tile, fast cross-fade for a picked screen. **Done 2026-12-18.** | Opus 5.5 / high | Poll-loop state (`pollMemory`, takeovers, D8 precedence) across several files. |
| 8 | *Conditional:* load-time jank (code-split screens, defer work during the intro). Only if Phase 2 or 4 shows long tasks > 200 ms remaining after the video. **Skipped 2026-12-18 (measured, none during the intro or idle).** | Opus 5.5 / high | Bundle and hydration changes to the shared renderer. |
| CR1 | **Code review of the whole plan** (Phases 1, 3–8, both shells), after Phase 8 (or its skip note); findings become remedial phases CR1.1… (D11) | Opus 5.5 / high | Review of a shared renderer and two shells; it gates the store builds. |
| CR1.1 | Venue change from the shell's own menu keeps `intro=skip` (F1) | Sonnet 5.5 / medium | One page file plus a pure helper and its test; the rule (D4) is already written. |
| CR1.2 | The CSS failsafe never cuts an intro that started late (F2). **Done 2026-12-18.** | Opus 5.5 / high | The shared intro on every display and its fail-open rules (D7); a wrong fix can bring back a stuck intro. |
| CR1.3 | A pick whose preload fails gets a full-length request of its own (F3). **Done 2026-12-18.** | Sonnet 5.5 / medium | Small change in the poll loop, pinned by a unit test with fake timers. |
| Ship | One PR for Phases 3–8 + CR1 fixes; CI; merge (website only) | Sonnet 5.5 / medium | Runbook steps. |
| Release | Store submissions after CR1 and Ship (D11): Vega 1.1.2 b4 (or a rebuilt b5 if CR1.x changed `native-tv-vega/`); Fire OS a new version only if CR1.x changed `native-tv/` (vc6 is already in review) | Sonnet 5.5 / medium | Scripted releases with runbooks; Vega upload may need Andrew in Amazon's console. |
| 11 | Real-TV check with Andrew on the Fire OS stick after Ship (Vega deferred, D10), against the targets; includes Phase 2's diagnosis of H1–H4 if anything is still slow or stuck (D12) | Opus 5.5 / high | Was a checklist (Sonnet / medium); now also the diagnosis from logs and traces that Phase 2 had, where a wrong conclusion sends the fix the wrong way. |
| 12 | Cost compare ~7 days after Ship: video bandwidth and preload requests vs estimates | Sonnet 5.5 / low | Reading usage numbers. |

## Phase details

### Phase 1 — Perf readout and sound switch (ship)

Goal: numbers on a real stick without devtools. Client-only, no requests, inert without the flag.

1. `lib/tvPerf.ts` (pure, tested): reads `tvperf=1` and `tvsound=0` from the URL, keeps them in `sessionStorage`, so
   they survive the `/tv-app` → display hop and in-page reloads.
2. `/tv-app` (`components/venue-screen/TvConnectScreen.tsx`) forwards `tvperf`, `tvsound` and `intro` to the display
   URL it opens. Check how it opens the display before changing it.
3. `components/venue-screen/TvPerfReadout.tsx`: a small corner panel, shown only with `tvperf=1`, updated twice a
   second by writing to refs (no React state on every frame). It shows the user-agent's `HightopChallengeTV/x.y.z`
   (via `lib/tvApp.ts`, its only reader), viewport, DPR, intro canvas/video size, fps and worst frame over the last 5 s,
   long tasks (`PerformanceObserver` `longtask`: count, worst, total during the first 5 s), last remote press →
   next frame (ms), last pick → new screen shown (ms), intro events with timestamps (start, sound, tagline, done,
   hard stop fired, skipped), and `performance.memory.usedJSHeapSize` if present. A `console.info("[tvperf] …")` line
   for each intro event, so `adb logcat` shows them on Fire OS debug builds.
4. `tvsound=0` stops `TvIntroStinger` from creating its two `Audio` elements.
5. Tests: `tests/tv-perf-contract.test.ts` (flags parse; readout renders nothing without the flag; no `fetch` in the
   readout file). `npm run test`, `npm run lint`, `npx tsc --noEmit`.
6. **Ship now** (allowed: Phase 2 needs it on live TVs): branch `feat/tv-smoothness`, push, one PR, CI, merge.

**How the sticks load it:** the store apps open `/tv-app` with no query. Use debug builds:
- Fire OS: `npm run fire-tv:dev` builds a debug APK; pass a production start URL with the flag, e.g.
  `-PtvStartUrl=https://play.hightopchallenge.com/tv-app?tvperf=1` (see `native-tv/app/build.gradle.kts` line 7–10 and
  `native-tv/scripts/dev.cjs`). The debug build also turns on `chrome://inspect` (WebView debugging is DEBUG-only).
- Vega: a local dev build with `START_URL` in `native-tv-vega/src/config.ts` changed to the same URL. **Never commit
  that change.** Check `native-tv-vega/README.md` for the sideload command.
- If sideloading Vega isn't possible, fall back: add `?tvperf=1` support to the Silk Display URL test on that stick and
  note that it isn't the app's WebView.

**Done when:** the readout shows on desktop Chrome with `?tvperf=1` and nothing changes without it; merged to `main`.

### Phase 2 — Baseline on the sticks (Andrew at the TV)

**Folded into Phase 11 (D12, 2026-12-18). Don't run it as its own phase.** Phase 11 uses steps 1–4 below on the new
version, and steps 5–6 only if a symptom remains. Kept as the script Phase 11 follows.

**Needs Andrew:** the **Fire OS stick only** (D10) on the same Wi-Fi as the Mac; Settings → My Fire TV → Developer
options → ADB debugging on (as for `npm run fire-tv:dev`). About 20 minutes. **Skip every Vega step below** and mark the
Vega column "not tested (D10)"; Vega's H1 verdict stays open and Phase 4 step 6 stays undone.

1. Record per stick: model, OS and version, WebView version (`navigator.userAgent`), panel resolution.
2. **Intro:** 10 opens with sound, 10 with `tvsound=0`. For each: stuck yes/no, fps, worst frame, long tasks in the
   first 5 s, and which events fired. Fire OS: `adb logcat | grep -E "HightopTV|tvperf|Renderer"` during the run;
   capture a `chrome://inspect` Performance trace of one open. Vega: the device log for the same.
3. **Menu:** open the menu, 20 single arrow presses, then hold Right for 3 s. Record press → frame latency (median,
   p95) and whether the highlight jumps.
4. **Pick a screen:** 5 picks (Pick 'Em, Leaderboard, Prizes, Auto, Live Trivia). Record press → new screen shown.
5. Decide H1–H4 (confirmed / ruled out / unclear) with the evidence. If H1 holds on Vega, write the fix into Phase 4
   (options: pause the keep-awake player for the intro's 5 s through the bridge; or play the video muted on Vega and
   the sounds through the shell). If H4 holds, add a phase for it.
6. Write the numbers into this doc's **Baseline** section (create it) and agree any target changes with Andrew.

**Done when:** the baseline table is filled for the Fire OS stick (Vega: not tested, D10) and each hypothesis has a verdict.

### Phase 3 — Render the stinger to video

1. Script `scripts/render-stinger-video.mjs`: open a page in headless Chromium (Playwright is already a dev
   dependency; check) at 1920×1080 that imports `renderStingerFrame` from `components/venue-screen/TvIntroStinger.tsx`
   (it's exported and deterministic: fixed seed `STINGER_SEED`). Draw t = 0 … `T_REVEAL_END` (4.3 s) at **60 fps with
   the stage forced opaque** (navy to the end; the reveal is done by fading the element in Phase 4). Save PNG frames
   to the scratchpad, not the repo. Wait for the logo and Nunito font to load before frame 0.
2. Encode: **ffmpeg isn't installed on the Mac.** Use AVFoundation (`AVAssetWriter`, H.264 High, 1920×1080, 60 fps,
   `shouldOptimizeForNetworkUse = true` so it starts playing before it's fully downloaded) in
   `scripts/encode-stinger-video.swift`; the venue-display-hype plan's Phase 2 notes the same `encode.swift` pattern
   in Andrew's ad folder (read-only, don't edit it). Mux the audio: `public/brand/web/htc-stinger-boom-v1.m4a` at 0.00 s
   (its impact is already at 0.30 s) and `htc-stinger-shine-v1.m4a` at 2.15 s, AAC 48 kHz. Installing ffmpeg with
   Homebrew is fine instead, if Andrew agrees.
3. Output `public/brand/web/htc-stinger-v1.mp4` (**new file name**: `/brand/web/*` is immutable-cached). Aim ≤ 2.5 MB;
   if it's bigger at good quality, try 30 fps and compare by eye.
4. Check: frames at 0.3, 1.2, 2.5 and 3.3 s match `renderStingerFrame` side by side; "IT'S GAME TIME." first appears at
   or after 2.15 s (standing rule); sound in sync.

**Done when:** the file is committed, under the size cap, and Andrew has watched it on the Mac (send the path).

### Phase 4 — Video intro in place of the canvas

1. `TvIntroStinger` renders a server-rendered navy cover with `<video src="/brand/web/htc-stinger-v1.mp4"
   preload="auto" playsInline>` inside, so the download starts while the HTML is parsed, before hydration.
2. On mount: `play()` unmuted; if it rejects, set `muted` and `play()` again (D6). Start the exit when the video's
   `currentTime` reaches `T_OUT`: a **CSS** opacity fade following `stageAlpha` timing (`T_OUT` → `T_REVEAL_END`),
   which runs on the compositor even if the main thread is busy. On `ended` or after the fade, unmount and call
   `onDone`.
3. Fail open (D7): no `playing` within `STINGER_LOGO_TIMEOUT_MS` (1.5 s) → 300 ms fade, done; `error` or `stalled`
   → same; hard stop `STINGER_HARD_STOP_MS` from `playing`; the CSS failsafe stays and moves to ≤ 6 s from mount.
4. `prefers-reduced-motion`: no video; a 0.4 s fade of the static logo on navy (today's reduced path, simplified).
5. `intro=0` (thumbnail) unchanged. `introPlaying` and `FxProvider armed` behave as today.
6. Apply Phase 2's sound verdict for Vega (H1).
7. Delete the canvas drawing code, `stingerParticles` and the sprites only the stinger used. Keep
   `stingerTimeline.ts` constants that the video timing and the contract test use.
8. Update `tests/venue-screen-intro-stinger-contract.test.ts` (video file name, fail-open timings, tagline ≥ 2.15 s
   now pinned by the render script's check) and the **Standing rules** in
   `docs/venue-display-hype-and-intro-stinger-plan.md` §8 (the intro is a video; D4 for the TV app).
9. Verify in desktop Chrome (sound allowed and blocked), headless with autoplay blocked (muted path, no console
   error), and the dashboard Expand iframe.

**Done when:** tests, lint and typecheck pass; the four browser checks pass; the readout shows the video's dropped
frames.

**Done 2026-12-17 (handoff `docs/TV_APP_SMOOTHNESS_PHASE_4_HANDOFF.md`).** Departures: (a) the canvas drawing code,
`stingerParticles` and `stingerGeometry` moved to `scripts/stinger-video/stingerFrame.ts` (used only by the render
script) instead of being deleted, so the video can be re-rendered; the shared fx sprites stay. (b) Hard stop is 4.4 s
from `playing` (was 5 s) so start wait + hard stop (5.9 s) stays inside the 6 s CSS failsafe. (c) `stalled` skips only
before `playing`; after it, a stall doesn't stop the scheduled reveal (fail open). (d) Step 6 (Vega sound) waits on
Phase 2: today every browser uses D6 (sound, else muted) and `tvsound=0` plays it muted. (e) The D4 standing rule is
left for Phase 5, which implements it.

### Phase 5 — Intro only when the app is opened (D4)

**Code done 2026-12-18 (handoff `docs/TV_APP_SMOOTHNESS_PHASE_5_HANDOFF.md`; releases recorded there).** Departure: the
skip is a new value, `intro=skip`, not `intro=0`, because `intro=0` also silences Crowd Sourced sound
(`VenueScreenClient`'s `thumbnail` prop). `/tv-app` forwards it through `withTvDebugParams`.

1. **Page side (works with today's shells):** the menu's Reload (`useTvMenu.ts` `select` → `TV_MENU_RELOAD`) reloads
   with `intro=0`; a confirmed venue change (`TvChangeVenue.tsx` / `useTvPairing.ts`) opens the new display with
   `intro=0`. Only inside the TV app (`isTvAppUserAgent`); Silk is unchanged.
2. **Fire OS shell (`MainActivity.kt`):** the first load in the app's process uses `START_URL`; every later load
   (crash restart in `onRenderProcessGone`, "Can't connect." retry, network-return reload) adds `intro=0`. Unit test in
   `native-tv/app/src/test/…/TvPolicyTest.kt`.
3. **Vega shell (`native-tv-vega/src/App.tsx`):** same rule for its retry and reload paths. Test in its policy tests.
4. `/tv-app` forwards `intro=0` (done in Phase 1; check).
5. **Store releases (automatic, CLAUDE.md "Native app releases"):** Fire OS: raise `versionCode` / `versionName`
   (`native-tv/app/build.gradle.kts`), `npm run fire-tv:release`. Vega: raise `APP_VERSION` / `BUILD_NUMBER`
   (`native-tv-vega/src/config.ts`) and follow `native-tv-vega/README.md`. The release script stops if a release is
   still in review; then release at Ship. Record versions in this doc and the handoff. **Superseded by D11:** Fire OS
   vc6 went out before the decision; everything else moves to the Release phase, after CR1.

**Done when:** tests pass in both shells; Reload and venue change skip the intro in keyboard test mode
(`localhost:3000/tv/<venue>?tvtest=1`, tv-remote-control D14); releases submitted or queued for Ship.

### Phase 6 — Remote menu responds instantly

1. Move menu focus out of React state in `VenueScreenClient`: a tiny external store (`useSyncExternalStore`) read only
   by `TvMenu`. `VenueScreenClient` re-renders only when the menu opens or closes, not on each arrow.
2. Wrap the game-screen subtree in `memo` with stable props, so menu open/close, the popup and the hint don't
   re-render it. Move the 1 s `nowMs` tick into the components that show a countdown.
3. Focus ring: each tile gets its own ring layer (border + glow drawn once) and focus toggles its `opacity`. No
   `box-shadow` change on a press. Same look as `SCREEN_FOCUS_RING`.
4. While the menu or Change venue is up, pause `BrandStage` drift (same path as tier `off`) and the fx canvas; resume on
   close.
5. Held arrows: at most one move per animation frame; ignore repeats that arrive faster.
6. Don't change `moveTvMenuFocus` behaviour or the shells' Back/☰ protocol (tv-remote-control D7, 9.4).
7. Tests: a render-count test (an arrow press doesn't re-render the screen subtree); existing
   `tests/*tv-menu*` / remote contract tests still pass.

**Done when:** the readout shows press → frame ≤ 100 ms in desktop Chrome with CPU throttling ×6, and tests pass.

**Done 2026-12-18 (handoff `docs/TV_APP_SMOOTHNESS_PHASE_6_HANDOFF.md`).** Press → painted frame, Playwright Chromium
at 1920×1080 with CPU ×6, 24 presses each (before → after): idle carousel median 41 → 13 ms, p95 45 → 15; Live Trivia
question 37 → 12, p95 47 → 19; Category Blitz round 33 → 13, p95 41 → 16. Departures: (a) the 1 s clock stays at the
display root and still re-renders the game screen each second (every screen shows a countdown; pushing it into ~25
leaf files was wide churn for little gain). What changed: the screen is a memoized `ScreenBody`, so the menu, pop-ups,
hint and the poll's loading flags no longer re-render it, and the header (`VenueTitle`) and `BrandStage` skip the
tick. If Phase 2 or 11 shows the per-second render is costly on the stick, Phase 8 takes it. (b) `BrandStage` pauses in
place under the menu (the drift's `pause()` / `play()`), instead of gliding home as at tier `off`, so closing the menu
never jumps; a drift (re)start now phases from the current wall clock. (c) A focused tile that is also the chosen one
shows its amber tint faintly under the cyan (the ring is now a layer over the tile). (d) The effects canvas keeps its
last frame while paused.

### Phase 7 — Quick screen switching

1. While the menu is open and focus rests on a tile for 250 ms, preload that view's state
   (`/api/venue-screen/state?view=…`, same params as the poll). Keep one result per view for 3 s; abort on move.
2. On pick: if a fresh preload exists, show it at once and let the poll continue from it (`pollMemory.view` updated);
   otherwise keep the current screen until the fetch returns (no empty stage).
3. A user pick uses a short opacity-only cross-fade (~250 ms, both screens overlapping) instead of the 0.55 s exit +
   0.55 s enter with `y` and `scale`. Poll-driven changes keep today's `ScreenTransition` unless Phase 2 shows that it
   stutters too, in which case make it opacity-only for every change.
4. Don't change what the server picks (D8); go-live takeovers and reminders (`useTvReminders.ts`) still win.
5. **Cost:** about one extra GET per rested tile while the menu is up. A TV polls the same route every few seconds, so
   even 20 menu uses a day add well under 1 % per TV. No new scheduled work.
6. Tests: preload is aborted on move; a pick with a preload swaps without a fetch; takeover still wins.

**Done when:** in throttled desktop Chrome a preloaded pick shows the new screen ≤ 600 ms after Enter.

**Done 2026-12-18 (handoff `docs/TV_APP_SMOOTHNESS_PHASE_7_HANDOFF.md`).** Enter → new screen fully shown, Playwright
Chromium 1920×1080, CPU ×6, state API mocked at 200 ms, 12 picks each (Auto → Category Blitz → Live Trivia →
Prizes → Auto, three rounds): **preloaded** median 355 ms, worst 381 (first frame of the new screen median 49 ms), no
request at the pick; **not preloaded** median 585, worst 595. Old code, same run: 1.16–1.20 s where both screens use
one `ScreenTransition` (exit, empty stage, enter), ~250 ms hard cut where they don't, and Prizes → Auto stayed on the
Prizes slide 12–14 s. Departures: (a) closing the menu stops the 250 ms wait but doesn't abort a preload already on its
way (the pick that closed the menu may want it); only a move aborts. So Back can leave one finished GET unused. (b) The
short fade applies to every change of the screen the TV asks for: a menu pick, "Show now" on a pop-up, a "Show now"
ending, and the stored choice restored as the display opens. Server-driven changes keep `ScreenTransition` (Phase 2
hasn't shown that it stutters). (c) A pick that lands on the same screen (same transition key; idle compares the held
slide) updates in place, with no fade and nothing replayed. (d) Picking Auto starts the rotation at its first slide
(a new screen), instead of holding the slide that was up. (e) A failed preload makes the pick ask for itself.

### Phase 8 — Load-time jank (conditional)

Do only if, after Phase 4, the readout still shows main-thread tasks > 200 ms in the first 5 s or while idle.
Options in order: load each mode's screen with `next/dynamic` so the first screen hydrates less code; start the first
poll and fx canvas after the intro's first frame; trim per-poll work found in the trace. Skip with a one-line note if
not needed.

**Skipped 2026-12-18 (handoff `docs/TV_APP_SMOOTHNESS_PHASE_8_HANDOFF.md`).** Production build (`next build --webpack`),
Playwright Chromium 1920×1080 with the TV user-agent, state API mocked at 200 ms, 21 opens across idle carousel, Live
Trivia question, pre-game + Category Blitz round, intro on and `intro=skip`, at CPU ×6 and ×12: **0 tasks > 50 ms in
30 s idle** (so the per-second clock from Phase 6 (a) is cheap), **0 tasks > 200 ms while the intro plays** (worst 82 ms,
at the reveal's end, ×12). The only tasks > 200 ms are the page's own start-up, all **before** the video starts (×6: one
of 231–305 ms; ×12: two or three of 211–320 ms), behind the still navy cover, and the 1.5 s start timeout only begins
after them, so they delay the intro's first frame (×6 ~0.6 s, ×12 ~1.25 s after navigation) but can't freeze or skip it.
Most of that start-up is shared site code (React, the Supabase client from the root layout), not the TV screens, so
`next/dynamic` screens would barely shorten it and would add a chunk fetch to the first pick of each screen (undoing
part of Phase 7). Revisit only if Phase 11 on the stick shows a task > 200 ms while the intro plays or while idle.

### CR1, Ship, 11, 12

- **CR1 (D11):** after Phase 8 (or its skip note), `/code-review` at high of the **whole plan**: `git diff 0fc8a4c0..HEAD`
  on `feat/tv-smoothness` (it starts at Phase 1, commit `519a6e7b`, which shipped in PR #99), covering the website,
  `native-tv/` and `native-tv-vega/`. Findings become CR1.x phases here (CLAUDE.md rule). No store submission before CR1 and its fixes.
  **Done 2026-12-18:** see **CR1 findings** and CR1.1–CR1.3 below.
- **Ship:** one PR (`feat/tv-smoothness`), `gh pr checks <n> --watch`, merge.
- **Release (D11), after Ship:** (1) Fire OS: check vc6's review status in the Amazon console. If CR1.x changed
  `native-tv/`, raise `versionCode` / `versionName` and run `npm run fire-tv:release` (it stops while vc6 is in review:
  wait, then release). (2) Vega: if CR1.x changed `native-tv-vega/`, raise `BUILD_NUMBER` to 5 and rebuild
  (`native-tv-vega/README.md`); then submit the build: open the app in Amazon's console → Release Tracks → Vega OS →
  Add Upcoming Version, upload the `.vpkg` from `~/Library/Application Support/Hightop Challenge/releases/fire-tv/`
  (Andrew may need to open that page; see `docs/TV_APP_SMOOTHNESS_PHASE_5_HANDOFF.md`). (3) Record versions and status
  here and in the handoff.
- **11 (after Ship; includes Phase 2, D12):** Andrew at the TV with ADB debugging on and `?tvperf=1`: Phase 2 steps 1–4 on
  the Fire OS stick (Vega when available, D10), on the new version; compare against the targets; 20 opens with 0 stuck
  intros. If anything misses a target or an intro sticks, do Phase 2 step 5 (H1–H4 verdicts from `adb logcat` and a
  `chrome://inspect` trace) and write the fix as a new phase here. Record the numbers in a **Results** section. Add the steps to
  `docs/tv-display-physical-device-checklist.md` as section I.
- **12 (~7 days after Ship):** bandwidth for `htc-stinger-v1.mp4` and request count on `/api/venue-screen/state` vs the
  week before; report material differences to Andrew.

### CR1 findings (2026-12-18)

Reviewed `git diff 0fc8a4c0..HEAD` (Phases 1, 3–8: website, `native-tv/`, `native-tv-vega/`) with `/code-review` at
high; each finding then checked by reading the code. **No live security hole, data leak, wrong points or lost picks.**
**The shells are fine:** every finding is website-only, so Fire OS vc6 (in review) needs no new version and Vega b4
needs no rebuild. The CR1.1 fix is on the page and works with the shells as built.

| # | Finding | File:line | Introduced / pre-existing / nit | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | A venue change from the **shell's own menu** plays the intro, against D4. Both shells open `/tv-app?change=1&intro=skip`; the connect screen's start effect then strips the **whole** query with `history.replaceState(null, "", pathname)`. `readTvPerfFlags` never stores `skip` (by design), so `goToDisplay` → `withTvDebugParams` no longer sees it. | `components/venue-screen/TvConnectScreen.tsx:250` (start effect), `:203` (`goToDisplay`) | Introduced (Phase 5) | Medium | The shell menu shows when the page doesn't answer ☰: on the connect screen, the "Can't connect." screen, or a page slow to answer. Menu → Change venue → pair a venue → the display opens with no `intro=skip` → the 4.3 s intro and its sound play. | Strip only `change`: keep the rest of the query, so `withTvDebugParams` forwards `intro=skip` to the display. Pure helper + unit test. | CR1.1 |
| F2 | The CSS failsafe can cut an intro that started late. `animate-stinger-cover-failsafe` (6 s, then `visibility: hidden` at 6.4 s) counts from the **server HTML's first paint**; the JS timeline counts from **hydration** (start wait ≤ 1.5 s, then 4.3 s from `playing`). The comment on `STINGER_COVER_FAILSAFE_MS` ("never cuts a running stinger") ignores the time to hydrate. The margin was 1 s wider before this plan (7 s). | `components/venue-screen/TvIntroStinger.tsx:107` (`onPlaying`), `:197` (class); `components/venue-screen/stingerTimeline.ts:37`; `tailwind.config.ts:248` | Introduced (Phase 4 narrowed the margin; the class itself is older) | Medium (on a real stick: plausible, unverified) | A stick's first open after a deploy (JS not cached, venue Wi-Fi): `playing` comes ~2.6 s or more after first paint. At 6.0 s the CSS starts fading the cover while the logo/tagline is still on screen (before `T_OUT` on the video's clock), and at 6.4 s hides it; the sound keeps playing under the live screen until the JS exit finishes. Phase 8 measured `playing` ~1.25 s after navigation at CPU ×12 with the JS cached, so desktop tests don't show it. | In `onPlaying`, once the compositor exit (`root.animate`) is scheduled, cancel the failsafe's `CSSAnimation`; if the failsafe has already started (late start), skip with `fadeOut("late start")` instead of playing. Keep the failsafe when there's no WAAPI. Fix the constant's comment. | CR1.2 |
| F3 | A pick whose preload fails late gets only what's left of the poll's 10 s timer. `load` arms `requestTimeoutId` **before** `await preloaded`; the preload has its own 10 s timeout that started earlier. If the preload resolves `null` late, the fallback `requestVenueScreenState` runs on a controller that is already (or nearly) aborted. | `components/venue-screen/VenueScreenClient.tsx:587` (timer), `:591` (`await preloaded`) | Introduced (Phase 7) | Low | The menu rests on a tile, the preload starts, the user picks; the preload fails after ~9–10 s (slow network, then an error). The fallback fetch aborts at once or almost at once → "Refresh timed out. Keeping the last venue screen live.", a counted failure, the old screen stays until the retry. (If the API simply hangs, the old code times out at 10 s too, so that case is no worse.) | Arm the 10 s timer only after the preload has settled, so a fallback request always gets the full 10 s; `activeController` is still set before the await, so `pollNow` can't start a second request. | CR1.3 |

Checked and fine: both shells' `withIntroSkipped` (Kotlin and TS twins, an existing `intro=` is left alone); Fire OS
crash restart (`onRenderProcessGone` → `recreate()` saves `STATE_RESTART_URL` and no WebView state, so the restart
loads with `intro=skip`); "Can't connect." retries and network-return reloads (`load(pendingUrl)` skips); Vega's first
`load(START_URL, true)` is the only intro-playing load; `/tv-app` with a remembered venue forwards `intro=skip` (the
query is intact on that path); `readTvPerfFlags` never remembers `skip`.

#### Phase CR1.1 — Shell-menu venue change keeps `intro=skip` (F1)

**Done 2026-12-18** (`searchWithoutChange` in `lib/tvPerf.ts`; handoff `docs/TV_APP_SMOOTHNESS_PHASE_CR1_1_HANDOFF.md`).
Sonnet 5.5 / medium. Branch `feat/tv-smoothness`; commit locally, don't push (Ship pushes).

Context: D4 says the intro plays only when the TV app is opened, never after a venue change. Both shells open the
connect page as `<START_URL>?change=1&intro=skip` for Menu → Change venue (`native-tv/.../TvPolicy.kt`
`changeVenueUrl` + `withIntroSkipped`; `native-tv-vega/src/policy.ts` the same). The page's start effect in
`components/venue-screen/TvConnectScreen.tsx` (~line 244) calls `readTvPerfFlags()`, then for `change` does
`forgetTvVenueId()` and `window.history.replaceState(null, "", window.location.pathname)`, dropping `intro=skip`. When the
TV pairs, `goToDisplay` (~line 203) opens `withTvDebugParams(tvDisplayHref(venueId))`, and `withTvDebugParams`
(`lib/tvPerf.ts`) reads only the current URL and the stored flags, and `skip` is never stored.

1. In `lib/tvPerf.ts` add a pure, exported helper, e.g. `searchWithoutChange(search: string): string`, that removes
   only the `change` param and returns the rest (`""` when nothing is left, else `?a=b…`).
2. In `TvConnectScreen.tsx` replace the `replaceState` call with
   `window.history.replaceState(null, "", window.location.pathname + searchWithoutChange(window.location.search))`.
   Nothing else changes: a fresh `/tv-app` (no `intro`) still opens the display with the intro.
3. **Test that must fail before the fix:** in `tests/tv-perf-contract.test.ts` (or a new
   `tests/lib.tvPerf-change.test.ts`): `searchWithoutChange("?change=1&intro=skip&tvperf=1")` is `"?intro=skip&tvperf=1"`,
   `searchWithoutChange("?change=1")` is `""`; and a source check that `TvConnectScreen.tsx` no longer calls
   `replaceState(null, "", window.location.pathname)` alone (it fails today). Optionally, in keyboard test mode from a
   scratchpad clone with mocked routes: open `/tv-app?change=1&intro=skip`, pair by display code (mock
   `/api/tv-app/display-code`), and check the display URL has `intro=skip`.
4. `npm run test`, `npm run lint`, `npx tsc --noEmit`. No shell change, no store build.

#### Phase CR1.2 — The CSS failsafe never cuts a late intro (F2)

**Done 2026-12-18** (handoff `docs/TV_APP_SMOOTHNESS_PHASE_CR1_2_HANDOFF.md`). Departure from step 1, same effect: the
failsafe is detected by the cover's computed style (`visibility: hidden` or `opacity < 1` = its fade has begun) and
switched off with `root.style.animation = "none"`, not `getAnimations()` / `CSSAnimation.cancel()`, so it needs no API
newer than WAAPI itself. The late-start check also runs before `play()`, so a page hydrated after the fade began never
starts the video. Test in `tests/venue-screen-review-fixes.test.ts` ("intro stinger fail-safes").
Opus 5.5 / high. Branch `feat/tv-smoothness`; commit locally.

Context: `components/venue-screen/TvIntroStinger.tsx` renders a server-side navy cover with class
`animate-stinger-cover-failsafe` (`tailwind.config.ts` ~line 248: `0.4s ease-out 6s forwards`, ending at
`opacity: 0; visibility: hidden`). That CSS clock starts at first paint, before hydration. The effect (after hydration)
waits up to `STINGER_START_TIMEOUT_MS` (1.5 s) for `playing`, then schedules a compositor fade
(`root.animate(..., { delay: T_OUT*1000, duration: (T_REVEAL_END−T_OUT)*1000, fill: "forwards" })`, `exit.currentTime =
video.currentTime*1000`) and a hard stop `STINGER_HARD_STOP_MS` (4.4 s) from `playing`. A WAAPI animation outranks the
CSS one for `opacity` **only while it is in effect** (`fill: "forwards"` has no backwards fill, so during its delay the
CSS animation still drives opacity), and it never touches `visibility`. So if `playing` comes later than ~2.6 s after
first paint, the cover fades at 6.0 s and vanishes at 6.4 s mid-intro.

1. In `onPlaying`, before scheduling the exit, find the failsafe:
   `root.getAnimations?.().find((a) => a instanceof CSSAnimation && a.animationName === "stinger-cover-failsafe")`
   (guard `typeof root.getAnimations === "function"` and `typeof CSSAnimation !== "undefined"`).
   - If it has already begun its fade (`Number(a.currentTime) >= STINGER_COVER_FAILSAFE_MS`) or finished: don't play;
     `fadeOut("late start")` (it pauses the video in `finish`).
   - Otherwise, when `root.animate` exists, `a.cancel()` after the exit is scheduled: from here the compositor-run exit
     (with `fill: "forwards"`) is the failsafe; it still runs if the main thread stalls. Without WAAPI (the timer
     fallback) leave the CSS failsafe on.
2. Fix the comment on `STINGER_COVER_FAILSAFE_MS` in `stingerTimeline.ts` (it counts from first paint, not from the
   effect) and the header comment in `TvIntroStinger.tsx`.
3. Don't change D7's other rules: no `playing` in 1.5 s → 300 ms fade; `error` / early `stalled` → fade; hard stop;
   reduced motion path; `intro=0` / `intro=skip` paths.
4. **Test that must fail before the fix:** in `tests/venue-screen-intro-stinger-contract.test.ts`, a source check that
   `onPlaying` cancels the `stinger-cover-failsafe` animation and handles the late-start case (fails today). Then a
   browser check (Playwright from a scratchpad clone, no `.env.local`, state API mocked): delay the page's JS chunks by
   ~3 s with `page.route`, open a display with the intro, and sample the cover's computed `opacity` / `visibility` and
   the video's `currentTime`: the cover stays opaque until the video reaches `T_OUT` (3.4 s) and is gone by the hard
   stop. Also the fast path (no delay) is unchanged, and a 7 s JS delay ends with the CSS failsafe (no video sound
   after the cover is gone).
5. `npm run test`, `npm run lint`, `npx tsc --noEmit`. Record the browser numbers in the handoff.

#### Phase CR1.3 — A failed preload's pick gets a full request (F3)

**Done 2026-12-18** (inline, no helper; handoff `docs/TV_APP_SMOOTHNESS_PHASE_CR1_3_HANDOFF.md`).
Sonnet 5.5 / medium. Branch `feat/tv-smoothness`; commit locally.

Context: `components/venue-screen/VenueScreenClient.tsx` `load` (~line 583) creates `controller`, sets
`activeController`, arms `requestTimeoutId` (10 s, `VENUE_SCREEN_FETCH_TIMEOUT_MS`), then `await preloaded` (from
`preloader.take(url)`, `lib/tvScreenPreload.ts`; the preload has its own 10 s cap in `useTvScreenPreload.ts`). When the
preload resolves `null` late, the fallback `requestVenueScreenState(url, controller.signal)` has little or no time left.

1. Move `requestTimeoutId = window.setTimeout(() => controller.abort(), VENUE_SCREEN_FETCH_TIMEOUT_MS)` to just before
   the fallback request, i.e. after `const early = preloaded ? await preloaded : null; if (!active) return;`, and only
   when `early` is null. Keep `activeController = controller` before the await (so `pollNow` doesn't start a second
   request) and the `finally` clean-up as is.
2. **Test that must fail before the fix:** simplest is to lift the "preload, else request with its own timeout" step
   into a pure helper in `lib/tvScreenPreload.ts` (e.g. `resolvePickedState(preloaded, request, controller, timeoutMs)`)
   and test it in `tests/lib.tvScreenPreload.test.ts` with fake timers: a preload that resolves `null` at 9.9 s → the
   fallback's signal is **not** aborted and its timer is a full 10 s. If you keep it inline, use a source check plus
   the existing poll tests. Takeover and same-screen tests from Phase 7 still pass.
3. `npm run test`, `npm run lint`, `npx tsc --noEmit`.

## Cost estimate

| Item | Estimate |
|---|---|
| Video download | ~2 MB per app open with an empty cache; cached after. Even 100 uncached opens a day is ~6 GB a month, inside the plan's included bandwidth: ~$0. |
| Preload requests | ~1 GET per rested menu tile; negligible next to each TV's poll. |
| Readout | Client-only, no requests. |
| Store releases | One Fire OS and one Vega release (no fee). |

## Open questions for Andrew

1. Phase 11 (after Ship) needs you at a TV with the older Fire OS stick for ~30 minutes, with ADB debugging on. When
   suits you? (The Vega stick waits until you have it, D10.)
2. D5: the video replaces the canvas intro on the Silk Display URL and dashboard Expand too. Say if you'd rather keep
   the canvas there.
3. ~~Phase 2 on its own, or folded into Phase 11?~~ **Answered 2026-12-18: fold it into Phase 11 (D12).**
