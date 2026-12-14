# TV remote control: Phase 9 handoff (code review of Phases 3–8)

**Date:** 2026-12-14 · **Model:** Claude Opus 5.5 / high, as the plan names.

## For Andrew

- **What happened:** a code review of everything built in Phases 3–8. It found five things. None is live and none is a
  security hole: the website side hasn't shipped yet, and the 1.1.0 TV apps are still in Amazon review.
- **The two that matter:**
  1. **One remote press can do two things on a slow TV.** If the page takes more than 0.3 s to answer Back or ☰, the
     TV app does its own thing (Back leaves the app; ☰ opens the old Change venue / Reload box), and the page does
     its thing too a moment later. Fix: a small change to both TV apps and the page, and a 1 s wait instead of 0.3 s
     (9.4), then TV app 1.1.1 to Amazon once 1.1.0 is approved (9.5).
  2. **A venue whose display is switched off could be offered on the TV.** Picking it would leave that TV on an
     error page. No venue has its display off today, so nothing can go wrong yet. Fix: skip those venues (9.1).
- **Three small ones:** a phone page message when a bar's Wi-Fi hits the scan limit, a keyboard-test-mode key on the
  Mac, and a code-style rule (9.2, 9.3).
- **Needs you:** an OK to do 9.1–9.5. Phase 10 (shipping the website side) waits on 9.1–9.4. 9.5 (the store release)
  doesn't hold anything up.

## For the next agent

1. **Next phase:** 9.1, once Andrew says OK (then 9.2, 9.3, 9.4 on the same branch; 9.5 after Amazon approves 1.1.0).
   Full steps, tests that must fail first, files and lines: `docs/tv-remote-control-plan.md` → Phase 9 →
   "Phase 9 findings" and "Phase 9 remedial phase details". Out of scope: shipping (Phase 10), Phase 13's removals.
2. **Starting state:** branch `feat/tv-remote-control`, local only, not pushed. Reviewed at `48e58923` against `main`.
   This phase adds one docs commit (the plan and this note). No code, data, env, migration or deploy change. The
   Phase 8 migration `20261214133740_tv_pairing_nearby` is applied to production (unchanged here).
   `docs/crowd-sourced-tv-display-plan.md` is untracked and belongs to another plan: leave it alone.
3. **Decisions in this phase (planner calls, inside the fixes):** F2 filters `screen_enabled` in JS, not with a
   second `.or()`; the `/tv/<code>` short link keeps its lookup (it 404s either way). F1's fix is a deadline passed by
   the shells plus a 200 ms margin on the page, and the timeout goes from 300 ms to 1 s in all three places; code for
   page and shells lands in one commit because `tests/tv-app-contract.test.ts` pins the three timeouts equal. F4's fix
   is in `TvConnectScreen`'s capture listener, not in `useTvVenuePicker.key()` (the panel uses that through
   `useTvMenu`). F5 converts only the five functions this branch added.
4. **Files changed:** `docs/tv-remote-control-plan.md` (Status line, phase table rows 9–10 plus 9.1–9.5, Phase 9
   findings and details) and this note.
5. **Facts found:**
   - Production 2026-12-14 (read-only, service role): 13 venues, 10 visible with a pin, 0 with `screen_enabled = false`.
     Script: `node --env-file=.env.local --input-type=module -e "<select id, hidden, screen_enabled, latitude from venues>"`
     run from the project folder (a script in the scratchpad can't resolve `@supabase/supabase-js`).
   - The display 404s when `screen_enabled` is `false`: `lib/venueScreen.ts:921` returns `null`, the page calls
     `notFound()`.
   - The nearby endpoint was read by hand: the phone gets only `count`; the scan cap is an update conditional on the
     count read (`.eq("nearby_scans", scans)`), retried 3 times; the status read carries `{ id, name }` only.
6. **Verified:** each finding checked against the code by hand (both shells' ask paths, the picker's key handling,
   the phone page's outcome mapping, the lookups' filters). No tests run: nothing but docs changed.
7. **Open questions for Andrew:** the OK for 9.1–9.5.
8. **First steps for 9.1:** read the 9.1 details; add the two failing tests in `tests/lib.tvNearby.test.ts` and the
   display-code tests (`tests/api.tv-display-code.test.ts`, `tests/api.tv-app.test.ts`); then the filters.
   Model / effort: Sonnet 5.5 / medium.
