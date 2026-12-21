# Crowd Sourced pace & clarity — CR1.3 handoff (the TV remembers a game night on screen)

**For Andrew:** a bar TV showing a game night that runs into Live Trivia now keeps the night after the Fire TV app
reloads or restarts, or after someone picks a screen in the TV menu. Before, that TV switched to Live Trivia for the rest
of the night while other TVs kept the night. After a reload it shows Live Trivia for about a second, then the night. Not
pushed. Nothing needed from you now. **One gap is still open, and it's your call:** a TV switched on for the first time
after Live Trivia starts, while a night runs late, shows Live Trivia. Fixing that means every TV at the bar checks for a
night on every Live Trivia poll (one small database read per poll, about once a second during questions). I haven't
built it. Say if you want it.

**For the next agent (2026-12-21, Opus 5.5 / high; Andrew: "Execute CR1.3").**

- **Changed:**
  - New `lib/tvNightKeep.ts`: `tvNightKeep(storage)` gives `remember(venueId, nightId, nowMs)`,
    `shouldKeep(venueId, nowMs)` and `forget(venueId)`. Key `hc:tv:night-on-screen:<venueId>`, value
    `{ nightId, atMs }`, ignored after `NIGHT_KEEP_MAX_MS` (6 h). A storage that is missing or throws reads as "no".
    `browserNightKeepStorage()` returns `window.localStorage`.
  - `components/venue-screen/VenueScreenClient.tsx` poll effect: `keepingNight()` = the last answer shows a night in play,
    **or** the marker. A request sends `keep=night` when `keepingNight()`. After each answer, a night in play renews the
    marker; an answer to a request that sent `keep=night`, with no night in play, forgets it. An answer to a request
    without it (a preloaded pick) never forgets. Debug fixtures (`debugMode`) never use the marker.
  - **A change from the plan's step 3:** while `keepingNight()`, a menu pick skips the preload (it is always made
    without `keep=night`) and asks at once with it: `if (picked) void load(keepingNight() ? null : preloader.take(url))`.
    The plan had accepted one poll of Live Trivia after a pick; this removes that flash. The pin in
    `tests/tv-screen-switching.test.ts` ("source pins") is updated to match.
  - Standing-rule lines: `docs/crowd-sourced-tv-display-plan.md` (§ Standing rules, the D140 bullet) and
    `docs/live-trivia-pregame-and-display-cleanup-plan.md` (the precedence paragraph) now name `lib/tvNightKeep.ts`.
  - Plan status line and CR1.3 "Done" note.
- **Not changed (step 4):** `lib/venueScreen.ts` precedence and the server's read gate (`nightOnScreen` in
  `app/api/venue-screen/state/route.ts`). **Cost:** as Phase 2b estimated. Only a TV that showed the night sends
  `keep=night`. A stale marker costs at most one extra Crowd Sourced read, then the TV forgets it.
- **Tests (each failed before the fix):** `tests/lib.tvNightKeep.test.ts` (8, with a Map-backed storage: keep, reload,
  6 h expiry, renew, forget, other venue, garbled value, throwing or missing storage).
  `tests/venue-screen-tv-night-keep.test.ts` (8, renders `VenueScreenClient` with a mocked `fetch`: the first request
  after a reload under Live Trivia sends `keep=night`; answers renew the marker; a keep answer with no night forgets it;
  a failed request forgets nothing; another venue's marker is ignored; a pick while keeping asks with `keep=night` and
  never shows Live Trivia; a debug fixture leaves the marker alone). Its screen checks use the header's "Crowd Sourced"
  chip. The night's own screen loads through `next/dynamic` in real time and was flaky under load.
- **Verified:** `npm run test`: 730 files passed, 1 skipped. `npm run lint` and `npx tsc --noEmit` are clean.
  Browser check in a scratchpad clone (`/private/tmp/claude-501/s/262311291848/scratchpad/tv-keep`, no `.env.local`,
  dummy Supabase vars, a throwaway `app/venue/[venueId]/screen/check/page.tsx` that renders Live Trivia from the server,
  `next dev -p 3117`, now stopped). Script: `/private/tmp/claude-501/s/262311291848/scratchpad/tv-keep-check.mjs`,
  Playwright with the TV user agent and `/api/venue-screen/state` mocked. Results:
  - (A) A night on Auto writes the marker.
  - (B) A reload under Live Trivia paints Live Trivia first (server-rendered), sends `keep=night` on its first request,
    and shows the night (screenshot `/private/tmp/claude-501/s/262311291848/scratchpad/tv-keep-B-after-reload.png`).
  - (C) When the night ends, one keep request comes back as Live Trivia, the marker is cleared, and later polls are plain.
- **Unverified:** a real Fire TV stick (Silk and Vega WebViews keep `localStorage` across an app restart: assumed, and
  `lib/tvApp.ts` already relies on it for the venue id).
- **Open (plan step 5), for Andrew:** a TV first switched on after Live Trivia starts, while a night runs late. It needs
  the server to read "a night in play here" on every Live Trivia poll from every TV. Ask before building.
- **State:** committed on `feat/crowd-sourced-pace-clarity`, not pushed. No migration, data, env or native change.
  `data/crowd-sourced/boards.json` stays untracked.
- **Next: Ship** (Sonnet 5.5 / medium): plan § Ship. Push once, open one PR, run `gh pr checks <n> --watch`, merge when
  green. Then a rehearsal game on a phone and a TV; also reload the TV during a night under Live Trivia, if one can be
  set up.
