# Admin simplification — Phase 6 handoff (repeat guard in the Live engine)

## For Andrew
- **Found a live bug causing most of the repeats.** The Live Trivia engine checks which questions a bar has already
  seen, but that check stopped reading at 1,000 questions. Any bar past 1,000 kept getting old questions as if they
  were new. Since Sep 1, **8,544 of the 9,450 questions set up for Garden State were repeats**. Riverside had 2,563 of
  3,150, Pacific Street 155 of 480 and Carrabba's 120 of 1,125. Fixed: the engine now reads the whole list.
- **Thin categories come up less often.** When the engine picks a round's category, one with more unasked questions now
  comes up more often, so a thin one such as Science & Tech lasts longer. No category is ever dropped, and each round
  is still one category.
- **Repeats are now counted.** When a bar has used up a category and the engine starts reusing its oldest questions, it
  records how many it reuses within two years. The Question Inventory page shows the count, and the banner comes on for
  any reuse in the last 30 days.
- **Live?** The code isn't live yet (local branch `feat/live-trivia-supply`, unpushed). It ships with Batch B. The
  database change (one new column) is already applied; it's harmless to the live site. **If you want the repeat fix live
  before the rest of Batch B, say "ship the repeat fix now".**
- **Needs you (plan §8 Q4):** Garden State runs **14 rounds three nights a week**, about 2,700 questions a month,
  against 3,922 questions in total. Once the fix is live, Garden State will use up its ~1,200 unasked questions in about
  two weeks. After that it cycles through categories, and each time it holds back the 30 most recent questions. No
  writing pace can keep up, and the Inventory target will read about 4,000 a month, so the red banner stays on. Choose
  one: (a) cut Garden State's rounds, (b) set the target only from bars where players actually answer (Garden State had
  answers on 8 nights since Sep 1, from 12 players), or (c) accept repeats there. If I don't hear from you, (c).
- **Cost:** none. Seeding a busy bar now takes 3 small reads instead of 1, a few times a day.

## For the next agent

### 1. Next phase
**Phase 7** (Batch B, Opus 5.5 / high): writer pace 24 → 40 a night, aim the brief at categories that are behind,
weekly automatic Publish, stuck runs. Spec: `docs/admin-simplification-plan.md` §6 Phase 7. Out of scope: Batches C–D.
Note §8 Q4 before you tune targets: the runway target is now dominated by Garden State's real volume.

### 2. Starting state
- Branch `feat/live-trivia-supply` (from `main` `dcacb4af`). Local commits: Ship-A handoff `bc1825f9`, Phase 5
  `69d468f1`, Phase 6 (this commit). Nothing pushed, no PR.
- **Database:** migration `20261212003259_venue_category_resets_repeat_guard.sql` **applied to production** 2026-12-11
  (adds `venue_category_resets.freed_within_730d_count integer not null default 0`). Verified read-only: the column
  exists and the two old rows (Jun 29, Jul 1, Sports) read 0. Undo, if ever needed (new migration):
  `alter table public.venue_category_resets drop column freed_within_730d_count;`. The live code doesn't write it
  (its insert omits the column, so it gets the default 0).
- No data changed.

### 3. Decisions
- Schedules don't fix categories (`trivia_schedules` has no category column), so item 1 applies: the engine's
  category cycles use `seededWeightedShuffle` (Efraimidis–Spirakis, deterministic per venue/date/schedule) with weight =
  unseen count (min 1). Tiers, cooldown and per-category round capacity are unchanged; only the order inside each
  cycle is weighted. Fallback tiers use the same weight.
- "Within 730 days" is measured from `Date.now()` at the reset against `venue_seen_questions.seen_at` (first-seen
  time; upserts use `ignoreDuplicates`, so it never moves).
- Runway `repeats90` now sums `freed_within_730d_count` (was `freed_count`). The alert adds "any such repeat in the
  last 30 days at an active venue"; the page still shows 90 days.
