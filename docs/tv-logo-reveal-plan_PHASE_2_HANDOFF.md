# TV logo reveal: Phase 2 handoff (2026-12-29)

## For Andrew
The Spotlight reveal with the warm chime is built for the website, and the explosion video is gone. On slow Wi-Fi it now
plays whole instead of breaking up. **Nothing is live yet**: it ships with the TV app work. Nothing is needed from you.

One extra fix: on slow Wi-Fi, a bar's TV used to show the players' "Loading Venue Home" card before the logo. It now
waits on plain navy.

## For the next agent

**1. Next phase: Phase 3, the Fire OS app** (`native-tv/`), as written in `docs/tv-logo-reveal-plan.md`. Out of scope:
`native-tv-vega/` (Phase 4), any push, any store build.

**2. Starting state.** Branch `feat/tv-logo-reveal`, worktree `.claude/worktrees/tv-logo-reveal`, local commits only (this
phase is the commit titled "TV logo reveal Phase 2"). `origin/main` had not moved past `dd0d0710`. Nothing pushed or
deployed; no data, migration, env var or cron change.

**3. Decisions.** L1–L11 are all settled. L10 = A, Spotlight. L11 = 2, Warm, and it plays even where a venue's screen
sound is off. Don't ask again.

**4. Files.**
- `components/venue-screen/logoRevealTimeline.ts`: **the numbers to copy into Kotlin.** `REVEAL_TRACKS` (movements),
  `REVEAL_BOXES` (sizes and offsets on a 1920×1080 stage), `REVEAL_MIN_MS` 2500, `REVEAL_FADE_MS` 350,
  `REVEAL_CHIME_AT_MS` 1680, `REVEAL_PAGE_GRACE_MS` 4000, `REVEAL_MAX_MS` 15000, `REVEAL_HOLD_GLOW` (the slow glow while
  waiting), `REVEAL_STILL_MS` 1200 and `REVEAL_STILL_FADE_MS` 400. The "Web only" ones aren't for the apps.
- `components/venue-screen/TvLogoReveal.tsx`: the web player. Replaces `TvIntroStinger.tsx`.
- `public/brand/web/htc-reveal-{logo,bright,glow,glint}-v1.webp` (132,954 bytes together) and
  `htc-reveal-chime-v1.m4a` (9,322 bytes). Bundle these same files in the app. Made by
  `scripts/make-tv-reveal-art.mjs <dir>` and `scripts/make-tv-chime.mjs <dir>` (macOS).
- `lib/tvApp.ts` `notifyTvScreenReady()` calls the optional `window.HightopTV.screenReady()`, no arguments. Its only
  caller is `components/venue-screen/useTvScreenReady.ts`, two frames after the content mounts: in `VenueScreenClient`
  always, in `TvConnectScreen` only while the Connect view is up. Never while `/tv-app` is redirecting.
- `app/venue/[venueId]/screen/loading.tsx`: plain navy, so the display no longer inherits the players' loading card.
- `components/venue-screen/fx/fxMath.ts`: `FX_SEED`, `prog`, `easeOut`, `rng`, moved from the deleted
  `stingerTimeline.ts`. `isIntroDisabled` / `isIntroSkipped` moved to `lib/tvPerf.ts`.
- Deleted: `TvIntroStinger.tsx`, `stingerTimeline.ts`, `scripts/stinger-video/`, `render-stinger-video.mjs`,
  `encode-stinger-video.swift`, and the explosion's video, boom and shine files. Also `withIntroDisabled`, which nothing
  used (the plan said to move it).
- Rules updated: `CLAUDE.md` feature table (now two rows), hype plan §8, smoothness plan status, device checklist §F.
- Tests: `tests/venue-screen-intro-stinger-contract.test.ts` (rules; old file name kept because other docs name it),
  `tests/components.tv-logo-reveal.test.ts` (behaviour and the ready signal).

**5. Facts and traps.**
- **Easing.** A track's bezier covers the whole track and the stops between are linear. On Android: one `ValueAnimator`
  or `ObjectAnimator` with a `PathInterpolator` and `Keyframe`s at the `at` values (their own interpolator linear). The
  glint has a middle stop at 0.35 of *eased* progress, not of time.
- **The light band.** `band` moves then turns; `bright` turns then moves. An Android `View` always turns first and moves
  last, so `band` maps directly, but `bright` must move along the turned axis: for its `x` and `rotate` −18°,
  `translationX = x·cos(18°)` and `translationY = −x·sin(18°)`. Both share easing and timing. Check with a screenshot at
  1,300 ms: the logo must not look doubled at the band's edge.
- Nesting is glow | logo > (picture, band > bright, glint). The logo's scale and opacity carry its children, and the band
  must clip its child.
- The page can say "ready" more than once per app run (Connect screen, then the display; Try demo too), and a late one from
  the previous page is possible. The signal has no data, so `load()` must reset "ready" (plan Phase 3 step 5).
- A page whose venue is gone never says "ready". `REVEAL_PAGE_GRACE_MS` covers it.
- `tests/tv-app-contract.test.ts` "uses the same UA token, bridge name and bridge methods" lists the three methods both
  sides have, and separately pins `screenReady` on the web side. Move `screenReady` into the shared list when `TvBridge`
  gets it.
- Until Phase 3 ships, apps on TVs still open the first load without `intro=skip`, so they show the web reveal.
- The worktree now has its own `node_modules` (a copy of a sibling's with the same lockfile; git-ignored).

**6. Build, run, test.** `npx vitest run`, `npm run lint`, `npx tsc --noEmit`.
Verified in desktop Chrome at 1920×1080 on a production build in a scratch copy with no `.env.local`, using a test page
that renders the real `VenueScreenClient` with a demo state:

| Case | Result |
|---|---|
| Full speed | Starts at 0.12 s, whole, no late frames of 172 |
| 5 / 2.5 / 1.2 Mbps, empty cache | Starts at 1.3 / 2.3 / 4.6 s, whole; 1 / 0 / 0 late frames of about 171 |
| 0.4 Mbps | Starts at 13 s; still running when the check stopped |
| A picture missing | Cleanly skipped, gone 0.4 s after mounting |
| Page frozen for 1.5 s mid-reveal | Kept moving (77 different frames) |
| `intro=0`, `intro=skip` | No reveal, no pictures downloaded, ready signal sent |
| Reduced motion | Still logo 1.2 s, no sound |
| `/tv-app` | Ready signal once on the Connect screen; none while opening a remembered venue |

The final chime decodes to exactly the sound Andrew approved; the pictures look the same as the samples side by side.
**Not verified:** the real `/venue/…/screen` route with live data (only its loading screen was checked), sound to a
person's ear, Silk, and any real Fire Stick (Phase 5).

**7. Waiting on Andrew:** nothing.

**8. First steps.** Read `native-tv/README.md` and `MainActivity.kt` (`onCreate`, `load`, `reload`, `onResume`,
`onStop`), then write `RevealGate` and its unit tests before any view code. Model / effort: Opus 5.6 / high.
