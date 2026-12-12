# Admin simplification — CR-B handoff (code review of Phases 5–7)

## For Andrew
I reviewed Batch B: the Inventory page and banner (Phase 5, live), the repeat fix (Phase 6, live) and the writer
changes (Phase 7, not shipped). Nothing live is unsafe: no security hole, data leak, wrong points or lost picks.

- **Must fix before Phase 7 ships (CR-B.1).** Phase 7 stopped rebuilding the site when only the Live question files
  change, so Publish costs no build. But the Live Trivia Schedules "replace a round with a category" button still reads
  those files from the last build and treats them as the truth: it would mark every question published since then as
  deleted. Fix: that button reads the database only. The same button also reads only the first 1,000 questions and can
  mix in Speed questions (an older bug); fixed in the same phase.
- **Writer aiming doesn't work as meant (CR-B.2).** When the category weights change, the nightly pick jumps around;
  in a simulation two categories got no nights at all in six weeks. Fix: pick the category that's most overdue for its
  weight. Same phase: a night that also catches up an old batch could leave you up to ~50 to review instead of 25.
- **Inventory numbers too low and a banner you can't close (CR-B.3).** The page undercounts how fast a venue uses a
  category once it starts cycling, and misses some repeats. The banner lost its ✕. This phase waits for your answer to
  plan §8 Q4 (Garden State's volume: (a) cut its rounds, (b) set targets only from venues where people play, (c) accept
  repeats there; default (c)).
- **Live?** No. CR-B changed only the plan and this note (a local commit).
- **Needs you:** OK to do CR-B.1–CR-B.3, and an answer to §8 Q4 before CR-B.3.

## For the next agent

### 1. Next phase
**CR-B.1** (Opus 5.5 / high), then **CR-B.2** (Opus 5.5 / medium), then **CR-B.3** (Sonnet 5.5 / medium, after Andrew
answers §8 Q4), then **Ship-B** (Sonnet 5.5 / medium). All wait for Andrew's OK. **Ship-B must not go before CR-B.1**;
if CR-B.1 stalls and Andrew wants Phase 7 live, remove `^data/live-trivia/categories/[^/]+\.json$` from `SKIPPABLE` in
`scripts/vercel-ignore-build.cjs` (and the matching case in `tests/build-skip-contract.test.ts`) first. Step-by-step
details, the findings table (F1–F9) and the test that must fail first for each are in
`docs/admin-simplification-plan.md` §6 "CR-B and Ship-B" → "CR-B.1/2/3". Out of scope: Batches C–D.

