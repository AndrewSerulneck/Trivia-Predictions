# TV app smoothness — Phase 1 handoff

**For Andrew:** Added a hidden readout of frame rate, stalls and press-to-screen times on the TV display. It shows only
when the address has `?tvperf=1`, so nothing changes for anyone else. `?tvsound=0` mutes the intro to test sound. Phase 2
needs you at a TV with both sticks (~30 min; Fire OS: ADB debugging on; Vega: developer mode).

**What changed (files):** `lib/tvPerf.ts` (flags in URL + sessionStorage, `withTvDebugParams`, `tvPerfMark` event log, all
inert without `tvperf=1`); `components/venue-screen/TvPerfReadout.tsx` (corner panel; app version, viewport/DPR, fps,
worst frame, long tasks, press→frame median/p95, pick→shown, heap, last 12 events; no requests; also `console.info("[tvperf] …")`
for `adb logcat`); mounted in `VenueScreenClient.tsx`; marks in `TvIntroStinger.tsx` (mounted, start + canvas size, tagline
+ shine, silent, skipped, done), `ScreenTransition.tsx` ("shown"), `VenueScreenClient.tsx` ("pick");
`TvConnectScreen.tsx` / `TvChangeVenue.tsx` forward `tvperf`/`tvsound`/`intro` to the display URL;
`tvsound=0` stops the intro creating its `Audio` elements. Test: `tests/tv-perf-contract.test.ts`.

**Verified:** `npm run test` (10,231 pass), `npx tsc --noEmit`, `npm run lint` clean. Not browser-checked; do that first in Phase 2.
The intro's "hard stop fired" mark from the plan was dropped: the stinger contract test pins `setTimeout(finish, …)`
verbatim, so "intro done" minus "intro start" shows it instead.

**State:** branch `feat/tv-smoothness` from `origin/main` (0fc8a4c0); shipped in one PR (see the PR for the merge). No data, env or store changes.

**Next agent (Phase 2, Opus 5.5 / high):** follow "Phase 2" in the plan. Sticks load the flag via debug builds: Fire OS
`npm run fire-tv:dev` with `-PtvStartUrl=https://play.hightopchallenge.com/tv-app?tvperf=1`; Vega: temporarily edit
`START_URL` in `native-tv-vega/src/config.ts` (never commit). Flags persist in sessionStorage across the `/tv-app` → display hop.
Open for Andrew: when he can do the 30-minute session; D5 (video also replaces canvas on Silk/Expand).
