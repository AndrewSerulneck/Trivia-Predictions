# TV app smoothness — Phase 8 handoff (skipped after measuring)

## For Andrew
Nothing needed fixing. I checked whether the TV screen still has long freezes (over 0.2 seconds) while it loads or
sits idle, on a computer slowed to a sixth and a twelfth of its speed (a Fire TV Stick is roughly in that range). While
the intro plays and while the screen sits idle there are none. The only slow moment is the page starting up, before the
intro begins, behind a plain navy screen, so nobody sees a stutter. No code changed. Not live (nothing to ship from
this phase).

## For the next agent
- **Result:** Phase 8 skipped with evidence; plan updated (status line, phase row, Phase 8 note, open question 3).
- **How measured:** scratchpad copy of the repo (rsync excluding `.env*.local`, `.git`, `/native`, `/native-tv`,
  `/native-tv-vega`, `.next`; `node_modules` copied with `cp -c -R`), dummy `NEXT_PUBLIC_SUPABASE_URL` /
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.production.local`, a throwaway page
  `app/venue/[venueId]/screen/check/page.tsx` rendering `VenueScreenClient` from a `tests/fixtures/venue-screen/auto-golden.json`
  fixture (`?fx=<name>`, `?intro=skip`), `next build --webpack` (production uses webpack; a Turbopack build gives
  different chunks) and `next start -p 3102`. Playwright Chromium 1920×1080, TV user-agent, cookies `tp_user_id` /
  `tp_venue_id`, `/api/venue-screen/state` mocked at 200 ms, CDP CPU throttling set before navigation, `longtask` and
  `long-animation-frame` observers from an init script, video `playing` time captured. 6 s load window + 30 s idle.
- **Numbers (21 opens):** idle 30 s: 0 tasks ≥ 50 ms on every screen at ×6 and ×12. During the intro (from `playing`
  for 4.4 s): none at ×6; one 74–82 ms task at ×12 on Live Trivia question (the reveal's end). Before the intro: ×6 one
  task of 231–305 ms (webpack runtime evaluating the shared chunks), video `playing` at 552–670 ms; ×12 two or three of
  211–320 ms (script evaluation, then hydration via the React scheduler's `MessagePort`), `playing` at 1.19–1.31 s.
- **Facts:** the page loads ~1.2 MB of JS; the biggest chunks are React/Next and the Supabase client (from the root
  layout), shared by every page. `TvIntroStinger` calls `play()` on mount (after hydration), and the 1.5 s start
  timeout starts then, so start-up tasks can't trigger a skip. Phase 6's per-second clock render is cheap (no task
  ≥ 50 ms in idle even at ×12).
- **Not verified:** a real stick (Phase 11; Phase 2 was folded into it on 2026-12-18, plan D12), Silk / Vega WebViews,
  video download time on a slow network.
- **Branch / commits:** `feat/tv-smoothness`, local, not pushed; this phase adds one docs-only commit.
- **Next:** CR1, `/code-review` at high of `git diff 0fc8a4c0..HEAD` on `feat/tv-smoothness` (website, `native-tv/`,
  `native-tv-vega/`); findings become CR1.x phases in the plan. Model / effort: Opus 5.5 / high.
