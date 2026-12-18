# TV app smoothness — Phase 5 handoff

## For Andrew
The TV app's intro now plays only when someone **opens the app**. Reload, Change venue, an automatic restart after a
crash, a "Can't connect." retry, and coming back after 5+ minutes away all skip it. The Silk Display URL and dashboard
Expand are unchanged. **Not live yet for the website half** (it ships at Ship with the rest of the branch; until then the
live site ignores the new flag, which is harmless).
- **Fire OS 1.1.1 (versionCode 6): submitted to Amazon, in review.**
- **Vega 1.1.2 (build 4): built and validated, NOT submitted.** I couldn't find the way into the app's release tracks in
  Amazon's console (the app list has no link in; "Add Upcoming Version" in the list menu is the known-broken one).
  Needs you: open the app in the console → Release Tracks → Vega OS → Add Upcoming Version, upload
  `~/Library/Application Support/Hightop Challenge/releases/fire-tv/hightop-challenge-tv-vega-1.1.2-b4.vpkg`
  (sha256 `f8fb26688c85eb4c98a0b5cfb911ae65d2de49c1e65898febbde76211322ceba`), or tell an agent the URL of that page.
- Plan revised (D10): real-stick testing now uses only the older Fire OS stick; Vega checks wait until you have that stick.

## For the next agent
1. **Next:** Phase 6 (remote menu, Opus 5.5 / high), or Phase 2 baseline when Andrew is at the Fire OS stick. Out of scope here: menu/switching.
2. **State:** branch `feat/tv-smoothness`, local only (3 commits ahead of origin: Phase 5 code, Fire TV 1.1.1 (vc6) bump, Vega 1.1.2 bump). Vega bump (`native-tv-vega/src/config.ts` 1.1.2 / build 4, `package.json`, `package-lock.json` lines 3 and 9) is committed with this note. No data/migration/env/deploy.
3. **Decisions:** skip is the new value `intro=skip`, not `intro=0` (which also silences Crowd Sourced sound; `VenueScreenClient` `thumbnail` prop now owns silence). `intro=skip` is never stored in sessionStorage (`readTvPerfFlags`). First-ever pairing on a fresh install still plays the intro (only the menu's Change venue skips). D10 (older stick only) recorded in the plan.
4. **Files:** `lib/tvPerf.ts` (`withTvIntroSkipped`, `INTRO_SKIP`), `useTvMenu.ts` (Reload = `location.replace(withTvIntroSkipped(href))`), `TvChangeVenue.tsx`, `stingerTimeline.ts` (`isIntroSkipped`), `app/venue/[venueId]/screen/page.tsx`, `VenueScreenClient.tsx`; shells: `MainActivity.kt` (`load(url, appOpened)`, `reload()` reopens), `TvPolicy.kt` / `native-tv-vega/src/policy.ts` (`withIntroSkipped`), `native-tv-vega/src/App.tsx`. Docs: plan, `venue-display-hype-and-intro-stinger-plan.md` §8.
5. **Traps:** `/tv-app` forwards `intro` via `withTvDebugParams`. Fire OS release script stops while a release is in review (vc6 now is). Amazon Vega console: see "Needs you". `native-tv-vega` `package.json` isn't what the build stamps (config.ts is), but keep them equal.
6. **Verified:** `npm run test` 10,237 pass, lint and `tsc` clean, Kotlin `testDebugUnitTest` and release build pass, Vega `build.sh Release` + `vpt validate` (1.1.2, build 4). **Unverified:** any real stick; Vega on a Virtual Device; that Reload really skips the intro on a TV (test locally: `localhost:3000/tv/<venue>?tvtest=1`).
7. **Open for Andrew:** Vega submission; Phase 2 session (Fire OS only); watch the video.
8. **First steps:** commit state is clean; at Ship, push once, PR, `gh pr checks --watch`, merge, then record Fire OS vc6 / Vega b4 approval.