### 2. Starting state
- Branch `feat/live-trivia-supply`. `origin/main` is at `6390fd23` (PR #90: Phases 5–6, live). Local commits on top:
  `a8153212` (Phase 7) and the CR-B docs commit (plan + this note). Nothing pushed, no PR, no deploy.
- No migrations, no data changes, no env changes in CR-B. Production was read only (scripts in the session scratchpad,
  run with `node --env-file=.env.local`).
- The untracked `* 2.*` files in the tree are Andrew's Finder copies; leave them alone.

### 3. Decisions
- Review range: `bc1825f9..a8153212` (`/code-review high`), live Phases 5–6 reviewed as shipped code.
- Dismissed: "thin categories vanish" (engine weighted shuffle, `lib/liveShowdownEngine.ts:747`): the 3-occurrence
  cooldown capped at categories − rounds leaves exactly `rounds` fresh categories, which forces a thin one in; drawing it
  less often is Phase 6's intent.
- F1 fix = DB-only round-replace, not reverting the build skip: it removes a hazard that also exists whenever a build
  lags or fails, and keeps Publish free. Reverting the skip is the fallback (≈ 4–5 extra builds a month).
- F2 fix = "weight × days since last written" from `question_candidates` history (`run_date < today`, so a second brief
  fetch the same day gives the same category). All weights 1 reproduces the old rotation.
- F3 fix counts questions served (`trivia_session_questions`) instead of first-seen rows; cost ~12k rows per runway
  load today, paged, cached 10 minutes, admin pages and one brief a day.

### 4. Files
CR-B changed only `docs/admin-simplification-plan.md` (status line; phase table rows CR-B.1–CR-B.3; CR-B findings and
phase details; §8 Q4 now gates CR-B.3) and added this note. Code the fixes touch:
- CR-B.1: `lib/liveShowdownAdmin.ts` `replaceRoundQuestionsWithCategory` (~1713–1960), `scripts/vercel-ignore-build.cjs`
  header, `lib/liveShowdownEngine.ts` reset insert (~1933).
- CR-B.2: `lib/question-variety/slots.cjs` (+ `.d.cts`) `nightPlan`, `lib/question-writer/brief.cjs` `buildBrief`,
  `lib/question-writer/liveProcess.cjs` (~273), `scripts/process-question-candidates.cjs` `main`.
- CR-B.3: `lib/liveTriviaRunway.ts`, `components/admin/sections/QuestionInventoryAlert.tsx`,
  `LiveTriviaInventorySection.tsx`, `lib/questionWriterStuckRuns.ts`.

### 5. Facts and traps
- The Live category JSON is traced into the `/api/admin` server bundle (`.next/server/app/api/admin/route.js.nft.json`
  lists `live-trivia/categories/*.json`), so production reads the copy from the last build.
- Production 2026-12-11: 3,922 active Live rows, all with `source_order` and `source_file` (the engine's JSON fallback
  never fills anything); `venue_question_warnings` 0 rows in 90 days (the seen-list cap hid pressure until Phase 6);
  `venue_category_resets` none since 12-01; stuck `received`: Live 12-02 (24), Speed 11-23 (13), 12-02 (16), 12-09 (11),
  no conversions.
- `venue_seen_questions` is upserted with `ignoreDuplicates: true`: `seen_at` is first-seen and a re-served question adds
  no row. Resets delete rows. So it can't measure use.
- `question_writer_runs` has no category column; the night's category is `question_candidates.slot->>category` (Live,
  `slot->>kind is null`).
- `/api/cron/live-trivia-publish` returns 404 on production until Ship-B deploys it; apex `/api/*` is served (401 when
  unauthenticated), so the workflow's default `SITE_URL` is fine. GitHub secret `CRON_SECRET` set 2026-06-07; Vercel's
  is older, so they likely match; Ship-B's `?dryRun=1` call settles it.
- GitHub still holds a `GEMINI_API_KEY` secret (2026-04-22), unused since D40. Not in scope; mention to Andrew if he asks
  about cleanup.

### 6. Verification
Each finding was checked by hand: F2 by simulation (`slots.nightPlan` over 42 nights with drifting weights: two
categories got 0 nights); F1 by reading `replaceRoundQuestionsWithCategory` and the build trace; F6/F7 against
production rows and `ownBatch`; F3/F4 against the seeder's writes. Tests were not run (docs-only change); Phase 7's run
is in its commit message.

### 7. Open questions
- Plan §8 Q4 (Garden State volume): gates CR-B.3.
- Andrew's OK for CR-B.1–CR-B.3.

### 8. First steps for CR-B.1
Read CLAUDE.md, plan §3 (D11, D12), §9, and the CR-B.1 section. Write the two failing tests (bundled JSON missing a
DB-active slug must not delete it; category rows past row 1,000 plus Speed rows must yield only Live rows), then change
`replaceRoundQuestionsWithCategory`. Commit locally on `feat/live-trivia-supply`; don't push (Ship-B pushes the batch).

### Update 2026-12-11 (after Andrew's answers)
Andrew OK'd CR-B.1–CR-B.3 and answered §8 Q4: write enough that Garden State doesn't repeat (plan D17). CR-B.1 is done
(`docs/admin-simplification-plan_CR-B.1_HANDOFF.md`); it found F10 (admin edits went to a past night on busy
schedules, pre-existing, fixed), F11 (round replace ignored seen questions, fixed) and F12 (admin Trivia Questions →
Live list reads the lagging bundle). New phases: **CR-B.4** (writer pace follows the no-repeat floor, Opus 5.5 / high)
and **CR-B.5** (F12, Sonnet 5.5 / medium). Order: CR-B.2 → CR-B.3 → CR-B.4 → CR-B.5 → Ship-B. New open question §8 Q5.
