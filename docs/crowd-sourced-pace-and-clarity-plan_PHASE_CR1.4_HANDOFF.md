# Crowd Sourced pace & clarity — CR1.4 handoff (a TV switched on late checks once for a game night)

**For Andrew:** a TV first switched on while a game night runs late into Live Trivia now shows the night, like the other
TVs. It checks once when it loads. That costs one small database read per TV start-up, and nothing on its updates. Not
pushed. Nothing needed from you.

**For the next agent (2026-12-21, Opus 5.5 / high, same session as CR1.3; Andrew: "Yes, add the check-once-on-load fix
before Ship", chosen over a read on every Live Trivia poll).** Small phase.
- **Changed:** `app/venue/[venueId]/screen/page.tsx` calls `getVenueScreenState(venueId, undefined, DEFAULT_TV_VIEW,
  true)`. That is the `nightOnScreen` argument the poll route sets from `keep=night`. The server render therefore reads
  Crowd Sourced once per page load, also under Live Trivia. Precedence (`selectVenueScreenState`) and the poll route are
  unchanged. A first paint with a night in play makes the client's `keepingNight()` true. Its first poll then sends
  `keep=night` and writes the `lib/tvNightKeep.ts` marker (CR1.3), so nothing else was needed in the client.
  Docs: plan status, phase table and § CR1.4. The standing-rule lines in `docs/crowd-sourced-tv-display-plan.md` and
  `docs/live-trivia-pregame-and-display-cleanup-plan.md` were updated, and the CR1.3 handoff's "Open" line now points here.
- **Cost:** one indexed `readTv` per TV page load, only while Live Trivia is active or in its last 15 minutes. At other
  times the read already happens. Polls are unchanged.
- **Tests:** new `tests/venue-screen-page-night-on-load.test.ts` (the page asks with `"auto", true`; it failed before the
  fix). New case in `tests/venue-screen-tv-night-keep.test.ts`: a first paint with a night and no marker asks with
  `keep=night` and writes the marker.
- **Verified:** see the commit's run of `npm run test`, `npm run lint` and `npx tsc --noEmit`. No browser run for this
  one-line server change. CR1.3's browser check covers the client path from a night on first paint.
- **State:** committed on `feat/crowd-sourced-pace-clarity`, not pushed. No migration, data, env or native change.
  `data/crowd-sourced/boards.json` stays untracked.
- **Next: Ship** (Sonnet 5.5 / medium): plan § Ship. Push once, open one PR, run `gh pr checks <n> --watch`, merge when
  green. Then a rehearsal game on a phone and a TV.
