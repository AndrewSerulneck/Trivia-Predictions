# TV app smoothness: CR1 handoff (code review of the whole plan)

Plan: `docs/tv-app-smoothness-plan.md` (findings table and phase details under **CR1 findings (2026-12-18)**).

## For Andrew

The code review of the whole plan (the website and both TV apps) is done. It found **three small problems, all on
the website**. The TV apps themselves are fine, so the Fire OS update already in Amazon's review (1.1.1) can stay as it
is, and the Vega build (1.1.2, build 4) doesn't need rebuilding. Nothing is live yet and nothing was changed except the
plan. **Nothing urgent:** no security hole, no lost picks, no wrong points.

The three problems:
1. **Changing venue from the TV app's own menu plays the intro**, though you asked for the intro only when the app
   is opened. (That menu appears when the page itself can't answer the ☰ button, e.g. on the connect screen.)
2. **On a slow first open, the intro can be cut off part-way** by the safety fade that makes sure a TV never gets
   stuck on it. It's likeliest on a stick's first open after an update. Fix: switch the safety fade off once the
   video is actually playing, since the video's own fade does that job then.
3. **On a slow network, picking a screen from the menu can show "Refresh timed out."** more readily than it should.

They're written up as fix phases **CR1.1, CR1.2 and CR1.3. They wait for your OK.** After them comes Ship (one PR to
the website), then the store releases, then your TV session (Phase 11).

## For the next agent

### 1. Next goal and scope
Do **CR1.1 → CR1.2 → CR1.3** once Andrew OKs them (each phase's steps are in the plan, "Phase CR1.1/2/3"), then
**Ship** (one PR for Phases 3–8 + CR1 + CR1.1–CR1.3; `gh pr checks <n> --watch`; merge), then **Release**.
Out of scope: any shell change (`native-tv/`, `native-tv-vega/`): CR1 found none needed. Phase 11 (the TV session) waits
for Ship.

### 2. Starting state
- Branch `feat/tv-smoothness`. Everything after `519a6e7b` (Phase 1, merged in PR #99, merge `6a3078a9`) is local and
  unpushed: Phases 3–7, the Phase 8 skip note, the D12 note, and this CR1 commit.
- No data changes, no migrations, no env vars, no deploys in CR1.
- Fire OS 1.1.1 (vc6) is in Amazon review (submitted 2026-12-18). Vega 1.1.2 (b4) is built, held for Release.

### 3. Decisions
- D11 (Andrew): store builds only after this review and its fixes. Since CR1.x touches no shell, Release = upload Vega
  b4 as built; Fire OS needs no new version (vc6 stays in review).
- D4 (Andrew): the intro plays only when the TV app is opened. F1 is a hole in it.
- D7 (planner): fail open. CR1.2 must keep every fail-open path (start timeout, error, hard stop, CSS failsafe until
  the compositor exit takes over, and whenever there's no WAAPI).

### 4. Files
CR1 changed only `docs/tv-app-smoothness-plan.md` (status line, phase table rows CR1.1–CR1.3, findings table, phase
details) and this note. The code the fixes touch:
- F1: `components/venue-screen/TvConnectScreen.tsx` (start effect ~line 244–259, `goToDisplay` ~203), `lib/tvPerf.ts`
  (`readTvPerfFlags`, `withTvDebugParams`, `withTvIntroSkipped`).
- F2: `components/venue-screen/TvIntroStinger.tsx` (`onPlaying` ~107, cover `className` ~197),
  `components/venue-screen/stingerTimeline.ts` (`STINGER_COVER_FAILSAFE_MS` ~37), `tailwind.config.ts` ~248.
- F3: `components/venue-screen/VenueScreenClient.tsx` (`load` ~583–630), `components/venue-screen/useTvScreenPreload.ts`,
  `lib/tvScreenPreload.ts`.

### 5. Facts and traps
- The review was `/code-review high` on `0fc8a4c0..HEAD`; I checked each finding by reading the code (paths above).
- F2 on a real stick is **plausible, unverified**: the timing logic is certain from the code, but how late `playing`
  comes on a cold Fire TV open hasn't been measured (Phase 11 will see it with `?tvperf=1`: "intro mounted" vs
  "intro start" marks).
- A WAAPI animation with `fill: "forwards"` doesn't apply during its `delay`, so the CSS failsafe still drives opacity
  then; and WAAPI here never sets `visibility`, which the CSS keyframe's end does.
- F3: if the API simply hangs, the old code also shows "Refresh timed out." after 10 s; the bug only bites when the
  preload fails late and a fresh request would have worked.
- Things checked and fine are listed under the findings table in the plan (shell `withIntroSkipped` twins, Fire OS
  crash restart, retries, Vega first load, `/tv-app` with a remembered venue).

### 6. Build, run, test
`npm run test`, `npm run lint`, `npx tsc --noEmit` (never typecheck and build together). Browser checks from a
scratchpad clone with no `.env.local` and mocked routes (dev and live share one database; Andrew runs `next dev` on
:3000, don't use or kill it). Keyboard test mode: `localhost:<port>/tv/<venue>?tvtest=1`. CR1 itself ran no tests (doc
change only).

### 7. Open questions for Andrew
- OK to do CR1.1–CR1.3? (Awaiting.)
- Still open from before: watch the intro video (Phase 3); a time for the Phase 11 TV session after Ship.

### 8. First steps
On Andrew's OK: CR1.1 (Sonnet 5.5 / medium): add `searchWithoutChange` to `lib/tvPerf.ts`, write its failing test,
use it in `TvConnectScreen.tsx`. Then CR1.2 (Opus 5.5 / high), then CR1.3 (Sonnet 5.5 / medium), committing after each.
