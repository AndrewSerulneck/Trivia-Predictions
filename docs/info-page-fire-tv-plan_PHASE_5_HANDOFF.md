# /info Fire TV plan — Phase 5 handoff (verify and ship)

## For Andrew (plain English)

The new `/info` page (TV-first hero, "On your TVs" section, updated copy and search text) passed every check and went
out as one PR. Nothing needs you. In about four weeks Phase 6 compares sign-ups with the baseline below.
One thing to know: the baseline is **zero** (no new partner accounts or subscriptions in the 28 days before launch),
and the contact form isn't stored anywhere (it only sends email), so it can't be counted from the database.

## For the next agent (Phase 6 — Haiku 5.5 / low, on or after 2027-01-03)

- Re-run the baseline for the 28 days after launch. Read-only, from the main checkout:
  `node --env-file=.env.local <script>` with the service client: `venue_owners` and `billing_subscriptions`,
  `select("*",{count:"exact",head:true}).gte("created_at", <launch date>)` and `.lt(...)` for the window.
  Baseline (28 days up to 2026-12-06): venue_owners 0, billing_subscriptions 0.
- Contact-form leads can't be counted from the DB (`app/api/contact/route.ts` only sends Resend emails). Ask Andrew
  for the count from his inbox, or skip.
- Note other launches in the window (Crowd Sourced survey, Fire TV store apps) so the result isn't over-read.

## Verified (2026-12-06, worktree `.claude/worktrees/info-fire-tv`, branch `feat/info-fire-tv`)

- `npx tsc --noEmit` exit 0; `npm run lint` clean; `npm run build` OK (no `.env.local`).
- `npm run test`: two full runs each showed 3–4 failures in *different* files each time (sportsBingo nfl-settlement,
  crowd-sourced-lobby-flow, sportsBingo win-rate-calibration, speed-trivia-approved-only). All pass when run alone
  (30/30) — load flakes, unrelated to `/info`. All `/info` tests pass.
- Production build served locally, Playwright at 390×844 and 1440×900: no console errors, no horizontal overflow
  (scrollWidth = viewport), Amazon link `https://www.amazon.com/dp/B0HSPFY1VD` with `target=_blank`
  `rel=noopener noreferrer`, badge 572×168 shown at ratio-preserved 167×49 / 191×56, crossfade advances every ~4.5 s
  on desktop and holds still with reduced motion, hero fits the phone with CTAs above the fold.
- Page weight: TV images total 118 KB (22.8, 36.0, 36.1, 23.2 KB), well under the 350 KB budget. They were fetched
  during the full-scroll pass; the "before" production byte count was not recorded (page is dominated by the hero
  video, ~2.6 MB total).

## Changes in this phase

- `CLAUDE.md`: one "Feature rules" row for this plan (only that row).
- `docs/info-page-fire-tv-plan.md`: status line; the Appstore URL constant lives in `lib/tvApp.ts` (not
  `lib/fireTvApp.ts` as the plan first said).
- This handoff.

## Red CI shard, fixed (2026-12-07 ~04:25 UTC)

- CI test (2) failed on three "the points" tests in `tests/api.crowd-sourced.test.ts`: the third game of the same two
  people paid `20 win` / `5 finish` instead of `0 same_opponents`. Cause: the test's fake clock (`test_now()` =
  real time + `test_clock.ahead`, `scripts/test-crowd-sourced-sql.cjs`) starts at the real time, and the three games
  run about an hour on it. Run near midnight America/New_York (~04:00–05:00 UTC), the third game fell on a new
  bar-day and was paid again. The game code is right; only the test was clock-dependent.
- Fix: a `beforeEach` in that `describe("the points")` moves the clock to the next noon New York time. The file passed
  85/85 locally at 04:25 UTC, the hour that used to fail. Crowd Sourced plan owners: nothing else to do.
- Then pushed, CI green, PR #80 merged; checked `https://hightopchallenge.com/info` live.
