# Fire TV plan — Phase 13 handoff (Vega OS app)

**Date:** 2026-11-29 · **Model:** Claude Opus 5.5 (the plan's model).

## Summary for Andrew

- The Vega version of Hightop Challenge TV is written and tested as far as possible without Amazon's tools. It isn't
  built, has never run on Vega, and nothing is live or submitted. It's on a local branch.
- **Problem: Vega has no way for an app to keep the screen on.** Amazon staff say that's intentional and not planned to
  change. The one known trick is to loop silent audio, which Amazon doesn't officially support. It's built with an
  on/off switch. It may fail review, stop working, or not last a whole night. One developer's app closed by itself after
  about 33 minutes, cause unknown.
- **Needs you:** (1) OK to install Amazon's Vega SDK (Phase 13.1); (2) a decision on D42, best made after a stick test.
  Hold off buying a stick until 13.1 has run on the Virtual Device.

## For the next agent

### 1. Next phase
**Phase 13.1** (Opus 5.5 / high): install the SDK, build the `.vpkg`, run it on the Virtual Device. Out of scope: store
submission, a real stick (Phase 14), and changes to `native-tv/`. The plan's main line still waits on Phase 5.

### 2. Starting state
- Branch `feat/fire-tv-vega` from `main` `92e57051`, one local commit, not pushed, no PR.
- `CLAUDE.md` and `AGENTS.md` were already modified in the working tree before this phase (the "name the next phase" rule).
  They aren't this phase's changes and aren't in its commit.
- No database, env var, cron, website or Fire OS app change. No data touched.
- Nothing installed on the Mac. `~/vega` doesn't exist. Not released to any store (there is no build).
- Cost: $0 recurring. The shell makes no requests of its own; the page is the one Fire OS loads.

### 3. Decisions
- Andrew asked for Phase 13 by name on 2026-11-29, before Phases 5 and 12 (D41 order).
- D42 is open. Agent's recommendation: test first; don't submit a build that can't hold the screen for a game night.
- The SDK install (read in full first; private `HOME`, telemetry off, no VS Code extension) was refused by the session's
  auto-mode permission check. It wasn't retried another way. Ask Andrew.
- Bridge: injected before the page runs with the venue inside, so `lib/tvApp.ts` needs no change (the plan expected one).
  It's fixed per WebView, skips iframes, and its messages carry a secret the page can't read.
- UA: Vega's `userAgent` prop replaces the whole string and the default can't be read, so the base is a fixed string.
- `allowSystemKeyEvents` off: with it on the WebView consumes Back.
- A new WebView per load (`key`): setting the same URL again loads nothing. History therefore starts at 1.
- No renderer-crash handling: Vega exposes no such event.
- No privileges asked for. `net-info` would prompt the user and only adds Wi-Fi details.
- Version 1.0.0, build 1. Vega build numbers are independent of the Fire OS versionCode (Amazon docs). Same package id.

### 4. Files
- `native-tv-vega/` (new): see its `README.md`. `package-lock.json` pins Amazon's npm packages (SDK 2.0, RN 0.83).
- `tests/tv-vega-contract.test.ts` (rules, bridge against the real `lib/tvApp.ts`, manifest) and
  `tests/tv-vega-app.test.ts` (shell behavior, native modules faked).
- `vitest.config.ts`: a small plugin gives `react-native` and `@amazon-devices/*` empty modules to mock.
- `tsconfig.json`, `eslint.config.mjs`: exclude `native-tv-vega`.
- `docs/fire-tv-app-plan.md`: D42, rows 13 / 13.1 / 14, Phase 13.1, Andrew's Phase 14 console steps.

### 5. Facts and traps
- Keep-awake sources: community.amazondeveloper.com threads 24512 (Amazon reply 2025-10-15), 28610 (2026-06-24 and
  07-07), 29861 (2026-10-29), and oss.boothwall.com/blog/vega-os-screensaver-keep-awake. Reported not to work: Wake Lock and
  audio or video inside the WebView, `DisplayManager`, media-controls, the User Engagement API. Reported to work: `AudioPlayer` (w3cmedia),
  tried on one Stick HD with Vega OS 2.0, duration not stated. The player fails on `file://` URLs. Settings has no "Never".
- Amazon's pre-submission tests expect no app audio session over the screensaver or Home; the loop stops in background.
- The web keep-awake hook stands down in the TV app and shows "native" there; with the switch off, nothing holds the screen.
- `react-native-kepler`'s `TimeoutManager` is not keep-awake (it's about backgrounded apps).
- Docs change often. Use `developer.amazon.com/docs/vega/2.0/…html`; the `.md` links 404.
- `native-tv-vega/tsconfig.json` must not `extends` a package: the repo doesn't install them and Vitest reads that file.
- Don't run `npm install` in `native-tv-vega/` (iCloud). `scripts/build.sh` copies it to `~/Library/Caches/` first.
- Submission (confirmed 2026-11-29): a listing with a live Fire OS release shows an empty Vega track; **Create a release**
  there. `npm run fire-tv:release` is Fire OS only; whether Amazon's API covers the Vega track is unchecked.

### 6. Verification
Done: `npm run test`, `npm run lint`, `npx tsc --noEmit`; type-check against Amazon's real npm packages and a Metro bundle
in a scratch copy; six deliberate breakages of `App.tsx`. Five were caught at once; the sixth (an error arriving in
the background) wasn't, so a test was added, and it fails on that breakage. `silence.mp3` reads as 300 s in `afinfo`.

Also, with `/verify`: the real `/tv-app` page in Chromium (scratch clone, no `.env.local`, APIs mocked, our UA and injected
bridge), 9 of 9: a remembered venue skips Connect; Try demo and going back are reported; a display code posts the venue
and opens the display; `?change=1` clears it. Chromium counts its blank first page in `history.length` (3 in the demo, not
2); if Vega does too, Back on a reloaded demo would go to a blank page. Check it in 13.1 (`historyDepth` in `App.tsx`).

**Unverified (everything native), check in 13.1 and then on a stick:**
1. It installs and opens; the manifest passes `vpt validate`; the services listed are enough.
2. The injected bridge runs before the page's own scripts (a remembered venue skips Connect; `isTvApp()` is true).
3. `onShouldStartLoadWithRequest`: called for iframes? For subresources (then it would block fonts or Supabase)? For redirects?
4. Order of `onHttpError` / `onLoadStart` / `onLoad` for a 503; whether `onError` carries the URL. Expired certificate.
5. Menu and OK reach `useTVEventHandler` while the WebView has the focus; Back from Try demo, Connect and display; focus on Retry.
6. The on-screen keyboard for the display code, and that Back closes it without leaving the app.
7. Home and return (under and over 5 minutes): no requests while away. HDMI off. Alexa over the app.
8. Keep-awake for 60+ minutes; then a whole evening on a stick. Intro stinger sound together with the silent loop.
9. Overlay sizes assume a 1920-wide layout (Fire OS dp doubled). Display smoothness on a stick.

### 7. Waiting on Andrew
OK to install the Vega SDK; D42; a Vega stick (later). Still open from before: Phase 5 (1.0.1 live, a Fire OS stick), 8c.

### 8. First steps
Get the OK, read `native-tv-vega/README.md`, install the SDK, `native-tv-vega/scripts/build.sh Debug`, then the §6 list.
