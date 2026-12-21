# Admin simplification — CR-B.1 handoff (round replace reads the database; reset row awaited)

## For Andrew
- **Fixed (not live yet):** replacing a Live Trivia round from the admin now uses only the question bank in the
  database. Before, once publishing stopped rebuilding the site (Phase 7), it could have marked newly published
  questions as deleted. It also now picks only Live questions (never Speed) and sees the whole bank, not the first
  1,000.
- **Found and fixed a live bug:** on the three busiest schedules (Garden State's included), Admin → Live Trivia showed
  and edited an old game night (for Garden State, Aug 12) instead of the next one. Any "replace round / replace
  question / swap" there changed a past night, and the real game didn't change. Now it always picks the next night.
  This is an admin-tool problem only: no points, picks or player data were affected.
- A replaced round now prefers questions that bar hasn't seen, and counts them as seen.
- **Your decisions are in the plan:** CR-B.1–CR-B.3 OK'd; Garden State must not repeat (D17). That needs about 100
  new Live questions published a night (today ~14), so ~100–150 a night in your Quick Review. New phase CR-B.4 sizes
  the writer for it; new question §8 Q5 asks if you'll review that many or let top-scoring ones through.
- **Live?** No. Committed on `feat/live-trivia-supply`, not pushed. It ships with Batch B.
- **Needs you:** §8 Q5 (not blocking). Nothing else.

## For the next agent

### 1. Next phase
**CR-B.2** (Opus 5.5 / medium): stable weighted category pick + one review cap per night across catch-up runs (F2,
F7). Plan §6 "CR-B.2". Then CR-B.3 (Sonnet 5.5 / medium), CR-B.4 (Opus 5.5 / high, time-critical), CR-B.5 (Sonnet
5.5 / medium), Ship-B. Out of scope: Batches C–D.

### 2. Starting state
- Branch `feat/live-trivia-supply`, local commits on top of `origin/main` (`6390fd23` = PR #90): Phase 7
  (`a8153212`), CR-B (`7cde5ced`), CR-B.1 (this commit). **Nothing pushed.** Ship-B pushes the batch.
- No migrations, no data changes, no env vars. Production was only read (two scratch scripts, below).
- The working tree has many untracked `… 2.tsx` / `… 2.ts` / `… 2.md` files (macOS duplicate copies, not from this
  work). They make 9 local contract tests fail (`snatchphrase-contract`, `crowd-sourced-*-contract`,
  `crowd-survey-contract`, `prize-sweep-ownership-contract`); CI doesn't see them. Don't commit them, don't delete them
  without Andrew.

### 3. Decisions (Andrew, 2026-12-11)
- CR-B.1, CR-B.2, CR-B.3: OK.
- §8 Q4: none of (a)/(b)/(c). "Write enough questions so that Garden State doesn't repeat" → plan D17: the no-repeat
  floor per category = busiest active venue's use (served count, CR-B.3); the writer reaches the floor first
  (CR-B.4); D11's 1.5× is the goal line. D12 (Andrew approves every question) still holds; §8 Q5 asks about it.
- Scope I added inside CR-B.1 (same functions, small): F10 and F11 (below), and the same paged read for the three
  other admin pool readers plus the dropdown counts. F12 went to a new phase (CR-B.5) instead: a different file and
  a UI list.

### 4. Files changed
- `lib/liveShowdownAdmin.ts`
  - New `loadActiveLivePoolRows(admin, category | null)`: `trivia_questions`, `question_pool = live_showdown`,
    `status = active`, optional `category =`, `slug` not null, ordered by slug, 1,000 a page. Used by
    `replaceSessionQuestion` (delete-time replacement, all categories), `replaceSingleSessionQuestion`,
    `swapSessionQuestion`, `replaceRoundQuestionsWithCategory` and `getLiveShowdownRoundCategories`.
  - `replaceRoundQuestionsWithCategory`: the whole file branch is gone (no `readdirSync`/`readFileSync`, no upsert, no
    `status: "deleted"`). Reads the category from the DB, keeps the eligibility filters and the 15 minimum, reads the
    schedule's `venue_id`, loads seen via `loadVenueSeenQuestions`, picks unseen (shuffled) then oldest-seen, replaces
    the round in the resolved night, then upserts the picks into `venue_seen_questions` (`ignoreDuplicates`).
  - `resolveAdminOccurrenceDate`: two `limit 1` reads (earliest `occurrence_date ≥ today`, else latest non-null),
    null when only template rows. `getAdminLiveShowdownSessionQuestions` resolves the night first and reads only its
    rows.
  - Comments on `removeLiveTriviaQuestionFromJson` (local-only) and the dropdown's file read (names only).
- `lib/liveShowdownEngine.ts` `resetExhaustedVenueCategories`: the `venue_category_resets` insert is awaited inside
  try/catch; errors are logged, seeding continues (F8).
- `scripts/vercel-ignore-build.cjs`: header lists every remaining runtime reader of the bundled Live JSON.
- Tests: new `tests/lib.live-showdown-replace-round-db-only.test.ts` (6 tests; a fake PostgREST that applies filters,
  order, range, limit and the 1,000-row cap); `tests/lib.live-trivia-occurrence-seeding.test.ts` (+2: audit row
  awaited; failing insert still seeds); `tests/live-trivia-current-events-gate.test.ts` (its fake gained `not`/`order`
  for the paged read).
- Docs: plan (status, §2 facts, D17, phase table, findings F10–F12, CR-B.1 done, CR-B.3 updated, new CR-B.4 and CR-B.5
  sections, §5 cost, §8 Q4 answered + Q5, §9 rule); CR-B handoff (update note).

### 5. Facts and traps
- PostgREST's cap is 1,000 rows even with `.limit(5000)` (the old `replaceSessionQuestion` read): page with `.range`.
- Production 2026-12-11 (read-only): schedules with > 1,000 session rows: `78a0e374…` Garden State 12,180 (old code
  picked 2026-08-12, should be 2026-12-11), `fda23d4e…` 5,475 (2026-07-25 vs 2026-12-07), `ee97f951…` 1,500
  (2026-10-29 vs 2026-12-10). Script: `/private/tmp/claude-501/s/621799693287/scratchpad/sessrows.mjs`.
- Garden State 2026-12-11: 1,200 of 3,922 unseen (Science & Tech 34, Art/Lit 106, Television 146, Sports 142, Movies
  159, Music 160, History 214, Geography 227, Current Events 12 not offered); 2,940 served in the last 30 days, 14
  nights × 210; Wed/Thu/Fri, 14 rounds. Script: `/private/tmp/claude-501/s/621799693287/scratchpad/gs.mjs`.
- Other runtime readers of the bundled Live JSON (they can lag a Publish, none changes data): the engine's
  source-order fallback, the round dropdown's file-only names, Image Review GET, and `lib/admin.ts`'s Trivia
  Questions → Live list and category list (F12 → CR-B.5). `lib/admin.ts`'s file update/delete are fallbacks after a
  DB failure (local-only).
- Not fixed, noted: when a round is replaced, the questions taken out stay marked seen at the venue though they won't
  be asked (pre-existing; small).
- The plan's DB category names equal the JSON `categoryName`s; `normalizeCategory` only trims, so `.eq("category", …)`
  matches what the old in-memory filter matched.

### 6. Build, run, test
- `npx vitest run tests/lib.live-showdown-replace-round-db-only.test.ts tests/lib.live-trivia-occurrence-seeding.test.ts`
- Before the fix (old `lib/liveShowdownAdmin.ts` / `lib/liveShowdownEngine.ts` from `HEAD` swapped in temporarily,
  then restored from a copy): 5 of 6 new round-replace tests and both new seeding tests failed; the 15-minimum test
  passed (unchanged behaviour). After: all pass.
- `npm run test`: 9,722 passed, 9 failed, all 9 from the untracked `… 2.ts` duplicates (above). `npm run lint` clean.
  `npx tsc --noEmit` clean outside `.next/` (stale types for routes Phase 5 deleted; `npx next typegen` refreshes).
- Unverified: the admin UI by hand (no browser run; the routes' signatures and response shapes are unchanged).

### 7. Open questions for Andrew
- §8 Q5: ~100–150 Live questions a night to review under D17, or let top-scoring ones be kept? Default: he reviews all.

### 8. First steps for CR-B.2
Read CLAUDE.md, plan §3 (D11, D12, D17), §9, and §6 "CR-B.2". Write the failing 42-night test in
`tests/lib.question-variety.test.ts`, then `pickLiveCategory` in `lib/question-variety/slots.cjs`. Note CR-B.4 will
turn the one-category night into several categories in gap order, so keep `pickLiveCategory` a pure ranking function
that can return an ordered list. Commit locally; don't push.
