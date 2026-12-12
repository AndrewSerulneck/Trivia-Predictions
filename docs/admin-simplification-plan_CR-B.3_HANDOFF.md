# Admin simplification — CR-B.3 handoff (runway counts what is served)

## For Andrew
- **Fixed (not live yet):** the Inventory page now counts how many questions each venue was actually served, so a
  category that is cycling no longer looks idle. Garden State reads about 2,730 a month, not ~280.
- **New:** each venue shows "repeat nights" (nights the game had to reuse questions players had seen). Any in the last
  30 days at an active venue turns the alert on.
- **Changed:** the red alert now means a category is publishing less than the busiest venue uses (the no-repeat
  floor). Being under the 1.5× goal shows amber on the Inventory page only.
- **Fixed:** the amber banner has its ✕ back. "Writer questions not checked" no longer lists Live conversions.
- **Live?** No. Local commit on `feat/live-trivia-supply`; ships with Batch B. **Needs you:** nothing.

## For the next agent

### 1. Next phase
**CR-B.4** (Opus 5.5 / high; time-critical: Garden State's unseen questions run out ~2026-12-24): writer pace follows
the floor. Plan §6 "CR-B.4". Then CR-B.5 (Sonnet 5.5 / medium), Ship-B. Out of scope: Batches C–D.

### 2. Starting state
Branch `feat/live-trivia-supply`; local commits on `origin/main` (`6390fd23`): Phase 7, CR-B, CR-B.1, CR-B.2, CR-B.3.
Nothing pushed. No migrations, data changes or env vars. Production only read (scratch script, see §6).
Untracked `… 2.*` macOS duplicates still exist (9 contract tests fail locally because of them; CI is unaffected). Don't
commit or delete them.

### 3. Decisions
D17 (Garden State must not repeat; every active venue counts; no answer filter). Floor = busiest active venue's use a
month, no multiplier. Alert follows the floor; the 1.5× target is display-only.

### 4. Files
- `lib/liveTriviaRunway.ts`: `computeLiveTriviaRunway({…, warnings?})`; `RunwayCategory` gained `floor`, `belowFloor`;
  `RunwayVenue` gained `repeatNights90`; `RunwayWarningRow`. Loader: six reads (venues, summary, served rows, bank,
  resets, warnings), 10-minute cache. `seen` input is now "one row per served slot".
- `lib/questionWriterStuckRuns.ts`: query `.or("game.neq.live,slot->>kind.is.null")` and `groupStuckRuns` skips Live rows
  with `slot_kind`.
- `components/admin/sections/QuestionInventoryAlert.tsx` (✕, `aria-label="Dismiss"`),
  `LiveTriviaInventorySection.tsx` (red = below floor, amber = below 1.5×; "needed N/mo"; repeat nights).
- Tests: `tests/lib.live-trivia-runway.test.ts` (served use, warnings, floor vs target),
  `tests/lib.question-writer-stuck-runs.test.ts` (conversions).

### 5. Facts and traps
- CR-B.4 reads per-category `floor` from `loadLiveTriviaRunway()`; today `brief.cjs` mentions the runway only in a
  comment, so wire it in (the brief is CommonJS, the runway is `server-only` TS: reuse via the route, not `require`).
- Production 2026-12-11 (90 days, served rows): Garden State 8,190; Riverside 2,850; Carrabba's 975; Pacific Street 480;
  Overhill 435; Brunswick Grove 240; Clermont 150 (hidden/test venues are filtered by `venues.hidden`). `venue_question_warnings`
  has 0 used_seen/repeated rows in 90 days.
- The embedded select `trivia_schedules!inner(venue_id)` works in production; PostgREST may return an object or an array,
  both handled.
- The served read counts every served slot including future-dated rows excluded by `occurrence_date <= today` (UTC day).
- Test pitfall: seen slugs must stay in `questions` or they're dropped from use.

### 6. Build, run, test
`npm run test` 9,732 passed, 9 failed (all `… 2.*` duplicates, as in CR-B.2). `npm run lint` clean. `npx tsc --noEmit`
clean outside `.next/` (stale generated types for deleted routes). Scratch check: `NODE_PATH=$PWD/node_modules node
--env-file=.env.local <scratch>/rw.cjs` ran the three new queries read-only. Unverified: the signed-in admin screens.

### 7. Open questions
None new.

### 8. First steps for CR-B.4
Read plan §6 CR-B.4, the CR-B.2 and this handoff, then `slots.cjs`, `brief.cjs`, `candidates.cjs`. Sizing: the nightly
ask must reach the floor (~2,900/month for Garden State ≈ 100 published a night) while Andrew approves each question.