- The paging bug was fixed in this phase (it is the repeat guard's job) rather than as a separate remedial phase.
- Removed two Finder copies that the Phase 5 commit had picked up (`components/admin/sections/AdsSection 2.tsx`,
  `CrowdSurveySection 2.tsx`, identical to the real files). They would have failed `tests/no-finder-duplicates-contract.test.ts` in CI.

### 4. Files
- `lib/liveShowdownEngine.ts`: `seededWeightedShuffle` (next to `seededShuffle`); `unseenWeight` in
  `buildLiveTriviaOccurrenceSeedSlots`; exported `loadVenueSeenQuestions(admin, venueId)` (paged, 1,000 per page,
  ordered by `question_id`); `REPEAT_GUARD_DAYS = 730`; `resetExhaustedVenueCategories` writes
  `freed_within_730d_count`; `seedOccurrenceQuestions` and `reseedOccurrenceQuestionsForFreshness` use the paged reader.
- `lib/liveShowdownAdmin.ts`: `replaceSessionQuestion` uses `loadVenueSeenQuestions`.
- `lib/liveTriviaRunway.ts`: reset rows read `freed_within_730d_count`; alert includes 30-day repeats.
- `supabase/migrations/20261212003259_venue_category_resets_repeat_guard.sql`.
- Tests: `tests/lib.live-trivia-occurrence-seeding.test.ts` (+3: thin category drawn < 25% of 300 nights but > 0 and
  single-category; reads past 1,000 seen rows; reset records `freed_within_730d_count`; the seen mock now emulates the
  1,000-row cap), `tests/lib.live-trivia-runway.test.ts` (+1: 30-day alert), `tests/lib.live-showdown-admin-replacement.test.ts`
  (mock gains `.range`), new `tests/venue-seen-questions-paging-contract.test.ts`.
- Docs: plan status line, phase table, §2 facts (two rows), Phase 6 section, §8 Q4, §9 standing rule.

### 5. Facts and traps
- **PostgREST caps every read at 1,000 rows in production.** Any `select` that can exceed that must `.range()` page.
- **`supabase db push` is blocked by Andrew's untracked Finder copies** (22 `supabase/migrations/* 2.sql`). The CLI
  sees duplicate versions and asks for `--include-all`. **Never use `--include-all`:** it would re-run those copies.
  Workaround used: copy `supabase/config.toml`, `supabase/.temp/` and the migrations without `* 2*` into a scratch
  dir, then `supabase db push --dry-run --workdir <dir>`, check it lists only your migration, then
  `supabase db push --workdir <dir> --yes`.
- Garden State: one 14-round schedule (Wed/Thu/Fri); Riverside: 5 rounds (Sat/Sun/Mon). `live_showdown_answers` has no
  `venue_id`; join through `schedule_id` → `trivia_schedules.venue_id`.
- After deploy, expect: Garden State's "used/month" in the runway jumps to its real rate, categories reach 0 unseen
  within weeks, and resets start (each frees all but the 30 most recent). The banner will stay on (§8 Q4).
- Interaction to watch in CR-B: after a reset, the freed questions count as unseen, so the weighting favours that
  category again. That's expected (its oldest questions are the stalest), but a reviewer may want to weight by
  never-asked questions instead. That needs history the table doesn't keep (reset deletes rows).
- `npx tsc --noEmit`: filter `| grep -v '^\.next/'` (stale generated types; see Phase 5 handoff).

### 6. Verification
- New tests failed before the code change (3 seeding; both contract tests against the old code via `git stash`) and
  pass after.
- `npm run test`: all pass except 9 tests in 5 contract files (snatchphrase, crowd-sourced ×3, prize-sweep), which fail
  only because of Andrew's untracked `* 2.*` copies (same as the Phase 5 handoff; CI's clean clone doesn't see them).
  `no-finder-duplicates-contract` passes now that the two tracked copies are gone.
- `npm run lint` clean; `npx tsc --noEmit` clean outside `.next/`.
- Production (read-only): confirmed the 1,000-row cap (Garden State 2,722 seen, unpaged read returned 1,000), measured
  the repeats above, confirmed the migration. The engine change is not exercised against production; that happens at
  the first seeding after Ship-B.
- Unverified: the real-world category mix after deploy. At Ship-B, check one Garden State occurrence's
  `trivia_session_questions` for zero already-seen slugs while unseen remain.

### 7. Open questions
- Plan §8 Q4 (Garden State volume). Default (c). Needed before CR-B tunes the alert.
- Whether to ship the paging fix ahead of Batch B (Andrew's call; CLAUDE.md lists repeats as no reason to ship early).

### 8. First steps for Phase 7
Read CLAUDE.md, the plan §3 (D11, D12) and §6 Phase 7. Read `lib/question-writer/brief.cjs`, `liveProcess.cjs`,
`lib/liveTriviaReview.ts`, `.github/workflows/trivia-nightly.yml`, `sync-live-trivia.yml` and the writer repo.
Write the "never sets keep" test first.
